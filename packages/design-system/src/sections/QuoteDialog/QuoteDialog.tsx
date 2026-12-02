'use client';

import * as React from 'react';
import type { LeadFormProps } from '../ContactFormLayout/LeadForm';

export interface QuoteDialogProps extends Pick<LeadFormProps, 'labels' | 'services' | 'defaultService' | 'onSubmit' | 'action' | 'landingPath' | 'hiddenFields' | 'serverState' | 'submitTimeoutMs' | 'challenge'> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  closeLabel: string;
  /** Element that gets focus back when the popup closes (the link that opened it). */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

const QuoteDialogPanel = React.lazy(() => import('./QuoteDialogPanel'));

/**
 * "Get a quote" popup (Radix Dialog: focus trap, Escape closes, focus returns to the opener): contact details, the wanted
 * service, optional company and details, and consent. The form starts empty each time it opens, with `defaultService`
 * preselected. Not in the approved Figma frames: designed in code on the contact form's controls, pending client review.
 */
export function QuoteDialog(props: QuoteDialogProps) {
  const [loaded, setLoaded] = React.useState(props.open);
  if (props.open && !loaded) setLoaded(true);
  return loaded ? (
    <React.Suspense fallback={null}>
      <QuoteDialogPanel {...props} />
    </React.Suspense>
  ) : null;
}
