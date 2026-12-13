import * as React from 'react';
import { cn } from '../../lib/cn';

export interface SurfaceCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Vertical spacing between direct children (`md` = `gap-8`, `lg` = `gap-10`). Default `lg`. */
  gap?: 'md' | 'lg';
}

/**
 * Elevated white detail card (`rounded-section border border-solid border-border-subtle bg-bg-surface p-6 lg:p-11.75`)
 * shared by long-form detail columns (article and job pages).
 */
export const SurfaceCard = React.forwardRef<HTMLDivElement, SurfaceCardProps>(({ gap = 'lg', className, children, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'flex min-w-0 flex-col rounded-section border border-solid border-border-subtle bg-bg-surface p-6 lg:p-11.75',
      gap === 'md' ? 'gap-8' : 'gap-10',
      className,
    )}
    {...props}
  >
    {children}
  </div>
));
SurfaceCard.displayName = 'SurfaceCard';
