'use client';

import * as React from 'react';
import { cn } from '../../lib/cn';
import { Button } from '../../primitives/Button';
import { Container } from '../Container';

export interface ConsentBannerTexts {
  /** Optional header title, e.g. "Privacy & Cookies" / "ملفات تعريف الارتباط والخصوصية" */
  title?: string;
  /** Explanatory description of cookie usage */
  description: string;
  /** Label for accepting all categories, e.g. "Accept all" / "قبول الكل" */
  acceptAll: string;
  /** Label for rejecting non-essential cookies, e.g. "Reject non-essential" / "رفض غير الأساسية" */
  rejectAll: string;
  /** Label for opening preferences modal, e.g. "Preferences" / "تخصيص الخيارات" */
  customize: string;
}

export interface ConsentBannerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Whether the banner is currently displayed. */
  open: boolean;
  /** Bilingual texts supplied via props. */
  texts: ConsentBannerTexts;
  /** Handler when user accepts all optional categories. */
  onAcceptAll: () => void;
  /** Handler when user rejects optional categories. */
  onRejectAll: () => void;
  /** Handler when user clicks customize / preferences. */
  onCustomize: () => void;
  className?: string;
}

const BANNER_HEIGHT_VAR = '--consent-banner-height';

/**
 * Non-modal cookie consent banner displayed as a compact bottom bar while open.
 *
 * Decision note: There is no approved Figma frame for the consent banner. This component extends
 * the established visual language using the standard surface (`bg-bg-surface`), border (`border-border-decor`),
 * elevation shadow (`shadow-float`), and standard button primitives (`Button`).
 * While open, it measures its height into `--consent-banner-height` on `document.documentElement` so the
 * page reserves matching bottom padding (`body`) and `scroll-padding-bottom` (`html`), preventing the banner
 * from obscuring hero CTAs, form submit buttons, or footer controls at any viewport width.
 */
export const ConsentBanner = React.forwardRef<HTMLDivElement, ConsentBannerProps>(
  ({ open, texts, onAcceptAll, onRejectAll, onCustomize, className, ...props }, ref) => {
    const innerRef = React.useRef<HTMLDivElement | null>(null);

    const setRefs = React.useCallback(
      (node: HTMLDivElement | null) => {
        innerRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
      },
      [ref],
    );

    React.useEffect(() => {
      if (typeof document === 'undefined') return;
      const root = document.documentElement;
      if (!open) {
        root.style.removeProperty(BANNER_HEIGHT_VAR);
        return;
      }

      const el = innerRef.current;
      const syncHeight = () => {
        const h = el ? Math.ceil(el.getBoundingClientRect().height) : 0;
        if (h > 0) root.style.setProperty(BANNER_HEIGHT_VAR, `${h}px`);
      };

      syncHeight();
      if (!el || typeof ResizeObserver === 'undefined') {
        return () => root.style.removeProperty(BANNER_HEIGHT_VAR);
      }

      const observer = new ResizeObserver(syncHeight);
      observer.observe(el);
      return () => {
        observer.disconnect();
        root.style.removeProperty(BANNER_HEIGHT_VAR);
      };
    }, [open]);

    if (!open) return null;

    return (
      <aside
        ref={setRefs}
        role="region"
        aria-label={texts.title || 'Cookie consent'}
        className={cn(
          'fixed inset-x-0 bottom-0 z-30 border-t border-border-decor bg-bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-float backdrop-blur-sm',
          className,
        )}
        {...props}
      >
        <Container className="flex flex-col gap-2 py-2.5 sm:gap-2.5 sm:py-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:py-3.5">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {texts.title ? (
              <h2 className="text-body-sm font-bold text-text-heading">{texts.title}</h2>
            ) : null}
            <p className="text-body-xs text-text-body sm:text-body-sm">{texts.description}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">
            <Button variant="primary" size="sm" onClick={onAcceptAll}>
              {texts.acceptAll}
            </Button>
            <Button variant="secondary" size="sm" onClick={onRejectAll}>
              {texts.rejectAll}
            </Button>
            <Button variant="link" size="sm" onClick={onCustomize}>
              {texts.customize}
            </Button>
          </div>
        </Container>
      </aside>
    );
  },
);

ConsentBanner.displayName = 'ConsentBanner';
