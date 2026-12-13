import * as React from 'react';
import { cn } from '../../lib/cn';
import { safeHref } from '../../lib/safe-href';
import { formatDate, formatNumber } from '../../lib/format';
import type { LegalDocument as LegalDocumentData } from '../../types';
import { Pattern } from '../../layout/Pattern';
import { TableOfContents } from '../TableOfContents';

export interface LegalDocumentLabels {
  /** Table of contents card: title and landmark name. */
  tocTitle: string;
  tocLabel: string;
  /** Text before the date in the updated pill, for example "Last updated". */
  updated: string;
  /** Heading of the summary box, for example "Summary". */
  summary: string;
  /** Dark help card. */
  helpTitle: string;
  helpBody: string;
  /** Optional button of the help card, for example a link to the contact page. */
  helpAction?: { label: string; href: string };
  download: string;
  /** Follows the date, for example "In force from publication". */
  effective?: string;
}

export interface LegalDocumentProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  document: LegalDocumentData;
  labels: LegalDocumentLabels;
  locale?: 'ar' | 'en';
}

/**
 * Legal document layout (Figma privacy page 525:3854): a sidebar with the table of contents and a dark "have a question" card with a
 * download button, and a white 30 px-radius document card with an updated pill, an ice summary box with dot bullets, and numbered sections.
 * `section.html` is rendered as-is: it must be sanitised before it reaches this component (the API stores sanitised HTML).
 *
 * @figma 525:3854, 525:4136
 */
export const LegalDocument = React.forwardRef<HTMLElement, LegalDocumentProps>(({ document: doc, labels, locale = 'ar', className, ...props }, ref) => {
  // Section ids come from content: prefix them so they cannot collide with page ids such as "main".
  const items = React.useMemo(() => doc.sections.map((s, i) => ({ id: `legal-${s.id}`, label: s.title, index: i + 1 })), [doc.sections]);
  // A date the admin typed by hand may not parse: then the line is left out instead of crashing the page (QA round 2).
  const parsed = doc.updatedAt ? new Date(doc.updatedAt) : undefined;
  const date = parsed && !Number.isNaN(parsed.getTime()) ? formatDate(parsed, locale, { day: 'numeric', month: 'long', year: 'numeric' }) : undefined;
  return (
    <section ref={ref} className={cn('grid gap-6 lg:grid-cols-[1fr_22.75rem] lg:items-start', className)} {...props}>
      {/* Figma 525:3936: the document at the start of the line, the contents and the help card beside it. */}
      <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-8 lg:order-2">
        <TableOfContents title={labels.tocTitle} label={labels.tocLabel} locale={locale} items={items} dividers={false} />
        <aside className="relative isolate flex flex-col gap-1.5 overflow-hidden rounded-cta bg-bg-inverse p-6 text-text-inverse">
          <Pattern name="logo-stair" offset={[-600, -300]} className="-z-10" />
          <h2 className="text-h5 font-bold">
            {/* Figma draws no separate link: the heading carries the one the admin saved. */}
            {labels.helpAction && safeHref(labels.helpAction.href) ? (
              <a href={safeHref(labels.helpAction.href)} className="hover:underline">
                {labels.helpTitle}
              </a>
            ) : (
              labels.helpTitle
            )}
          </h2>
          <p className="text-body-sm text-text-inverse-muted">{labels.helpBody}</p>
          {safeHref(doc.downloadHref) ? (
            <a href={safeHref(doc.downloadHref)} className="mt-4 inline-flex h-9 items-center justify-center gap-2 rounded-full border border-solid border-border-inverse-strong px-4 text-body-sm font-bold hover:bg-bg-inverse-raised">
              {labels.download}
            </a>
          ) : null}
        </aside>
      </div>
      <article className="flex min-w-0 flex-col gap-8 rounded-section border border-solid border-border-subtle bg-bg-surface p-6 sm:p-13.75 lg:order-1">
        {date || labels.effective ? (
          <p className="-mb-1 flex min-h-10 flex-wrap items-center gap-x-1 rounded-card bg-emerald-50 px-4 py-1.5 text-body-sm font-bold text-text-accent">
            {date ? (
              <>
                {labels.updated}: <time dateTime={doc.updatedAt}>{date}</time>
              </>
            ) : null}
            {labels.effective ? <span>{date ? ' · ' : ''}{labels.effective}</span> : null}
          </p>
        ) : null}
        {doc.summary.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-card bg-bg-surface-ice p-6">
            <h2 className="text-body-lg font-bold text-text-heading">{labels.summary}</h2>
            <ul className="flex flex-col gap-2.5">
              {doc.summary.map((item) => (
                <li key={item} className="relative ps-4 text-body-sm text-text-body before:absolute before:start-0 before:top-1.5 before:size-2 before:rounded-full before:bg-emerald-600">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {doc.sections.map((section, index) => (
          <section key={section.id} aria-labelledby={`legal-${section.id}-title`} className={cn('flex flex-col gap-3', index > 0 && 'border-t border-solid border-border-subtle pt-8')}>
            <h2 id={`legal-${section.id}`} className="text-h4 font-bold text-text-heading">
              <span id={`legal-${section.id}-title`}>
                {formatNumber(index + 1, locale)}. {section.title}
              </span>
            </h2>
            <div className="ds-prose [&>p:first-child]:text-body-md! [&_ul]:gap-2" dangerouslySetInnerHTML={{ __html: section.html }} />
          </section>
        ))}
      </article>
    </section>
  );
});
LegalDocument.displayName = 'LegalDocument';
