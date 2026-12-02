import { act, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServiceStack } from './ServiceStack';

const services = ['Audit', 'Tax', 'Advisory'].map((title) => ({ id: title, title, summary: `${title} summary` }));

describe('ServiceStack', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists a card for every service with the counter under them', () => {
    render(<ServiceStack services={services} counterLabel="Service" />);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
    expect(screen.getByRole('progressbar', { name: 'Service' })).toHaveAttribute('aria-valuemax', '3');
  });

  it('renders the counter after the list, centred, and not sticky', () => {
    const { container } = render(<ServiceStack services={services} counterLabel="Service" />);
    const root = container.firstElementChild as HTMLElement;
    const list = root.querySelector('ul');
    const bar = screen.getByRole('progressbar', { name: 'Service' });
    const counter = bar.parentElement as HTMLElement;

    expect(list).not.toBeNull();
    expect(list!.compareDocumentPosition(counter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(counter).toHaveClass('self-center');
    expect(counter.className).not.toContain('sticky');
    expect(counter.closest('.sticky')).toBeNull();
  });

  it('counts the last card that has passed the middle of the screen', () => {
    render(<ServiceStack services={services} counterLabel="Service" />);
    const tops = [-500, 100, 900];
    screen.getAllByRole('list')[0]!.querySelectorAll(':scope > li').forEach((card, index) => {
      vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({ top: tops[index] } as DOMRect);
    });
    act(() => void window.dispatchEvent(new Event('scroll')));
    expect(screen.getByRole('progressbar', { name: 'Service' })).toHaveAttribute('aria-valuenow', '2');
  });

  it('has no counter for a single service', () => {
    render(<ServiceStack services={services.slice(0, 1)} counterLabel="Service" />);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('has no axe violations', async () => {
    const { container } = render(<ServiceStack services={services} counterLabel="Service" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
