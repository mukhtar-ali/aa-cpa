'use client';

import * as React from 'react';
import { cn } from '../../lib/cn';
import { useReducedMotion } from '../../lib/use-reduced-motion';
import type { LogoItem } from '../../types';

export interface LogoMarqueeProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Accessible name of the region, for example "Our clients". */
  label: string;
  /** Rows of logos; neighbouring rows scroll in opposite directions. */
  rows: LogoItem[][];
  /** @deprecated The pause button was removed; accepted so existing callers keep compiling, and ignored. */
  pauseLabel?: string;
  /** Seconds for one loop (default 60). */
  duration?: number;
  /** Surface background (`page` = `bg-bg-page`, `transparent` inherits the parent section). Default `page`. */
  tone?: 'page' | 'transparent';
}

// The logos are not lazy: the strip slides, so logos that start off screen must already be there when they arrive. They are a
// few KB each; low priority keeps them behind the page itself, and React does not preload low-priority images.
function LogoCell({ logo, decorative }: { logo: LogoItem; decorative: boolean }) {
  return (
    <li className="flex h-33 w-60 shrink-0 items-center justify-center rounded-sm border border-solid border-border-decor bg-bg-surface px-8 py-6.5">
      {logo.image ? (
          <img draggable={false} fetchPriority="low" decoding="async" src={logo.image.src} alt={decorative || logo.image.decorative ? '' : logo.image.alt || logo.name} width={logo.image.width} height={logo.image.height} className="max-h-full max-w-full object-contain" />
      ) : (
        <span className="text-body-sm text-text-muted">{decorative ? '' : logo.name}</span>
      )}
    </li>
  );
}

const DRAG_THRESHOLD = 4;

/**
 * Drag-to-scrub for one row. The CSS animation keeps running the loop; a drag pauses it (`data-dragging`) and moves its
 * `currentTime` by the distance dragged, so on release the row carries on from where it was dropped, at the same speed and
 * direction, with no jump. Works with mouse, touch and pen, and also while the marquee is paused.
 */
function useMarqueeDrag(duration: number) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ id: number; x: number; time: number; moved: boolean } | null>(null);

  const animation = () => trackRef.current?.getAnimations?.().find((a) => (a as CSSAnimation).animationName === 'ds-marquee');

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const anim = animation();
    if (!anim) return;
    drag.current = { id: event.pointerId, x: event.clientX, time: Number(anim.currentTime ?? 0), moved: false };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    const track = trackRef.current;
    const anim = animation();
    if (!state || state.id !== event.pointerId || !track || !anim) return;
    const dx = event.clientX - state.x;
    if (!state.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      state.moved = true;
      track.dataset.dragging = 'true';
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const loop = track.scrollWidth / 2;
    if (!loop) return;
    const total = duration * 1000;
    const rtl = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
    const reverse = track.dataset.reverse === 'true' ? -1 : 1;
    // Content moves by +dx on screen; translate = -dir * loop * progress (progress runs backwards on reversed rows).
    const next = state.time - dx * (total / loop) * rtl * reverse;
    anim.currentTime = ((next % total) + total) % total;
  };

  const end = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    delete trackRef.current?.dataset.dragging;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    // A drag must not count as a click on whatever is under the pointer.
    if (state.moved) {
      const swallow = (e: Event) => e.stopPropagation();
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
    }
  };

  return { trackRef, handlers: { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end } };
}

function MarqueeRow({ row, index, duration, paused }: { row: LogoItem[]; index: number; duration: number; paused: boolean }) {
  const { trackRef, handlers } = useMarqueeDrag(duration);
  return (
    <div className="ds-marquee-row relative overflow-hidden" {...handlers}>
      <div ref={trackRef} className="ds-marquee-track flex w-max" data-paused={paused} data-reverse={index % 2 === 1} style={{ ['--ds-marquee-duration' as string]: `${duration}s` }}>
        <ul className="flex gap-5 pe-5">
          {row.map((logo, logoIndex) => (
            <LogoCell key={`${logo.name}-${logoIndex}`} logo={logo} decorative={false} />
          ))}
        </ul>
        <ul aria-hidden="true" className="flex gap-5 pe-5">
          {row.map((logo, logoIndex) => (
            <LogoCell key={`${logo.name}-${logoIndex}`} logo={logo} decorative />
          ))}
        </ul>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-0 w-60 bg-linear-to-r from-bg-page to-transparent rtl:bg-linear-to-l" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-0 w-60 bg-linear-to-l from-bg-page to-transparent rtl:bg-linear-to-r" />
    </div>
  );
}

/**
 * Client logo marquee (Figma 569:5848): 240 x 132 cells 20 px apart, rows scrolling in opposite directions, faded edges. CSS-only
 * animation; it pauses on hover and keyboard focus, and under prefers-reduced-motion. Rows can be dragged sideways (mouse, touch, pen) and resume from where they are dropped. The
 * second copy of each row is `aria-hidden` so every logo is announced once.
 *
 * @figma 569:5848
 */
export function LogoMarquee({ label, rows, duration = 60, tone = 'page', className, ...rest }: LogoMarqueeProps) {
  // `pauseLabel` is deprecated and ignored; drop it so it is not spread onto the DOM.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { pauseLabel: _ignored, ...props } = rest;
  const reduced = useReducedMotion();
  const paused = reduced;
  return (
    <section
      aria-label={label}
      className={cn(
        'ds-marquee-group relative flex flex-col gap-5 overflow-hidden py-section-md',
        tone === 'transparent' ? 'bg-transparent' : 'bg-bg-page',
        className,
      )}
      {...props}
    >
      {rows.map((row, index) => (
        <MarqueeRow key={index} row={row} index={index} duration={duration} paused={paused} />
      ))}
    </section>
  );
}
