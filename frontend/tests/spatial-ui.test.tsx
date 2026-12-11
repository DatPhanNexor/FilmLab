import { describe, expect, it, vi, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../src/app/App';
import { SpatialCard } from '../src/components/spatial/SpatialCard';
import { CinematicImage } from '../src/components/spatial/CinematicImage';
import { SceneErrorBoundary } from '../src/components/spatial/SceneErrorBoundary';
import {
  isWebGL2Available,
  resetWebGLProbeCacheForTesting,
} from '../src/components/spatial/WebGLCapabilityGuard';
import { AuthPage } from '../src/pages/AuthPage';
import { HomePage } from '../src/pages/HomePage';

function BrokenSceneChild(): never {
  throw new Error('Simulated WebGL shader failure');
}

describe('Phase 1 — Spatial Visual Foundation, WebGL Fallback & Token Integrity', () => {
  afterEach(() => {
    resetWebGLProbeCacheForTesting();
    vi.restoreAllMocks();
  });

  it('1. WebGLCapabilityGuard returns false safely inside JSDOM without leaking uncaught errors', () => {
    resetWebGLProbeCacheForTesting();
    expect(isWebGL2Available()).toBe(false);
    // Repeated lookup returns cached boolean consistently
    expect(isWebGL2Available()).toBe(false);
  });

  it('2. SceneErrorBoundary catches 3D rendering errors cleanly and renders fallback', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <SceneErrorBoundary fallback={<div data-testid="safe-fallback">2D Photography Ready</div>}>
        <BrokenSceneChild />
      </SceneErrorBoundary>,
    );
    expect(screen.getByTestId('safe-fallback')).toHaveTextContent('2D Photography Ready');
    expect(errSpy).toHaveBeenCalled();
  });

  it('3. SpatialCard supports semantic tags, variants, and interactive optical styling', () => {
    render(
      <SpatialCard as="article" variant="glass" interactive data-testid="spatial-card">
        Camera Spec Card
      </SpatialCard>,
    );
    const card = screen.getByTestId('spatial-card');
    expect(card.tagName).toBe('ARTICLE');
    expect(card).toHaveClass('fl-spatial-card', 'fl-spatial-card--glass', 'fl-spatial-card--interactive');
  });

  it('4. CinematicImage locks explicit dimensions, aspectRatio, and optional caption bar', () => {
    render(
      <CinematicImage
        src="/sample.webp"
        alt="Analog frame sample"
        width={1200}
        height={800}
        aspectRatio="3 / 2"
        focalPosition="top"
        caption="Kodak Portra 400"
        badge="35mm"
      />,
    );
    const img = screen.getByRole('img', { name: 'Analog frame sample' });
    expect(img).toHaveAttribute('width', '1200');
    expect(img).toHaveAttribute('height', '800');
    expect(img).toHaveClass('fl-editorial-img', 'fl-editorial-img--top');
    expect(screen.getByText('Kodak Portra 400')).toBeInTheDocument();
    expect(screen.getByText('35mm')).toBeInTheDocument();
  });

  it('5. AuthPage uses valid --fl-status-danger token when callback returns an error instead of undefined --fl-danger', async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/auth/callback?error_description=Invalid%20session%20token']}>
          <AuthPage />
        </MemoryRouter>
      </AppProviders>,
    );

    const alertBox = await screen.findByRole('alert');
    expect(alertBox).toHaveTextContent('Invalid session token');
    expect(alertBox.getAttribute('style')).toContain('--fl-status-danger');
    expect(alertBox.getAttribute('style')).not.toContain('var(--fl-danger)');
  });

  it('6. HomePage mounts upgraded SpatialCard & CinematicImage architecture cleanly without WebGL crashes', () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/']}>
          <HomePage />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(document.querySelector('.fl-home-search-strip')).toHaveClass('fl-spatial-card--glass');
    expect(document.querySelector('.fl-home-ai-showcase')).toHaveClass('fl-spatial-card--ivory');
    expect(document.querySelectorAll('.fl-home-ai-tile')).toHaveLength(6);
    expect(document.querySelector('.fl-hero-3d-stage')).toBeNull();
    // Regression guard: ensure Featured Labs never leak raw i18n key directory.partner
    expect(screen.queryByText(/directory\.partner|directory\.directoryOnly/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Đối tác FilmLab|FilmLab Partner/i).length).toBeGreaterThan(0);
    expect(document.querySelector('#home-quick-search')).toHaveAttribute('name', 'q');
  });

  it('7. Interactive Studio Calibration Showcase toggles chapters cleanly and keeps HeroCarousel canvas-free', () => {
    render(
      <MemoryRouter>
        <AppProviders>
          <HomePage />
        </AppProviders>
      </MemoryRouter>,
    );

    const showcase = document.querySelector('.fl-studio-showcase');
    expect(showcase).not.toBeNull();
    expect(document.querySelector('.fl-hero-carousel canvas')).toBeNull();

    const chapterBtns = showcase!.querySelectorAll('.fl-studio-chapter-btn');
    expect(chapterBtns).toHaveLength(3);
    expect(chapterBtns[0]).toHaveAttribute('aria-pressed', 'true');
    expect(chapterBtns[1]).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(chapterBtns[1]);
    expect(chapterBtns[0]).toHaveAttribute('aria-pressed', 'false');
    expect(chapterBtns[1]).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(chapterBtns[2]);
    expect(chapterBtns[2]).toHaveAttribute('aria-pressed', 'true');

    // JSDOM without WebGL2 displays optical calibration fallback cleanly without throwing
    expect(showcase!.querySelector('.fl-studio-fallback-title')).toBeInTheDocument();
  });
});
