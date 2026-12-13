import { HeadingTag, type HeadingLevel } from '../../lib/heading-tag';
import * as React from 'react';
import { cn } from '../../lib/cn';
import { safeHref } from '../../lib/safe-href';
import { Icon } from '../../icons';
import type { Office } from '../../types';

export interface OfficeCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /** Heading level of the card title (default 3), so the card fits the page's heading outline. */
  headingLevel?: HeadingLevel;
  office: Office;
  /** `card` (Contact page) or `photo` (About page): the office picture over the name, no frame. */
  variant?: 'card' | 'photo';
}

/**
 * Office card (Figma 529:4280): white 24 px card with a subtle border, city at the H5 size, address in Body/Small and a gold "get directions"
 * link at the bottom. The `photo` variant (Figma 448:41039) shows the office picture above the text without a frame, with a green map link.
 * The headquarters flag only affects the content (for example "Riyadh – head office"), not the styling.
 *
 * @figma 529:4280, 448:41039
 */
export const OfficeCard = React.forwardRef<HTMLElement, OfficeCardProps>(({ office, headingLevel = 3, variant = 'card', className, ...props }, ref) => {
  const photo = variant === 'photo';
  return (
    <article
      ref={ref}
      className={cn('flex min-w-0 flex-col', photo ? 'gap-6' : 'min-h-42.5 gap-2 rounded-cta border border-solid border-border-subtle bg-bg-surface p-6', className)}
      {...props}
    >
      {photo && office.image ? (
        <img loading="lazy" decoding="async" src={office.image.src} alt={office.image.decorative ? '' : office.image.alt} width={office.image.width} height={office.image.height} className="aspect-[367/432] w-full object-cover" />
      ) : null}
      <HeadingTag level={headingLevel} className={cn('font-bold', photo ? 'text-h4 text-text-strong' : 'text-h5 text-text-heading')}>{office.city}</HeadingTag>
      <address className={cn('not-italic', photo ? 'text-body-lg text-text-strong' : 'text-body-sm text-text-body')}>{office.address}</address>
      {safeHref(office.mapHref) && office.mapLabel ? (
        <a href={safeHref(office.mapHref)} className={cn('mt-auto inline-flex items-center gap-2 self-start font-bold hover:underline', photo ? 'text-body-md text-text-link' : 'text-body-sm text-text-accent')}>
          {photo ? <Icon name="location" size={16} /> : null}
          {office.mapLabel}
          <span className="sr-only">: {office.city}</span>
          {photo ? null : <Icon name="chevron" size={14} />}
        </a>
      ) : null}
    </article>
  );
});
OfficeCard.displayName = 'OfficeCard';

export interface MapLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> {
  href: string;
  label: string;
}

/** "View on map" button-like link (Figma 578:1293): beige fill, 2 px radius, green label and a pin; fills green on hover. */
export const MapLink = React.forwardRef<HTMLAnchorElement, MapLinkProps>(({ href, label, className, ...props }, ref) => (
  <a
    ref={ref}
    href={safeHref(href) ?? '#'}
    className={cn(
      'inline-flex h-12 items-center justify-center gap-2 rounded-button border border-solid border-action-secondary bg-bg-page px-6 text-body-md font-bold text-text-link shadow-button-primary',
      'transition-colors duration-(--motion-duration-fast) ease-standard hover:border-action-primary hover:bg-action-primary hover:text-text-on-action',
      className,
    )}
    {...props}
  >
    {label}
    <Icon name="location" size={18} />
  </a>
));
MapLink.displayName = 'MapLink';
