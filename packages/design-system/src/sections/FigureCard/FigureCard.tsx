import * as React from 'react';
import { cn } from '../../lib/cn';
import type { ImageRef } from '../../types';

export interface FigureCardProps extends React.HTMLAttributes<HTMLElement> {
  image: ImageRef;
  /** Caption under the photo. Lines after `\n` render in the muted inverse tone. */
  caption?: string;
  /** Optional secondary line under the primary caption. */
  subtitle?: string;
}

/**
 * Framed photograph with an inverse dark caption band (About signatory figure / editorial photo card).
 * Built on existing tokens (`rounded-cta bg-bg-inverse text-text-inverse`).
 */
export const FigureCard = React.forwardRef<HTMLElement, FigureCardProps>(({ image, caption, subtitle, className, ...props }, ref) => {
  const [captionTitle, ...extraLines] = (caption ?? '').split('\n').filter(Boolean);
  const secondaryLines = [...extraLines, ...(subtitle ? [subtitle] : [])];
  const hasCaption = Boolean(captionTitle || secondaryLines.length > 0);
  return (
    <figure ref={ref} className={cn('flex min-w-0 flex-col overflow-hidden rounded-cta bg-bg-inverse text-text-inverse', className)} {...props}>
      <img
        loading="lazy"
        decoding="async"
        src={image.src}
        alt={image.decorative ? '' : image.alt}
        width={image.width}
        height={image.height}
        className="w-full object-cover"
      />
      {hasCaption ? (
        <figcaption className="flex flex-col gap-1 px-6 py-5">
          {captionTitle ? <span className="text-body-md font-bold text-text-inverse">{captionTitle}</span> : null}
          {secondaryLines.map((line) => (
            <span key={line} className="text-body-sm text-text-inverse-muted">
              {line}
            </span>
          ))}
        </figcaption>
      ) : null}
    </figure>
  );
});
FigureCard.displayName = 'FigureCard';
