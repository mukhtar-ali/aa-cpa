import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { SurfaceCard } from './SurfaceCard';

describe('SurfaceCard', () => {
  it('renders a rounded white surface card with subtle border and configurable gap', () => {
    const { rerender } = render(<SurfaceCard data-testid="card">Content</SurfaceCard>);
    const card = screen.getByTestId('card');
    expect(card).toHaveClass('rounded-section', 'border', 'border-solid', 'border-border-subtle', 'bg-bg-surface', 'gap-10');
    rerender(
      <SurfaceCard data-testid="card" gap="md">
        Content
      </SurfaceCard>,
    );
    expect(screen.getByTestId('card')).toHaveClass('gap-8');
  });

  it.each(['ar', 'en'] as const)('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <SurfaceCard>
          <p>{lang === 'ar' ? 'محتوى البطاقة' : 'Card content'}</p>
        </SurfaceCard>
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
