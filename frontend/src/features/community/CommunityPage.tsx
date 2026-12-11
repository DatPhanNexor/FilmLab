import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, CalendarCheck, MessageSquarePlus, RefreshCw, Search } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { CinematicImage } from '../../components/spatial/CinematicImage';
import { EDITORIAL_PHOTOS, type EditorialPhotoAsset } from '../../assets/images';
import { formatDateTime } from '../../utils/format';
import type { CommunityArticle } from '../../types/domain';

function pickCommunityCover(category: string, index: number): EditorialPhotoAsset {
  if (category === 'WORKSHOP' || category === 'PHOTOWALK') {
    return EDITORIAL_PHOTOS.communityWorkshops;
  }
  if (category === 'REVIEW') {
    return index % 2 === 0 ? EDITORIAL_PHOTOS.aiStudioCamera : EDITORIAL_PHOTOS.labRolls;
  }
  if (category === 'TUTORIAL') {
    return index % 2 === 0 ? EDITORIAL_PHOTOS.serviceScanning : EDITORIAL_PHOTOS.labGoldAgfa;
  }
  return index % 2 === 0 ? EDITORIAL_PHOTOS.communityEditorial : EDITORIAL_PHOTOS.servicePrinting;
}

const DEMO_ARTICLES: CommunityArticle[] = [
  {
    id: 'demo-art-1',
    title: 'Push Processing HP5 Plus',
    category: 'TUTORIAL',
    content: 'Develop HP5 at ISO 1600 in XTOL for balanced shadow detail and clean highlight roll-off.',
    tags: ['B&W', 'Push'],
    status: 'PUBLISHED',
    kbApproved: true,
    registrationCount: 0,
    createdAt: '2026-11-28T05:14:56.000Z',
  },
  {
    id: 'demo-art-2',
    title: 'Guide to E-6 Slide Film',
    category: 'TUTORIAL',
    content: 'E-6 reversal processing yields crisp positive transparencies when temperature tolerances are held tightly.',
    tags: ['E-6', 'Slide'],
    status: 'PUBLISHED',
    kbApproved: true,
    registrationCount: 0,
    createdAt: '2026-11-28T05:13:27.000Z',
  },
  {
    id: 'demo-art-3',
    title: 'Saigon Morning 35mm Photowalk [Demo Event]',
    category: 'PHOTOWALK',
    content: 'Join local analog photographers for an early-morning street photography walk around District 1.',
    tags: ['35mm', 'Photowalk'],
    status: 'PUBLISHED',
    kbApproved: false,
    registrationCount: 12,
    createdAt: '2026-11-28T06:00:00.000Z',
  },
];

const CATEGORIES = ['ALL', 'TUTORIAL', 'REVIEW', 'QA', 'WORKSHOP', 'PHOTOWALK'] as const;

