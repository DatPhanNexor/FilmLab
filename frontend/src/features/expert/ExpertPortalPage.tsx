import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Send } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { formatDateTime } from '../../utils/format';
import type { CommunityArticle } from '../../types/domain';

export function ExpertPortalPage() {
  const { t, i18n } = useTranslation(['workspace', 'community', 'errors', 'common']);
  const { user, hasRole } = useAuth();

  const [articles, setArticles] = useState<CommunityArticle[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('TUTORIAL');
  const [tagsRaw, setTagsRaw] = useState('B&W, Push');
  const [content, setContent] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const loadMine = useCallback(async () => {
    if (!user || IS_DEMO_MODE) return;
    const list = await apiRequest<CommunityArticle[]>('/community/articles/mine').catch(() => []);
    setArticles(Array.isArray(list) ? list : []);
  }, [user]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  if (!hasRole('EXPERT', 'ADMIN')) {
    return (
      <div className="fl-card" style={{ padding: '2rem' }}>
        <h2 style={{ marginTop: 0 }}>{t('errors:permissionDeniedTitle')}</h2>
        <p style={{ color: 'var(--fl-text-secondary)' }}>{t('errors:permissionDeniedBody')}</p>
      </div>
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
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      <div>
        <span className="fl-eyebrow">{t('workspace:expert.eyebrow')}</span>
        <h1 style={{ margin: '0.4rem 0 0', fontSize: '1.8rem' }}>{t('workspace:expert.title')}</h1>
        <p style={{ margin: '0.4rem 0 0', color: 'var(--fl-text-secondary)', maxWidth: '720px' }}>
          {t('workspace:expert.subtitle')}
        </p>
      </div>

      <form onSubmit={handlePublish} className="fl-surface-canvas" style={{ padding: '1.4rem', maxWidth: '760px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t('workspace:expert.publishTitle')}</h2>
        <div>
          <label htmlFor="exp-title" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:expert.articleTitle')}</label>
          <input id="exp-title" className="fl-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
          <div>
            <label htmlFor="exp-cat" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:expert.category')}</label>
            <select id="exp-cat" className="fl-select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {(['TUTORIAL', 'REVIEW', 'QA', 'WORKSHOP', 'PHOTOWALK'] as const).map((c) => (
                <option key={c} value={c}>{t(`community:categories.${c}`)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="exp-tags" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:expert.tags')}</label>
            <input id="exp-tags" className="fl-input" value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="exp-content" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:expert.content')}</label>
          <textarea id="exp-content" rows={5} className="fl-textarea" required value={content} onChange={(e) => setContent(e.target.value)} />
        </div>
        {notice && <div role="status" style={{ color: 'var(--fl-status-success)', fontWeight: 600, fontSize: '0.875rem' }}>{notice}</div>}
        <div>
          <button type="submit" className="fl-btn-primary">
            <Send size={15} /> {t('workspace:expert.publishAction')}
          </button>
        </div>
      </form>

      <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('workspace:expert.myArticlesTitle')}</h2>
        {articles.length === 0 ? (
          <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)' }}>{t('workspace:expert.empty')}</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
            {articles.map((art) => (
              <article key={art.id} className="fl-surface-canvas" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <StatusBadge tone="info"><BookOpen size={12} style={{ marginRight: '4px' }} />{t(`community:categories.${art.category}`, { defaultValue: art.category })}</StatusBadge>
                  <StatusBadge tone={art.kbApproved ? 'success' : 'warning'}>
                    {art.kbApproved ? t('workspace:expert.kbApproved') : t('workspace:expert.kbPending')}
                  </StatusBadge>
                </div>
                <strong>{art.title}</strong>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--fl-text-secondary)' }}>{art.content.slice(0, 180)}</p>
                <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>{formatDateTime(art.createdAt, i18n.language)}</div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default ExpertPortalPage;
