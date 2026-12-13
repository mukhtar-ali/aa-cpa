import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { PageHero } from './PageHero';

const image = { src: '/hero.jpg', alt: '', width: 1512, height: 420, decorative: true };

describe('PageHero', () => {
  it('renders the title as the page h1 with the supporting sentence under it', () => {
    render(<PageHero title="Licensed, local, accountable" subtitle="The firm Saudi companies turn to." image={image} />);
    const h1 = screen.getByRole('heading', { level: 1, name: 'Licensed, local, accountable' });
    expect(h1).toHaveClass('text-h1', 'text-text-inverse');
    expect(screen.getByText('The firm Saudi companies turn to.')).toHaveClass('text-body-lg', 'text-text-inverse');
  });

  it('uses the photo as a decorative background under an 81 % dark overlay', () => {
    const { container } = render(<PageHero title="T" image={image} />);
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('alt', '');
    expect(img.parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(img).toHaveClass('object-cover');
    expect(container.querySelector('[data-overlay]')).toHaveClass('bg-bg-hero/81');
  });

  it('is at least 420 px high with the text 96 px above its lower edge, 24 px between lines', () => {
    const { container } = render(<PageHero title="T" subtitle="S" image={image} />);
    const inner = container.querySelector('section > div:last-child')!;
    expect(inner).toHaveClass('min-h-105', 'justify-end', 'pb-24', 'gap-6');
  });

  it('keeps the title, breadcrumbs and action when there is no photo', () => {
    const { container } = render(
      <PageHero title="T" breadcrumbs={[{ label: 'Home', href: '/' }]} breadcrumbsLabel="Breadcrumb" action={{ label: 'Request a quote', href: '/quote' }} />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'T' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a quote' })).toHaveAttribute('href', '/quote');
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('[data-overlay]')).toBeNull();
    expect(container.querySelector('section')).toHaveClass('bg-bg-hero');
  });

  it('omits optional parts when absent', () => {
    const { container } = render(<PageHero title="T" image={image} />);
    expect(container.querySelector('nav')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(container.querySelectorAll('p')).toHaveLength(0);
  });

  it('renders breadcrumbs (dark) and one action', () => {
    render(
      <PageHero
        title="T"
        image={image}
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }]}
        breadcrumbsLabel="Breadcrumb"
        action={{ label: 'Request a quote', href: '/quote' }}
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a quote' })).toHaveAttribute('href', '/quote');
  });

  it.each(['ar', 'en'])('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <PageHero
          title={lang === 'ar' ? 'مرخّصون، محليّون، ومسؤولون بالاسم' : 'Licensed, local, accountable'}
          subtitle={lang === 'ar' ? 'الشركة التي تلجأ إليها المنشآت السعودية.' : 'The firm Saudi companies turn to.'}
          image={image}
          breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }]}
          breadcrumbsLabel="Breadcrumb"
          action={{ label: 'Contact', href: '/contact' }}
        />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('warns in development when breadcrumbs are given without a label, and still renders the page', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<PageHero title="T" subtitle="S" image={image} breadcrumbs={[{ label: 'Home', href: '/' }]} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('breadcrumbsLabel'));
    expect(screen.queryByRole('navigation')).toBeNull();
    warn.mockRestore();
  });
});
