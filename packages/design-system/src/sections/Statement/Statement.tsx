import * as React from 'react';
import { cn } from '../../lib/cn';

export interface StatementProps extends React.HTMLAttributes<HTMLParagraphElement> {
  tone?: 'light' | 'dark';
}

/**
 * Large brand statement in the Heading/H1 size, in the accent gradient on light (Figma 445:40649). A paragraph, not a heading: it carries no outline level.
 *
 * @figma 445:40649, 448:41226
 */
export const Statement = React.forwardRef<HTMLParagraphElement, StatementProps>(({ tone = 'light', className, ...props }, ref) => (
  <p ref={ref} className={cn('text-h1 font-bold', tone === 'dark' ? 'text-text-inverse' : 'bg-linear-to-b from-gradient-start to-gradient-end-text-large bg-clip-text text-transparent', className)} {...props} />
));
Statement.displayName = 'Statement';
