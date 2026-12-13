import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { SignatorySection } from './SignatorySection';

const props = {
  eyebrow: 'Who signs your file',
  title: 'A licensed firm.',
  accent: '120+ clients',
  paragraphs: ['First.', 'Second.'],
  action: { label: 'Request a quote', href: '/quote' },
  image: { src: '/partner.jpg', alt: 'Partner', width: 647, height: 769 },
  caption: 'Licence No. 522\nMember of the network',
};

describe('SignatorySection', () => {
  it('shows the eyebrow, the title with its accent line, the paragraphs and the button', () => {
    render(<SignatorySection {...props} />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('A licensed firm.120+ clients');
    expect(screen.getByText('120+ clients')).toHaveClass('text-transparent');
    expect(screen.getByText('Second.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a quote' })).toHaveAttribute('href', '/quote');
  });

  it('captions the photo with a bold first line and a smaller second one', () => {
    render(<SignatorySection {...props} />);
    expect(screen.getByRole('img', { name: 'Partner' })).toBeInTheDocument();
    expect(screen.getByText('Licence No. 522')).toHaveClass('font-bold');
    expect(screen.getByText('Member of the network')).toHaveClass('text-body-sm');
  });

  it('hides the signature flourish from assistive technology and works without a photo', () => {
    const { container } = render(<SignatorySection eyebrow="E" title="T" paragraphs={[]} />);
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(container.querySelector('img')).toHaveAttribute('aria-hidden', 'true');
  });

  it('has no axe violations', async () => {
    const { container } = render(<SignatorySection {...props} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
