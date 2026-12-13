import { HeadingTag, type HeadingLevel } from '../../lib/heading-tag';
import * as React from 'react';
import { cn } from '../../lib/cn';
import { Icon } from '../../icons';
import type { IconName } from '../../icons';
import { Pattern } from '../../layout/Pattern';
import { Button } from '../../primitives/Button';
import type { ActionRef } from '../../types';

export interface CtaCardData {
  icon: IconName;
  title: string;
  body: string;
  action: ActionRef;
  /** `light` is the white FAQ card (448:43007); `dark` is the "talk to an expert" card with the ribbon pattern (448:42994). */
  tone?: 'light' | 'dark';
}

export interface CtaCardsProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Heading level of the card title (default 3), so the card fits the page's heading outline. */
  headingLevel?: HeadingLevel;
  /** Optional heading above the cards, for example "Not sure the service is for you?". */
  title?: string;
  cards: CtaCardData[];
}

/**
 * Two call-to-action cards side by side (Figma 448:42994 and 448:43007, 558 x 324): 24 px radius, a 64 px round icon on emerald/100, H4
 * title, Body/Medium text and a primary button. The dark variant is inferred from the frame (ribbons background) and is unverified.
 *
 * @figma 448:42994, 448:43007, 473:36122, 473:36200
 */
export const CtaCards = React.forwardRef<HTMLElement, CtaCardsProps>(({ title, cards, headingLevel = 3, className, ...props }, ref) => (
  <section ref={ref} className={cn('flex flex-col gap-8', className)} {...props}>
    {title ? <h2 className="text-h3 font-bold text-text-heading">{title}</h2> : null}
    <ul className="grid gap-6 md:grid-cols-2">
      {cards.map((card, index) => {
        const dark = card.tone === 'dark';
        return (
          <li key={`${card.title}-${index}`} className={cn('relative isolate flex flex-col items-start overflow-hidden rounded-cta p-10 pb-8 md:min-h-81', dark ? 'bg-bg-inverse text-text-inverse' : 'bg-bg-surface text-text-heading')}>
            {dark ? <Pattern name="ribbon-dark" className="-z-10" /> : null}
            <span className="inline-flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Icon name={card.icon} size={32} />
            </span>
            <HeadingTag level={headingLevel} className="mt-5 text-h4 font-bold">{card.title}</HeadingTag>
            <p className={cn('mt-2 mb-5 text-body-md', dark ? 'text-text-inverse-muted' : 'text-text-body')}>{card.body}</p>
            <Button href={card.action.href} variant={dark ? 'secondary' : (card.action.variant ?? 'primary')} className="mt-auto">
              {card.action.label}
            </Button>
          </li>
        );
      })}
    </ul>
  </section>
));
CtaCards.displayName = 'CtaCards';
