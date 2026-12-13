import * as React from 'react';
import { cn } from '../../lib/cn';
import { Icon } from '../../icons';
import type { ContactChannel } from '../../types';
import { Container } from '../Container';

export interface UtilityBarProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Licence line, shown in the accent colour, for example the SOCPA licence number. */
  license: string;
  /** Network membership line. */
  network: string;
  /** Cities / offices. */
  city: string;
  phone: ContactChannel;
  /** Language switch, normally a `LanguageToggle`. */
  localeSwitch?: React.ReactNode;
}

const divider = <span aria-hidden="true" className="h-11 w-px shrink-0 bg-text-on-action/10" />;

/**
 * Institutional utility bar above the header (Figma 445:40612): licence and network on the inline start; cities, phone and
 * the language pill on the end (Arabic order, mirrored in English). Dark hero tone, 44 px high with a 10 % white bottom
 * border. The credentials collapse below `lg`, the cities below `sm`.
 *
 * @figma 445:40612
 */
export const UtilityBar = React.forwardRef<HTMLDivElement, UtilityBarProps>(
  ({ license, network, city, phone, localeSwitch, className, ...props }, ref) => (
    <div ref={ref} className={cn('border-b border-solid border-text-on-action/10 bg-bg-hero text-body-sm text-text-on-action/85', className)} {...props}>
      <Container className="flex h-11 items-center justify-between gap-6">
        {/* One line: a membership text too long for the width is cut short; the licence number always shows in full. */}
        <div className="hidden min-w-0 items-center gap-4 lg:flex">
          <span className="shrink-0 font-bold whitespace-nowrap text-text-accent-inverse">{license}</span>
          {divider}
          <span className="truncate" title={network}>
            {network}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <span className="hidden whitespace-nowrap sm:inline">{city}</span>
          <span aria-hidden="true" className="hidden h-11 w-px shrink-0 bg-text-on-action/10 sm:block" />
          <a href={phone.href ?? `tel:${phone.value.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-2 hover:text-text-on-action">
            <Icon name="phone" size={14} className="text-icon-accent" />
            <bdi dir="ltr">{phone.value}</bdi>
          </a>
          {localeSwitch ? divider : null}
          {localeSwitch}
        </div>
      </Container>
    </div>
  ),
);
UtilityBar.displayName = 'UtilityBar';
