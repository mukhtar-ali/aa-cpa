import * as React from 'react';
import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';

export interface NumberedListItem {
  title: string;
  body?: string;
}

export interface NumberedListProps extends Omit<React.HTMLAttributes<HTMLOListElement>, 'children'> {
  items: NumberedListItem[];
  /** `light` sits on light surfaces with `border-border-subtle`; `inverse` matches the dark About commitments band. Default `light`. */
  tone?: 'light' | 'inverse';
  locale?: 'ar' | 'en';
}

const INVERSE_ROW_PADDING = ['pt-3.5 pb-11.75', 'pt-9.25 pb-8.25', 'pt-6.5'] as const;

/**
 * Numbered rows with a large accent numeral (`text-h1 font-bold text-emerald-500`) and subtle bottom dividers.
 * Supports `light` (`border-border-subtle`) and `inverse` (About commitments band).
 */
export const NumberedList = React.forwardRef<HTMLOListElement, NumberedListProps>(
  ({ items, tone = 'light', locale = 'ar', className, ...props }, ref) => {
    if (items.length === 0) return null;
    const inverse = tone === 'inverse';
    return (
      <ol ref={ref} className={cn('flex flex-col', className)} {...props}>
        {items.map((item, i) => (
          <li
            key={`${item.title}-${i}`}
            className={cn(
              'flex items-start gap-12 border-b border-solid last:border-b-0',
              inverse
                ? ['border-bg-surface-ice/20', INVERSE_ROW_PADDING[i] ?? 'pt-6.5 pb-8']
                : 'border-border-subtle py-6',
            )}
          >
            <span aria-hidden="true" className="-mt-3.5 w-6 shrink-0 text-h1 font-bold text-emerald-500">
              {formatNumber(i + 1, locale)}
            </span>
            {/* Each item reads as one passage: its title, then its text, on the same lines. */}
            <div className={cn('text-h4 font-bold', inverse ? (i === 2 ? 'text-emerald-100' : 'text-emerald-50') : 'text-text-heading')}>
              <h3 className="inline">{item.title}</h3>
              {item.body ? (
                <>
                  {' '}
                  <p className={cn('inline', !inverse && 'font-normal text-text-body')}>{item.body}</p>
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    );
  },
);
NumberedList.displayName = 'NumberedList';
