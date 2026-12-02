'use client';

import * as React from 'react';
import { cn } from '../../lib/cn';
import { LeadForm, type LeadFormProps } from './LeadForm';

export type { ContactFormLabels, ContactFormValues, LeadFormServerState } from './LeadForm';

export interface ContactFormLayoutProps
  extends Omit<React.HTMLAttributes<HTMLElement>, 'title' | 'onSubmit'>,
    Pick<LeadFormProps, 'labels' | 'services' | 'defaultService' | 'onSubmit' | 'action' | 'landingPath' | 'hiddenFields' | 'serverState' | 'submitTimeoutMs' | 'challenge' | 'messageMinLength' | 'showCompany' | 'paired'> {
  title: string;
  description?: string;
  /** Side content (contact items, office cards) shown next to the form from `lg`. */
  aside?: React.ReactNode;
}

/**
 * Contact form with its page layout: form at the inline start, optional aside at the end. Validates name, Saudi mobile, email, message and
 * consent, shows an error summary that takes focus, announces success or failure, and submits a honeypot field and the time spent so the
 * backend can reject bots. The form frame (524:3651) was too large to read: fields follow the shared control styles (to verify).
 *
 * @figma 524:3651 (unverified)
 */
export function ContactFormLayout({ title, description, labels, services, defaultService, onSubmit, action, landingPath, hiddenFields, serverState, aside, submitTimeoutMs, challenge, messageMinLength, showCompany, paired, className, ...props }: ContactFormLayoutProps) {
  return (
    <section className={cn('grid items-start gap-12 lg:gap-x-6', aside && 'lg:grid-cols-[28.8125rem_1fr]', className)} {...props}>
      {aside ? <aside className="flex min-w-0 flex-col gap-8">{aside}</aside> : null}
      <div className="flex min-w-0 flex-col gap-6 rounded-section border border-solid border-border-subtle bg-bg-surface p-6 lg:p-9.75">
        <div className="flex flex-col gap-1">
          <h2 className="text-h4 font-bold text-text-heading">{title}</h2>
          {description ? <p className="text-body-sm text-text-muted">{description}</p> : null}
        </div>
        <LeadForm idPrefix="contact" labels={labels} services={services} defaultService={defaultService} onSubmit={onSubmit} action={action} landingPath={landingPath} hiddenFields={hiddenFields} serverState={serverState} submitTimeoutMs={submitTimeoutMs} challenge={challenge} messageMinLength={messageMinLength} showCompany={showCompany} paired={paired} />
      </div>
    </section>
  );
}
