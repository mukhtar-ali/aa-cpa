import * as React from 'react';
import { cn } from '../../lib/cn';

export interface NoticeProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Optional heading; renders a titled callout card (and makes the card a link when `href` is set). */
  title?: string;
  /** Optional destination URL for a titled notice card. */
  href?: string;
  children: React.ReactNode;
}

/**
 * Ice-tinted callout notice (`rounded-cta bg-bg-surface-ice text-body-sm`), used for Arabic-only translation notices
 * and sidebar callout cards.
 */
export const Notice = React.forwardRef<HTMLElement, NoticeProps>(({ title, href, className, children, ...props }, ref) => {
  if (title) {
    return (
      <div
        ref={ref as React.Ref<HTMLDivElement>}
        className={cn('relative flex flex-col gap-1.5 rounded-cta bg-bg-surface-ice p-6', className)}
        {...props}
      >
        <h2 className="text-body-lg font-bold text-text-heading">
          {href ? (
            <a href={href} className="after:absolute after:inset-0">
              {title}
            </a>
          ) : (
            title
          )}
        </h2>
        <p className="text-body-sm text-text-body">{children}</p>
      </div>
    );
  }
  return (
    <p
      ref={ref as React.Ref<HTMLParagraphElement>}
      className={cn('rounded-cta bg-bg-surface-ice p-4 text-body-sm', className)}
      {...props}
    >
      {children}
    </p>
  );
});
Notice.displayName = 'Notice';
