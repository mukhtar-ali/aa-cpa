import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { FigureCard } from './FigureCard';

const image = { src: '/partner.jpg', alt: 'Managing partner', width: 640, height: 480 };

describe('FigureCard', () => {
  it('renders a framed figure with rounded-cta, inverse surface and caption lines', () => {
    render(<FigureCard image={image} caption={'Abdulrahman Al-Shabibshiri\nLicensed CPA'} subtitle="License #123" />);
    const figure = screen.getByRole('figure');
    expect(figure).toHaveClass('rounded-cta', 'bg-bg-inverse', 'text-text-inverse');
    expect(screen.getByRole('img', { name: 'Managing partner' })).toHaveAttribute('src', '/partner.jpg');
    expect(screen.getByText('Abdulrahman Al-Shabibshiri')).toHaveClass('text-body-md', 'font-bold', 'text-text-inverse');
    expect(screen.getByText('Licensed CPA')).toHaveClass('text-body-sm', 'text-text-inverse-muted');
    expect(screen.getByText('License #123')).toHaveClass('text-body-sm', 'text-text-inverse-muted');
  });

  it('omits figcaption when no caption or subtitle is provided', () => {
    const { container } = render(<FigureCard image={image} />);
    expect(container.querySelector('figcaption')).toBeNull();
  });

  it.each(['ar', 'en'] as const)('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <FigureCard
          image={{ ...image, alt: lang === 'ar' ? 'الشريك المدير' : 'Managing partner' }}
          caption={lang === 'ar' ? 'عبدالرحمن الشبيبشيري\nمحاسب قانوني مرخّص' : 'Abdulrahman Al-Shabibshiri\nLicensed CPA'}
        />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
