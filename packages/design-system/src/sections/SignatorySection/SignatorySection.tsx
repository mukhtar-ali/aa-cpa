import * as React from 'react';
import { cn } from '../../lib/cn';
import { Container } from '../../layout/Container';
import { Button } from '../../primitives/Button';
import type { ActionRef, ImageRef } from '../../types';
import signature from '../../../assets/patterns/signature.svg';

type Asset = string | { src: string };
const toSrc = (asset: Asset): string => (typeof asset === 'string' ? asset : asset.src);

export interface SignatorySectionProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  eyebrow: string;
  title: string;
  /** Closing part of the title, in the accent gradient on its own line. */
  accent?: string;
  paragraphs: string[];
  action?: ActionRef;
  image?: ImageRef;
  /** Under the photo. The first line is bold; later lines (after `\n`) are small. */
  caption?: string;
}

/**
 * "Who signs your file" (Figma 448:40896 to 448:41028): on the ice tone, the text with its button and a signature flourish at the
 * inline start and, at the inline end, a photo that fills its column to the edge of the page with the licence caption under it.
 *
 * @figma 448:40896, 448:40899, 448:41028, 448:40883
 */
export const SignatorySection = React.forwardRef<HTMLElement, SignatorySectionProps>(({ eyebrow, title, accent, paragraphs, action, image, caption, className, ...props }, ref) => {
  const [captionTitle, ...captionLines] = (caption ?? '').split('\n');
  return (
    <section ref={ref} className={cn('overflow-hidden rounded-section bg-bg-surface-ice text-text-heading', image && 'grid lg:grid-cols-2 xl:grid-cols-[1fr_40.4375rem]', className)} {...props}>
      <Container className={cn('flex min-w-0 flex-col items-start py-16 lg:py-20', image && 'lg:me-0 lg:ms-auto lg:max-w-[calc(100%-max(0px,(100vw-71.25rem)/2-2rem))] lg:pe-6')}>
        <p className="text-h4 font-bold">{eyebrow}</p>
        <h2 className="mt-5 text-h2 font-bold whitespace-pre-line">
          {title}
          {accent ? <span className="block bg-linear-to-b from-gradient-start to-gradient-end-text-large bg-clip-text text-transparent">{accent}</span> : null}
        </h2>
        <div className="mt-4 flex max-w-145 flex-col gap-5.5">
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-body-lg">
              {paragraph}
            </p>
          ))}
        </div>
        <div className="mt-10 flex w-full flex-wrap items-center justify-between gap-6">
          {action ? (
            <Button href={action.href} variant={action.variant ?? 'primary'} className="px-5">
              {action.label}
            </Button>
          ) : null}
          <img loading="lazy" decoding="async" src={toSrc(signature as Asset)} alt="" aria-hidden="true" width={360} height={90} className="h-auto max-w-full" />
        </div>
      </Container>
      {image ? (
        <figure className="flex min-w-0 flex-col">
          <img loading="lazy" decoding="async" src={image.src} alt={image.decorative ? '' : image.alt} width={image.width} height={image.height} className="aspect-[647/769] min-h-0 w-full flex-1 object-cover" />
          {caption ? (
            <figcaption className="flex flex-col gap-2 px-4 py-6 sm:px-6 lg:ps-0 lg:pe-[max(2rem,calc((100vw-71.25rem)/2))]">
              <span className="text-body-md font-bold text-text-strong">{captionTitle}</span>
              {captionLines.map((line) => (
                <span key={line} className="text-body-sm text-text-muted">
                  {line}
                </span>
              ))}
            </figcaption>
          ) : null}
        </figure>
      ) : null}
    </section>
  );
});
SignatorySection.displayName = 'SignatorySection';
