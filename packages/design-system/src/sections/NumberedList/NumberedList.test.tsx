import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { NumberedList } from './NumberedList';

const items = [
  { title: 'Clarity first.', body: 'Plain advice before deadlines.' },
  { title: 'Partner access.', body: 'Direct review by the signing partner.' },
  { title: 'No surprises.', body: 'Fixed milestones agreed up front.' },
];

describe('NumberedList', () => {
  it('renders numbered rows with border-border-subtle and emerald-500 numerals in light tone', () => {
    render(<NumberedList items={items} locale="en" />);
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveClass('border-b', 'border-solid', 'border-border-subtle', 'last:border-b-0');
    expect(rows[0]!.querySelector('span[aria-hidden="true"]')).toHaveTextContent('1');
    expect(rows[0]!.querySelector('span[aria-hidden="true"]')).toHaveClass('text-h1', 'font-bold', 'text-emerald-500');
    expect(screen.getByRole('heading', { level: 3, name: 'Clarity first.' })).toBeInTheDocument();
  });

  it('matches the dark About commitments styling in inverse tone', () => {
    render(<NumberedList items={items} tone="inverse" locale="ar" />);
    const rows = screen.getAllByRole('listitem');
    expect(rows[0]).toHaveClass('border-bg-surface-ice/20', 'pt-3.5', 'pb-11.75');
    expect(rows[1]).toHaveClass('pt-9.25', 'pb-8.25');
    expect(rows[2]).toHaveClass('pt-6.5');
    expect(rows[2]!.querySelector('div')).toHaveClass('text-emerald-100');
    expect(rows[0]!.querySelector('div')).toHaveClass('text-emerald-50');
  });

  it('returns null when empty', () => {
    const { container } = render(<NumberedList items={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it.each(['ar', 'en'] as const)('has no axe violations in %s (light and inverse)', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <NumberedList items={items} locale={lang} />
        <div className="bg-bg-inverse text-text-inverse">
          <NumberedList items={items} tone="inverse" locale={lang} />
        </div>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
