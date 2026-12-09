import { HeadingTag, type HeadingLevel } from '../../lib/heading-tag';
import * as React from 'react';
import { cn } from '../../lib/cn';
import { Icon } from '../../icons';
import { CategoryBadge } from '../../primitives/CategoryBadge';
import { textLangProps } from '../../lib/text-lang';
import type { CaseStory } from '../../types';
import { SectionHeading } from '../SectionHeading';

export interface CaseStoryCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /** Heading level of the card title (default 3), so the card fits the page's heading outline. */
  headingLevel?: HeadingLevel;
  story: CaseStory;
}

/**
 * Case story card (Figma 547:4555 "Case · …", 267 px wide): 250 px photo with 12 px radius, sector tag, H6 title, optional service line and a
 * read-more link. The whole card links through the title.
 *
 * @figma 547:4555
 */
export const CaseStoryCard = React.forwardRef<HTMLElement, CaseStoryCardProps>(({ story, headingLevel = 3, className, ...props }, ref) => (
  <article ref={ref} className={cn('group relative flex flex-col gap-3.5 has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-solid has-[a:focus-visible]:outline-ring-focus', className)} {...props}>
    {story.image ? (
      <img loading="lazy" decoding="async" src={story.image.src} alt={story.image.decorative ? '' : story.image.alt} width={story.image.width} height={story.image.height} className="h-62.5 w-full rounded-image object-cover" />
    ) : (
      <div aria-hidden="true" className="h-62.5 w-full rounded-image bg-pine-200" />
    )}
    <div className="flex flex-col items-start gap-3">
      <CategoryBadge tone="gradient">{story.sector}</CategoryBadge>
      <HeadingTag level={headingLevel} className="text-h6 font-bold text-text-heading">
        <a href={story.href} className="after:absolute after:inset-0" {...textLangProps(story.textLang)}>
          {story.title}
        </a>
      </HeadingTag>
      {story.service ? <p className="text-body-xs text-text-muted" {...textLangProps(story.textLang)}>{story.service}</p> : null}
      <span aria-hidden="true" className="flex items-center gap-1.5 text-body-sm font-bold text-text-link group-hover:underline">
        {story.ctaLabel}
        <Icon name="chevron" size={14} />
      </span>
    </div>
  </article>
));
CaseStoryCard.displayName = 'CaseStoryCard';

export interface CaseStoriesProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Heading level of the story titles (default 3). */
  headingLevel?: HeadingLevel;
  eyebrow?: string;
  title: string;
  stories: CaseStory[];
}

/** "Stories from the sectors" band on the ice tone: heading and a four-across grid of case story cards. */
export const CaseStories = React.forwardRef<HTMLElement, CaseStoriesProps>(({ eyebrow, title, stories, headingLevel = 3, className, ...props }, ref) => (
  <section ref={ref} className={cn('flex flex-col gap-12 bg-bg-surface-ice py-section-lg', className)} {...props}>
    <SectionHeading eyebrow={eyebrow} title={title} />
    <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
      {stories.map((story) => (
        <li key={story.href + story.title} className="min-w-0">
          <CaseStoryCard story={story} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  </section>
));
CaseStories.displayName = 'CaseStories';