export function CommunityPage() {
  const { t, i18n } = useTranslation(['community', 'common', 'navigation']);
  const { user, hasRole } = useAuth();
  const [articles, setArticles] = useState<CommunityArticle[]>(IS_DEMO_MODE ? DEMO_ARTICLES : []);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [hasError, setHasError] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>('ALL');
  const [search, setSearch] = useState('');
  const [showAskForm, setShowAskForm] = useState(false);
  const [askTitle, setAskTitle] = useState('');
  const [askCategory, setAskCategory] = useState<'QA' | 'REVIEW' | 'TUTORIAL'>('QA');
  const [askContent, setAskContent] = useState('');
  const [askNotice, setAskNotice] = useState<string | null>(null);

  const fetchArticles = useCallback(async () => {
    if (IS_DEMO_MODE) {
      setArticles(DEMO_ARTICLES);
      setLoading(false);
      setHasError(false);
      return;
    }
    setLoading(true);
    setHasError(false);
    try {
      const data = await apiRequest<CommunityArticle[]>('/community/articles');
      setArticles(Array.isArray(data) ? data : []);
      if (user) {
        const myEvents = await apiRequest<Array<{ articleId: string }>>('/community/events/my').catch(() => []);
        setRegisteredIds(new Set(myEvents.map((e) => e.articleId)));
      }
    } catch {
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!IS_DEMO_MODE) {
      fetchArticles();
    }
  }, [fetchArticles]);

  const handleRegisterEvent = async (articleId: string) => {
    if (!user) return;
    if (IS_DEMO_MODE) {
      setRegisteredIds((prev) => new Set(prev).add(articleId));
      setArticles((prev) =>
        prev.map((a) => (a.id === articleId ? { ...a, registrationCount: (a.registrationCount ?? 0) + 1 } : a)),
      );
      return;
    }
    const res = await apiRequest<{ registrationCount: number }>(`/community/articles/${articleId}/register`, {
      method: 'POST',
      body: {},
    });
    setRegisteredIds((prev) => new Set(prev).add(articleId));
    setArticles((prev) =>
      prev.map((a) => (a.id === articleId ? { ...a, registrationCount: res.registrationCount } : a)),
    );
  };

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      if (selectedCategory !== 'ALL' && a.category !== selectedCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!`${a.title} ${a.content} ${(a.tags ?? []).join(' ')}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [articles, selectedCategory, search]);

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !askTitle.trim() || !askContent.trim()) return;
    setAskNotice(null);
    if (IS_DEMO_MODE) {
      const created: CommunityArticle = {
        id: crypto.randomUUID(),
        title: askTitle.trim(),
        category: askCategory,
        content: askContent.trim(),
        tags: [askCategory],
        status: 'PUBLISHED',
        kbApproved: false,
        registrationCount: 0,
        createdAt: new Date().toISOString(),
      };
      setArticles((prev) => [created, ...prev]);
      setAskTitle('');
      setAskContent('');
      setShowAskForm(false);
      setAskNotice(t('community:askSubmittedPublished'));
      return;
    }
    try {
      const created = await apiRequest<CommunityArticle>('/community/articles', {
        method: 'POST',
        body: { title: askTitle.trim(), category: askCategory, content: askContent.trim(), tags: [askCategory] },
      });
      setAskTitle('');
      setAskContent('');
      setShowAskForm(false);
      setAskNotice(
        created.status === 'PUBLISHED'
          ? t('community:askSubmittedPublished')
          : t('community:askSubmittedPending'),
      );
      if (created.status === 'PUBLISHED') await fetchArticles();
    } catch (err) {
      setAskNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <SpatialCard as="section" variant="glass" className="fl-comm-hero">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <span className="fl-eyebrow">{t('community:eyebrow')}</span>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 2.6vw, 1.9rem)' }}>{t('community:title')}</h1>
          <p style={{ margin: 0, color: 'var(--fl-text-secondary)', maxWidth: '640px', lineHeight: 1.6 }}>
            {t('community:subtitle')}
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.25rem' }}>
            {user && (
              <button
                type="button"
                className="fl-btn-primary"
                onClick={() => setShowAskForm((v) => !v)}
              >
                <MessageSquarePlus size={15} /> {t('community:askCta')}
              </button>
            )}
            {hasRole('EXPERT', 'ADMIN') && (
              <Link to="/expert" className="fl-btn-secondary">
                {t('community:expertCta')}
              </Link>
            )}
            <Link to="/labs" className="fl-btn-secondary">
              {t('navigation:discoverLabs')}
            </Link>
          </div>
        </div>
        <div className="fl-mkt-hero-media">
          <CinematicImage
            src={EDITORIAL_PHOTOS.communityEditorial.src}
            alt={t('community:editorialPhotoAlt')}
            width={EDITORIAL_PHOTOS.communityEditorial.width}
            height={EDITORIAL_PHOTOS.communityEditorial.height}
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 860px) 100vw, 420px"
          />
        </div>
      </SpatialCard>

      {askNotice && (
        <SpatialCard variant="glass" role="status" style={{ padding: '0.82rem 1.05rem', color: 'var(--fl-brand-primary)', fontWeight: 600, fontSize: '0.875rem' }}>
          {askNotice}
        </SpatialCard>
      )}

      {showAskForm && user && (
        <SpatialCard variant="porcelain" className="fl-mkt-panel" style={{ maxWidth: '720px' }}>
          <form onSubmit={handleSubmitQuestion} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{t('community:askFormTitle')}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 180px', gap: '0.75rem' }}>
              <div>
                <label htmlFor="comm-ask-title" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('community:askTitleLabel')}
                </label>
                <input id="comm-ask-title" name="title" className="fl-input" required value={askTitle} onChange={(e) => setAskTitle(e.target.value)} />
              </div>
              <div>
                <label htmlFor="comm-ask-cat" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('community:askCategoryLabel')}
                </label>
                <select id="comm-ask-cat" name="category" className="fl-select" value={askCategory} onChange={(e) => setAskCategory(e.target.value as 'QA' | 'REVIEW' | 'TUTORIAL')}>
                  <option value="QA">{t('community:categories.QA')}</option>
                  <option value="REVIEW">{t('community:categories.REVIEW')}</option>
                  <option value="TUTORIAL">{t('community:categories.TUTORIAL')}</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="comm-ask-body" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                {t('community:askContentLabel')}
              </label>
              <textarea id="comm-ask-body" name="content" rows={3} className="fl-textarea" required value={askContent} onChange={(e) => setAskContent(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="submit" className="fl-btn-primary">{t('community:askSubmit')}</button>
              <button type="button" className="fl-btn-secondary" onClick={() => setShowAskForm(false)}>{t('common:cancel')}</button>
            </div>
          </form>
        </SpatialCard>
      )}

      {/* Search + Category Pills Glass Bar */}
      <SpatialCard variant="glass" className="fl-mkt-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }} role="group" aria-label={t('community:eyebrow')}>
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const label = cat === 'ALL' ? t('community:allCategories') : t(`community:categories.${cat}`, { defaultValue: cat });
            return (
              <button
                key={cat}
                type="button"
                className="fl-pill-filter"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat)}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div style={{ position: 'relative', minWidth: '220px', flex: '1 1 280px', maxWidth: '340px' }}>
          <Search size={15} aria-hidden="true" style={{ position: 'absolute', left: '10px', top: '12px', color: 'var(--fl-text-muted)' }} />
          <input
            id="comm-search"
            name="search"
            type="search"
            className="fl-input"
            style={{ paddingLeft: '2rem' }}
            aria-label={t('community:searchPlaceholder')}
            placeholder={t('community:searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </SpatialCard>

      {loading ? (
        <div className="fl-comm-grid" aria-busy="true" aria-label={t('community:loading')}>
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <SpatialCard key={idx} variant="canvas" className="fl-comm-skeleton-card">
              <div className="fl-skeleton" style={{ height: '22px', width: '46%' }} />
              <div className="fl-skeleton" style={{ height: '24px', width: '82%' }} />
              <div className="fl-skeleton" style={{ height: '42px', width: '100%' }} />
              <div className="fl-skeleton" style={{ height: '14px', width: '55%', marginTop: 'auto' }} />
            </SpatialCard>
          ))}
        </div>
      ) : hasError ? (
        <SpatialCard variant="porcelain" className="fl-mkt-panel" role="alert" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.85rem' }}>
          <div style={{ color: 'var(--fl-status-danger)', fontWeight: 600 }}>{t('community:loadError')}</div>
          <button type="button" className="fl-btn-secondary" onClick={fetchArticles}>
            <RefreshCw size={15} /> {t('community:retry')}
          </button>
        </SpatialCard>
      ) : filtered.length === 0 ? (
        <SpatialCard variant="porcelain" className="fl-mkt-panel" style={{ color: 'var(--fl-text-secondary)' }}>
          {t('community:empty')}
        </SpatialCard>
      ) : (
        <div className="fl-comm-grid">
          {filtered.map((article, idx) => {
            const isEvent = article.category === 'WORKSHOP' || article.category === 'PHOTOWALK';
            const isRegistered = registeredIds.has(article.id);
            const isFeaturedLead = idx === 0 && filtered.length > 1;
            const cover = pickCommunityCover(article.category, idx);
            return (
              <SpatialCard
                as="article"
                key={article.id}
                variant="canvas"
                interactive
                className={
                  isFeaturedLead ? 'fl-comm-article fl-comm-article--featured' : 'fl-comm-article'
                }
              >
                <div className={isFeaturedLead ? 'fl-comm-cover fl-comm-cover--featured' : 'fl-comm-cover'}>
                  <CinematicImage
                    src={cover.src}
                    alt={article.title}
                    width={cover.width}
                    height={cover.height}
                    aspectRatio="16 / 10"
                    loading="lazy"
                  />
                  <div className="fl-comm-cover-scrim" aria-hidden="true" />
                </div>
                <div className="fl-comm-article-body">
                  <div className="fl-comm-article-top">
                  <StatusBadge tone="info">
                    <BookOpen size={12} style={{ marginRight: '4px' }} />
                    {t(`community:categories.${article.category}`, { defaultValue: article.category })}
                  </StatusBadge>
                  {article.kbApproved && <StatusBadge tone="success">{t('community:approvedBadge')}</StatusBadge>}
                </div>
                <h2 style={{ margin: 0, fontSize: '1.125rem', lineHeight: 1.35 }}>{article.title}</h2>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--fl-text-secondary)', lineHeight: 1.6 }}>
                  {article.content}
                </p>

                {Array.isArray(article.tags) && article.tags.length > 0 && (
                  <div className="fl-comm-tags">
                    {article.tags.map((tag) => (
                      <span key={tag} className="fl-comm-tag">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {isEvent && (
                  <div className="fl-comm-event-bar">
                    <span style={{ fontSize: '0.8rem', color: 'var(--fl-text-secondary)', fontWeight: 600 }}>
                      {t('community:attendees', { count: article.registrationCount ?? 0 })}
                    </span>
                    {user ? (
                      <button
                        type="button"
                        className={isRegistered ? 'fl-btn-secondary' : 'fl-btn-primary'}
                        disabled={isRegistered}
                        style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }}
                        onClick={() => handleRegisterEvent(article.id)}
                      >
                        <CalendarCheck size={14} />
                        {isRegistered
                          ? t('community:registeredEvent', { count: article.registrationCount ?? 1 })
                          : t('community:registerEvent')}
                      </button>
                    ) : (
                      <Link to="/login" className="fl-btn-secondary" style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }}>
                        {t('navigation:login')}
                      </Link>
                    )}
                  </div>
                )}

                <div style={{ marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--fl-border-hairline)', fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                  {t('community:publishedOn', { date: formatDateTime(article.createdAt, i18n.language) })}
                </div>
                </div>
              </SpatialCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
