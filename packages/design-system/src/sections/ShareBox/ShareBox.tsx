'use client';

import * as React from 'react';
import { cn } from '../../lib/cn';
import { Pattern } from '../../layout/Pattern';
import { IconButton } from '../../primitives/IconButton';

export interface ShareBoxLabels {
  /** Accessible names of the four buttons. */
  copyLink: string;
  whatsapp: string;
  linkedin: string;
  x: string;
  /** Label of the copy button in the link field (dark card), for example "Copy". */
  copy: string;
  /** Shown after copying, announced politely, for example "Link copied". */
  copied: string;
  /** Shown when the browser refuses to copy, for example "Could not copy, select the link instead". */
  copyFailed?: string;
  /** Name of the read-only link field (dark card), for example "Page link". Defaults to `copyLink`. */
  linkField?: string;
}

export interface ShareBoxProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Absolute URL of the page to share. */
  url: string;
  title: string;
  /** Text sent to WhatsApp and X. Defaults to `title`; pass the article title when `title` is a heading such as "Share this article". */
  shareText?: string;
  description?: string;
  labels: ShareBoxLabels;
  /** `bar` = light ice strip inside the article (506:3982); `card` = dark sidebar card with a link field (506:4011). */
  /** `bar` is the ice strip under an article, `card` the dark card of the sidebar, `inline` the bare row beside the author, `side` the white card of a job page. */
  variant?: 'bar' | 'card' | 'inline' | 'side';
  /** Read out but not shown (`inline` on a job page, Figma 514:3194). */
  hideTitle?: boolean;
}

export function shareLinks(url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return {
    whatsapp: `https://wa.me/?text=${t}%20${u}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    x: `https://x.com/intent/post?url=${u}&text=${t}`,
  };
}

/**
 * Share box: copy-link, WhatsApp, LinkedIn and X buttons (44 px circles). The dark card variant adds a read-only link field with a copy
 * button. Copying uses the Clipboard API and announces the result.
 *
 * @figma 506:3982, 506:4011, 505:3864
 */
export function ShareBox({ url, title, shareText, description, labels, variant = 'bar', hideTitle = false, className, ...props }: ShareBoxProps) {
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
  const headingId = React.useId();
  const links = shareLinks(url, shareText ?? title);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState('copied');
      // Reset so a second copy is announced again.
      window.setTimeout(() => setCopyState('idle'), 2500);
    } catch {
      setCopyState('failed');
      window.setTimeout(() => setCopyState('idle'), 4000);
    }
  };
  const dark = variant === 'card';
  const inline = variant === 'inline';
  const side = variant === 'side';
  const variantProp = 'outline';
  const icon = (key: 'copy' | 'whatsapp' | 'linkedin' | 'x') =>
    key === 'copy' ? (
      <IconButton key={key} label={labels.copyLink} icon="link" variant={variantProp} className="size-11" onClick={copy} />
    ) : (
      <IconButton key={key} label={labels[key]} icon={key} variant={variantProp} className="size-11" href={links[key]} external />
    );
  // Figma orders the row from the inline start: link first on the dark card, last in the header and the bar.
  const order = ['copy', 'whatsapp', 'linkedin', 'x'] as const;
  const icons = <div className="flex gap-2.5">{(dark || side ? [...order] : [...order].reverse()).map(icon)}</div>;
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'relative isolate flex flex-col overflow-hidden',
        inline ? 'flex-row flex-wrap items-center gap-4 text-text-heading' : 'gap-5 rounded-cta',
        dark && 'bg-bg-inverse p-6 pb-9 text-text-inverse',
        variant === 'bar' && 'bg-bg-surface-ice px-6 py-5 text-text-heading',
        side && 'border border-solid border-border-subtle bg-bg-surface p-6 text-text-heading',
        className,
      )}
      {...props}
    >
      {dark ? <Pattern name="ribbon-dark" className="-z-10" /> : null}
      {inline ? (
        <>
          <h2 id={headingId} className={hideTitle ? 'sr-only' : 'text-body-sm font-bold text-text-muted'}>
            {title}
          </h2>
          {icons}
        </>
      ) : (
        <div className={cn('flex flex-col gap-5', side && 'gap-4', !dark && !side && 'sm:flex-row sm:items-center sm:justify-between sm:gap-6')}>
          <div className="flex flex-col gap-1">
            <h2 id={headingId} className={cn(dark ? 'text-h5' : 'text-body-lg', 'font-bold')}>{title}</h2>
            {description ? <p className={cn('text-body-sm', dark ? 'text-text-inverse-muted' : side ? 'text-text-muted' : 'text-text-body')}>{description}</p> : null}
          </div>
          {icons}
        </div>
      )}
      {dark ? (
        <div className="mt-1 flex items-center gap-2 rounded-pill border border-solid border-border-inverse-strong p-1.25">
          <input readOnly value={url} dir="ltr" aria-label={labels.linkField ?? labels.copyLink} className="min-w-0 flex-1 bg-transparent px-4 text-end text-body-sm font-light text-text-inverse-muted outline-none" />
          <button type="button" onClick={copy} className="h-10 min-w-20 shrink-0 rounded-card bg-bg-page px-5 text-body-sm font-bold text-text-strong">
            {copyState === 'copied' ? labels.copied : labels.copy}
          </button>
        </div>
      ) : null}
      {side && copyState === 'copied' ? (
        <p aria-hidden="true" className="rounded-thumb-lg bg-bg-surface-ice px-4 py-1.5 text-center text-body-xs text-text-accent">
          ✓ {labels.copied}
        </p>
      ) : null}
      <p role="status" className="sr-only">
        {copyState === 'copied' ? labels.copied : copyState === 'failed' ? (labels.copyFailed ?? '') : ''}
      </p>
    </section>
  );
}
