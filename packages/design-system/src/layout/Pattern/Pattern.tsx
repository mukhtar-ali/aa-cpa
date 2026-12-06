import React from 'react';
import { cn } from '../../lib/cn';
import { LogoLines } from './LogoLines';
import { FLOW_LINES, type FlowLinesVariant } from './flow-lines.data';
import ribbonLight from '../../../assets/patterns/ribbon-light.svg';
import ribbonLightInner from '../../../assets/patterns/ribbon-light-inner.svg';
import ribbonDark from '../../../assets/patterns/ribbon-dark.svg';
import logoStair from '../../../assets/patterns/logo-stair.svg';
import quoteLines from '../../../assets/patterns/quote-lines.svg';
import estimatorLines from '../../../assets/patterns/estimator-lines.svg';

export type PatternName = 'flow-lines' | 'dots-grid' | 'logo-lines' | keyof typeof ART;
export type PatternTone = 'light' | 'dark';

export interface PatternProps extends React.HTMLAttributes<HTMLDivElement> {
  name: PatternName;
  tone?: PatternTone;
  /** Which set of flow lines (each section of the homepage has its own). Default `hero`. */
  variant?: FlowLinesVariant;
  /** Line art only: where its top left corner sits, in pixels, when a block differs from the Figma default. */
  offset?: readonly [number, number];
}

const isArt = (name: PatternName): name is keyof typeof ART => name in ART;
const toSrc = (asset: string | { src: string }): string => (typeof asset === 'string' ? asset : asset.src);

function FlowLinesSvg({ variant }: { variant: FlowLinesVariant }) {
  const { height, paths } = FLOW_LINES[variant];
  // Figma draws each set at a fixed height from the top of its section: it stretches sideways only, never downwards.
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1512"
      height={height}
      fill="none"
      preserveAspectRatio="none"
      style={{ display: 'block' }}
      viewBox={`0 0 1512 ${height}`}
      className="w-full"
    >
      <g stroke="currentColor">
        {paths.map(([d, opacity, x, y]) => (
          <path key={`${d}-${y}`} d={d} opacity={opacity === 1 ? undefined : opacity} transform={x || y ? `translate(${x} ${y})` : undefined} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}

/** Line art exported from Figma: its size, and where Figma places it relative to the top left of the block that holds it. */
const ART = {
  ribbon: { src: ribbonLight, width: 1512, height: 1173, offset: [0, 0] },
  'ribbon-inner': { src: ribbonLightInner, width: 1512, height: 1668, offset: [0, 0] },
  'ribbon-dark': { src: ribbonDark, width: 558, height: 324, offset: [0, 0] },
  'logo-stair': { src: logoStair, width: 1512, height: 800, offset: [0, 0] },
  'quote-lines': { src: quoteLines, width: 720, height: 640, offset: [0, 0] },
  'estimator-lines': { src: estimatorLines, width: 1512, height: 728, offset: [0, 0] },
} as const;

function DotsGridSvg() {
  const patternId = React.useId();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1479"
      height="741"
      fill="none"
      viewBox="0 0 1479 741"
      className="w-full h-full"
    >
      <defs>
        <pattern id={patternId} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.5" fill="currentColor" />
        </pattern>
      </defs>
      <path fill={`url(#${patternId})`} d="M0 0h1479v741H0z" />
    </svg>
  );
}

function getPatternColorClass(name: PatternName, tone: PatternTone): string | undefined {
  switch (name) {
    case 'logo-lines':
    case 'flow-lines':
      return tone === 'dark' ? 'text-border-inverse' : 'text-border-decor';
    case 'dots-grid':
      return 'text-text-strong';
    default:
      return undefined; // line art carries its own colour
  }
}

/**
 * Background pattern overlays derived from Figma assets, positioned absolutely behind a block and marked aria-hidden.
 * The directional ones are drawn for the Arabic frames and mirrored for English pages.
 *
 * @figma 413:323, 411:171, 428:2043, 445:40810, 448:43070, 519:39284, 445:40251, 445:40328
 */
export const Pattern = React.forwardRef<HTMLDivElement, PatternProps>(
  ({ name, tone = 'light', variant = 'hero', offset, className, ...props }, ref) => {
    const colorClass = getPatternColorClass(name, tone);
    const art = isArt(name) ? ART[name] : null;
    const isDirectional = name === 'flow-lines' || art !== null;
    const [left, top] = offset ?? art?.offset ?? [0, 0];

    return (
      <div
        ref={ref}
        aria-hidden="true"
        className={cn(
          'absolute inset-0 pointer-events-none overflow-hidden',
          colorClass,
          isDirectional && 'ltr:-scale-x-100',
          name === 'quote-lines' && 'mix-blend-overlay',
          className,
        )}
        {...props}
      >
        {name === 'flow-lines' && <FlowLinesSvg variant={variant} />}
        {art ? <img loading="lazy" decoding="async" src={toSrc(art.src)} alt="" width={art.width} height={art.height} className={cn('absolute max-w-none', art.width === 1512 && 'h-auto min-w-full')} style={{ left, top }} /> : null}
        {name === 'dots-grid' && <DotsGridSvg />}
        {name === 'logo-lines' && <LogoLines tone={tone} />}
      </div>
    );
  },
);

Pattern.displayName = 'Pattern';
