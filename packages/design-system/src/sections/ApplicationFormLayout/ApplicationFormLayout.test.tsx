import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { ApplicationFormLayout } from './ApplicationFormLayout';

const labels = { name: 'Name', mobile: 'Mobile', email: 'Email', coverLetter: 'Cover letter', cv: 'CV', consent: 'I agree', submit: 'Apply', required: 'Required', invalidMobile: 'Invalid mobile', invalidEmail: 'Invalid email', tooLong: 'Too long', summaryTitle: 'Please fix', success: 'Application received', failure: 'Could not send' };
const uploadMessages = { prompt: 'Drag a file or', promptAction: 'browse', hint: 'PDF or Word, up to 5 MB', uploaded: (f: File) => `${f.name} attached`, remove: 'Remove', tooLarge: (f: File) => `${f.name} too large`, wrongType: (f: File) => `${f.name} wrong type` };

describe('ApplicationFormLayout', () => {
  it('renders the form with uppercase method="POST" to match React server-action SSR', () => {
    const { container } = render(<ApplicationFormLayout title="Apply" labels={labels} uploadMessages={uploadMessages} onSubmit={vi.fn()} />);
    expect(container.querySelector('form')).toHaveAttribute('method', 'POST');
  });

  it('requires fields and the CV', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<ApplicationFormLayout title="Apply" labels={labels} uploadMessages={uploadMessages} onSubmit={onSubmit} />);
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Please fix')).toBeInTheDocument();
    expect(screen.getAllByText('Required').length).toBeGreaterThanOrEqual(5);
  });

  it('submits with the CV and shows success', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    const { container } = render(<ApplicationFormLayout title="Apply" labels={labels} uploadMessages={uploadMessages} onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText(/Name/), 'Sara');
    await user.type(screen.getByLabelText(/Mobile/), '0555346560');
    await user.type(screen.getByLabelText(/Email/), 'sara@example.com');
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, new File(['x'], 'cv.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByLabelText(/I agree/));
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Application received'));
    expect(onSubmit.mock.calls[0]![0].cv.name).toBe('cv.pdf');
    expect(onSubmit.mock.calls[0]![0].website).toBe('');
  });

  it.each(['ar', 'en'])('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <ApplicationFormLayout title="Apply" labels={labels} uploadMessages={uploadMessages} onSubmit={vi.fn()} aside={<p>Job</p>} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows a server field error on that field with aria-invalid and aria-describedby', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ fieldErrors: { name: 'Too long' } });
    const user = userEvent.setup();
    const { container } = render(<ApplicationFormLayout title="Apply" labels={labels} uploadMessages={uploadMessages} onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText(/Name/), 'Sara');
    await user.type(screen.getByLabelText(/Mobile/), '055 123 4567');
    await user.type(screen.getByLabelText(/Email/), 'sara@example.com');
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, new File(['x'], 'cv.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByLabelText(/I agree/));
    await user.click(screen.getByRole('button', { name: 'Apply' }));

    const nameInput = screen.getByLabelText(/Name/);
    await waitFor(() => expect(nameInput).toHaveAttribute('aria-invalid', 'true'));
    const errorEl = document.getElementById(nameInput.getAttribute('aria-describedby')!);
    expect(errorEl).toHaveTextContent('Too long');
    expect(screen.getByRole('alert')).toHaveTextContent('Name: Too long');
  });

  it('hides the upload progress bar when uploadProgress is undefined', () => {
    render(<ApplicationFormLayout title="Apply" labels={{ ...labels, uploading: 'Uploading… {percent}%' }} uploadMessages={uploadMessages} onSubmit={vi.fn()} />);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it.each([
    ['en', 'Uploading… {percent}%', 'Uploading… 60%'],
    ['ar', 'جارٍ رفع الملف… {percent}%', 'جارٍ رفع الملف… 60%'],
  ] as const)('shows upload progress value, tokens, reduced-motion class and localised label in %s', async (lang, template, expected) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <ApplicationFormLayout
          title="Apply"
          locale={lang}
          uploadProgress={60}
          labels={{ ...labels, uploading: template }}
          uploadMessages={uploadMessages}
          onSubmit={vi.fn()}
        />
      </div>,
    );
    const bar = screen.getByRole('progressbar', { name: expected });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '60');
    expect(bar).toHaveClass('bg-pine-200');
    const fill = bar.firstElementChild as HTMLElement;
    expect(fill).toHaveClass('bg-accent-progress', 'motion-reduce:transition-none');
    expect(fill.style.width).toBe('60%');
    expect(screen.getByText(expected)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
