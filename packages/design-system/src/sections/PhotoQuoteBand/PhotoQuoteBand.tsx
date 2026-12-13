import * as React from 'react';
import { cn } from '../../lib/cn';
import { Button } from '../../primitives/Button';
import { Pattern } from '../../layout/Pattern';
import type { ActionRef, ImageRef } from '../../types';
import mark from '../../../assets/patterns/band-mark.svg';

type Asset = string | { src: string };
const toSrc = (asset: Asset): string => (typeof asset === 'string' ? asset : asset.src);

export interface PhotoQuoteBandProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** The quote headline (H2 here; Figma uses the H1 size). Break lines with `\n`. */
  title: string;
  body: string;
  action?: ActionRef;
  /** Without one the text takes the full width. */
  image?: ImageRef;
  /** `home` is the plain band of the homepage (411:3846); `page` the one of the inner pages, with line art over the photo and
   *  a faint logo mark (448:41408). Default `page`. */
  variant?: 'home' | 'page';
}

/**
 * Half-photo, half-quote band on the inverse tone (720 x 640 photo, H1-sized headline, Body/Large text, paper button). The text
 * sits at the inline start and the photo at the inline end.
 *
 * @figma 411:3846, 448:41408
 */
export const PhotoQuoteBand = React.forwardRef<HTMLElement, PhotoQuoteBandProps>(({ title, body, action, image, variant = 'page', className, ...props }, ref) => {
  const page = variant === 'page';
  return (
    <section ref={ref} className={cn('grid bg-bg-inverse text-text-inverse', image && 'lg:grid-cols-2 xl:grid-cols-[1fr_45rem]', className)} {...props}>
      {/* The text column ends on the page grid: 542 px of text, 64 px from the photo. */}
      <div className={cn('relative isolate flex flex-col items-start overflow-hidden px-4 py-16 sm:px-6 lg:pe-16 lg:ps-[max(1.5rem,calc((100vw-71.25rem)/2))]', page ? 'justify-start' : 'justify-center')}>
        {page ? <img loading="lazy" decoding="async" src={toSrc(mark as Asset)} alt="" aria-hidden="true" width={99} height={140} className="pointer-events-none absolute end-18 top-109 -z-10 hidden h-35 w-24.75 object-contain opacity-5 lg:block" /> : null}
        <div className="flex max-w-135.5 flex-col items-start">
          <h2 className="text-h1 font-bold whitespace-pre-line">{title}</h2>
          <p className="mt-6 text-body-lg">{body}</p>
          {action ? (
            <Button href={action.href} variant="paper" size={page ? 'sm' : 'md'} className="mt-7.5">
              {action.label}
            </Button>
          ) : null}
        </div>
      </div>
      {image ? (
        <div className="relative isolate overflow-hidden">
          <img loading="lazy" decoding="async" src={image.src} alt={image.decorative ? '' : image.alt} width={image.width} height={image.height} className="aspect-[720/640] h-full w-full object-cover" />
          {page ? <Pattern name="quote-lines" /> : null}
        </div>
      ) : null}
    </section>
  );
});
PhotoQuoteBand.displayName = 'PhotoQuoteBand';
