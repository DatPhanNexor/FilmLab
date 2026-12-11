import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  MapPin,
  Search,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { usePlatformStore } from '../api/PlatformStoreContext';
import { formatCurrencyVnd } from '../utils/format';
import { StatusBadge } from '../components/shared/StatusBadge';
import { CinematicImage } from '../components/spatial/CinematicImage';
import { SpatialCard } from '../components/spatial/SpatialCard';
import { EDITORIAL_PHOTOS } from '../assets/images';
import { HeroCarousel } from '../components/home/HeroCarousel';
import { useTheme } from '../theme/ThemeContext';
import { SceneErrorBoundary } from '../components/spatial/SceneErrorBoundary';
import { isWebGL2Available } from '../components/spatial/WebGLCapabilityGuard';
import type { StudioChapterIndex } from '../components/spatial/HeroCameraScene';

const LazyHeroCameraScene = lazy(() => import('../components/spatial/HeroCameraScene'));

export function HomePage() {
  const { t, i18n } = useTranslation(['common', 'navigation', 'labs', 'ai']);
  const { resolved } = useTheme();
  const { labs } = usePlatformStore();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState('');
  const [studioChapter, setStudioChapter] = useState<StudioChapterIndex>(0);
  const [modelReady, setModelReady] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [isDesktopStage, setIsDesktopStage] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 769px)').matches
      : false,
  );
  const pageRef = useRef<HTMLDivElement | null>(null);
  const studioSectionRef = useRef<HTMLElement | null>(null);
  const scrollProgressRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mqDesktop = window.matchMedia('(min-width: 769px)');
    const onMotion = () => setPrefersReducedMotion(mqMotion.matches);
    const onDesktop = () => setIsDesktopStage(mqDesktop.matches);
    mqMotion.addEventListener?.('change', onMotion);
    mqDesktop.addEventListener?.('change', onDesktop);
    return () => {
      mqMotion.removeEventListener?.('change', onMotion);
      mqDesktop.removeEventListener?.('change', onDesktop);
    };
  }, []);

  const canRenderStudio3D = isDesktopStage && !prefersReducedMotion && isWebGL2Available();

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return undefined;
    if (/jsdom/i.test(navigator.userAgent) || prefersReducedMotion) return undefined;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      if (studioSectionRef.current) {
        ScrollTrigger.create({
          trigger: studioSectionRef.current,
          start: 'top 85%',
          end: 'bottom 15%',
          scrub: true,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          },
        });
      }

      const revealSections = gsap.utils.toArray<HTMLElement>('.fl-home-reveal');
      revealSections.forEach((sec, index) => {
        gsap.fromTo(
          sec,
          { opacity: 0.94, y: 18, z: -18, rotateX: 3, transformPerspective: 1100 },
          {
            opacity: 1,
            y: 0,
            z: 0,
            rotateX: 0,
            duration: 0.72,
            delay: Math.min(index * 0.04, 0.16),
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: sec, start: 'top 92%', once: true },
          },
        );
      });
    }, pageRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const approvedLabs = labs.filter((l) => l.status === 'APPROVED');

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/labs?search=${encodeURIComponent(q)}` : '/labs');
  };

  const serviceCards = [
    {
      key: 'developing' as const,
      photo: EDITORIAL_PHOTOS.serviceDeveloping,
      to: '/labs?process=C-41',
    },
    {
      key: 'scanning' as const,
      photo: EDITORIAL_PHOTOS.serviceScanning,
      to: '/labs',
    },
    {
      key: 'printing' as const,
      photo: EDITORIAL_PHOTOS.servicePrinting,
      to: '/labs',
    },
    {
      key: 'archive' as const,
      photo: EDITORIAL_PHOTOS.archiveReels,
      to: '/customer/archive',
    },
  ];

  const aiCapabilities = [
    { key: 'assistant' as const, tab: 'assistant' },
    { key: 'recommender' as const, tab: 'recommender' },
    { key: 'filmGuide' as const, tab: 'assistant' },
    { key: 'semantic' as const, tab: 'semantic' },
    { key: 'graph' as const, tab: 'graph' },
    { key: 'scanQuality' as const, tab: 'scanQuality' },
  ];

  return (
    <div ref={pageRef} className="fl-home-flow">
      {/* 1. Editorial 5-Slide Accessible Hero Carousel aligned cleanly on 1280px grid */}
      <HeroCarousel />

      {/* 1b. Crystal Aqua Command Bar: Quick Lab Discovery & City Presets */}
      <SpatialCard
        as="section"
        variant="glass"
        interactive
        aria-label={t('navigation:discoverLabs')}
        className="fl-home-search-strip fl-home-reveal"
      >
        <form onSubmit={handleQuickSearch} className="fl-command-bar-form">
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={16}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--fl-brand-primary)',
              }}
            />
            <input
              id="home-quick-search"
              name="q"
              type="search"
              className="fl-input"
              style={{ paddingLeft: '2.35rem', borderRadius: 'var(--fl-radius-pill)' }}
              placeholder={t('common:home.quickSearchPlaceholder')}
              aria-label={t('common:home.quickSearchPlaceholder')}
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="fl-btn-primary">
            {t('navigation:discoverLabs')} <ArrowRight size={16} aria-hidden="true" />
          </button>
          <Link
            to="/labs?city=Ho%20Chi%20Minh%20City"
            className="fl-btn-secondary fl-command-bar-chip"
          >
            <MapPin size={14} aria-hidden="true" /> {t('common:home.quickHcmc')}
          </Link>
          <Link
            to="/labs?city=Hanoi"
            className="fl-btn-secondary fl-command-bar-chip"
          >
            <MapPin size={14} aria-hidden="true" /> {t('common:home.quickHanoi')}
          </Link>
          <Link
            to="/labs/compare"
            className="fl-btn-secondary fl-command-bar-chip"
          >
            {t('common:home.compareLabsCta')}
          </Link>
          <Link
            to="/customer/archive"
            className="fl-btn-secondary fl-command-bar-chip"
          >
            <Compass size={14} aria-hidden="true" /> {t('navigation:archive')}
          </Link>
        </form>
      </SpatialCard>

      {/* 1.5 Studio Glass Card 3D Calibration Showcase with Optical Spec HUD */}
      <SpatialCard
        as="section"
        variant="glass"
        className="fl-studio-showcase fl-home-reveal"
      >
        <div ref={(el) => { studioSectionRef.current = el; }} className="fl-studio-copy">
          <p className="fl-studio-eyebrow">{t('common:home.studioShowcase.eyebrow')}</p>
          <h2 className="fl-studio-title">{t('common:home.studioShowcase.title')}</h2>
          <p className="fl-studio-subtitle">{t('common:home.studioShowcase.subtitle')}</p>

          <div
            className="fl-studio-chapters"
            role="group"
            aria-label={t('common:home.studioShowcase.eyebrow')}
          >
            {(
              [
                [0, t('common:home.studioShowcase.chapters.body')],
                [1, t('common:home.studioShowcase.chapters.optics')],
                [2, t('common:home.studioShowcase.chapters.controls')],
              ] as const
            ).map(([idx, label]) => (
              <button
                key={idx}
                type="button"
                className={`fl-studio-chapter-btn ${studioChapter === idx ? 'is-active' : ''}`}
                aria-pressed={studioChapter === idx}
                onClick={() => setStudioChapter(idx)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="fl-studio-actions">
            <Link to="/customer/orders/new" className="fl-btn-primary">
              {t('common:home.studioShowcase.primaryCta')}
            </Link>
            <Link to="/labs" className="fl-btn-secondary">
              {t('common:home.studioShowcase.secondaryCta')}
            </Link>
          </div>
        </div>

        <div className="fl-studio-stage">
          {/* Optical Spec HUD Frame (non-blocking floating glass telemetry chips around 3D stage) */}
          <div className="fl-viewfinder-hud" aria-hidden="true">
            <span className="fl-viewfinder-corner fl-viewfinder-corner--tl" />
            <span className="fl-viewfinder-corner fl-viewfinder-corner--tr" />
            <span className="fl-viewfinder-corner fl-viewfinder-corner--bl" />
            <span className="fl-viewfinder-corner fl-viewfinder-corner--br" />
            <div className="fl-studio-hud-row">
              <span className="fl-studio-hud-chip">OPTICAL STAGE • 35MM</span>
              <span className="fl-studio-hud-chip fl-studio-hud-chip--accent">
                {studioChapter === 0 ? 'CH.01 • SLR BODY' : studioChapter === 1 ? 'CH.02 • 50MM F/1.4' : 'CH.03 • 1/1000S'}
              </span>
            </div>
            <div className="fl-studio-hud-bottom">
              <span className="fl-studio-hud-chip">C-41 • ECN-2 • B&amp;W</span>
              <span className="fl-viewfinder-orbit-pill">↻ 360°</span>
            </div>
          </div>

          <div
            className={`fl-studio-fallback ${canRenderStudio3D && modelReady ? 'is-hidden' : ''}`}
            aria-hidden={canRenderStudio3D && modelReady}
          >
            <svg
              className="fl-studio-reticle"
              viewBox="0 0 220 140"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="28"
                y="34"
                width="164"
                height="82"
                rx="10"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeOpacity="0.45"
              />
              <rect
                x="52"
                y="20"
                width="66"
                height="14"
                rx="4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeOpacity="0.45"
              />
              <circle
                cx="110"
                cy="75"
                r="30"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeOpacity="0.7"
              />
              <circle
                cx="110"
                cy="75"
                r="19"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeOpacity="0.45"
              />
              <line
                x1="72"
                y1="75"
                x2="148"
                y2="75"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 3"
                strokeOpacity="0.4"
              />
              <line
                x1="110"
                y1="37"
                x2="110"
                y2="113"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 3"
                strokeOpacity="0.4"
              />
            </svg>
            <strong className="fl-studio-fallback-title">
              {t('common:home.studioShowcase.staticFallbackTitle')}
            </strong>
            <p className="fl-studio-fallback-note">
              {t('common:home.studioShowcase.staticFallbackNote')}
            </p>
          </div>

          {canRenderStudio3D ? (
            <SceneErrorBoundary fallback={null}>
              <Suspense fallback={null}>
                <LazyHeroCameraScene
                  isDark={resolved === 'dark'}
                  chapter={studioChapter}
                  scrollProgressRef={scrollProgressRef}
                  reducedMotion={prefersReducedMotion}
                  onReadyChange={setModelReady}
                />
              </Suspense>
            </SceneErrorBoundary>
          ) : null}
        </div>
      </SpatialCard>

      {/* 2. Visually Rich Darkroom Service Discovery (4 Categories) */}
      <section className="fl-home-section fl-home-reveal">
        <div className="fl-home-section-head">
          <span className="fl-eyebrow">{t('common:home.servicesEyebrow')}</span>
          <h2 className="fl-home-h2">{t('common:home.servicesTitle')}</h2>
          <p className="fl-home-subtitle">{t('common:home.servicesSubtitle')}</p>
        </div>

        <div className="fl-service-grid">
          {serviceCards.map((card) => (
            <Link key={card.key} to={card.to} className="fl-photo-card">
              <CinematicImage
                src={card.photo.src}
                alt={t(`common:home.serviceCards.${card.key}.alt`)}
                width={card.photo.width}
                height={card.photo.height}
                aspectRatio="3 / 2"
                loading="lazy"
              />
              <div style={{ padding: '1.05rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', flex: 1 }}>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>
                  {t(`common:home.serviceCards.${card.key}.title`)}
                </h3>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--fl-text-secondary)', lineHeight: 1.5 }}>
                  {t(`common:home.serviceCards.${card.key}.body`)}
                </p>
                <span
                  style={{
                    marginTop: 'auto',
                    paddingTop: '0.5rem',
                    color: 'var(--fl-brand-primary)',
                    fontWeight: 600,
                    fontSize: '0.8125rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  {t(`common:home.serviceCards.${card.key}.cta`)} <ArrowRight size={13} className="fl-photo-card-arrow" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Featured Film Labs (Real DB Entries + Clear Demo/Category Distinction) */}
      <section className="fl-home-section fl-home-reveal">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="fl-home-section-head">
            <span className="fl-eyebrow">{t('navigation:discoverLabs')}</span>
            <h2 className="fl-home-h2">{t('common:home.featuredLabsTitle')}</h2>
            <p className="fl-home-subtitle">{t('common:home.featuredLabsSubtitle')}</p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Link to="/labs/compare" className="fl-btn-secondary" style={{ padding: '0.4rem 0.9rem', fontSize: '0.8125rem' }}>
              {t('common:home.compareLabsCta')}
            </Link>
            <Link to="/labs" className="fl-btn-primary" style={{ padding: '0.4rem 0.95rem', fontSize: '0.8125rem' }}>
              <Compass size={14} aria-hidden="true" /> {t('navigation:discoverLabs')}
            </Link>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '1.25rem',
          }}
        >
          {approvedLabs.map((lab, idx) => {
            const prices = lab.services.map((s) => s.priceVnd);
            const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
            const categoryPhoto = idx % 2 === 0 ? EDITORIAL_PHOTOS.labRolls : EDITORIAL_PHOTOS.labGoldAgfa;
            const isDirectoryOnly = lab.directoryType === 'DIRECTORY_ONLY';
            return (
              <article key={lab.id} className="fl-photo-card">
                <CinematicImage
                  src={categoryPhoto.src}
                  alt={t('common:home.neutralLabPhotoAlt')}
                  width={categoryPhoto.width}
                  height={categoryPhoto.height}
                  aspectRatio="16 / 8"
                  loading="lazy"
                />
                <div style={{ padding: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1.08rem' }}>{lab.name}</h3>
                      <StatusBadge tone={isDirectoryOnly ? 'neutral' : 'info'}>
                        {isDirectoryOnly ? t('labs:map.directoryOnlyBadge') : t('labs:map.partnerBadge')}
                      </StatusBadge>
                    </div>
                    <StatusBadge tone="success">
                      <CheckCircle2 size={12} style={{ marginRight: '4px' }} />
                      {lab.ratingAvg.toFixed(1)}
                    </StatusBadge>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
                    <MapPin size={14} aria-hidden="true" /> {lab.city} — {lab.address}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fl-text-secondary)', lineHeight: 1.55 }}>
                    {lab.description}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {lab.supportedFormats.map((f) => (
                      <StatusBadge key={f} tone="info">{f}</StatusBadge>
                    ))}
                    {lab.supportedProcesses.map((p) => (
                      <StatusBadge key={p} tone="neutral">{p}</StatusBadge>
                    ))}
                  </div>
                  <div
                    style={{
                      marginTop: 'auto',
                      paddingTop: '0.8rem',
                      borderTop: '1px solid var(--fl-border-hairline)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <div style={{ fontSize: '0.875rem' }}>
                      <span style={{ color: 'var(--fl-text-muted)' }}>{t('labs:price')}: </span>
                      <strong>{minPrice > 0 ? formatCurrencyVnd(minPrice, i18n.language) : '—'}</strong>
                    </div>
                    <Link
                      to={`/labs/${lab.id}`}
                      className="fl-btn-secondary"
                      style={{ padding: '0.35rem 0.9rem', fontSize: '0.8125rem' }}
                    >
                      {t('common:viewDetails')}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--fl-text-muted)' }}>
          {t('common:home.demoDataNote')} {t('common:home.neutralLabPhotoCaption')}
        </p>
      </section>

      {/* 4. FilmLab AI Editorial Showcase (User-Oriented, Zero Technical Jargon) */}
      <SpatialCard
        as="section"
        variant="ivory"
        className="fl-editorial-split fl-home-ai-showcase fl-home-reveal"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="fl-home-section-head">
            <span className="fl-eyebrow">{t('common:home.aiSectionEyebrow')}</span>
            <h2 className="fl-home-h2">{t('common:home.aiSectionTitle')}</h2>
            <p className="fl-home-subtitle">{t('common:home.aiSectionSubtitle')}</p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.65rem',
            }}
          >
            {aiCapabilities.map((item) => (
              <Link
                key={item.key}
                to={`/ai?tab=${item.tab}`}
                className="fl-spatial-card fl-spatial-card--canvas fl-spatial-card--interactive fl-home-ai-tile"
              >
                <Sparkles
                  size={14}
                  aria-hidden="true"
                  style={{ color: 'var(--fl-brand-primary)', flexShrink: 0, marginTop: '3px' }}
                />
                <span>{t(`common:home.aiHighlights.${item.key}`)}</span>
              </Link>
            ))}
          </div>

          <div>
            <Link to="/ai" className="fl-btn-primary">
              <Sparkles size={16} aria-hidden="true" /> {t('common:home.aiOpenWorkspace')}
            </Link>
          </div>
        </div>

        <figure className="fl-editorial-frame" style={{ margin: 0 }}>
          <CinematicImage
            src={EDITORIAL_PHOTOS.aiStudioCamera.src}
            alt={t('common:home.aiPhotoAlt')}
            width={EDITORIAL_PHOTOS.aiStudioCamera.width}
            height={EDITORIAL_PHOTOS.aiStudioCamera.height}
            aspectRatio="3 / 2"
            loading="lazy"
          />
        </figure>
      </SpatialCard>

      {/* 5. Curated Marketplace & Community Editorial Showcases */}
      <section className="fl-home-section fl-home-reveal">
        <div className="fl-home-section-head">
          <span className="fl-eyebrow">{t('common:home.ecosystemEyebrow')}</span>
          <h2 className="fl-home-h2">{t('common:home.ecosystemTitle')}</h2>
        </div>

        <div className="fl-two-col-editorial">
          {/* Marketplace Showcase */}
          <article className="fl-photo-card">
            <CinematicImage
              src={EDITORIAL_PHOTOS.marketplaceFilmRolls.src}
              alt={t('common:home.marketplacePhotoAlt')}
              width={EDITORIAL_PHOTOS.marketplaceFilmRolls.width}
              height={EDITORIAL_PHOTOS.marketplaceFilmRolls.height}
              aspectRatio="3 / 2"
              loading="lazy"
            />
            <div style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.7rem', flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShoppingBag size={18} style={{ color: 'var(--fl-brand-primary)' }} aria-hidden="true" />
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{t('common:home.marketplaceCardTitle')}</h3>
              </div>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fl-text-secondary)', lineHeight: 1.6 }}>
                {t('common:home.marketplaceCardBody')}
              </p>
              <span style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                {t('common:home.marketplaceEditorialNote')}
              </span>
              <Link
                to="/marketplace"
                style={{
                  marginTop: 'auto',
                  paddingTop: '0.4rem',
                  color: 'var(--fl-brand-primary)',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                {t('navigation:marketplace')} <ArrowRight size={14} className="fl-photo-card-arrow" aria-hidden="true" />
              </Link>
            </div>
          </article>

          {/* Community Showcase */}
          <article className="fl-photo-card">
            <CinematicImage
              src={EDITORIAL_PHOTOS.communityWorkshops.src}
              alt={t('common:home.communityPhotoAlt')}
              width={EDITORIAL_PHOTOS.communityWorkshops.width}
              height={EDITORIAL_PHOTOS.communityWorkshops.height}
              aspectRatio="3 / 2"
              loading="lazy"
            />
            <div style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.7rem', flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BookOpen size={18} style={{ color: 'var(--fl-brand-primary)' }} aria-hidden="true" />
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{t('common:home.communityCardTitle')}</h3>
              </div>
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fl-text-secondary)', lineHeight: 1.6 }}>
                {t('common:home.communityCardBody')}
              </p>
              <span style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                {t('common:home.communityEditorialNote')}
              </span>
              <Link
                to="/community"
                style={{
                  marginTop: 'auto',
                  paddingTop: '0.4rem',
                  color: 'var(--fl-brand-primary)',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                {t('navigation:community')} <ArrowRight size={14} className="fl-photo-card-arrow" aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
