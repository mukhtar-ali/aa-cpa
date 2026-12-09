import * as React from 'react';
import { cn } from '../../lib/cn';
import { Chip } from '../../primitives/Chip';
import type { SanitizedHtml } from '../../types';

export interface ArticleBodyProps extends React.HTMLAttributes<HTMLElement> {
  /** Root element (`article` by default; `div` when embedded inside a non-article detail page). */
  as?: 'article' | 'div';
  /** `article` uses editorial lead/heading sizing and bold list items; `compact` fits structured detail blocks (e.g. job descriptions). */
  variant?: 'article' | 'compact';
  /** Sanitised HTML rendered directly inside the `.ds-prose` container (alternative to `children`). */
  html?: SanitizedHtml;
  /** Tags shown under the text as chips. */
  tags?: string[];
  /** Accessible name of the tag list, for example "Tags". */
  tagsLabel?: string;
}

/**
 * Article body (Figma 506:2706 article card): wraps prose content in `.ds-prose` (intro paragraph, numbered H2 at the H3 size, paragraphs,
 * lists with emerald dots, `<blockquote>` as the dark pull-quote card with `<cite>`, `<figure>` with `<figcaption>`) and a row of tag chips.
 * Pass sanitised HTML/React content as children; headings that are linked from the table of contents need an `id`.
 *
 * @figma 506:2706, 509:3025
 */
export const ArticleBody = React.forwardRef<HTMLElement, ArticleBodyProps>(
  ({ as: Tag = 'article', variant = 'article', html, tags, tagsLabel, className, children, ...props }, ref) => {
    const proseClass =
      variant === 'compact'
        ? 'ds-prose [&>p:first-child]:text-body-md! [&>h2]:mt-0! [&>h2]:text-h4! [&_li]:font-normal [&_ul]:gap-2.5'
        : 'ds-prose [&_ul>li]:font-bold';
    return (
      <Tag ref={ref as React.Ref<HTMLDivElement>} className={cn('flex flex-col gap-10', className)} {...props}>
        {html !== undefined ? (
          <div className={proseClass} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <div className={proseClass}>{children}</div>
        )}
        {tags && tags.length > 0 ? (
          <ul aria-label={tagsLabel} className="flex flex-wrap gap-3">
            {tags.map((tag, tagIndex) => (
              <li key={`${tag}-${tagIndex}`}>
                <Chip>{tag}</Chip>
              </li>
            ))}
          </ul>
        ) : null}
      </Tag>
    );
  },
);
ArticleBody.displayName = 'ArticleBody';
