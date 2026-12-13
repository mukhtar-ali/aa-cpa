import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { Notice } from './Notice';

describe('Notice', () => {
  it('renders an ice notice paragraph with rounded-cta and text-body-sm', () => {
    render(
      <Notice lang="en" dir="ltr">
        This content is currently available in Arabic only
      </Notice>,
    );
    const el = screen.getByText('This content is currently available in Arabic only');
    expect(el.tagName).toBe('P');
    expect(el).toHaveClass('rounded-cta', 'bg-bg-surface-ice', 'p-4', 'text-body-sm');
    expect(el).toHaveAttribute('lang', 'en');
    expect(el).toHaveAttribute('dir', 'ltr');
  });

  it('renders a titled callout card with stretched link when title and href are provided', () => {
    render(
      <Notice title="Have a question?" href="/en/contact">
        Write to our team before applying.
      </Notice>,
    );
    const link = screen.getByRole('link', { name: 'Have a question?' });
    expect(link).toHaveAttribute('href', '/en/contact');
    expect(link).toHaveClass('after:absolute', 'after:inset-0');
    expect(screen.getByText('Write to our team before applying.')).toHaveClass('text-body-sm', 'text-text-body');
  });

  it.each(['ar', 'en'] as const)('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <Notice>{lang === 'ar' ? 'هذا المحتوى متاح بالعربية فقط حاليًا' : 'This content is currently available in Arabic only'}</Notice>
        <Notice title={lang === 'ar' ? 'لديك سؤال؟' : 'Have a question?'} href={`/${lang}/contact`}>
          {lang === 'ar' ? 'تواصل مع فريقنا.' : 'Contact our team.'}
        </Notice>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
