import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { TeamSection, type TeamSectionProps } from './TeamSection';

const photo = (n: number) => ({ src: `/p${n}.jpg`, alt: `Photo ${n}`, width: 267, height: 130 });
const props: TeamSectionProps = {
  eyebrow: 'Life at the firm',
  title: 'A large team,',
  accent: 'a large impact',
  body: 'Everyone works on real files.',
  image: { src: '/team.jpg', alt: 'Two colleagues', width: 560, height: 442 },
  quote: { text: 'I learned in one year what takes three.', name: 'Sarah', role: 'Auditor since 2023' },
  stats: [
    { value: '+120', label: 'clients' },
    { value: '92%', label: 'retention' },
  ],
  photos: [photo(1), photo(2)],
};

describe('TeamSection', () => {
  it('has the heading with its accent line, the text and the large photo', () => {
    render(<TeamSection {...props} />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('A large team,a large impact');
    expect(screen.getByText(props.body)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Two colleagues' })).toBeInTheDocument();
  });

  it('shows the quote with who said it, the figures and the photo row', () => {
    render(<TeamSection {...props} />);
    const quote = screen.getByRole('figure');
    expect(within(quote).getByText(props.quote!.text)).toBeInTheDocument();
    expect(within(quote).getByText('Sarah')).toBeInTheDocument();
    expect(within(quote).getByText('Auditor since 2023')).toBeInTheDocument();
    expect(screen.getByText('+120').tagName).toBe('BDI');
    expect(screen.getByText('retention')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /^Photo/ })).toHaveLength(2);
  });

  it('leaves out whatever was not entered', () => {
    const { container } = render(<TeamSection title="Team" body="Text" />);
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    // Only the decorative line art behind the band.
    expect(container.querySelector('img:not([aria-hidden] img)')).toBeNull();
  });

  it.each(['ar', 'en'])('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <TeamSection {...props} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
