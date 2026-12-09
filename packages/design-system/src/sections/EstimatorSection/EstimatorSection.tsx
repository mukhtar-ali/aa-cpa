import * as React from 'react';
import { cn } from '../../lib/cn';
import { Container } from '../../layout/Container';
import { Pattern } from '../../layout/Pattern';
import { Button } from '../../primitives/Button';
import { Heading } from '../../primitives/Heading';
import { Text } from '../../primitives/Text';
import type { ActionRef, Testimonial as TestimonialData } from '../../types';
import { Estimator, type EstimatorProps } from '../Estimator';
import { Testimonial } from '../Testimonial';

export interface EstimatorSectionCta {
  title: string;
  /** Optional line under the title; leave it out when the band intro already says it. */
  body?: string;
  action: ActionRef;
}

interface EstimatorSectionBaseProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  heading: string;
  intro: string;
  /** Optional client testimonial shown under the intro on the light tone. */
  testimonial?: TestimonialData;
  /** Accessible text of the testimonial rating, for example "5 of 5". */
  ratingLabel?: string;
  /** The homepage band has flow lines behind it (411:3854), the inner pages the ribbon line art (445:40327). Default `page`. */
  variant?: 'home' | 'page';
}

export type EstimatorSectionProps = EstimatorSectionBaseProps &
  (
    | {
        /** Props of the estimator card. */
        estimator: EstimatorProps;
        cta?: never;
      }
    | {
        /** Contact call-to-action card rendered on the dark card surface when the estimator widget is not shown. */
        cta: EstimatorSectionCta;
        estimator?: never;
      }
  );

/**
 * Estimator band (Figma 411:3854): line art on the page tone, the H1-sized heading with intro and an optional client testimonial
 * at the inline start, and either the dark estimator card or a dark contact call-to-action card at the inline end.
 *
 * @figma 411:3854, 411:3855, 411:3869, 411:3870
 */
export const EstimatorSection = React.forwardRef<HTMLElement, EstimatorSectionProps>(
  ({ heading, intro, estimator, cta, testimonial, ratingLabel, variant = 'page', className, ...props }, ref) => (
    <section ref={ref} className={cn('relative isolate overflow-hidden bg-bg-page py-section-lg', className)} {...props}>
      {variant === 'home' ? <Pattern name="flow-lines" variant="estimator" tone="light" className="-z-10" /> : <Pattern name="estimator-lines" className="-z-10" />}
      <Container className="grid gap-12 lg:grid-cols-[1fr_35rem] lg:gap-x-6">
        <div className="flex min-w-0 flex-col gap-6">
          <Heading level={2} size="h1" className="text-text-strong lg:max-w-120">
            {heading}
          </Heading>
          <Text size="lg" tone="strong">{intro}</Text>
          {testimonial ? <Testimonial testimonial={testimonial} ratingLabel={ratingLabel} tone="light" className="mt-6" /> : null}
        </div>
        <div className="min-w-0">
          {estimator ? (
            <Estimator {...estimator} buttonSize={variant === 'home' ? 'md' : 'sm'} />
          ) : (
            <div className="flex flex-col items-start gap-6 rounded-thumb bg-bg-inverse p-12 text-text-inverse">
              <h3 className="text-h4 whitespace-pre-line">{cta.title}</h3>
              {cta.body ? <p className="text-body-lg">{cta.body}</p> : null}
              <Button href={cta.action.href} variant={cta.action.variant ?? 'paper'} size={variant === 'home' ? 'md' : 'sm'}>
                {cta.action.label}
              </Button>
            </div>
          )}
        </div>
      </Container>
    </section>
  ),
);
EstimatorSection.displayName = 'EstimatorSection';
