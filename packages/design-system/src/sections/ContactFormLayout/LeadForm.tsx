'use client';

import * as React from 'react';
import { FORM_LIMITS, isEmail, isSaudiMobile } from '../../lib/validators';
import { useChallenge } from '../../lib/use-challenge';
import { withTimeout } from '../../lib/with-timeout';
import { Checkbox } from '../../forms/Checkbox';
import { Field } from '../../forms/Field';
import { FormErrorSummary } from '../../forms/FormErrorSummary';
import { Select } from '../../forms/Select';
import { TextInput } from '../../forms/TextInput';
import { Textarea } from '../../forms/Textarea';
import { Button } from '../../primitives/Button';
import type { ChallengeSlot, FormSubmitOutcome } from '../../types';

export interface ContactFormValues {
  name: string;
  mobile: string;
  email: string;
  service: string;
  message: string;
  /** Only filled by forms that ask for it (`showCompany`). */
  company?: string;
  consent: boolean;
  /** Honeypot: must stay empty; bots fill it. */
  website: string;
  /** Epoch milliseconds when the form was shown: the API's public-form guard (`startedAt`) rejects submissions faster than 3 seconds. */
  startedAt: number;
  /** Token of the human-verification widget, when the form shows one. */
  turnstileToken?: string;
}

export interface ContactFormLabels {
  name: string;
  mobile: string;
  email: string;
  company?: string;
  service: string;
  servicePlaceholder: string;
  message: string;
  consent: React.ReactNode;
  /** Short plain-text name of the consent box, used in the error summary (the label itself holds a link). */
  consentName?: string;
  submit: string;
  required: string;
  invalidMobile: string;
  invalidEmail: string;
  summaryTitle: string;
  success: string;
  failure: string;
  /** Asks the visitor to finish the human-verification widget (default: `required`). */
  verify?: string;
  /** Shown when the message is shorter than `messageMinLength`. */
  shortMessage?: string;
  /** Shown when a text field exceeds its maximum length (default: `required`). */
  tooLong?: string;
  /** Example values shown in the empty fields. */
  placeholders?: { name?: string; company?: string; mobile?: string; email?: string; message?: string };
}

export interface LeadFormServerState {
  status?: 'idle' | 'sent' | 'failed';
  values?: Partial<Pick<ContactFormValues, 'name' | 'mobile' | 'email' | 'company' | 'service' | 'message' | 'consent'>>;
  errors?: Partial<Record<'name' | 'company' | 'mobile' | 'email' | 'service' | 'message' | 'consent' | 'challenge', string>>;
  failureMessage?: string | null;
  startedAt?: number;
}

export interface LeadFormProps {
  /** Prefix of the field ids, so two forms can share a page. */
  idPrefix: string;
  labels: ContactFormLabels;
  services: { value: string; label: string }[];
  /** Service preselected when the form opens; ignored if it is not in `services`. */
  defaultService?: string;
  /** Refuse to send without a service (ignored when there are none to choose). */
  serviceRequired?: boolean;
  messageRequired?: boolean;
  /** Shortest message the backend accepts, checked before sending (with `labels.shortMessage`). */
  messageMinLength?: number;
  /** Maximum field lengths matching the backend schemas (defaults: name 100, company 150, message 3000). */
  nameMaxLength?: number;
  companyMaxLength?: number;
  messageMaxLength?: number;
  showCompany?: boolean;
  /** The contact page order (Figma 524:3772): name beside company, mobile beside email. */
  paired?: boolean;
  onSubmit: (values: ContactFormValues) => Promise<void | FormSubmitOutcome>;
  /** Native form action (e.g. from React `useActionState`) for progressive enhancement without JavaScript. */
  action?: (formData: FormData) => void;
  /** Landing path submitted as a hidden input for no-JS submissions. */
  landingPath?: string;
  /** Extra hidden inputs submitted with the native form action (e.g. locale). */
  hiddenFields?: Record<string, string>;
  /** Server-rendered state returned by `action` (re-renders typed values, errors, or success without JS). */
  serverState?: LeadFormServerState;
  /** Give up on `onSubmit` after this many milliseconds (default 30 000) and show the failure message. */
  submitTimeoutMs?: number;
  challenge?: ChallengeSlot;
}

