import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { QuoteDialog, type QuoteDialogProps } from './QuoteDialog';

const labels = { name: 'Name', mobile: 'Mobile', email: 'Email', company: 'Company', service: 'Service', servicePlaceholder: 'Choose', message: 'Details', consent: 'I agree to the privacy policy', submit: 'Send request', required: 'Required', invalidMobile: 'Invalid mobile', invalidEmail: 'Invalid email', summaryTitle: 'Please fix', success: 'Thank you', failure: 'Could not send', verify: 'Verify you are human' };
const services = [{ value: 'audit', label: 'Audit' }, { value: 'zakat', label: 'Zakat' }];
const base: QuoteDialogProps = { open: true, onOpenChange: () => {}, title: 'Get a quote', description: 'Tell us what you need', closeLabel: 'Close', labels, services, onSubmit: async () => {} };

async function fillContact(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(/^Name/, {}, { timeout: 5000 }), 'Sara');
  await user.type(screen.getByLabelText(/Mobile/), '0555346560');
  await user.type(screen.getByLabelText(/Email/), 'sara@example.com');
  await user.click(screen.getByLabelText(/privacy policy/));
}

describe('QuoteDialog', () => {
  it('renders nothing until it is first opened', () => {
    render(<QuoteDialog {...base} open={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is a named dialog whose service is preselected', async () => {
    render(<QuoteDialog {...base} defaultService="zakat" />);
    // The panel is lazy-loaded; on a busy full-suite run the first import takes longer than the 1 s default.
    expect(await screen.findByRole('dialog', { name: 'Get a quote' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByLabelText(/Service/)).toHaveValue('zakat');
  });

  it('requires a service but not the details', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<QuoteDialog {...base} onSubmit={onSubmit} />);
    await fillContact(user);
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Service: Required' })).toHaveAttribute('href', '#quote-service');

    await user.selectOptions(screen.getByLabelText(/Service/), 'audit');
    await user.type(screen.getByLabelText(/Company/), ' Najd Co ');
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Thank you'));
    expect(onSubmit.mock.calls[0]![0]).toMatchObject({ name: 'Sara', service: 'audit', company: 'Najd Co', message: '', consent: true, website: '' });
  });

  it('waits for the verification widget, sends its token and asks for a new one after a failure', async () => {
    const onSubmit = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(
      <QuoteDialog
        {...base}
        defaultService="audit"
        onSubmit={onSubmit}
        challenge={({ onToken, attempt }) => (
          <button type="button" onClick={() => onToken(`token-${attempt}`)}>
            I am human
          </button>
        )}
      />,
    );
    await fillContact(user);
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    expect(onSubmit).not.toHaveBeenCalled();
    // In the error summary and under the widget.
    expect(screen.getAllByText('Verify you are human')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'I am human' }));
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not send');
    expect(onSubmit.mock.calls[0]![0].turnstileToken).toBe('token-0');

    // The used token is gone until the widget answers again.
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'I am human' }));
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit.mock.calls[1]![0].turnstileToken).toBe('token-1');
  });

  it('closes with the close button and with Escape', async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<QuoteDialog {...base} onOpenChange={onOpenChange} />);
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it.each(['ar', 'en'])('has no axe violations in %s', async (lang) => {
    render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <QuoteDialog {...base} />
      </div>,
    );
    expect(await axe(await screen.findByRole('dialog'))).toHaveNoViolations();
  });
});
