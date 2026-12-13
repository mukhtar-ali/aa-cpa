import * as React from 'react';
import { cn } from '../../lib/cn';
import { warnMissingBreadcrumbLabel } from '../../lib/dev-warn';
import { Button } from '../../primitives/Button';
import { Breadcrumbs } from '../../primitives/Breadcrumbs';
import { Heading } from '../../primitives/Heading';
import { Text } from '../../primitives/Text';
import { textLangProps } from '../../lib/text-lang';
import type { ActionRef, ImageRef, LinkRef, TextLang } from '../../types';
import { Container } from '../Container';

export interface PageHeroProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: string;
  subtitle?: string;
  /** Background photo; shown under an 81 % dark overlay. Without one the hero keeps the plain dark background. */
  image?: ImageRef;
  breadcrumbs?: LinkRef[];
  /** Accessible name of the breadcrumb landmark (required when `breadcrumbs` is set). */
  breadcrumbsLabel?: string;
  action?: ActionRef;
  /** Set when the title and subtitle are Arabic on a page in another language. */
  textLang?: TextLang;
}

/**
 * Inner-page hero (Figma "Page title" 445:40591): photo with a dark overlay, H1 (max two lines) and the supporting sentence under it,
 * at least 420 px high with the text 96 px above its lower edge, text at the inline start. Optional breadcrumbs above and one action across from the text.
 *
 * @figma 445:40591, 212:9721
 */
export const PageHero = React.forwardRef<HTMLElement, PageHeroProps>(
  ({ title, subtitle, image, breadcrumbs, breadcrumbsLabel, action, textLang, className, ...props }, ref) => (
    <section ref={ref} className={cn('relative isolate overflow-hidden bg-bg-hero text-text-inverse', className)} {...props}>
      {warnMissingBreadcrumbLabel(breadcrumbs, breadcrumbsLabel, 'PageHero')}
      {image ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          {/* plain <img>: the library is framework-agnostic; apps decide on next/image */}
          <img fetchPriority="high" decoding="async" src={image.src} alt="" width={image.width} height={image.height} className="size-full object-cover" />
          <div data-overlay className="absolute inset-0 bg-bg-hero/81" />
        </div>
      ) : null}
      <Container className="flex min-h-105 flex-col items-start justify-end gap-6 pt-36 pb-24">
        {/* Figma sets the button across from the text, level with the foot of the supporting sentence. */}
        <div className="flex w-full flex-col items-start gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <div className="flex min-w-0 flex-col items-start gap-6">
            {breadcrumbs && breadcrumbs.length > 0 && breadcrumbsLabel ? <Breadcrumbs items={breadcrumbs} label={breadcrumbsLabel} tone="dark" /> : null}
            <Heading level={1} tone="inverse" className="max-w-275" {...textLangProps(textLang)}>
              {title}
            </Heading>
            {subtitle ? (
              <Text size="lg" tone="inverse" className="max-w-140 lg:text-[1.125rem] lg:leading-[1.75]" {...textLangProps(textLang)}>
                {subtitle}
              </Text>
            ) : null}
          </div>
          {action ? (
            <Button href={action.href} variant={action.variant ?? 'primary'} size="md" className="shrink-0 px-5">
              {action.label}
            </Button>
          ) : null}
        </div>
      </Container>
    </section>
  ),
);
PageHero.displayName = 'PageHero';
