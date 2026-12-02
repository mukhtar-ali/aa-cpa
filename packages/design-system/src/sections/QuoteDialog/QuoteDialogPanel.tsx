'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { IconButton } from '../../primitives/IconButton';
import { LeadForm } from '../ContactFormLayout/LeadForm';
import type { QuoteDialogProps } from './QuoteDialog';

/** The popup itself. Loaded on first open (see QuoteDialog) so Radix Dialog and the form stay out of the initial bundle. */
export default function QuoteDialogPanel({ open, onOpenChange, title, description, closeLabel, returnFocusRef, ...form }: QuoteDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-bg-inverse/60" />
        <Dialog.Content
          // Without a description Radix expects the attribute to be cleared explicitly.
          {...(description ? {} : { 'aria-describedby': undefined })}
          onCloseAutoFocus={(event) => {
            const target = returnFocusRef?.current;
            if (target?.isConnected) {
              event.preventDefault();
              target.focus();
            }
          }}
          // Centred with auto inline margins: a translate on the inline axis moves the box the wrong way in RTL.
          className="fixed inset-x-4 top-1/2 z-50 mx-auto flex max-h-[90vh] w-auto max-w-160 -translate-y-1/2 flex-col gap-6 overflow-y-auto rounded-card bg-bg-page p-6 text-text-heading shadow-float outline-none sm:p-8"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <Dialog.Title className="text-h4 font-bold text-text-heading">{title}</Dialog.Title>
              {description ? <Dialog.Description className="text-body-md text-text-body">{description}</Dialog.Description> : null}
            </div>
            <Dialog.Close asChild>
              <IconButton label={closeLabel} icon="close" size="sm" variant="outline" />
            </Dialog.Close>
          </div>
          <LeadForm idPrefix="quote" serviceRequired messageRequired={false} showCompany {...form} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
