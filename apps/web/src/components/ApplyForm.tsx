'use client';

import { useActionState, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ApplicationFormLayout, type ApplicationFormServerState } from '@repo/design-system/sections';
import { submitApplicationAction } from '@/src/actions/apply';
import type { ApplyActionState, ApplyResult } from '@/src/actions/apply-core';
import { track } from '@/src/lib/analytics';
import { ConsentText } from './ConsentText';
import { useHumanCheck } from './HumanCheck';
import type { Labels, Lang } from '@/src/lib/i18n/dictionaries';

type Values = Parameters<React.ComponentProps<typeof ApplicationFormLayout>['onSubmit']>[0];

interface Props {
    lang: Lang;
    slug: string;
    department: string;
    labels: Labels['careers'];
    formLabels: Labels['contactForm'];
    aside?: React.ReactNode;
}

const INITIAL_STATE: ApplyActionState = { ok: false };
const UPLOAD_TIMEOUT_MS = 30_000;

function toServerState(state: ApplyActionState, labels: Labels['careers'], formLabels: Labels['contactForm']): ApplicationFormServerState | undefined {
    if (!state.submitted) return undefined;
    if (state.ok) return { status: 'sent' };
    const errors: NonNullable<ApplicationFormServerState['errors']> = { ...(state.fieldErrors ?? {}) };
    if (!errors.cv) {
        if (state.fileError === 'tooLarge') errors.cv = labels.tooLarge;
        else if (state.fileError === 'wrongType') errors.cv = labels.wrongType;
        else if (state.fileError === 'missing') errors.cv = formLabels.required;
    }
    const hasFieldErrors = Object.keys(errors).length > 0;
    const failureMessage =
        state.error === 'rateLimited'
            ? formLabels.rateLimited
            : state.error === 'closed'
              ? labels.closedTitle
              : state.error === 'humanCheck'
                ? formLabels.humanCheckNoJs
                : !hasFieldErrors
                  ? formLabels.failure
                  : null;
    return {
        status: hasFieldErrors ? 'idle' : 'failed',
        values: state.values,
        errors,
        failureMessage,
        startedAt: state.startedAt,
    };
}

/** POST the multipart form by XHR to `/api/apply-upload` (research R4: the only reason is upload progress events). */
export function upload(url: string, body: FormData, onProgress: (percent: number) => void): Promise<{ status: number; body: ApplyResult | null }> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        xhr.timeout = UPLOAD_TIMEOUT_MS;
        xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
        xhr.onload = () => {
            let parsed: ApplyResult | null = null;
            try {
                parsed = JSON.parse(xhr.responseText) as ApplyResult;
            } catch {
                parsed = null;
            }
            resolve({ status: xhr.status, body: parsed });
        };
        xhr.onerror = () => reject(new Error('network'));
        xhr.ontimeout = () => reject(new Error('timeout'));
        xhr.send(body);
    });
}

/** Binds the design-system application form to the upload route and fires `job_applied` on success. */
export function ApplyForm({ lang, slug, department, labels, formLabels, aside }: Props) {
    const pathname = usePathname();
    const challenge = useHumanCheck();
    const [actionState, formAction] = useActionState(submitApplicationAction, INITIAL_STATE, pathname);
    const [uploadProgress, setUploadProgress] = useState<number | undefined>(undefined);
    const onSubmit = async (v: Values) => {
        const body = new FormData();
        body.set('fullName', v.name);
        body.set('email', v.email);
        body.set('mobile', v.mobile);
        body.set('linkedinUrl', v.linkedinUrl);
        body.set('motivation', v.coverLetter);
        body.set('consent', String(v.consent));
        body.set('website', v.website);
        body.set('startedAt', String(v.startedAt));
        if (v.turnstileToken) body.set('turnstileToken', v.turnstileToken);
        body.set('resume', v.cv);
        setUploadProgress(0);
        let status: number;
        let resBody: ApplyResult | null;
        try {
            const response = await upload(`/api/apply-upload?slug=${encodeURIComponent(slug)}&lang=${lang}`, body, setUploadProgress);
            status = response.status;
            resBody = response.body;
        } finally {
            setUploadProgress(undefined);
        }
        if (status !== 201) {
            if (resBody?.fieldErrors && Object.keys(resBody.fieldErrors).length > 0) {
                return { fieldErrors: resBody.fieldErrors };
            }
            if (resBody?.fileError === 'tooLarge') return { fieldErrors: { cv: labels.tooLarge } };
            if (resBody?.fileError === 'wrongType') return { fieldErrors: { cv: labels.wrongType } };
            if (resBody?.fileError === 'missing') return { fieldErrors: { cv: formLabels.required } };
            if (resBody?.error === 'rateLimited') return { message: formLabels.rateLimited };
            if (resBody?.error === 'closed') return { message: labels.closedTitle };
            if (resBody?.error === 'humanCheck') return { message: formLabels.verify };
            return { message: formLabels.failure };
        }
        track('job_applied', { department, lang });
    };

    return (
        <ApplicationFormLayout
            id="apply"
            locale={lang}
            uploadProgress={uploadProgress}
            title={labels.applyTitle}
            eyebrow={labels.applyEyebrow}
            intro={labels.applyIntro}
            aside={aside}
            onSubmit={onSubmit}
            action={formAction}
            hiddenFields={{ lang, slug }}
            serverState={toServerState(actionState, labels, formLabels)}
            challenge={challenge}
            uploadMessages={{
                prompt: labels.promptUpload,
                promptAction: labels.promptAction,
                hint: labels.hint,
                uploaded: (file) => `${Math.max(1, Math.round(file.size / 1024))} KB · ${labels.uploaded}`,
                remove: labels.remove,
                tooLarge: () => labels.tooLarge,
                wrongType: () => labels.wrongType,
            }}
            labels={{
                name: formLabels.name,
                mobile: formLabels.mobile,
                email: formLabels.email,
                coverLetter: labels.coverLetter,
                cv: labels.cv,
                consentName: formLabels.consentName,
                consent: <ConsentText lang={lang} labels={formLabels} />,
                submit: labels.submit,
                linkedin: labels.linkedin,
                invalidLinkedin: labels.invalidLinkedin,
                placeholders: { name: labels.namePlaceholder, mobile: '05X XXX XXXX', email: 'name@example.com', linkedin: 'linkedin.com/in/…', coverLetter: labels.coverPlaceholder },
                required: formLabels.required,
                invalidMobile: formLabels.invalidMobile,
                invalidEmail: formLabels.invalidEmail,
                summaryTitle: formLabels.summaryTitle,
                success: labels.success,
                failure: formLabels.failure,
                verify: formLabels.verify,
                tooLong: formLabels.tooLong,
                uploading: labels.uploading,
            }}
        />
    );
}
