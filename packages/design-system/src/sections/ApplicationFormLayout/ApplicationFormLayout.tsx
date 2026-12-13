'use client';

import * as React from 'react';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';
import { FORM_LIMITS, isEmail, isSaudiMobile } from '../../lib/validators';
import { useChallenge } from '../../lib/use-challenge';
import { withTimeout } from '../../lib/with-timeout';
import { Checkbox } from '../../forms/Checkbox';
import { Field } from '../../forms/Field';
import { FileUpload } from '../../forms/FileUpload';
import type { FileUploadMessages } from '../../forms/FileUpload';
import { FormErrorSummary } from '../../forms/FormErrorSummary';
import { TextInput } from '../../forms/TextInput';
import { Textarea } from '../../forms/Textarea';
import { Button } from '../../primitives/Button';
import type { ChallengeSlot, FormSubmitOutcome } from '../../types';

export interface ApplicationValues {
  name: string;
  mobile: string;
  email: string;
  /** Full address (https added when the applicant left it out), or empty. */
  linkedinUrl: string;
  coverLetter: string;
  cv: File;
  consent: boolean;
  website: string;
  /** Epoch milliseconds when the form was shown: the API's public-form guard (`startedAt`) rejects submissions faster than 3 seconds. */
  startedAt: number;
  /** Token of the human-verification widget, when the form shows one. */
  turnstileToken?: string;
}

export interface ApplicationFormLabels {
  name: string;
  mobile: string;
  email: string;
  coverLetter: string;
  cv: string;
  consent: React.ReactNode;
  /** Short plain-text name of the consent box, used in the error summary (the label itself holds a link). */
  consentName?: string;
  submit: string;
  required: string;
  invalidMobile: string;
  invalidEmail: string;
  summaryTitle: string;
  /** Label of the optional LinkedIn field; without it the field is left out. */
  linkedin?: string;
  invalidLinkedin?: string;
  /** Example values shown in the empty fields. */
  placeholders?: { name?: string; mobile?: string; email?: string; linkedin?: string; coverLetter?: string };
  success: string;
  failure: string;
  /** Asks the visitor to finish the human-verification widget (default: `required`). */
  verify?: string;
  /** Shown when a text field exceeds its maximum length (default: `required`). */
  tooLong?: string;
  /** Progress label shown while uploading; `{percent}` is replaced with the formatted percentage (e.g. "Uploading… {percent}%"). */
  uploading?: string;
}

export interface ApplicationFormServerState {
  status?: 'idle' | 'sent' | 'failed';
  values?: Partial<{ name: string; mobile: string; email: string; linkedin: string; coverLetter: string; consent: boolean }>;
  errors?: Partial<Record<'name' | 'mobile' | 'email' | 'linkedin' | 'cv' | 'coverLetter' | 'consent' | 'challenge', string>>;
  failureMessage?: string | null;
  startedAt?: number;
}

export interface ApplicationFormLayoutProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title' | 'onSubmit'> {
  title: string;
  labels: ApplicationFormLabels;
  uploadMessages: FileUploadMessages;
  onSubmit: (values: ApplicationValues) => Promise<void | FormSubmitOutcome>;
  /** Native form action (e.g. from React `useActionState`) for progressive enhancement without JavaScript. */
  action?: (formData: FormData) => void;
  /** Extra hidden inputs submitted with the native form action (e.g. locale, job slug). */
  hiddenFields?: Record<string, string>;
  /** Server-rendered state returned by `action` (re-renders typed values, errors, or success without JS). */
  serverState?: ApplicationFormServerState;
  /** Job summary card shown at the inline end from `lg`. */
  aside?: React.ReactNode;
  /** Gradient line above the title. */
  eyebrow?: string;
  /** Sentence under the title. */
  intro?: string;
  /** Give up on `onSubmit` after this many milliseconds (default 30 000) and show the failure message. */
  submitTimeoutMs?: number;
  maxCvBytes?: number;
  challenge?: ChallengeSlot;
  /** Upload completion percentage (0–100); `undefined` hides the progress bar. */
  uploadProgress?: number;
  /** Locale used to format the upload percentage digits (default `ar`). */
  locale?: 'ar' | 'en';
}

