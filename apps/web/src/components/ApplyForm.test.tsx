import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getLabels } from '@/src/lib/i18n/dictionaries';

let progressState: number | undefined;
const progressHistory: Array<number | undefined> = [];
let capturedProps: Record<string, unknown> | null = null;

vi.mock('react', async () => {
    const actual = await vi.importActual<typeof import('react')>('react');
    return {
        ...actual,
        useActionState: (_action: unknown, initial: unknown) => [initial, vi.fn()],
        useState: (initial: unknown) => {
            const set = (next: unknown) => {
                progressState = typeof next === 'function' ? (next as (prev: number | undefined) => number | undefined)(progressState) : (next as number | undefined);
                progressHistory.push(progressState);
            };
            return [progressState ?? initial, set];
        },
    };
});

vi.mock('next/navigation', () => ({ usePathname: () => '/en/careers/senior-auditor' }));
vi.mock('@/src/actions/apply', () => ({ submitApplicationAction: vi.fn() }));
vi.mock('@/src/lib/analytics', () => ({ track: vi.fn() }));
vi.mock('./HumanCheck', () => ({ useHumanCheck: () => undefined }));
vi.mock('@repo/design-system/sections', () => ({
    ApplicationFormLayout: (props: Record<string, unknown>) => {
        capturedProps = props;
        return <div data-testid="apply-layout" data-progress={props.uploadProgress === undefined ? '' : String(props.uploadProgress)} />;
    },
}));

class FakeXHR {
    static instances: FakeXHR[] = [];
    method = '';
    url = '';
    timeout = 0;
    status = 201;
    responseText = '{}';
    upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    ontimeout: (() => void) | null = null;
    sentBody: FormData | null = null;

    constructor() {
        FakeXHR.instances.push(this);
    }
    open(method: string, url: string) {
        this.method = method;
        this.url = url;
    }
    send(body: FormData) {
        this.sentBody = body;
    }
}

import { ApplyForm, upload } from './ApplyForm';

const sampleValues = {
    name: 'Sara',
    mobile: '0555346560',
    email: 'sara@example.com',
    linkedinUrl: '',
    coverLetter: 'Hello',
    cv: new File(['pdf'], 'cv.pdf', { type: 'application/pdf' }),
    consent: true,
    website: '',
    startedAt: 1000,
};

describe('ApplyForm upload progress', () => {
    const originalXHR = globalThis.XMLHttpRequest;

    beforeEach(() => {
        FakeXHR.instances = [];
        progressState = undefined;
        progressHistory.length = 0;
        capturedProps = null;
        globalThis.XMLHttpRequest = FakeXHR as unknown as typeof XMLHttpRequest;
    });

    afterEach(() => {
        globalThis.XMLHttpRequest = originalXHR;
    });

    it('upload() reports XHR progress percentages and rejects on error or timeout', async () => {
        const seen: number[] = [];
        const pending = upload('/api/apply-upload', new FormData(), (pct) => seen.push(pct));
        const xhr = FakeXHR.instances[0]!;
        expect(xhr.timeout).toBeGreaterThan(0);
        xhr.upload.onprogress?.({ lengthComputable: true, loaded: 30, total: 100 });
        xhr.upload.onprogress?.({ lengthComputable: false, loaded: 50, total: 0 });
        xhr.upload.onprogress?.({ lengthComputable: true, loaded: 75, total: 100 });
        xhr.status = 201;
        xhr.responseText = JSON.stringify({ ok: true });
        xhr.onload?.();
        await expect(pending).resolves.toEqual({ status: 201, body: { ok: true } });
        expect(seen).toEqual([30, 75]);

        const errPending = upload('/api/apply-upload', new FormData(), vi.fn());
        FakeXHR.instances[1]!.onerror?.();
        await expect(errPending).rejects.toThrow('network');

        const timeoutPending = upload('/api/apply-upload', new FormData(), vi.fn());
        FakeXHR.instances[2]!.ontimeout?.();
        await expect(timeoutPending).rejects.toThrow('timeout');
    });

    it('passes uploadProgress, locale and uploading label to ApplicationFormLayout and clears progress on success', async () => {
        const labels = getLabels('en');
        renderToStaticMarkup(<ApplyForm lang="en" slug="senior-auditor" department="Audit" labels={labels.careers} formLabels={labels.contactForm} />);

        expect(capturedProps?.locale).toBe('en');
        expect(capturedProps?.uploadProgress).toBeUndefined();
        expect((capturedProps?.labels as Record<string, unknown>)?.uploading).toBe(labels.careers.uploading);

        const onSubmit = capturedProps?.onSubmit as (v: typeof sampleValues) => Promise<unknown>;
        const submitting = onSubmit(sampleValues);
        const xhr = FakeXHR.instances[0]!;
        xhr.upload.onprogress?.({ lengthComputable: true, loaded: 60, total: 100 });

        // Re-render while mid-upload to confirm the state value flows to ApplicationFormLayout.
        const midHtml = renderToStaticMarkup(<ApplyForm lang="en" slug="senior-auditor" department="Audit" labels={labels.careers} formLabels={labels.contactForm} />);
        expect(capturedProps?.uploadProgress).toBe(60);
        expect(midHtml).toContain('data-progress="60"');

        xhr.status = 201;
        xhr.responseText = JSON.stringify({ ok: true });
        xhr.onload?.();
        await submitting;

        expect(progressHistory).toEqual([0, 60, undefined]);
        expect(progressState).toBeUndefined();
    });

    it('clears uploadProgress on HTTP error, network error and timeout', async () => {
        const labels = getLabels('ar');
        renderToStaticMarkup(<ApplyForm lang="ar" slug="auditor" department="Audit" labels={labels.careers} formLabels={labels.contactForm} />);
        const onSubmit = capturedProps?.onSubmit as (v: typeof sampleValues) => Promise<unknown>;

        // HTTP 422 error
        const badReq = onSubmit(sampleValues);
        const xhr1 = FakeXHR.instances[0]!;
        xhr1.upload.onprogress?.({ lengthComputable: true, loaded: 40, total: 100 });
        xhr1.status = 422;
        xhr1.responseText = JSON.stringify({ fileError: 'tooLarge' });
        xhr1.onload?.();
        await expect(badReq).resolves.toEqual({ fieldErrors: { cv: labels.careers.tooLarge } });
        expect(progressState).toBeUndefined();

        // Network error
        const netErr = onSubmit(sampleValues);
        const xhr2 = FakeXHR.instances[1]!;
        xhr2.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 });
        xhr2.onerror?.();
        await expect(netErr).rejects.toThrow('network');
        expect(progressState).toBeUndefined();

        // Timeout
        const timedOut = onSubmit(sampleValues);
        const xhr3 = FakeXHR.instances[2]!;
        xhr3.upload.onprogress?.({ lengthComputable: true, loaded: 80, total: 100 });
        xhr3.ontimeout?.();
        await expect(timedOut).rejects.toThrow('timeout');
        expect(progressState).toBeUndefined();
    });
});
