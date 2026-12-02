import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { FeaturedNews } from './FeaturedNews';

const make = (id: string, title: string) => ({ id, title, category: 'Audit', date: '2026-10-12', image: { src: `/${id}.jpg`, alt: `Photo ${id}`, width: 640, height: 360 }, href: `/news/${id}`, excerpt: 'An excerpt about the article.' });
const props = { featured: make('f', 'Featured article title'), latest: [make('l1', 'Latest one'), make('l2', 'Latest two'), make('l3', 'Latest three')], latestTitle: 'Latest articles', locale: 'en' as const };

describe('FeaturedNews', () => {
  it('shows the featured article over its photo: category, linked title and date', () => {
    render(<FeaturedNews {...props} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Featured article title' })).toHaveClass('text-h5', 'font-bold');
    expect(screen.getByRole('link', { name: 'Featured article title' })).toHaveAttribute('href', '/news/f');
    expect(screen.getAllByText('October 12, 2026', { selector: 'time' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('img', { name: 'Photo f' })).toHaveClass('aspect-[752/500]', 'object-cover');
  });

  it('writes the given line under the title instead of the date alone', () => {
    render(<FeaturedNews {...props} featuredMeta="12 October · 6 min read" />);
    expect(screen.getByText('12 October · 6 min read')).toHaveAttribute('dateTime', '2026-10-12');
  });

  it('lists the latest articles as compact rows in a dark panel, the last without a divider', () => {
    render(<FeaturedNews {...props} />);
    const panel = screen.getByRole('complementary');
    expect(panel).toHaveClass('bg-bg-feature');
    expect(within(panel).getByRole('heading', { level: 2, name: 'Latest articles' })).toBeInTheDocument();
    const rows = within(panel).getAllByRole('article');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveClass('border-b');
    expect(rows[2]).not.toHaveClass('border-b');
  });

  it('has no panel without other articles', () => {
    render(<FeaturedNews {...props} latest={[]} />);
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it.each(['ar', 'en'] as const)('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <FeaturedNews {...props} locale={lang} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
