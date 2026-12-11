import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { changeAppLanguage } from '../src/i18n';
import { AppProviders } from '../src/app/App';
import { HERO_AUTOPLAY_INTERVAL_MS, HERO_SLIDES } from '../src/components/home/HeroCarousel';
import { HomePage } from '../src/pages/HomePage';

function installMatchMediaMock(prefersReducedMotion: boolean) {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? prefersReducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: (_event: string, fn: (e: MediaQueryListEvent) => void) => listeners.add(fn),
      removeEventListener: (_event: string, fn: (e: MediaQueryListEvent) => void) => listeners.delete(fn),
      dispatchEvent: () => false,
    })),
  });
  return listeners;
}

describe('Homepage Hero Carousel — 5 Cinematic Autoplay Slides, Zero Clutter & Accessibility', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('filmlab_lang', 'vi');
    window.localStorage.setItem('filmlab_demo_role', 'NONE');
    await i18n.changeLanguage('vi');
    installMatchMediaMock(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function renderHome() {
    return render(
      <AppProviders>
        <MemoryRouter initialEntries={['/']}>
          <HomePage />
        </MemoryRouter>
      </AppProviders>,
    );
  }

  it('1. renders initial Slide 1 of 5 with eager LCP image, 5 minimal dots, zero visual counters/arrows/captions', () => {
    expect(HERO_SLIDES).toHaveLength(5);
    expect(new Set(HERO_SLIDES.map((s) => s.photo.src)).size).toBe(5);
    expect(HERO_AUTOPLAY_INTERVAL_MS).toBeGreaterThanOrEqual(5000);
    expect(HERO_AUTOPLAY_INTERVAL_MS).toBeLessThanOrEqual(6000);

    renderHome();
    const carousel = screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i });
    expect(carousel.getAttribute('data-slide-key')).toBe('analog');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mỗi cuộn phim, một câu chuyện.');

    // Verify unnecessary visible UI elements are absent
    expect(screen.queryByTestId('hero-carousel-counter')).not.toBeInTheDocument();
    expect(within(carousel).queryByText(/Slide 0|1 \/ 5/i)).not.toBeInTheDocument();
    expect(carousel.querySelector('figcaption')).toBeNull();
    expect(within(carousel).queryByRole('button', { name: /Slide trước|Previous slide|Slide tiếp theo|Next slide/i })).not.toBeInTheDocument();

    const dots = document.querySelectorAll('.fl-carousel-dot-hit');
    expect(dots).toHaveLength(5);
    expect(Array.from(dots).map((d) => d.getAttribute('aria-current'))).toEqual(['true', null, null, null, null]);

    const firstImg = document.querySelector('.fl-hero-slide-layer--active img') as HTMLImageElement;
    expect(firstImg).toBeTruthy();
    expect(firstImg.getAttribute('loading')).toBe('eager');
    expect(firstImg.getAttribute('fetchpriority')).toBe('high');
  });

  it('2. supports direct dot selection across all 5 slides and bilingual synchronized CTAs', async () => {
    const user = userEvent.setup();
    renderHome();

    const dots = document.querySelectorAll('.fl-carousel-dot-hit');
    await user.click(dots[1] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tìm Film Lab dành riêng cho bạn.');
    expect(screen.getByRole('link', { name: /Tìm phòng Lab trên bản đồ/i })).toHaveAttribute('href', '/labs');
    expect(dots[1]).toHaveAttribute('aria-current', 'true');

    await user.click(dots[2] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Theo dõi hành trình từng cuộn phim.');
    expect(screen.getByRole('link', { name: /Đặt tráng theo cuộn/i })).toHaveAttribute('href', '/customer/orders/new');

    await user.click(dots[3] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lưu giữ những khoảnh khắc vô giá.');
    expect(screen.getByRole('link', { name: /Mở kho lưu trữ số/i })).toHaveAttribute('href', '/customer/archive');

    await act(async () => {
      await changeAppLanguage('en');
    });
    const carouselScope = within(
      screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i }),
    );
    await user.click(dots[4] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('A new perspective on analog photography.');
    expect(carouselScope.getByRole('link', { name: /Open AI Workspace/i })).toHaveAttribute('href', '/ai');
    expect(carouselScope.getByRole('link', { name: /Match a compatible Lab/i })).toHaveAttribute('href', '/ai?tab=recommender');
  });

  it('3. supports horizontal touch swipe and wraps cleanly at bounds', () => {
    renderHome();
    const carousel = screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i });

    // Swipe left -> Slide 2
    fireEvent.touchStart(carousel, { touches: [{ clientX: 280, clientY: 120 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 160, clientY: 130 }] });
    expect(carousel.getAttribute('data-slide-key')).toBe('discovery');

    // Vertical scroll -> stays on Slide 2
    fireEvent.touchStart(carousel, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 205, clientY: 240 }] });
    expect(carousel.getAttribute('data-slide-key')).toBe('discovery');

    // Swipe right -> back to Slide 1, swipe right again -> wraps to Slide 5
    fireEvent.touchStart(carousel, { touches: [{ clientX: 120, clientY: 120 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 240, clientY: 124 }] });
    expect(carousel.getAttribute('data-slide-key')).toBe('analog');

    fireEvent.touchStart(carousel, { touches: [{ clientX: 120, clientY: 120 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 240, clientY: 124 }] });
    expect(carousel.getAttribute('data-slide-key')).toBe('ai');
  });

  it('4. supports ArrowLeft / ArrowRight / Home / End keyboard navigation without stealing button focus', () => {
    renderHome();
    const carousel = screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i });
    const firstDot = document.querySelector('.fl-carousel-dot-hit') as HTMLButtonElement;
    act(() => {
      firstDot.focus();
    });
    fireEvent.keyDown(firstDot, { key: 'ArrowRight' });
    expect(carousel.getAttribute('data-slide-key')).toBe('discovery');
    expect(document.activeElement).toBe(firstDot);

    fireEvent.keyDown(firstDot, { key: 'End' });
    expect(carousel.getAttribute('data-slide-key')).toBe('ai');

    fireEvent.keyDown(firstDot, { key: 'Home' });
    expect(carousel.getAttribute('data-slide-key')).toBe('analog');
    expect(document.activeElement).toBe(firstDot);
  });

  it('5. automatically rotates all 5 slides in infinite loop, pauses & resumes on hover/focus/hidden tab, and honors explicit Pause toggle', () => {
    vi.useFakeTimers();
    const clearSpy = vi.spyOn(window, 'clearInterval');
    const { unmount } = renderHome();
    const carousel = screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i });

    expect(carousel.getAttribute('data-slide-key')).toBe('analog');

    // Full infinite loop 1 -> 2 -> 3 -> 4 -> 5 -> 1 without interaction
    for (const expected of ['discovery', 'processing', 'archive', 'ai', 'analog']) {
      act(() => {
        vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS);
      });
      expect(carousel.getAttribute('data-slide-key')).toBe(expected);
    }

    // Hover pauses rotation, mouseLeave resumes automatically
    fireEvent.mouseEnter(carousel);
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS * 2);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('analog');

    fireEvent.mouseLeave(carousel);
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('discovery');

    // Focus pauses rotation, blur resumes automatically
    const pauseBtn = screen.getByRole('button', { name: /Tạm dừng chuyển slide tự động|Pause automatic slide rotation/i });
    fireEvent.focusIn(pauseBtn);
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS * 2);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('discovery');
    fireEvent.focusOut(pauseBtn, { relatedTarget: document.body });
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('processing');

    // Hidden browser tab pauses rotation and resumes when visible again
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS * 2);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('processing');
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('archive');

    // Explicit Pause stays paused until Play is pressed
    fireEvent.click(pauseBtn);
    expect(pauseBtn).toHaveAttribute('aria-pressed', 'true');
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS * 3);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('archive');

    const playBtn = screen.getByRole('button', { name: /Tiếp tục chuyển slide tự động|Start automatic slide rotation/i });
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('ai');

    unmount();
    expect(clearSpy).toHaveBeenCalled();
  });

  it('6. disables automatic rotation by default when prefers-reduced-motion is reduce', () => {
    installMatchMediaMock(true);
    vi.useFakeTimers();
    renderHome();

    const carousel = screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i });
    expect(carousel.getAttribute('data-slide-key')).toBe('analog');
    act(() => {
      vi.advanceTimersByTime(HERO_AUTOPLAY_INTERVAL_MS * 3);
    });
    expect(carousel.getAttribute('data-slide-key')).toBe('analog');
    expect(
      screen.getByRole('button', { name: /Tiếp tục chuyển slide tự động|Start automatic slide rotation/i }),
    ).toBeInTheDocument();
  });

  it('7. adapts Slide 03 CTAs when customer is authenticated', async () => {
    window.localStorage.setItem('filmlab_demo_role', 'CUSTOMER');
    const user = userEvent.setup();
    renderHome();

    const dots = document.querySelectorAll('.fl-carousel-dot-hit');
    await user.click(dots[2] as HTMLElement);

    const carouselScope = within(
      screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i }),
    );
    expect(carouselScope.getByRole('link', { name: /Theo dõi đơn của tôi|Track my orders/i })).toHaveAttribute(
      'href',
      '/customer/orders',
    );
  });

  it('8. keeps every analog slide unobstructed without opaque 3D overlay canvases', async () => {
    const user = userEvent.setup();
    renderHome();

    const dots = document.querySelectorAll('.fl-carousel-dot-hit');
    for (let i = 0; i < HERO_SLIDES.length; i++) {
      if (i > 0) {
        await user.click(dots[i] as HTMLElement);
      }
      expect(document.querySelector('.fl-hero-3d-stage')).toBeNull();
      expect(document.querySelector('.fl-hero-stage-wrap canvas')).toBeNull();
      const activeImg = document.querySelector('.fl-hero-slide-layer--active img') as HTMLImageElement | null;
      expect(activeImg).toBeTruthy();
      expect(activeImg?.getAttribute('alt')?.trim().length).toBeGreaterThan(0);
    }
  });
});
