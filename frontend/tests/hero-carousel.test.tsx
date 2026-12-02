import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n, { changeAppLanguage } from '../src/i18n';
import { AppProviders } from '../src/app/App';
import { HERO_SLIDES } from '../src/components/home/HeroCarousel';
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

describe('Homepage Hero Carousel — 5 Unique Slides, Accessibility, Interactions & Autoplay', () => {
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

  it('1. renders initial Slide 1 of 5 with eager LCP image, 1 / 5 counter, unique slide images, and one active dot', () => {
    expect(HERO_SLIDES).toHaveLength(5);
    expect(new Set(HERO_SLIDES.map((s) => s.photo.src)).size).toBe(5);

    renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mỗi cuộn phim, một câu chuyện.');
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('1 / 5');

    const dots = document.querySelectorAll('.fl-carousel-dot-hit');
    expect(dots).toHaveLength(5);
    expect(Array.from(dots).map((d) => d.getAttribute('aria-current'))).toEqual(['true', null, null, null, null]);

    const heroImg = document.querySelector('.fl-hero-carousel figure img') as HTMLImageElement;
    expect(heroImg).toBeTruthy();
    expect(heroImg.getAttribute('loading')).toBe('eager');
    expect(heroImg.getAttribute('fetchpriority')).toBe('high');
  });

  it('2. supports Next / Previous wrap-around across all 5 slides and bilingual synchronized CTAs', async () => {
    const user = userEvent.setup();
    renderHome();

    // Next -> Slide 2 (Lab Discovery)
    await user.click(screen.getByRole('button', { name: /Slide tiếp theo|Next slide/i }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tìm Film Lab dành riêng cho bạn.');
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('2 / 5');
    expect(screen.getByRole('link', { name: /Tìm phòng Lab trên bản đồ/i })).toHaveAttribute('href', '/labs');

    const dots = document.querySelectorAll('.fl-carousel-dot-hit');
    expect(dots[1]).toHaveAttribute('aria-current', 'true');

    // Jump directly to Slide 3 (Darkroom Journey — Guest CTAs)
    await user.click(dots[2] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Theo dõi từng khoảnh khắc phim được hồi sinh.');
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('3 / 5');
    expect(screen.getByRole('link', { name: /Đặt tráng theo cuộn/i })).toHaveAttribute('href', '/customer/orders/new');

    // Jump directly to Slide 4 (Archive & Community)
    await user.click(dots[3] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lưu giữ những điều không thể chụp lại.');
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('4 / 5');
    expect(screen.getByRole('link', { name: /Mở kho lưu trữ số/i })).toHaveAttribute('href', '/customer/archive');

    // Switch to English and select Slide 5 (AI Studio)
    await act(async () => {
      await changeAppLanguage('en');
    });
    const carouselScope = within(
      screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i }),
    );
    await user.click(dots[4] as HTMLElement);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('A new perspective on analog photography.');
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('5 / 5');
    expect(carouselScope.getByRole('link', { name: /Open AI Workspace/i })).toHaveAttribute('href', '/ai');
    expect(carouselScope.getByRole('link', { name: /Match a compatible Lab/i })).toHaveAttribute(
      'href',
      '/ai?tab=recommender',
    );

    // Previous wraps cleanly from Slide 1 back to Slide 5
    await user.click(dots[0] as HTMLElement);
    await user.click(screen.getByRole('button', { name: /Previous slide|Slide trước/i }));
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('5 / 5');
  });

  it('3. supports horizontal touch swipe while ignoring predominantly vertical scroll swipes', () => {
    renderHome();
    const carousel = screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i });

    // Swipe left -> Slide 2
    fireEvent.touchStart(carousel, { touches: [{ clientX: 280, clientY: 120 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 160, clientY: 130 }] });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('2 / 5');

    // Vertical scroll -> remains on Slide 2
    fireEvent.touchStart(carousel, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 205, clientY: 240 }] });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('2 / 5');

    // Swipe right -> Slide 1
    fireEvent.touchStart(carousel, { touches: [{ clientX: 120, clientY: 120 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 240, clientY: 124 }] });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('1 / 5');
  });

  it('4. supports ArrowLeft / ArrowRight / Home / End keyboard navigation without stealing focus', () => {
    renderHome();
    const nextBtn = screen.getByRole('button', { name: /Slide tiếp theo/i });
    act(() => {
      nextBtn.focus();
    });
    fireEvent.keyDown(nextBtn, { key: 'ArrowRight' });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('2 / 5');
    expect(document.activeElement).toBe(nextBtn);

    fireEvent.keyDown(nextBtn, { key: 'End' });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('5 / 5');

    fireEvent.keyDown(nextBtn, { key: 'Home' });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('1 / 5');
    expect(document.activeElement).toBe(nextBtn);
  });

  it('5. pauses on hover and hidden browser tab, stops permanently on deliberate nav until Play is clicked, and cleans up timers', () => {
    vi.useFakeTimers();
    const clearSpy = vi.spyOn(window, 'clearInterval');
    const { unmount } = renderHome();
    const carousel = screen.getByRole('region', { name: /Điểm nhấn hệ sinh thái FilmLab|Featured FilmLab highlights/i });

    // Hover pauses rotation
    fireEvent.mouseEnter(carousel);
    act(() => {
      vi.advanceTimersByTime(7500);
    });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('1 / 5');

    fireEvent.mouseLeave(carousel);
    act(() => {
      vi.advanceTimersByTime(7050);
    });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('2 / 5');

    // Hidden browser tab pauses rotation
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    act(() => {
      vi.advanceTimersByTime(7500);
    });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('2 / 5');
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // Deliberate click on Slide 5 stops autoplay permanently until Play is pressed
    const dots = document.querySelectorAll('.fl-carousel-dot-hit');
    fireEvent.click(dots[4] as HTMLElement);
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('5 / 5');

    act(() => {
      vi.advanceTimersByTime(15000);
    });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('5 / 5');

    // Explicit Play resumes rotation and wraps back to 1 / 5
    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục chuyển slide tự động|Start automatic slide rotation/i }));
    act(() => {
      vi.advanceTimersByTime(7050);
    });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('1 / 5');

    unmount();
    expect(clearSpy).toHaveBeenCalled();
  });

  it('6. disables automatic rotation by default when prefers-reduced-motion is reduce', () => {
    installMatchMediaMock(true);
    vi.useFakeTimers();
    renderHome();

    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('1 / 5');
    act(() => {
      vi.advanceTimersByTime(15000);
    });
    expect(screen.getByTestId('hero-carousel-counter')).toHaveTextContent('1 / 5');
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
});
