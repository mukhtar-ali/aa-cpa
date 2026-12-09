import * as React from 'react';
import { cn } from '../../lib/cn';
import { Container } from '../../layout/Container';
import { Pattern } from '../../layout/Pattern';
import { Avatar } from '../../primitives/Avatar';
import type { ImageRef, Stat } from '../../types';
import { SectionHeading } from '../SectionHeading';
import { formatStat, statDirection } from '../StatsStrip/StatsStrip';

export interface TeamSectionProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  eyebrow?: string;
  title: string;
  /** Second title line in the accent gradient. */
  accent?: string;
  body: string;
  image?: ImageRef;
  /** One colleague's words, on a white card over the bottom of the large photo. */
  quote?: { text: string; name: string; role?: string; avatar?: ImageRef };
  stats?: Stat[];
  /** Small photos in a row under the block. */
  photos?: ImageRef[];
  locale?: 'ar' | 'en';
}

/**
 * "Life at the firm" (Figma 519:39283): a dark rounded band with the heading, text and a boxed row of figures at the inline start, a large
 * photo with a floating quote card at the inline end, and four small photos underneath. Everything but the title and text is optional.
 *
 * @figma 519:39283
 */
export const TeamSection = React.forwardRef<HTMLElement, TeamSectionProps>(
  ({ eyebrow, title, accent, body, image, quote, stats = [], photos = [], locale = 'ar', className, ...props }, ref) => (
    <section ref={ref} className={cn('relative isolate overflow-hidden rounded-section bg-bg-inverse pt-16 pb-12 text-text-inverse lg:pt-24', className)} {...props}>
      <Pattern name="logo-stair" className="-z-10 opacity-60" />
      <Container className="flex flex-col gap-7.5">
        <div className={cn('grid items-start gap-12', (image || quote) && 'lg:grid-cols-[minmax(0,32.5rem)_minmax(0,35rem)] lg:justify-between lg:gap-6')}>
          <div className="flex min-w-0 flex-col gap-8">
            <SectionHeading eyebrow={eyebrow} title={title} accent={accent} description={body} tone="dark" className="[&_h2]:text-h1" descriptionClassName="text-text-inverse-muted" />
            {stats.length > 0 ? (
              <ul className="flex flex-wrap divide-x divide-border-inverse rounded-cta border border-solid border-border-inverse py-5.5">
                {stats.map((stat, index) => (
                  <li key={`${stat.label}-${index}`} className="flex min-w-28 flex-1 flex-col items-center gap-2 px-4 text-center">
                    <p className="bg-linear-to-b from-gradient-start to-gradient-end-text-large bg-clip-text text-h2 font-bold text-transparent">
                      <bdi dir={statDirection(stat)}>{formatStat(stat, locale)}</bdi>
                    </p>
                    <p className="text-body-sm text-text-inverse-muted">{stat.label}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {image || quote ? (
            <div className="flex min-w-0 flex-col">
              {image ? (
                <img loading="lazy" decoding="async" src={image.src} alt={image.decorative ? '' : image.alt} width={image.width} height={image.height} className="aspect-[560/442] w-full rounded-section object-cover" />
              ) : null}
              {quote ? (
                <figure className={cn('relative z-10 flex w-full max-w-95 flex-col gap-4 rounded-cta bg-bg-surface lg:min-h-42.5 p-6 text-text-heading shadow-card-float', image && '-mt-24 lg:-ms-10')}>
                  <figcaption className="flex items-center gap-3">
                    <Avatar name={quote.name} image={quote.avatar} className="size-12" />
                    <span className="flex flex-col">
                      <span className="text-body-md font-bold">{quote.name}</span>
                      {quote.role ? <span className="text-body-xs text-text-muted">{quote.role}</span> : null}
                    </span>
                  </figcaption>
                  <blockquote className="text-body-sm text-text-body">{quote.text}</blockquote>
                </figure>
              ) : null}
            </div>
          ) : null}
        </div>
        {photos.length > 0 ? (
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {photos.map((photo, index) => (
              <img loading="lazy" decoding="async" key={`${photo.src}-${index}`} src={photo.src} alt={photo.decorative ? '' : photo.alt} width={photo.width} height={photo.height} className="aspect-[267/130] w-full min-w-0 rounded-card object-cover" />
            ))}
          </div>
        ) : null}
      </Container>
    </section>
  ),
);
TeamSection.displayName = 'TeamSection';
