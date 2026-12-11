import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { EDITORIAL_PHOTOS, type EditorialPhotoAsset } from '../../assets/images';

export type HeroSlideKey = 'analog' | 'discovery' | 'processing' | 'archive' | 'ai';

export interface HeroSlideConfig {
  key: HeroSlideKey;
  photo: EditorialPhotoAsset;
  primaryTo: string;
  secondaryTo: string;
  authenticatedPrimaryTo?: string;
  authenticatedSecondaryTo?: string;
  imageClassName?: string;
}

export const HERO_SLIDES: readonly HeroSlideConfig[] = [
  {
    key: 'analog',
    photo: EDITORIAL_PHOTOS.heroAnalogStory,
    primaryTo: '/labs',
    secondaryTo: '/ai',
  },
  {
    key: 'discovery',
    photo: EDITORIAL_PHOTOS.heroLabDiscovery,
    primaryTo: '/labs',
    secondaryTo: '/labs/compare',
  },
  {
    key: 'processing',
    photo: EDITORIAL_PHOTOS.heroDarkroomJourney,
    primaryTo: '/customer/orders/new',
    secondaryTo: '/labs?process=C-41',
    authenticatedPrimaryTo: '/customer/orders',
    authenticatedSecondaryTo: '/customer/orders/new',
  },
  {
    key: 'archive',
    photo: EDITORIAL_PHOTOS.heroDigitalArchive,
    primaryTo: '/customer/archive',
    secondaryTo: '/community',
    imageClassName: 'fl-editorial-img fl-editorial-img--top',
  },
  {
    key: 'ai',
    photo: EDITORIAL_PHOTOS.heroAiStudio,
    primaryTo: '/ai',
    secondaryTo: '/ai?tab=recommender',
  },
] as const;

export const HERO_AUTOPLAY_INTERVAL_MS = 5500;
const SWIPE_THRESHOLD_PX = 42;

