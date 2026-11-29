import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
import { EDITORIAL_PHOTOS } from '../assets/images';

export function HomePage() {
  const { t, i18n } = useTranslation(['common', 'navigation', 'labs', 'ai']);
  const { labs } = usePlatformStore();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState('');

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3.25rem' }}>
      {/* 1. Editorial 45/55 Hero with Real Analog Photography */}
      <section
        className="fl-hero-grid"
        style={{
          paddingBottom: '2.5rem',
          borderBottom: '1px solid var(--fl-border-hairline)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <span className="fl-eyebrow">{t('common:home.heroEyebrow')}</span>
          <h1
            style={{
              margin: 0,
              fontSize: 'clamp(2.1rem, 3.8vw, 3rem)',
              lineHeight: 1.12,
              letterSpacing: '-0.025em',
            }}
          >
            {t('common:home.heroTitle')}
          </h1>
          <p style={{ margin: 0, color: 'var(--fl-text-secondary)', fontSize: '1.03rem', lineHeight: 1.65 }}>
            {t('common:home.heroSubtitle')}
          </p>

          {/* Integrated Search */}
          <form onSubmit={handleQuickSearch} style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search
                size={16}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--fl-text-muted)',
                }}
              />
              <input
                type="search"
                className="fl-input"
                style={{ paddingLeft: '2.25rem' }}
                placeholder={t('common:home.quickSearchPlaceholder')}
                aria-label={t('common:home.quickSearchPlaceholder')}
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="fl-btn-primary">
              {t('navigation:discoverLabs')} <ArrowRight size={16} />
            </button>
          </form>

          {/* Focused Actions: HCMC / Hanoi / Ask FilmLab AI */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <Link
              to="/labs?city=Ho%20Chi%20Minh%20City"
              className="fl-btn-secondary"
              style={{ padding: '0.4rem 0.9rem', fontSize: '0.8125rem' }}
            >
              <MapPin size={14} aria-hidden="true" /> {t('common:home.quickHcmc')}
            </Link>
            <Link
              to="/labs?city=Hanoi"
              className="fl-btn-secondary"
              style={{ padding: '0.4rem 0.9rem', fontSize: '0.8125rem' }}
            >
              <MapPin size={14} aria-hidden="true" /> {t('common:home.quickHanoi')}
            </Link>
            <Link
              to="/ai"
              className="fl-btn-secondary"
              style={{
                padding: '0.4rem 0.9rem',
                fontSize: '0.8125rem',
                borderColor: 'var(--fl-brand-primary)',
                color: 'var(--fl-brand-primary)',
              }}
            >
              <Sparkles size={14} aria-hidden="true" /> {t('common:home.heroSecondaryCta')}
            </Link>
          </div>
        </div>

        {/* Hero LCP Photography Frame */}
        <figure className="fl-editorial-frame" style={{ margin: 0 }}>
          <div style={{ aspectRatio: '3 / 2', width: '100%', overflow: 'hidden' }}>
            <img
              src={EDITORIAL_PHOTOS.heroCamera.src}
              alt={t('common:home.heroPhotoAlt')}
              width={EDITORIAL_PHOTOS.heroCamera.width}
              height={EDITORIAL_PHOTOS.heroCamera.height}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="fl-editorial-img"
            />
          </div>
          <figcaption className="fl-caption-bar">
            <span>{t('common:home.heroPhotoCaption')}</span>
            <span style={{ color: 'var(--fl-accent-bronze)', fontWeight: 600 }}>35mm · 120</span>
          </figcaption>
        </figure>
      </section>

      {/* 2. Visually Rich Darkroom Service Discovery (4 Categories) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ maxWidth: '680px' }}>
          <span className="fl-eyebrow">{t('common:home.servicesEyebrow')}</span>
          <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.55rem' }}>{t('common:home.servicesTitle')}</h2>
          <p style={{ margin: '0.4rem 0 0', color: 'var(--fl-text-secondary)', fontSize: '0.9375rem', lineHeight: 1.55 }}>
            {t('common:home.servicesSubtitle')}
          </p>
        </div>

        <div className="fl-service-grid">
          {serviceCards.map((card) => (
            <Link key={card.key} to={card.to} className="fl-photo-card">
              <div className="fl-photo-card-media">
                <img
                  src={card.photo.src}
                  alt={t(`common:home.serviceCards.${card.key}.alt`)}
                  width={card.photo.width}
                  height={card.photo.height}
                  loading="lazy"
                  decoding="async"
                  className="fl-editorial-img"
                />
              </div>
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
                  {t(`common:home.serviceCards.${card.key}.cta`)} <ArrowRight size={13} aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Featured Film Labs (Real DB Entries + Clear Demo/Category Distinction) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ maxWidth: '640px' }}>
            <span className="fl-eyebrow">{t('navigation:discoverLabs')}</span>
            <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.55rem' }}>{t('common:home.featuredLabsTitle')}</h2>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: 'var(--fl-text-secondary)' }}>
              {t('common:home.featuredLabsSubtitle')}
            </p>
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
            const categoryPhoto = idx % 2 === 0 ? EDITORIAL_PHOTOS.communityWorkshops : EDITORIAL_PHOTOS.archiveReels;
            const isDirectoryOnly = lab.directoryType === 'DIRECTORY_ONLY';
            return (
              <article key={lab.id} className="fl-photo-card">
                <div style={{ aspectRatio: '16 / 8', width: '100%', overflow: 'hidden', backgroundColor: 'var(--fl-bg-ivory)' }}>
                  <img
                    src={categoryPhoto.src}
                    alt={t('common:home.neutralLabPhotoAlt')}
                    width={categoryPhoto.width}
                    height={categoryPhoto.height}
                    loading="lazy"
                    decoding="async"
                    className="fl-editorial-img"
                  />
                </div>
                <div style={{ padding: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1.08rem' }}>{lab.name}</h3>
                      <StatusBadge tone={isDirectoryOnly ? 'neutral' : 'info'}>
                        {isDirectoryOnly ? t('labs:directory.directoryOnly') : t('labs:directory.partner')}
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
      <section
        className="fl-card fl-editorial-split"
        style={{ padding: '1.85rem', backgroundColor: 'var(--fl-bg-ivory)' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <span className="fl-eyebrow">{t('common:home.aiSectionEyebrow')}</span>
            <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.55rem' }}>{t('common:home.aiSectionTitle')}</h2>
            <p style={{ margin: '0.45rem 0 0', color: 'var(--fl-text-secondary)', fontSize: '0.9375rem', lineHeight: 1.6 }}>
              {t('common:home.aiSectionSubtitle')}
            </p>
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
                className="fl-surface-canvas"
                style={{
                  padding: '0.75rem 0.9rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.5rem',
                  fontSize: '0.825rem',
                  lineHeight: 1.45,
                  color: 'var(--fl-text-primary)',
                }}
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
          <div style={{ aspectRatio: '3 / 2', width: '100%', overflow: 'hidden' }}>
            <img
              src={EDITORIAL_PHOTOS.serviceScanning.src}
              alt={t('common:home.aiPhotoAlt')}
              width={EDITORIAL_PHOTOS.serviceScanning.width}
              height={EDITORIAL_PHOTOS.serviceScanning.height}
              loading="lazy"
              decoding="async"
              className="fl-editorial-img"
            />
          </div>
        </figure>
      </section>

      {/* 5. Curated Marketplace & Community Editorial Showcases */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div>
          <span className="fl-eyebrow">{t('common:home.ecosystemEyebrow')}</span>
          <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.55rem' }}>{t('common:home.ecosystemTitle')}</h2>
        </div>

        <div className="fl-two-col-editorial">
          {/* Marketplace Showcase */}
          <article className="fl-photo-card">
            <div className="fl-photo-card-media">
              <img
                src={EDITORIAL_PHOTOS.marketplaceCameras.src}
                alt={t('common:home.marketplacePhotoAlt')}
                width={EDITORIAL_PHOTOS.marketplaceCameras.width}
                height={EDITORIAL_PHOTOS.marketplaceCameras.height}
                loading="lazy"
                decoding="async"
                className="fl-editorial-img"
              />
            </div>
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
                {t('navigation:marketplace')} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </article>

          {/* Community Showcase */}
          <article className="fl-photo-card">
            <div className="fl-photo-card-media">
              <img
                src={EDITORIAL_PHOTOS.communityEditorial.src}
                alt={t('common:home.communityPhotoAlt')}
                width={EDITORIAL_PHOTOS.communityEditorial.width}
                height={EDITORIAL_PHOTOS.communityEditorial.height}
                loading="lazy"
                decoding="async"
                className="fl-editorial-img"
              />
            </div>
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
                {t('navigation:community')} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