type ErrorField = 'name' | 'mobile' | 'email' | 'linkedin' | 'cv' | 'coverLetter' | 'consent' | 'challenge';
type Errors = Partial<Record<ErrorField, string>>;
const KNOWN_FIELDS = new Set<string>(['name', 'mobile', 'email', 'linkedin', 'cv', 'coverLetter', 'consent', 'challenge']);

/** A web address as the applicant types it: `https://` is added when missing. Empty stays empty; anything else is `null`. */
export function webAddress(value: string): string | null {
  const text = value.trim();
  if (!text) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return /^[^.\s]+(\.[^.\s]+)+$/.test(url.hostname) && !/\s/.test(text) ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Job application form: contact fields, CV upload (PDF or DOCX, 5 MB), optional cover letter and consent, with the same validation, error
 * summary, honeypot and timing signal as the contact form. The application frame (514:3194) was not read, so spacing is inferred (to verify).
 *
 * @figma 514:3194 (unverified)
 */
export function ApplicationFormLayout({ title, labels, uploadMessages, onSubmit, action, hiddenFields, serverState, aside, eyebrow, intro, submitTimeoutMs = 30_000, maxCvBytes, challenge, uploadProgress, locale = 'ar', className, ...props }: ApplicationFormLayoutProps) {
  const progressLabelId = React.useId();
  const [initialStartedAt] = React.useState(() => serverState?.startedAt || Date.now());
  const startedAt = React.useRef(initialStartedAt);
  const [values, setValues] = React.useState({
    name: serverState?.values?.name ?? '',
    mobile: serverState?.values?.mobile ?? '',
    email: serverState?.values?.email ?? '',
    linkedin: serverState?.values?.linkedin ?? '',
    coverLetter: serverState?.values?.coverLetter ?? '',
    consent: serverState?.values?.consent ?? false,
    website: '',
  });
  const [cv, setCv] = React.useState<File | null>(null);
  const [errors, setErrors] = React.useState<Errors>(serverState?.errors ?? {});
  const [attempt, setAttempt] = React.useState(0);
  const [status, setStatus] = React.useState<'idle' | 'submitting' | 'sent' | 'failed'>(serverState?.status ?? 'idle');
  const [failureMessage, setFailureMessage] = React.useState<string | null>(serverState?.failureMessage ?? null);
  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => setValues((v) => ({ ...v, [key]: value }));
  const check = useChallenge(challenge);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    const trimmedName = values.name.trim();
    if (!trimmedName) next.name = labels.required;
    else if (trimmedName.length > FORM_LIMITS.nameMax) next.name = labels.tooLong ?? labels.required;
    if (!values.mobile.trim()) next.mobile = labels.required;
    else if (!isSaudiMobile(values.mobile)) next.mobile = labels.invalidMobile;
    if (!values.email.trim()) next.email = labels.required;
    else if (!isEmail(values.email)) next.email = labels.invalidEmail;
    const linkedinUrl = webAddress(values.linkedin);
    if (linkedinUrl === null) next.linkedin = labels.invalidLinkedin ?? labels.required;
    if (values.coverLetter.trim().length > FORM_LIMITS.coverLetterMax) next.coverLetter = labels.tooLong ?? labels.required;
    if (!cv) next.cv = labels.required;
    if (!values.consent) next.consent = labels.required;
    if (check.missing) next.challenge = labels.verify ?? labels.required;
    setErrors(next);
    setFailureMessage(null);
    if (Object.keys(next).length > 0) setAttempt((n) => n + 1);
    if (Object.keys(next).length > 0 || !cv) return;
    setStatus('submitting');
    try {
      const { linkedin: _typed, ...fields } = values;
      const outcome = await withTimeout(onSubmit({ ...fields, ...check.values, linkedinUrl: linkedinUrl ?? '', name: trimmedName, email: values.email.trim(), cv, startedAt: startedAt.current }), submitTimeoutMs);
      if (outcome && typeof outcome === 'object') {
        if (outcome.fieldErrors) {
          const mapped: Errors = {};
          for (const [field, msg] of Object.entries(outcome.fieldErrors)) {
            if (KNOWN_FIELDS.has(field) && msg) mapped[field as ErrorField] = msg;
          }
          if (Object.keys(mapped).length > 0) {
            check.reset();
            setErrors(mapped);
            setAttempt((n) => n + 1);
            setStatus('idle');
            return;
          }
        }
        if (outcome.message || outcome.fieldErrors) {
          check.reset();
          setFailureMessage(outcome.message ?? null);
          setStatus('failed');
          return;
        }
      }
      setStatus('sent');
    } catch {
      check.reset();
      setFailureMessage(null);
      setStatus('failed');
    }
  };

  const summaryItems = (Object.entries(errors) as Array<[keyof Errors, string]>).map(([id, message]) => {
    // Name the field in the summary ("Full name: This field is required"), otherwise several identical messages are
    // indistinguishable for a screen-reader user who hears only the summary.
    const names = labels as unknown as Record<string, unknown>;
    const fieldLabel = names[`${id}Name`] ?? names[id];
    return { id: `application-${id}`, message: typeof fieldLabel === 'string' && fieldLabel ? `${fieldLabel}: ${message}` : message };
  });

  const clampedProgress =
    typeof uploadProgress === 'number' && Number.isFinite(uploadProgress)
      ? Math.min(100, Math.max(0, Math.round(uploadProgress)))
      : undefined;
  const formattedPercent = clampedProgress !== undefined ? formatNumber(clampedProgress, locale) : '';
  const progressText =
    clampedProgress !== undefined
      ? labels.uploading
        ? labels.uploading.includes('{percent}')
          ? labels.uploading.replace('{percent}', formattedPercent)
          : `${labels.uploading} ${formattedPercent}%`
        : `${formattedPercent}%`
      : '';

  return (
    <section className={cn('grid gap-12 lg:grid-cols-12 lg:gap-x-6', className)} {...props}>
      <div className={cn('flex flex-col gap-8', aside ? 'lg:col-span-7' : 'lg:col-span-12')}>
        <div className="flex flex-col gap-1.5">
          {eyebrow ? <p className="bg-linear-to-b from-gradient-start to-gradient-end-text-large bg-clip-text text-body-lg font-bold text-transparent">{eyebrow}</p> : null}
          <h2 className="text-h2 font-bold text-text-heading">{title}</h2>
          {intro ? <p className="mt-1.5 text-body-lg text-text-body">{intro}</p> : null}
        </div>
        {status === 'sent' ? (
          <p role="status" tabIndex={-1} ref={(el) => el?.focus()} className="rounded-cta bg-emerald-50 p-6 text-body-lg font-bold text-text-link outline-none">
            {labels.success}
          </p>
        ) : (
          <form action={action} method="POST" encType="multipart/form-data" onSubmit={submit} noValidate className="flex flex-col gap-6 rounded-section border border-solid border-border-subtle bg-bg-surface p-6 lg:p-12">
            <FormErrorSummary title={labels.summaryTitle} errors={summaryItems} focusKey={attempt} />
            <div className="grid gap-6 sm:grid-cols-2">
              <Field id="application-name" label={labels.name} required announce={false} error={errors.name}>
                <TextInput name="fullName" autoComplete="name" placeholder={labels.placeholders?.name} value={values.name} onChange={(e) => set('name', e.target.value)} />
              </Field>
              <Field id="application-email" label={labels.email} required announce={false} error={errors.email}>
                <TextInput name="email" type="email" autoComplete="email" dir="ltr" className="[[dir=rtl]_&]:text-end" placeholder={labels.placeholders?.email} value={values.email} onChange={(e) => set('email', e.target.value)} />
              </Field>
              <Field id="application-mobile" label={labels.mobile} required announce={false} error={errors.mobile}>
                <TextInput name="mobile" type="tel" autoComplete="tel" dir="ltr" className="[[dir=rtl]_&]:text-end" placeholder={labels.placeholders?.mobile} value={values.mobile} onChange={(e) => set('mobile', e.target.value)} />
              </Field>
              {labels.linkedin ? (
                <Field id="application-linkedin" label={labels.linkedin} announce={false} error={errors.linkedin}>
                  <TextInput name="linkedinUrl" type="url" autoComplete="url" dir="ltr" className="[[dir=rtl]_&]:text-end" placeholder={labels.placeholders?.linkedin} value={values.linkedin} onChange={(e) => set('linkedin', e.target.value)} />
                </Field>
              ) : null}
            </div>
            {/* Figma shows the label above the drop zone; the file input carries its own name. */}
            <div className="flex flex-col gap-2">
              <span aria-hidden="true" className="text-body-sm font-bold text-text-heading">
                {labels.cv} <span className="text-action-primary">*</span>
              </span>
              <FileUpload
                id="application-cv"
                name="resume"
                label={labels.cv}
                file={cv}
                onFileChange={(file) => {
                  setCv(file);
                  if (file) setErrors((e) => ({ ...e, cv: undefined }));
                }}
                // Extensions too: Windows browsers often report an empty MIME type for .doc and .docx.
                accept={['.pdf', '.docx', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']}
                maxSizeBytes={maxCvBytes}
                messages={uploadMessages}
                error={errors.cv}
              />
            </div>
            <Field id="application-coverLetter" label={labels.coverLetter} announce={false} error={errors.coverLetter}>
              <Textarea name="motivation" placeholder={labels.placeholders?.coverLetter} value={values.coverLetter} onChange={(e) => set('coverLetter', e.target.value)} />
            </Field>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" aria-hidden="true" value={values.website} onChange={(e) => set('website', e.target.value)} className="absolute h-0 w-0 overflow-hidden opacity-0" />
            <input type="hidden" name="startedAt" value={String(initialStartedAt)} suppressHydrationWarning />
            {hiddenFields ? Object.entries(hiddenFields).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />) : null}
            <Checkbox id="application-consent" name="consent" value="true" label={labels.consent} checked={values.consent} error={errors.consent} onChange={(e) => set('consent', e.target.checked)} />
            {check.node ? (
              <div id="application-challenge" tabIndex={-1} className="flex flex-col gap-2">
                {check.node}
                {errors.challenge ? <p className="text-body-sm text-status-error">{errors.challenge}</p> : null}
              </div>
            ) : null}
            {status === 'failed' ? (
              <p role="alert" className="text-body-sm text-status-error">
                {failureMessage ?? labels.failure}
              </p>
            ) : null}
            {clampedProgress !== undefined && status !== 'failed' ? (
              <div className="flex flex-col gap-2">
                <p id={progressLabelId} aria-live="polite" className="text-body-sm font-bold text-text-heading">
                  {progressText}
                </p>
                <div
                  role="progressbar"
                  aria-labelledby={progressLabelId}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={clampedProgress}
                  className="h-2 w-full overflow-hidden rounded-pill bg-pine-200"
                >
                  <div
                    className="h-full rounded-pill bg-accent-progress motion-safe:transition-[width] motion-safe:duration-(--motion-duration-fast) motion-safe:ease-standard motion-reduce:transition-none"
                    style={{ width: `${clampedProgress}%` }}
                  />
                </div>
              </div>
            ) : null}
            <Button type="submit" loading={status === 'submitting'} className="self-start">
              {labels.submit}
            </Button>
          </form>
        )}
      </div>
      {aside ? <aside className="lg:col-span-5">{aside}</aside> : null}
    </section>
  );
}
