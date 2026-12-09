import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { LogoMarquee } from './LogoMarquee';

const logo = (name: string) => ({ name, image: { src: `/${name}.svg`, alt: name, width: 120, height: 60 } });
const rows = [[logo('Shell'), logo('BYD'), logo('SFT')], [logo('Safa'), logo('Kafaat')]];
const original = window.matchMedia;

afterEach(() => {
  window.matchMedia = original;
});

const setReducedMotion = (matches: boolean) => {
  window.matchMedia = ((query: string) => ({ ...original(query), matches, media: query })) as typeof window.matchMedia;
};

describe('LogoMarquee', () => {
  it('is a labelled region with one track per row', () => {
    const { container } = render(<LogoMarquee label="Our clients" rows={rows} pauseLabel="Pause animation" />);
    expect(screen.getByRole('region', { name: 'Our clients' })).toBeInTheDocument();
    expect(container.querySelectorAll('.ds-marquee-track')).toHaveLength(2);
  });

  it('names every logo once: the duplicated track is aria-hidden with empty alt text', () => {
    const { container } = render(<LogoMarquee label="Our clients" rows={rows} pauseLabel="Pause animation" />);
    expect(screen.getAllByRole('img')).toHaveLength(5);
    expect(screen.getAllByRole('img', { name: 'Shell' })).toHaveLength(1);
    const hidden = container.querySelectorAll('ul[aria-hidden="true"]');
    expect(hidden).toHaveLength(2);
    hidden.forEach((ul) => ul.querySelectorAll('img').forEach((img) => expect(img).toHaveAttribute('alt', '')));
    expect(within(hidden[0] as HTMLElement).queryAllByRole('img')).toHaveLength(0);
  });

  it('neighbouring rows scroll in opposite directions', () => {
    const { container } = render(<LogoMarquee label="x" rows={rows} pauseLabel="Pause" />);
    const tracks = container.querySelectorAll('.ds-marquee-track');
    expect(tracks[0]).toHaveAttribute('data-reverse', 'false');
    expect(tracks[1]).toHaveAttribute('data-reverse', 'true');
  });

  it('is paused from the start under prefers-reduced-motion and has no pause button', () => {
    setReducedMotion(true);
    const { container } = render(<LogoMarquee label="x" rows={rows} pauseLabel="Pause" />);
    expect(container.querySelector('.ds-marquee-track')).toHaveAttribute('data-paused', 'true');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sets the loop duration through a CSS variable', () => {
    const { container } = render(<LogoMarquee label="x" rows={rows} pauseLabel="Pause" duration={30} />);
    expect((container.querySelector('.ds-marquee-track') as HTMLElement).style.getPropertyValue('--ds-marquee-duration')).toBe('30s');
  });

  it('edge fades are decorative', () => {
    const { container } = render(<LogoMarquee label="x" rows={[rows[0]!]} pauseLabel="Pause" />);
    expect(container.querySelectorAll('div[aria-hidden="true"]')).toHaveLength(2);
  });

  it('supports transparent tone', () => {
    render(<LogoMarquee label="Our clients" rows={rows} pauseLabel="Pause animation" tone="transparent" />);
    expect(screen.getByRole('region', { name: 'Our clients' })).toHaveClass('bg-transparent');
  });

  it.each(['ar', 'en'])('has no axe violations in %s', async (lang) => {
    const { container } = render(
      <div lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <LogoMarquee label="Our clients" rows={rows} pauseLabel="Pause animation" />
      </div>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('LogoMarquee drag', () => {
  const setup = (reverse = false) => {
    const { container } = render(<LogoMarquee label="x" rows={[rows[0]!, rows[1]!]} pauseLabel="Pause" duration={60} />);
    const row = container.querySelectorAll('.ds-marquee-row')[reverse ? 1 : 0] as HTMLElement;
    const track = row.querySelector('.ds-marquee-track') as HTMLElement;
    const anim = { animationName: 'ds-marquee', currentTime: 10_000 };
    track.getAnimations = (() => [anim]) as unknown as typeof track.getAnimations;
    Object.defineProperty(track, 'scrollWidth', { value: 2000, configurable: true });
    row.setPointerCapture = () => {};
    row.hasPointerCapture = () => false;
    return { row, track, anim };
  };
  const drag = (row: HTMLElement, from: number, to: number) => {
    fireEvent.pointerDown(row, { pointerId: 1, clientX: from, button: 0 });
    fireEvent.pointerMove(row, { pointerId: 1, clientX: to });
  };

  it('pauses the row while dragging and resumes on release', () => {
    const { row, track } = setup();
    drag(row, 500, 400);
    expect(track).toHaveAttribute('data-dragging', 'true');
    fireEvent.pointerUp(row, { pointerId: 1 });
    expect(track).not.toHaveAttribute('data-dragging');
  });

  it('dragging left advances a forward row; 1000px (one loop) is the full duration', () => {
    const { row, anim } = setup();
    drag(row, 500, 400);
    // 100px of a 1000px loop = 6s of 60s
    expect(anim.currentTime).toBeCloseTo(16_000);
  });

  it('dragging left rewinds a reversed row (its progress runs backwards)', () => {
    const { row, anim } = setup(true);
    drag(row, 500, 400);
    expect(anim.currentTime).toBeCloseTo(4_000);
  });

  it('wraps around the loop instead of going negative', () => {
    const { row, anim } = setup();
    drag(row, 500, 900);
    expect(anim.currentTime).toBeGreaterThanOrEqual(0);
    expect(anim.currentTime).toBeLessThan(60_000);
  });

  it('ignores tiny movements so clicks still work', () => {
    const { row, track, anim } = setup();
    drag(row, 500, 502);
    expect(track).not.toHaveAttribute('data-dragging');
    expect(anim.currentTime).toBe(10_000);
  });
});

describe('LogoMarquee duplicate names', () => {
  it('renders two logos with the same name without duplicate-key warnings', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<LogoMarquee label="Our clients" rows={[[logo('Shell'), logo('Shell')]]} pauseLabel="Pause" />);
    expect(spy.mock.calls.some((c) => String(c[0]).includes('same key'))).toBe(false);
    spy.mockRestore();
  });
});
