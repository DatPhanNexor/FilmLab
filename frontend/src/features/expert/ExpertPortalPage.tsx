import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, RefreshCw, Send } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import {
  DashboardHeroHeader,
  DashboardSection,
  SpatialMetricCard,
} from '../../components/spatial/DashboardPrimitives';
import { formatDateTime } from '../../utils/format';
import type { CommunityArticle } from '../../types/domain';

export function ExpertPortalPage() {
  const { t, i18n } = useTranslation(['workspace', 'community', 'errors', 'common']);
  const { user, hasRole } = useAuth();

  const [articles, setArticles] = useState<CommunityArticle[]>([]);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [loadError, setLoadError] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('TUTORIAL');
  const [tagsRaw, setTagsRaw] = useState('B&W, Push');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadMine = useCallback(async () => {
    if (!user || IS_DEMO_MODE) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const list = await apiRequest<CommunityArticle[]>('/community/articles/mine');
      setArticles(Array.isArray(list) ? list : []);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  if (!hasRole('EXPERT', 'ADMIN')) {
    return (
      <SpatialCard variant="porcelain" className="fl-dash-panel" role="alert">
        <h2 style={{ margin: 0 }}>{t('errors:permissionDeniedTitle')}</h2>
        <p style={{ margin: 0, color: 'var(--fl-text-secondary)' }}>{t('errors:permissionDeniedBody')}</p>
      </SpatialCard>
    );
  }

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const tags = tagsRaw.split(',').map((s) => s.trim()).filter(Boolean);
    if (IS_DEMO_MODE) {
      setArticles((prev) => [
        {
          id: crypto.randomUUID(),
          authorId: user?.id,
          title: title.trim(),
          category,
          content: content.trim(),
          tags,
          status: 'PUBLISHED',
          kbApproved: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setTitle('');
      setContent('');
      setNotice(t('workspace:expert.publishedSuccess'));
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/community/articles', {
        method: 'POST',
        body: { title: title.trim(), category, content: content.trim(), tags },
      });
      setTitle('');
      setContent('');
      setNotice(t('workspace:expert.publishedSuccess'));
      await loadMine();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  const kbApprovedCount = articles.filter((a) => a.kbApproved).length;
  const kbPendingCount = articles.filter((a) => !a.kbApproved).length;

  return (
    <div className="fl-dash-stack">
      <DashboardHeroHeader
        eyebrow={t('workspace:expert.eyebrow')}
        title={t('workspace:expert.title')}
        subtitle={t('workspace:expert.subtitle')}
        badges={
          <>
            <StatusBadge tone="success">{t('workspace:expert.kbApproved')}: {kbApprovedCount}</StatusBadge>
            <StatusBadge tone="warning">{t('workspace:expert.kbPending')}: {kbPendingCount}</StatusBadge>
          </>
        }
      />

      <div className="fl-metric-grid">
        <SpatialMetricCard label={t('workspace:expert.myArticlesTitle')} value={articles.length} tone="primary" />
        <SpatialMetricCard label={t('workspace:expert.kbApproved')} value={kbApprovedCount} tone="success" />
        <SpatialMetricCard label={t('workspace:expert.kbPending')} value={kbPendingCount} tone="warning" />
      </div>

      <DashboardSection title={t('workspace:expert.publishTitle')} variant="porcelain">
        <form onSubmit={handlePublish} style={{ maxWidth: '780px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label htmlFor="exp-title" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
              {t('workspace:expert.articleTitle')}
            </label>
            <input id="exp-title" name="title" className="fl-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
            <div>
              <label htmlFor="exp-cat" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                {t('workspace:expert.category')}
              </label>
              <select id="exp-cat" name="category" className="fl-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {(['TUTORIAL', 'REVIEW', 'QA', 'WORKSHOP', 'PHOTOWALK'] as const).map((c) => (
                  <option key={c} value={c}>{t(`community:categories.${c}`)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-tags" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                {t('workspace:expert.tags')}
              </label>
              <input id="exp-tags" name="tags" className="fl-input" value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="exp-content" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
              {t('workspace:expert.content')}
            </label>
            <textarea id="exp-content" name="content" rows={5} className="fl-textarea" required value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          {notice && (
            <div role="status" style={{ color: 'var(--fl-brand-primary)', fontWeight: 600, fontSize: '0.875rem' }}>
              {notice}
            </div>
          )}
          <div>
            <button type="submit" className="fl-btn-primary" disabled={submitting}>
              <Send size={15} /> {t('workspace:expert.publishAction')}
            </button>
          </div>
        </form>
      </DashboardSection>

      <DashboardSection title={t('workspace:expert.myArticlesTitle')}>
        {loading ? (
          <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</div>
        ) : loadError ? (
          <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'flex-start' }}>
            <span style={{ color: 'var(--fl-status-danger)' }}>{t('community:loadError')}</span>
            <button type="button" className="fl-btn-secondary" onClick={loadMine}>
              <RefreshCw size={15} /> {t('community:retry')}
            </button>
          </div>
        ) : articles.length === 0 ? (
          <div style={{ color: 'var(--fl-text-secondary)' }}>{t('workspace:expert.empty')}</div>
        ) : (
          <div className="fl-dash-card-grid">
            {articles.map((art) => (
              <SpatialCard as="article" key={art.id} variant="porcelain" className="fl-dash-op-card">
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  <StatusBadge tone="info">
                    <BookOpen size={12} style={{ marginRight: '4px' }} />
                    {t(`community:categories.${art.category}`, { defaultValue: art.category })}
                  </StatusBadge>
                  <StatusBadge tone={art.kbApproved ? 'success' : 'warning'}>
                    {art.kbApproved ? t('workspace:expert.kbApproved') : t('workspace:expert.kbPending')}
                  </StatusBadge>
                </div>
                <h3 style={{ margin: 0, fontSize: '1.02rem', lineHeight: 1.35 }}>{art.title}</h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--fl-text-secondary)', lineHeight: 1.55 }}>
                  {art.content.slice(0, 180)}
                </p>
                {Array.isArray(art.tags) && art.tags.length > 0 && (
                  <div className="fl-comm-tags">
                    {art.tags.map((tag) => (
                      <span key={tag} className="fl-comm-tag">#{tag}</span>
                    ))}
                  </div>
                )}
                <div style={{ marginTop: 'auto', fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                  {formatDateTime(art.createdAt, i18n.language)}
                </div>
              </SpatialCard>
            ))}
          </div>
        )}
      </DashboardSection>
    </div>
  );
}

export default ExpertPortalPage;
