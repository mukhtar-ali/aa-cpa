import type { Labels, Lang } from '@/src/lib/i18n/dictionaries';

/** Shared PDPL consent label linking to the privacy policy in the same tab. */
export function ConsentText({ lang, labels }: { lang: Lang; labels: Pick<Labels['contactForm'], 'consentPrefix' | 'consentLink'> }) {
    return (
        <>
            {labels.consentPrefix}{' '}
            <a href={`/${lang}/privacy`} className="underline">
                {labels.consentLink}
            </a>
        </>
    );
}