type ErrorField = 'name' | 'company' | 'mobile' | 'email' | 'service' | 'message' | 'consent' | 'challenge';
type Errors = Partial<Record<ErrorField, string>>;
const KNOWN_FIELDS = new Set<string>(['name', 'company', 'mobile', 'email', 'service', 'message', 'consent', 'challenge']);

/**
 * The fields shared by the contact form and the quote popup: name, Saudi mobile, email, optional company, service, message and
 * consent, with an error summary that takes focus, announced success or failure, a honeypot and the time spent.
 */
export function LeadForm({ idPrefix, labels, services, defaultService, serviceRequired = false, messageRequired = true, messageMinLength = 0, nameMaxLength = FORM_LIMITS.nameMax, companyMaxLength = FORM_LIMITS.companyMax, messageMaxLength = FORM_LIMITS.messageMax, showCompany = false, paired = false, onSubmit, action, landingPath, hiddenFields, serverState, submitTimeoutMs = 30_000, challenge }: LeadFormProps) {
  const [initialStartedAt] = React.useState(() => serverState?.startedAt || Date.now());
  const startedAt = React.useRef(initialStartedAt);
  const [values, setValues] = React.useState({
    name: serverState?.values?.name ?? '',
    mobile: serverState?.values?.mobile ?? '',
    email: serverState?.values?.email ?? '',
    company: serverState?.values?.company ?? '',
    service: serverState?.values?.service ?? (services.some((o) => o.value === defaultService) ? (defaultService as string) : ''),
    message: serverState?.values?.message ?? '',
    consent: serverState?.values?.consent ?? false,
    website: '',
  });
  const [errors, setErrors] = React.useState<Errors>(serverState?.errors ?? {});
  const [attempt, setAttempt] = React.useState(0);
  const [status, setStatus] = React.useState<'idle' | 'submitting' | 'sent' | 'failed'>(serverState?.status ?? 'idle');
  const [failureMessage, setFailureMessage] = React.useState<string | null>(serverState?.failureMessage ?? null);
  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => setValues((v) => ({ ...v, [key]: value }));
  const check = useChallenge(challenge);
  const needsService = serviceRequired && services.length > 0;
  const id = (field: string) => `${idPrefix}-${field}`;

  const validate = (): Errors => {
    const next: Errors = {};
    const trimmedName = values.name.trim();
    if (!trimmedName) next.name = labels.required;
    else if (trimmedName.length > nameMaxLength) next.name = labels.tooLong ?? labels.required;
    if (showCompany && values.company.trim().length > companyMaxLength) next.company = labels.tooLong ?? labels.required;
    if (!values.mobile.trim()) next.mobile = labels.required;
    else if (!isSaudiMobile(values.mobile)) next.mobile = labels.invalidMobile;
    if (!values.email.trim()) next.email = labels.required;
    else if (!isEmail(values.email)) next.email = labels.invalidEmail;
    if (needsService && !values.service) next.service = labels.required;
    const trimmedMessage = values.message.trim();
    if (messageRequired && !trimmedMessage) next.message = labels.required;
    else if (messageRequired && trimmedMessage.length < messageMinLength) next.message = labels.shortMessage ?? labels.required;
    else if (trimmedMessage.length > messageMaxLength) next.message = labels.tooLong ?? labels.required;
    if (!values.consent) next.consent = labels.required;
    if (check.missing) next.challenge = labels.verify ?? labels.required;
    return next;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFailureMessage(null);
    if (Object.keys(found).length > 0) {
      setAttempt((n) => n + 1);
      return;
    }
    setStatus('submitting');
    try {
      const outcome = await withTimeout(onSubmit({ ...values, ...check.values, name: values.name.trim(), email: values.email.trim(), company: values.company.trim(), message: values.message.trim(), startedAt: startedAt.current }), submitTimeoutMs);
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

  const summaryItems = (Object.entries(errors) as Array<[keyof Errors, string]>).map(([field, message]) => {
    // Name the field in the summary ("Full name: This field is required"), otherwise several identical messages are
    // indistinguishable for a screen-reader user who hears only the summary.
    const names = labels as unknown as Record<string, unknown>;
    const fieldLabel = names[`${field}Name`] ?? names[field];
    return { id: id(field), message: typeof fieldLabel === 'string' && fieldLabel ? `${fieldLabel}: ${message}` : message };
  });

  const nameField = (
    <Field id={id('name')} label={labels.name} required announce={false} error={errors.name}>
      <TextInput name="name" autoComplete="name" placeholder={labels.placeholders?.name} value={values.name} onChange={(e) => set('name', e.target.value)} />
    </Field>
  );
  const mobileField = (
    <Field id={id('mobile')} label={labels.mobile} required announce={false} error={errors.mobile}>
      <TextInput name="mobile" type="tel" autoComplete="tel" dir="ltr" className="[[dir=rtl]_&]:text-end" placeholder={labels.placeholders?.mobile} value={values.mobile} onChange={(e) => set('mobile', e.target.value)} />
    </Field>
  );
  const emailField = (
    <Field id={id('email')} label={labels.email} required announce={false} error={errors.email}>
      <TextInput name="email" type="email" autoComplete="email" dir="ltr" className="[[dir=rtl]_&]:text-end" placeholder={labels.placeholders?.email} value={values.email} onChange={(e) => set('email', e.target.value)} />
    </Field>
  );
  const companyField =
    showCompany && labels.company ? (
      <Field id={id('company')} label={labels.company} announce={false} error={errors.company}>
        <TextInput name="company" autoComplete="organization" placeholder={labels.placeholders?.company} value={values.company} onChange={(e) => set('company', e.target.value)} />
      </Field>
    ) : null;

  if (status === 'sent') {
    return (
      <p role="status" tabIndex={-1} ref={(el) => el?.focus()} className="rounded-cta bg-emerald-50 p-6 text-body-lg font-bold text-text-link outline-none">
        {labels.success}
      </p>
    );
  }

  return (
    <form action={action} method="post" onSubmit={submit} noValidate className="flex flex-col gap-6">
      <FormErrorSummary title={labels.summaryTitle} errors={summaryItems} focusKey={attempt} />
      {paired ? (
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-x-5">
          {nameField}
          {companyField}
          {mobileField}
          {emailField}
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            {nameField}
            {mobileField}
          </div>
          {emailField}
          {companyField}
        </>
      )}
      <Field id={id('service')} label={labels.service} required={needsService} announce={false} error={errors.service}>
        <Select name="service" value={values.service} onChange={(e) => set('service', e.target.value)}>
          <option value="">{labels.servicePlaceholder}</option>
          {services.map((service) => (
            <option key={service.value} value={service.value}>
              {service.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field id={id('message')} label={labels.message} required={messageRequired} announce={false} error={errors.message}>
        <Textarea name="message" placeholder={labels.placeholders?.message} value={values.message} onChange={(e) => set('message', e.target.value)} />
      </Field>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" data-form-type="other" aria-hidden="true" value={values.website} onChange={(e) => set('website', e.target.value)} className="absolute h-0 w-0 overflow-hidden opacity-0" />
      <input type="hidden" name="startedAt" value={String(initialStartedAt)} suppressHydrationWarning />
      {landingPath ? <input type="hidden" name="landingPath" value={landingPath} /> : null}
      {hiddenFields ? Object.entries(hiddenFields).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />) : null}
      <Checkbox id={id('consent')} name="consent" value="true" label={labels.consent} checked={values.consent} error={errors.consent} onChange={(e) => set('consent', e.target.checked)} />
      {check.node ? (
        <div id={id('challenge')} tabIndex={-1} className="flex flex-col gap-2">
          {check.node}
          {errors.challenge ? <p className="text-body-sm text-status-error">{errors.challenge}</p> : null}
        </div>
      ) : null}
      {status === 'failed' ? (
        <p role="alert" className="text-body-sm text-status-error">
          {failureMessage ?? labels.failure}
        </p>
      ) : null}
      <Button type="submit" loading={status === 'submitting'} className="self-start">
        {labels.submit}
      </Button>
    </form>
  );
}
