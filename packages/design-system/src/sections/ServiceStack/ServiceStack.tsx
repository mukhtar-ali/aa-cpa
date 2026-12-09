'use client';

import * as React from 'react';
import { cn } from '../../lib/cn';
import { SlideCounter } from '../../primitives/SlideCounter';
import type { ServiceSummary } from '../../types';
import { ServiceCard } from '../ServiceCard';

export interface ServiceStackProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  services: ServiceSummary[];
  /** Accessible name of the progress bar, for example "Service". */
  counterLabel: string;
}

/**
 * The services list with its "01 / 05" counter (Figma 448:41771 and 448:41848): the cards 24 px apart and the counter centred under
 * the list (`gap-10`), with no background and not sticky. As the reader scrolls, the counter shows the last card whose top has
 * passed the middle of the screen. Without JavaScript it reads "01" and every card is still there.
 *
 * @figma 448:41771, 448:41848
 */
export const ServiceStack = React.forwardRef<HTMLDivElement, ServiceStackProps>(({ services, counterLabel, className, ...props }, ref) => {
  const list = React.useRef<HTMLUListElement>(null);
  const [current, setCurrent] = React.useState(1);

  React.useEffect(() => {
    const read = () => {
      const middle = window.innerHeight / 2;
      let seen = 1;
      Array.from(list.current?.children ?? []).forEach((card, index) => {
        if (card.getBoundingClientRect().top < middle) seen = index + 1;
      });
      setCurrent(seen);
    };
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    read();
    return () => {
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, [services.length]);

  return (
    <div ref={ref} className={cn('flex flex-col gap-10', className)} {...props}>
      <ul ref={list} className="flex flex-col gap-6">
        {services.map((service) => (
          <li key={service.id} className="min-w-0">
            <ServiceCard service={service} />
          </li>
        ))}
      </ul>
      {services.length > 1 ? (
        <SlideCounter current={current} total={services.length} label={counterLabel} startWidth={68} className="self-center" />
      ) : null}
    </div>
  );
});
ServiceStack.displayName = 'ServiceStack';
