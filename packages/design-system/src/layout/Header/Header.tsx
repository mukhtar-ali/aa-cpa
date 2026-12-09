import * as React from 'react';
import { cn } from '../../lib/cn';
import { Button } from '../../primitives/Button';
import type { ActionRef, NavItem } from '../../types';
import { Container } from '../Container';
import { MobileNav } from '../MobileNav';

export interface HeaderProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /** Logo element (usually `<Logo>` inside a link to the home page). */
  logo: React.ReactNode;
  nav: NavItem[];
  cta: ActionRef;
  /** Optional `UtilityBar` rendered above the main row. */
  utility?: React.ReactNode;
  /** Language switch element shown after the CTA (and inside the mobile panel). */
  localeSwitch?: React.ReactNode;
  /** Show the language switch in the desktop bar too. Off when the utility bar already carries it (Figma 411:169). The mobile menu always has it. */
  desktopLocaleSwitch?: boolean;
  menuLabel: string;
  closeLabel: string;
  /** Accessible name of the main navigation landmark. */
  navLabel: string;
  /** `hero` sits on a dark photo (white text, transparent); `solid` uses the page background. Default `solid`. */
  theme?: 'hero' | 'solid';
}

/**
 * Site header (Figma 411:3807): logo at the inline start, nav links (Body/Medium Bold, 40 px gaps), call-to-action and language
 * switch at the end. Below `lg` the nav collapses into the `MobileNav` side sheet. Server shell; only MobileNav is client.
 * Active item uses colour only (`text-text-link` on `solid`, `text-emerald-400` on `hero`, no underline). Header height is not specified in the frames (to verify).
 *
 * @figma 2:3, 411:3807
 */
export const Header = React.forwardRef<HTMLElement, HeaderProps>(
  ({ logo, nav, cta, utility, localeSwitch, desktopLocaleSwitch = true, menuLabel, closeLabel, navLabel, theme = 'solid', className, ...props }, ref) => {
    const hero = theme === 'hero';
    return (
      <header
        ref={ref}
        data-theme={theme}
        className={cn('relative z-30 w-full', hero ? 'text-text-on-action' : 'border-b border-border-decor bg-bg-page text-text-heading', className)}
        {...props}
      >
        {utility}
        <Container className="flex min-h-22.5 items-center justify-between gap-3 sm:gap-6">
          <div className="min-w-0 shrink [&_img]:h-auto [&_img]:max-w-full">{logo}</div>
          <nav aria-label={navLabel} className="hidden lg:block">
            {/* Seven menu items and the button must stay on one line from lg. */}
            <ul className="flex items-center gap-4 xl:gap-10">
              {nav.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  <a
                    href={item.href}
                    aria-current={item.active ? 'page' : undefined}
                    className={cn(
                      'text-body-md font-bold whitespace-nowrap transition-opacity duration-(--motion-duration-fast) ease-standard hover:opacity-80',
                      item.active && (hero ? 'text-emerald-400' : 'text-text-link'),
                    )}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden items-center gap-4 lg:flex xl:gap-6">
            <Button href={cta.href} size="sm" variant={cta.variant ?? 'primary'} className="whitespace-nowrap">
              {cta.label}
            </Button>
            {desktopLocaleSwitch ? localeSwitch : null}
          </div>
          <MobileNav className="lg:hidden" nav={nav} cta={cta} localeSwitch={localeSwitch} menuLabel={menuLabel} closeLabel={closeLabel} navLabel={navLabel} theme={theme} />
        </Container>
      </header>
    );
  },
);
Header.displayName = 'Header';
