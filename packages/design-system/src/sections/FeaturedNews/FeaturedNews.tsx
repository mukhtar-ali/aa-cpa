import * as React from 'react';
import { cn } from '../../lib/cn';
import { formatDate } from '../../lib/format';
import { textLangProps } from '../../lib/text-lang';
import type { ArticleSummary } from '../../types';
import { ArticleCardCompact } from '../ArticleCardCompact';

export interface FeaturedNewsProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  featured: ArticleSummary;
  /** Latest articles listed in the dark panel. */
  latest: ArticleSummary[];
  latestTitle: string;
  /** Line under the featured title, for example the date and reading time. Default: the date. */
  featuredMeta?: string;
  locale?: 'ar' | 'en';
}

/**
 * Blog opener (Figma 487:36237): one block 500 px high with 32 px corners. The featured photo fills it, with a white card carrying
 * the category, title and date over its foot, and a dark panel at the inline end lists the latest articles.
 *
 * @figma 487:36237, 494:37066, 501:1155
 */
export const FeaturedNews = React.forwardRef<HTMLElement, FeaturedNewsProps>(({ featured, latest, latestTitle, featuredMeta, locale = 'ar', className, ...props }, ref) => (
  <section ref={ref} className={cn('grid overflow-hidden rounded-card-lg bg-bg-feature lg:h-125', latest.length > 0 && 'lg:grid-cols-[24.3125rem_1fr]', className)} {...props}>
    <article className="group relative flex flex-col bg-bg-surface has-[a:focus-visible]:outline-3 has-[a:focus-visible]:-outline-offset-4 has-[a:focus-visible]:outline-solid has-[a:focus-visible]:outline-ring-focus lg:min-h-0 lg:justify-end lg:bg-transparent">
      {featured.image ? (
        <img loading="lazy" decoding="async" src={featured.image.src} alt={featured.image.decorative ? '' : featured.image.alt} width={featured.image.width} height={featured.image.height} className="aspect-[752/500] w-full object-cover lg:absolute lg:inset-0 lg:h-full" />
      ) : (
        <div aria-hidden="true" className="aspect-[752/500] w-full bg-pine-200 lg:absolute lg:inset-0 lg:h-full" />
      )}
      {/* Figma: a white card over the foot of the photo, at its inline start. Below `lg` it sits under the photo. */}
      <div className="relative flex w-full flex-col items-start bg-bg-surface p-6 lg:ms-5.5 lg:mb-5.5 lg:w-107.25 lg:max-w-[calc(100%-2.75rem)] lg:rounded-perk">
        <p className="text-body-sm font-bold text-text-accent">{featured.category}</p>
        <h2 className="mt-2 text-h5 font-bold text-text-heading">
          <a href={featured.href} className="after:absolute after:inset-0" {...textLangProps(featured.textLang)}>
            {featured.title}
          </a>
        </h2>
        <time dateTime={featured.date} className="mt-5 text-body-sm text-text-muted">
          {featuredMeta ?? formatDate(featured.date, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
        </time>
      </div>
    </article>
    {latest.length > 0 ? (
      <aside className="flex min-h-0 flex-col gap-4.5 bg-bg-feature py-5.5 ps-10 pe-5.75 text-text-inverse lg:order-first">
        <h2 className="text-body-sm font-bold text-text-inverse-muted">{latestTitle}</h2>
        <div className="flex flex-col gap-4.25">
          {latest.map((article, index) => (
            <ArticleCardCompact key={article.id} article={article} divider={index < latest.length - 1} locale={locale} />
          ))}
        </div>
      </aside>
    ) : null}
  </section>
));
FeaturedNews.displayName = 'FeaturedNews';
