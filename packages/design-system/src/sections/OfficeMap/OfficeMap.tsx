import * as React from 'react';
import { cn } from '../../lib/cn';
import { safeHref } from '../../lib/safe-href';
import type { ImageRef, Office } from '../../types';

export interface OfficeMapProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  offices: Office[];
  /** Static map illustration, decorative. */
  map: ImageRef;
  /** Accessible name of the pin list, for example "Our offices". */
  label: string;
}

/**
 * Static map with office pins. The map image is decorative; the pins are a labelled list of links, centred on `coordinates` (percent of
 * width and height, measured from the left and the top in both languages: a map does not mirror). Without coordinates an office is listed under the map only. The map
 * illustration exported from the contact frame (524:3651) is still to be added.
 *
 * @figma 524:3651 (unverified)
 */
export const OfficeMap = React.forwardRef<HTMLElement, OfficeMapProps>(({ offices, map, label, className, ...props }, ref) => (
  <figure ref={ref} className={cn('relative overflow-hidden rounded-section bg-bg-surface-ice', className)} {...props}>
    <img loading="lazy" decoding="async" src={map.src} alt="" aria-hidden="true" width={map.width} height={map.height} className="aspect-[1140/360] min-h-70 w-full object-cover sm:min-h-0" />
    <ul aria-label={label} className="absolute inset-0 list-none">
      {offices
        .filter((office) => office.coordinates)
        .map((office, index) => {
          const href = safeHref(office.mapHref);
          const pin = (
            <>
              <svg aria-hidden="true" viewBox="0 0 24 24" width={40} height={40} className="size-6 text-emerald-600 sm:size-10">
                <path fill="currentColor" d="M12 2a7.5 7.5 0 0 0-7.5 7.5c0 5.2 6.4 11.6 6.7 11.9a1.1 1.1 0 0 0 1.6 0c.3-.3 6.7-6.7 6.7-11.9A7.5 7.5 0 0 0 12 2Zm0 10.4a2.9 2.9 0 1 1 0-5.8 2.9 2.9 0 0 1 0 5.8Z" />
              </svg>
              <span className="inline-flex h-6 items-center justify-center rounded-full bg-bg-inverse px-2 text-body-xs sm:h-7.5 sm:min-w-25 sm:px-3 whitespace-nowrap text-text-inverse">{office.city}</span>
            </>
          );
          return (
            // ds-allow-physical: points on a picture stay where they are when the text direction changes
            <li key={`${office.city}-${index}`} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: `${office.coordinates!.x}%`, top: `${office.coordinates!.y}%` }}>
              {href ? (
                <a href={href} className="flex flex-col items-center gap-1 text-text-heading">
                  {pin}
                </a>
              ) : (
                <span className="flex flex-col items-center gap-1 text-text-heading">{pin}</span>
              )}
            </li>
          );
        })}
    </ul>
  </figure>
));
OfficeMap.displayName = 'OfficeMap';
