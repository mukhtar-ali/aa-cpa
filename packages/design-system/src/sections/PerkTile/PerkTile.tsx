import { HeadingTag, type HeadingLevel } from '../../lib/heading-tag';
import * as React from 'react';
import { cn } from '../../lib/cn';
import { Icon } from '../../icons';
import type { IconName } from '../../icons';
import type { Perk } from '../../types';

export interface PerkTileProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Heading level of the card title (default 3), so the card fits the page's heading outline. */
  headingLevel?: HeadingLevel;
  perk: Perk;
  /** `tile` is the ice tile of a job page (519:38963); `card` the white benefit card of the careers page (519:38963 row). */
  variant?: 'tile' | 'card';
}

/**
 * Perk tile (Figma 529:4296): ice-blue tile with 18 px radius, Body/Medium Bold title and Body/Small text. An optional icon (from the
 * icon set) is shown above the title; the Figma tile has none.
 *
 * @figma 529:4296
 */
export const PerkTile = React.forwardRef<HTMLElement, PerkTileProps>(({ perk, headingLevel = 3, variant = 'tile', className, ...props }, ref) => {
  const card = variant === 'card';
  return (
    <article
      ref={ref}
      className={cn('flex flex-col', card ? 'rounded-cta border border-solid border-border-subtle bg-bg-surface p-6 lg:min-h-75' : 'min-h-22 gap-1 rounded-perk bg-bg-surface-ice p-5', className)}
      {...props}
    >
      {perk.icon ? (
        card ? (
          <span className="mb-7 inline-flex size-14 items-center justify-center rounded-full bg-bg-surface-ice text-emerald-600">
            <Icon name={perk.icon as IconName} size={26} />
          </span>
        ) : (
          <Icon name={perk.icon as IconName} size={20} className="mb-2 text-emerald-600" />
        )
      ) : null}
      <HeadingTag level={headingLevel} className={cn('font-bold text-text-heading', card ? 'text-h5' : 'text-body-md')}>{perk.title}</HeadingTag>
      <p className={cn('text-body-sm text-text-body', card && 'mt-2.5')}>{perk.body}</p>
    </article>
  );
});
PerkTile.displayName = 'PerkTile';
