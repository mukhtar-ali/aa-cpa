'use client';

import * as React from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { cn } from '../../lib/cn';
import { Icon } from '../../icons';
import { Pattern } from '../../layout/Pattern';
import { textLangProps } from '../../lib/text-lang';
import type { ImageRef, ServiceSummary } from '../../types';

export interface ServiceTabsProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Small bold line under the title, for example "Why AA-CPA". */
  eyebrow?: string;
  title: string;
  /** Large tagline above the photo (first line, then the second line in the accent gradient). */
  headline?: string;
  headlineAccent?: string;
  services: ServiceSummary[];
  /** Id of the service shown first (default: the first one). */
  defaultServiceId?: string;
  /** Accessible name of the tab list. */
  tabsLabel: string;
}

function ServicePhoto({ image }: { image: ImageRef }) {
  return <img loading="lazy" decoding="async" src={image.src} alt={image.decorative ? '' : image.alt} width={image.width} height={image.height} className="aspect-[557/470] w-full rounded-thumb object-cover" />;
}

/**
 * Services tabs (Figma 411:3712): the heading and a vertical list of large tab labels, and for the selected service a photo with a
 * floating statistic card (425:2), the summary and a gradient link. Radix Tabs: arrow keys move between tabs, Home/End jump, and the
 * panel swaps. Selected-tab styling is not specified in the frame (to verify).
 *
 * @figma 411:3712, 425:2
 */
export function ServiceTabs({ eyebrow, title, headline, headlineAccent, services, defaultServiceId, tabsLabel, className, ...props }: ServiceTabsProps) {
  const first = services[0];
  if (!first) return null;
  return (
    <section className={cn('relative isolate overflow-hidden rounded-t-section bg-bg-surface-ice pt-16 pb-16 lg:pt-20 lg:pb-24', className)} {...props}>
      <Pattern name="flow-lines" variant="services" tone="light" className="-z-10" />
      <Tabs.Root defaultValue={services.some((s) => s.id === defaultServiceId) ? defaultServiceId : first.id} orientation="vertical" className="mx-auto grid max-w-301 gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,24.5rem)_minmax(0,34.75rem)] lg:justify-between lg:px-8">
        <div className="flex min-w-0 flex-col gap-8.5">
          <div className="flex flex-col gap-8 lg:gap-24">
            <h2 className="max-w-88 text-h4 font-bold whitespace-pre-line text-text-heading">{title}</h2>
            {eyebrow ? <p className="text-body-lg font-bold text-text-heading">{eyebrow}</p> : null}
          </div>
          <Tabs.List aria-label={tabsLabel} className="flex flex-col">
            {services.map((service) => (
              <Tabs.Trigger
                key={service.id}
                value={service.id}
                className={cn(
                  'py-1.25 text-start text-h2 font-bold text-text-heading/60 outline-none transition-colors duration-(--motion-duration-fast) ease-standard',
                  'hover:text-text-heading focus-visible:ring-3 focus-visible:ring-ring-focus data-[state=active]:text-text-heading',
                )}
              >
                <span {...textLangProps(service.textLang)}>{service.title}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </div>
        <div className="flex min-w-0 flex-col gap-8 lg:gap-16">
          {headline ? (
            <p className="text-h2 font-bold text-text-heading">
              {headline}
              {headlineAccent ? <span className="block bg-linear-to-b from-gradient-start to-gradient-end-text-large bg-clip-text text-transparent">{headlineAccent}</span> : null}
            </p>
          ) : null}
        {services.map((service) => (
          <Tabs.Content key={service.id} value={service.id} className="flex flex-col outline-none focus-visible:ring-3 focus-visible:ring-ring-focus">
            {service.image ? (
              <div className="relative">
                {service.detailsHref ? (
                  <a href={service.detailsHref} aria-label={service.title} className="block outline-none focus-visible:ring-3 focus-visible:ring-ring-focus">
                    <ServicePhoto image={service.image} />
                  </a>
                ) : (
                  <ServicePhoto image={service.image} />
                )}
                {service.highlight ? (
                  <div className="absolute start-4 bottom-4 flex w-68 flex-col gap-1 rounded-float bg-bg-surface px-5.5 py-5 shadow-card-float sm:start-5 sm:bottom-6">
                    <p className="text-body-sm text-text-muted">{service.highlight.label}</p>
                    <p className="bg-linear-to-b from-gradient-start to-gradient-end-text-large bg-clip-text text-h3 font-bold text-transparent">{service.highlight.value}</p>
                    {service.highlight.note ? <p className="text-body-xs text-text-body">{service.highlight.note}</p> : null}
                  </div>
                ) : null}
              </div>
            ) : null}
            <h3 className="mt-5 text-h3 font-bold text-text-heading" {...textLangProps(service.textLang)}>{service.title}</h3>
            <p className="mt-2.5 text-body-lg text-text-body" {...textLangProps(service.textLang)}>{service.summary}</p>
            {service.href && service.ctaLabel ? (
              <a href={service.href} className="mt-10 inline-flex items-center gap-5 self-start text-body-lg font-bold">
                <span className="bg-linear-to-b from-gradient-start to-gradient-end-text-large bg-clip-text text-transparent">{service.ctaLabel}</span>
                <Icon name="arrow" size={20} className="text-text-heading" />
              </a>
            ) : null}
          </Tabs.Content>
        ))}
        </div>
      </Tabs.Root>
    </section>
  );
}
