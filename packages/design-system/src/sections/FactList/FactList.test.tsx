import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { FactList } from './FactList';

const items = [
  { label: 'Department', value: 'Audit' },
  { label: 'Location', value: 'Riyadh' },
  { label: 'Experience', value: '3–5 years' },
];

describe('FactList', () => {
  it('renders a semantic description list on the ice card surface with muted labels', () => {
    const { container } = render(<FactList items={items} />);
    const dl = container.querySelector('dl');
    expect(dl).not.toBeNull();
    expect(dl).toHaveClass('rounded-card', 'bg-bg-surface-ice');
    expect(screen.getByText('Department').tagName).toBe('DT');
    expect(screen.getByText('Department')).toHaveClass('text-body-sm', 'text-text-muted');
    expect(screen.getByText('Audit').tagName).toBe('DD');
    expect(screen.getByText('Audit')).toHaveClass('text-body-md', 'font-bold', 'text-text-heading');
  });

  it('skips empty values and returns null when empty', () => {
    const { container, rerender } = render(<FactList items={[{ label: 'A', value: '' }, { label: 'B', value: 'Yes' }]} />);
    expect(screen.queryByText('A')).toBeNull();
    expect(screen.getByText('B')).toBeInTheDocument();
    rerender(<FactList items={[{ label: 'A', value: '' }]} />);
    expect(container.firstChild).toBeNull();
  });

  it.each(['ar', 'en'] as const)('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <FactList
          items={
            lang === 'ar'
              ? [{ label: 'القسم', value: 'المراجعة' }, { label: 'الموقع', value: 'الرياض' }]
              : items
          }
        />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
