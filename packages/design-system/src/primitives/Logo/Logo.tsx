import * as React from 'react';
import onDark from '../../../assets/brand/logo-on-dark.svg';
import onLight from '../../../assets/brand/logo-on-light.svg';
import enOnDark from '../../../assets/brand/logo-en-on-dark.svg';
import enOnLight from '../../../assets/brand/logo-en-on-light.svg';

type Asset = string | { src: string };
const toSrc = (asset: Asset): string => (typeof asset === 'string' ? asset : asset.src);

/** Asset and native size per language and variant. The English lock-up is 350 x 77 in Figma, drawn 60 high. */
const ASSETS = {
  ar: { 'on-dark': { asset: onDark, width: 264 }, 'on-light': { asset: onLight, width: 237 } },
  en: { 'on-dark': { asset: enOnDark, width: 273 }, 'on-light': { asset: enOnLight, width: 273 } },
} as const;

export interface LogoProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  /** `on-dark` for dark sections, `on-light` for the page background. */
  variant: 'on-dark' | 'on-light';
  /** Accessible name, for example the company name. */
  label: string;
  /** Which lock-up to show: the Arabic one (default) or the English one. */
  lang?: 'ar' | 'en';
}

/**
 * Brand logo. Arabic: Figma 330:11340 on dark (264 x 60), 78:197 on light (237 x 60). English: Figma 630:3448 on dark
 * (350 x 77, drawn 273 x 60); the on-light version recolours its white lettering to the brand's dark teal. The SVGs are
 * referenced as assets so the brand colours stay out of component source. Wrap in a link to the home page in headers
 * and footers.
 *
 * @figma 330:11340, 78:197, 630:3448
 */
export const Logo = React.forwardRef<HTMLImageElement, LogoProps>(({ variant, label, lang = 'ar', className, ...props }, ref) => {
  const { asset, width } = ASSETS[lang][variant];
  return <img ref={ref} src={toSrc(asset as Asset)} alt={label} width={width} height={60} className={className} {...props} />;
});
Logo.displayName = 'Logo';
