import * as React from 'react';
import { cn } from '../../lib/cn';

export interface FactItem {
  label: string;
  value: React.ReactNode;
}

export interface FactListProps extends Omit<React.HTMLAttributes<HTMLDListElement>, 'children'> {
  items: FactItem[];
  /** Number of columns at wider viewports (default `2`). */
  columns?: 1 | 2 | 3;
}

/**
 * Label/value facts list (`<dl>`) on the ice surface (`rounded-card bg-bg-surface-ice`) with small muted labels.
 * Empty items are skipped; returns `null` when nothing remains.
 */
export const FactList = React.forwardRef<HTMLDListElement, FactListProps>(({ items, columns = 2, className, ...props }, ref) => {
  const visible = items.filter((item) => item.value !== null && item.value !== undefined && item.value !== '');
  if (visible.length === 0) return null;
  return (
    <dl
      ref={ref}
      className={cn(
        'grid gap-4 rounded-card bg-bg-surface-ice p-6',
        columns === 2 && 'sm:grid-cols-2',
        columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3',
        className,
      )}
      {...props}
    >
      {visible.map((item, index) => (
        <div key={`${item.label}-${index}`} className="flex flex-col gap-1">
          <dt className="text-body-sm text-text-muted">{item.label}</dt>
          <dd className="text-body-md font-bold text-text-heading">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
});
FactList.displayName = 'FactList';
