import * as React from 'react';
import { cn } from '../../lib/cn';

export interface ChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'default' | 'inverse';
}

/**
 * Static tag (article tags, Figma 507:4169): 40 px pill, 1 px chip-border outline, 22 px side padding, Body/Small Bold in the heading colour.
 *
 * @figma 507:4169, 499:1145
 */
export const Chip = React.forwardRef<HTMLSpanElement, ChipProps>(({ tone = 'default', className, ...props }, ref) => (
  <span
    ref={ref}
    className={cn(
      'inline-flex h-10 items-center justify-center rounded-full border border-solid px-5.5 text-body-sm font-bold whitespace-nowrap',
      tone === 'inverse'
        ? 'border-bg-inverse bg-bg-inverse text-text-inverse'
        : 'border-border-chip text-text-heading',
      className,
    )}
    {...props}
  />
));
Chip.displayName = 'Chip';