function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HeroCarousel() {
  const { t } = useTranslation(['common']);
  const { user } = useAuth();
  const isAuthenticated = Boolean(user);

  const [activeIndex, setActiveIndex] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(getPrefersReducedMotion);
  const [isExplicitlyPaused, setIsExplicitlyPaused] = useState<boolean>(() => getPrefersReducedMotion());
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedInside, setIsFocusedInside] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState<boolean>(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
  );
  const [announceManualChange, setAnnounceManualChange] = useState(false);
  const [cycleNonce, setCycleNonce] = useState(0);

  const stageWrapRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const preloadedSrcsRef = useRef<Set<string>>(new Set([HERO_SLIDES[0].photo.src]));

  const slideCount = HERO_SLIDES.length;
  const activeSlide = HERO_SLIDES[activeIndex];
  const isActivelyRotating =
    !isExplicitlyPaused && !prefersReducedMotion && !isHovered && !isFocusedInside && !isDocumentHidden;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
      if (event.matches) {
        setIsExplicitlyPaused(true);
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onMotionChange);
      return () => mq.removeEventListener('change', onMotionChange);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      setIsDocumentHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    if (!isActivelyRotating) return;
    const timer = window.setInterval(() => {
      setAnnounceManualChange(false);
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, HERO_AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isActivelyRotating, slideCount, cycleNonce]);

  const handleStageMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (prefersReducedMotion || !stageWrapRef.current) return;
      const rect = stageWrapRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      stageWrapRef.current.style.setProperty('--fl-tilt-x', nx.toFixed(3));
      stageWrapRef.current.style.setProperty('--fl-tilt-y', ny.toFixed(3));
    },
    [prefersReducedMotion],
  );

  const handleStageMouseLeave = useCallback(() => {
    if (!stageWrapRef.current) return;
    stageWrapRef.current.style.setProperty('--fl-tilt-x', '0');
    stageWrapRef.current.style.setProperty('--fl-tilt-y', '0');
  }, []);

  // Preload only the immediate next slide rather than downloading every image upfront
  useEffect(() => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') return;
    const nextSlide = HERO_SLIDES[(activeIndex + 1) % slideCount];
    if (preloadedSrcsRef.current.has(nextSlide.photo.src)) return;
    const loader = new window.Image();
    loader.src = nextSlide.photo.src;
    preloadedSrcsRef.current.add(nextSlide.photo.src);
  }, [activeIndex, slideCount]);

  const navigateToSlide = useCallback(
    (nextIndex: number) => {
      setAnnounceManualChange(true);
      setActiveIndex(((nextIndex % slideCount) + slideCount) % slideCount);
      setCycleNonce((n) => n + 1);
    },
    [slideCount],
  );

  const handleToggleAutoplay = useCallback(() => {
    setIsExplicitlyPaused((prev) => {
      const nextPaused = !prev;
      setAnnounceManualChange(nextPaused);
      return nextPaused;
    });
    setCycleNonce((n) => n + 1);
  }, []);

  const handleRegionKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      navigateToSlide(activeIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      navigateToSlide(activeIndex - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      navigateToSlide(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      navigateToSlide(slideCount - 1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const pt = e.touches[0];
    if (!pt) return;
    touchStartRef.current = { x: pt.clientX, y: pt.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const pt = e.changedTouches[0];
    if (!start || !pt) return;
    const dx = pt.clientX - start.x;
    const dy = pt.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      navigateToSlide(dx < 0 ? activeIndex + 1 : activeIndex - 1);
    }
  };

  const handleFocusCapture = () => {
    setIsFocusedInside(true);
  };

  const handleBlurCapture = (e: React.FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsFocusedInside(false);
    }
  };

  const slideLabel = useMemo(
    () => t('common:home.carousel.slideOf', { current: activeIndex + 1, total: slideCount }),
    [activeIndex, slideCount, t],
  );

  const primaryHref =
    isAuthenticated && activeSlide.authenticatedPrimaryTo
      ? activeSlide.authenticatedPrimaryTo
      : activeSlide.primaryTo;
  const secondaryHref =
    isAuthenticated && activeSlide.authenticatedSecondaryTo
      ? activeSlide.authenticatedSecondaryTo
      : activeSlide.secondaryTo;

  const primaryCtaLabel =
    isAuthenticated && activeSlide.authenticatedPrimaryTo
      ? t(`common:home.carousel.slides.${activeSlide.key}.authenticatedPrimaryCta`)
      : t(`common:home.carousel.slides.${activeSlide.key}.primaryCta`);
  const secondaryCtaLabel =
    isAuthenticated && activeSlide.authenticatedSecondaryTo
      ? t(`common:home.carousel.slides.${activeSlide.key}.authenticatedSecondaryCta`)
      : t(`common:home.carousel.slides.${activeSlide.key}.secondaryCta`);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('common:home.carousel.regionLabel')}
      className="fl-hero-carousel"
      data-slide-key={activeSlide.key}
      data-autoplay-active={isActivelyRotating ? 'true' : 'false'}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      onKeyDown={handleRegionKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        role="group"
        aria-roledescription="slide"
        aria-label={`${slideLabel}: ${t(`common:home.carousel.slides.${activeSlide.key}.title`)}`}
        aria-live={announceManualChange && !isActivelyRotating ? 'polite' : 'off'}
        className="fl-hero-grid"
      >
        <div key={activeSlide.key} className="fl-hero-copy">
          <span className="fl-eyebrow">{t(`common:home.carousel.slides.${activeSlide.key}.eyebrow`)}</span>
          <h1 className="fl-hero-title">
            {t(`common:home.carousel.slides.${activeSlide.key}.title`)}
          </h1>
          <p className="fl-hero-subtitle">
            {t(`common:home.carousel.slides.${activeSlide.key}.subtitle`)}
          </p>
          <div className="fl-hero-actions fl-hero-cta-row">
            <Link to={primaryHref} className="fl-btn-primary fl-hero-cta-pill">
              {primaryCtaLabel}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to={secondaryHref} className="fl-btn-secondary fl-hero-cta-glass">
              {secondaryCtaLabel}
            </Link>
          </div>
        </div>

        {/* Smooth GPU crossfade & restrained optical perspective keeping every photograph unobstructed */}
        <div
          ref={stageWrapRef}
          className="fl-hero-stage-wrap"
          onMouseMove={handleStageMouseMove}
          onMouseLeave={handleStageMouseLeave}
        >
          <div className="fl-hero-stage-media">
            {HERO_SLIDES.map((slide, idx) => {
              const isCurrent = idx === activeIndex;
              const isImmediateNext = idx === (activeIndex + 1) % slideCount;
              return (
                <div
                  key={slide.key}
                  aria-hidden={isCurrent ? undefined : 'true'}
                  className={
                    isCurrent
                      ? 'fl-hero-slide-layer fl-hero-slide-layer--active'
                      : 'fl-hero-slide-layer'
                  }
                >
                  <img
                    src={slide.photo.src}
                    alt={isCurrent ? t(`common:home.carousel.slides.${slide.key}.photoAlt`) : ''}
                    width={slide.photo.width}
                    height={slide.photo.height}
                    sizes="(max-width: 1024px) 100vw, 54vw"
                    loading={idx === 0 || isCurrent || isImmediateNext ? 'eager' : 'lazy'}
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                    decoding="async"
                    className={slide.imageClassName ?? 'fl-editorial-img'}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Minimal 5 clickable progress pills + discreet Pause/Play control */}
      <div className="fl-carousel-controls">
        <div
          role="group"
          aria-label={t('common:home.carousel.chooseSlide')}
          className="fl-carousel-dots"
        >
          {HERO_SLIDES.map((slide, idx) => {
            const isCurrent = idx === activeIndex;
            const slideTitle = t(`common:home.carousel.slides.${slide.key}.title`);
            return (
              <button
                key={slide.key}
                type="button"
                className="fl-carousel-dot-hit"
                aria-label={`${t('common:home.carousel.slideOf', { current: idx + 1, total: slideCount })}: ${slideTitle}`}
                aria-current={isCurrent ? 'true' : undefined}
                data-active={isCurrent ? 'true' : 'false'}
                onClick={() => navigateToSlide(idx)}
              >
                <span
                  aria-hidden="true"
                  className={isCurrent ? 'fl-carousel-dot fl-carousel-dot--active' : 'fl-carousel-dot'}
                >
                  {isCurrent && (
                    <span
                      key={`${activeSlide.key}-${cycleNonce}`}
                      className={
                        isActivelyRotating
                          ? 'fl-hero-progress-fill fl-hero-progress-fill--running'
                          : 'fl-hero-progress-fill'
                      }
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="fl-carousel-icon-btn"
          onClick={handleToggleAutoplay}
          aria-pressed={isExplicitlyPaused}
          aria-label={
            isExplicitlyPaused
              ? t('common:home.carousel.playAutoplay')
              : t('common:home.carousel.pauseAutoplay')
          }
          title={
            isExplicitlyPaused
              ? t('common:home.carousel.playAutoplay')
              : t('common:home.carousel.pauseAutoplay')
          }
        >
          {isExplicitlyPaused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
}

export default HeroCarousel;
