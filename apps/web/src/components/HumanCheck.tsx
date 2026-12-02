'use client';

import * as React from 'react';
import type { ChallengeSlot } from '@repo/design-system/types';
import { getLabels, type Lang } from '@/src/lib/i18n/dictionaries';

interface Turnstile {
    render(element: HTMLElement, options: Record<string, unknown>): string;
    remove(widgetId: string): void;
}

declare global {
    interface Window {
        turnstile?: Turnstile;
    }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<Turnstile> | undefined;

/** Loads Cloudflare's script once; a failed load is retried the next time a form asks. Allowed by the CSP (`strict-dynamic`). */
function loadTurnstile(): Promise<Turnstile> {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    loading ??= new Promise<Turnstile>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = SCRIPT_URL;
        script.async = true;
        script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
        script.onerror = () => reject(new Error('turnstile blocked'));
        document.head.appendChild(script);
    }).catch((error) => {
        loading = undefined;
        throw error;
    });
    return loading;
}

function TurnstileWidget({ siteKey, lang, onToken }: { siteKey: string; lang: Lang; onToken: (token: string) => void }) {
    const ref = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => {
        let widget: string | undefined;
        let gone = false;
        loadTurnstile()
            .then((turnstile) => {
                if (gone || !ref.current) return;
                widget = turnstile.render(ref.current, {
                    sitekey: siteKey,
                    language: lang,
                    callback: onToken,
                    'expired-callback': () => onToken(''),
                    'error-callback': () => onToken(''),
                });
            })
            .catch((error) => console.error('[human-check]', error));
        return () => {
            gone = true;
            if (widget) window.turnstile?.remove(widget);
            // The token goes with its widget: a form that shows a new one must not send the old, already used token.
            onToken('');
        };
    }, [siteKey, lang, onToken]);
    const noJsMessage = getLabels(lang).contactForm.humanCheckNoJs;
    return (
        <div ref={ref} className="min-h-16" data-testid="human-check">
            <noscript>
                <p role="alert" className="text-body-sm text-status-error">
                    {noJsMessage}
                </p>
            </noscript>
        </div>
    );
}

const HumanCheckContext = React.createContext<ChallengeSlot | undefined>(undefined);

/** Gives every form the human check set up in the admin; `siteKey` is absent while the check is off. */
export function HumanCheckProvider({ siteKey, lang, children }: { siteKey?: string; lang: Lang; children: React.ReactNode }) {
    const challenge = React.useMemo<ChallengeSlot | undefined>(
        () =>
            siteKey
                ? ({ onToken, attempt }) => <TurnstileWidget key={attempt} siteKey={siteKey} lang={lang} onToken={onToken} />
                : undefined,
        [siteKey, lang],
    );
    return <HumanCheckContext.Provider value={challenge}>{children}</HumanCheckContext.Provider>;
}

/** The widget a form shows above its submit button, or nothing. */
export const useHumanCheck = () => React.useContext(HumanCheckContext);
