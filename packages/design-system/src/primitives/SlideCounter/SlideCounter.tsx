import * as React from 'react';
import { cn } from '../../lib/cn';

export interface SlideCounterProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** 1-based index of the current slide. */
  current: number;
  total: number;
  /** Accessible name of the progress bar, for example "Slide". */
  label: string;
  /** Length of the filled part at the first item, in pixels (Figma draws 68 or 83). Default: its share of the total. */
  startWidth?: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * "01 / 05" counter beside a 248 x 2 progress bar (services page and related articles). Numbers use Western digits in both
 * languages and are isolated as LTR text; the bar fills from the left in both, as Figma draws it.
 *
 * @figma 448:41848, 511:3014
 */
export const SlideCounter = React.forwardRef<HTMLDivElement, SlideCounterProps>(({ current, total, label, startWidth, className, ...props }, ref) => {
  if (total < 1) return null;
  const value = Math.min(Math.max(current, 1), total);
  const share = total > 1 ? (value - 1) / (total - 1) : 1;
  const width = startWidth === undefined ? `${(value / total) * 100}%` : `calc(${startWidth}px + (100% - ${startWidth}px) * ${share})`;
  return (
    <div ref={ref} className={cn('flex items-center gap-4', className)} {...props}>
      {/* The link green: Figma's lighter one is below the contrast minimum on the page colour. */}
      <p className="shrink-0 text-body-sm font-bold text-text-link">
        <bdi dir="ltr">
          {pad(value)} / {pad(total)}
        </bdi>
      </p>
      <div
        role="progressbar"
        dir="ltr"
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={value}
        aria-valuetext={`${value} / ${total}`}
        className="h-0.5 w-62 max-w-full overflow-hidden rounded-full bg-emerald-400/75"
      >
        <div className="h-full rounded-full bg-emerald-500" style={{ width }} />
      </div>
    </div>
  );
});
SlideCounter.displayName = 'SlideCounter';
