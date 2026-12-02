import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { PhotoQuoteBand } from './PhotoQuoteBand';

const props = {
  title: 'One partner, from the first file\nto the signed report.',
  body: 'No middleman between you and the signer.',
  action: { label: 'Request a quote', href: '/quote' },
  image: { src: '/room.jpg', alt: 'Conference table', width: 720, height: 640 },
};

describe('PhotoQuoteBand', () => {
  it('is the inverse band with an H2 headline at the H1 size and Body/Large text', () => {
    const { container } = render(<PhotoQuoteBand {...props} />);
    expect(container.firstElementChild).toHaveClass('bg-bg-inverse', 'text-text-inverse');
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('text-h1', 'font-bold', 'whitespace-pre-line');
    expect(screen.getByText(props.body)).toHaveClass('text-body-lg');
  });

  it('gives the photo the Figma 720 px column (last, so on the inline end side) from lg', () => {
    const { container } = render(<PhotoQuoteBand {...props} />);
    expect(container.firstElementChild).toHaveClass('lg:grid-cols-2', 'xl:grid-cols-[1fr_45rem]');
  });

  it('keeps line breaks of the headline', () => {
    render(<PhotoQuoteBand {...props} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('\n');
  });

  it('shows the photo at 720:640 and the paper button', () => {
    render(<PhotoQuoteBand {...props} />);
    expect(screen.getByRole('img', { name: 'Conference table' })).toHaveClass('aspect-[720/640]', 'object-cover');
    expect(screen.getByRole('link', { name: 'Request a quote' })).toHaveClass('bg-bg-page', 'text-text-strong');
  });

  it('puts the text before the photo so the photo sits at the inline end, and the pattern is decorative', () => {
    const { container } = render(<PhotoQuoteBand {...props} />);
    const section = container.firstElementChild!;
    expect(section.firstElementChild).toContainElement(screen.getByRole('heading'));
    expect(section.lastElementChild).toContainElement(screen.getByRole('img', { name: props.image.alt }));
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('draws the line art and the faint mark on inner pages only', () => {
    const { container, rerender } = render(<PhotoQuoteBand {...props} />);
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2);
    rerender(<PhotoQuoteBand {...props} variant="home" />);
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
  });

  it('is one full-width column without a photo', () => {
    const { container } = render(<PhotoQuoteBand title="T" body="B" variant="home" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.firstElementChild).not.toHaveClass('lg:grid-cols-2', 'xl:grid-cols-[1fr_45rem]');
  });

  it('omits the action when none is given', () => {
    render(<PhotoQuoteBand {...props} action={undefined} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it.each(['ar', 'en'])('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <PhotoQuoteBand {...props} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
