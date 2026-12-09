import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { EstimatorSection } from './EstimatorSection';

const estimator = {
  title: 'Get a number in 60 seconds',
  intro: 'Answer four questions for an indicative estimate.',
  locale: 'en' as const,
  config: {
    questions: [{ id: 'revenue', prompt: 'Annual revenue (SAR)', kind: 'currency' as const, min: 1 }],
    labels: { progress: 'Question {n} of {total}', next: 'Next', back: 'Back', start: 'Start estimate', result: 'Your range', disclaimer: 'Estimate only.', restart: 'Start over', invalid: 'Invalid', error: 'Error' },
    currency: 'SAR' as const,
    estimate: vi.fn().mockResolvedValue({ min: 1, max: 2 }),
  },
};
const props = {
  heading: 'Not ready to talk yet? Get a number in 60 seconds',
  intro: 'Answer four questions for an indicative estimate, with no commitment.',
  estimator,
  testimonial: { quote: 'A partner who knows our name.', rating: 5 as const, name: 'Omar Al-Salem', role: 'CFO', company: 'Sample Co.' },
  ratingLabel: '5 of 5',
};

describe('EstimatorSection', () => {
  it('has the H1-sized H2, the intro, the testimonial and the estimator card', () => {
    render(<EstimatorSection {...props} />);
    expect(screen.getByRole('heading', { level: 2, name: props.heading })).toHaveClass('text-h1', 'text-text-strong');
    expect(screen.getByText(props.intro)).toBeInTheDocument();
    expect(screen.getByRole('figure')).toBeInTheDocument();
    expect(screen.getByText('Question 1 of 1')).toBeInTheDocument();
  });

  it('draws flow lines on the homepage and the ribbon art elsewhere', () => {
    const { container, rerender } = render(<EstimatorSection {...props} variant="home" />);
    expect(container.querySelector('[aria-hidden="true"] > svg')).not.toBeNull();
    rerender(<EstimatorSection {...props} />);
    expect(container.querySelector('[aria-hidden="true"] > img')).not.toBeNull();
  });

  it('is the page tone with decorative line art and a light testimonial', () => {
    const { container } = render(<EstimatorSection {...props} />);
    expect(container.firstElementChild).toHaveClass('bg-bg-page');
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByText(props.testimonial.quote)).toHaveClass('text-text-strong');
  });

  it('puts the text first and the estimator card after it so the card sits at the inline end', () => {
    render(<EstimatorSection {...props} />);
    const heading = screen.getByRole('heading', { level: 2 });
    const card = screen.getByText('Question 1 of 1');
    expect(heading.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(['ar', 'en'])('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <EstimatorSection {...props} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('EstimatorSection (CTA mode)', () => {
  const ctaProps = {
    heading: 'Request a quote',
    intro: 'Choose a service and leave your details. We reply within one business day.',
    testimonial: props.testimonial,
    ratingLabel: props.ratingLabel,
    cta: {
      title: 'Tell us about your scope',
      body: 'Send us your company details and we will prepare a suitable proposal.',
      action: { label: 'Contact us', href: '/en/contact' },
    },
  };

  it('keeps the page-tone band and testimonial with a dark CTA card and contact link', () => {
    const { container } = render(<EstimatorSection {...ctaProps} />);
    expect(container.firstElementChild).toHaveClass('bg-bg-page');
    expect(screen.getByRole('heading', { level: 2, name: ctaProps.heading })).toHaveClass('text-h1', 'text-text-strong');
    expect(screen.getByText(ctaProps.intro)).toBeInTheDocument();
    expect(screen.getByRole('figure')).toBeInTheDocument();
    expect(screen.getByText(props.testimonial.quote)).toHaveClass('text-text-strong');

    const cardHeading = screen.getByRole('heading', { level: 3, name: ctaProps.cta.title });
    expect(cardHeading).toHaveClass('text-h4');
    expect(cardHeading.parentElement).toHaveClass('bg-bg-inverse', 'rounded-thumb', 'p-12', 'text-text-inverse');
    expect(screen.getByText(ctaProps.cta.body)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: ctaProps.cta.action.label });
    expect(link).toHaveAttribute('href', '/en/contact');
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('omits the testimonial when absent while keeping the band and CTA card', () => {
    const { container } = render(<EstimatorSection heading={ctaProps.heading} intro={ctaProps.intro} cta={ctaProps.cta} />);
    expect(container.firstElementChild).toHaveClass('bg-bg-page');
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: ctaProps.heading })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: ctaProps.cta.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: ctaProps.cta.action.label })).toHaveAttribute('href', '/en/contact');
  });

  it('leaves out the card body line when none is given', () => {
    const { title, action } = ctaProps.cta;
    render(<EstimatorSection heading={ctaProps.heading} intro={ctaProps.intro} cta={{ title, action }} />);
    expect(screen.queryByText(ctaProps.cta.body)).toBeNull();
    expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: action.label })).toBeInTheDocument();
  });

  it('supports home and page variants in CTA mode', () => {
    const { container, rerender } = render(<EstimatorSection {...ctaProps} variant="home" />);
    expect(container.querySelector('[aria-hidden="true"] > svg')).not.toBeNull();
    rerender(<EstimatorSection {...ctaProps} variant="page" />);
    expect(container.querySelector('[aria-hidden="true"] > img')).not.toBeNull();
  });

  it.each(['ar', 'en'])('has no axe violations in %s in CTA mode', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <EstimatorSection {...ctaProps} />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
