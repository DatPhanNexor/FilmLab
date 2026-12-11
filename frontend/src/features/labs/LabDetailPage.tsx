import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, ExternalLink, Flag, MapPin, Phone, Star } from 'lucide-react';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { useAuth } from '../../auth/AuthContext';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { formatCurrencyVnd, formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { CinematicImage } from '../../components/spatial/CinematicImage';
import { pickLabCategoryPhoto } from '../../components/spatial/labPhoto';
import type { LabReview } from '../../types/domain';

export function LabDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation(['labs', 'common', 'navigation']);
  const { labs } = usePlatformStore();
  const { user } = useAuth();
  const lab = labs.find((l) => l.id === id);

  const [reviews, setReviews] = useState<LabReview[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = useCallback(async () => {
    if (!id || IS_DEMO_MODE) return;
    try {
      const res = await apiRequest<{ items: LabReview[] }>(`/reviews?targetId=${encodeURIComponent(id)}`);
      setReviews(Array.isArray(res.items) ? res.items : []);
    } catch {
      // keep existing state cleanly
    }
  }, [id]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  if (!lab) {
    return <div className="fl-card" style={{ padding: '2rem' }}>{t('common:emptyState')}</div>;
  }

  const categoryPhoto = pickLabCategoryPhoto(lab.id);
  const mapsQuery =
    typeof lab.latitude === 'number' && typeof lab.longitude === 'number'
      ? `${lab.latitude},${lab.longitude}`
      : encodeURIComponent(`${lab.name}, ${lab.address}`);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !id) return;
    setSubmitting(true);
    setReviewMessage(null);
    try {
      if (IS_DEMO_MODE) {
        setReviews((prev) => [
          {
            id: crypto.randomUUID(),
            targetType: 'LAB',
            targetId: id,
            reviewerId: user.id,
            rating,
            comment: comment.trim() || null,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      } else {
        await apiRequest('/reviews', {
          method: 'POST',
          body: { targetType: 'LAB', targetId: id, rating, comment: comment.trim() || undefined },
        });
        await loadReviews();
      }
      setComment('');
      setReviewMessage(t('labs:reviews.submitted'));
    } catch (err) {
      setReviewMessage(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportReview = async (reviewId: string) => {
    if (!user || IS_DEMO_MODE) return;
    await apiRequest(`/reviews/${reviewId}/report`, { method: 'POST', body: {} }).catch(() => undefined);
    setReviewMessage(t('labs:reviews.report'));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <CinematicImage
        src={categoryPhoto.src}
        alt={t('common:home.neutralLabPhotoAlt')}
        width={categoryPhoto.width}
        height={categoryPhoto.height}
        aspectRatio="21 / 7"
        sizes="(max-width: 1200px) 100vw, 1200px"
        loading="eager"
        fetchPriority="high"
        className="fl-lab-hero-banner"
      />
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1rem',
          paddingBottom: '1.25rem',
          borderBottom: '1px solid var(--fl-border-hairline)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="fl-eyebrow">{lab.city}</span>
            <StatusBadge tone={lab.directoryType === 'DIRECTORY_ONLY' ? 'warning' : 'info'}>
              {lab.directoryType === 'DIRECTORY_ONLY' ? t('labs:map.directoryOnlyBadge') : t('labs:map.partnerBadge')}
            </StatusBadge>
          </div>
          <h1 style={{ margin: '0.4rem 0', fontSize: 'clamp(1.6rem, 2.8vw, 2rem)' }}>{lab.name}</h1>
          <p style={{ margin: 0, color: 'var(--fl-text-secondary)', maxWidth: '680px', lineHeight: 1.6 }}>
            {lab.description}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginTop: '0.75rem', fontSize: '0.875rem', color: 'var(--fl-text-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><MapPin size={14} /> {lab.address}</span>
            {lab.phone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Phone size={14} /> {lab.phone}</span>}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Clock size={14} /> {lab.avgTurnaroundHours} {t('common:hours')}</span>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--fl-brand-primary)', fontWeight: 600 }}
            >
              <ExternalLink size={14} /> {t('labs:map.directions')}
            </a>
          </div>
        </div>
        {lab.directoryType !== 'DIRECTORY_ONLY' && (
          <Link to={`/customer/orders/new?labId=${lab.id}`} className="fl-btn-primary">
            {t('labs:bookNow')}
          </Link>
        )}
      </div>

      {/* Pricing Table */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('labs:servicesTitle')}</h2>
        <SpatialCard variant="canvas" style={{ overflowX: 'auto' }}>
          <table className="fl-compare-table">
            <thead>
              <tr>
                <th scope="col">{t('common:tables.package')}</th>
                <th scope="col">{t('labs:filmFormat')}</th>
                <th scope="col">{t('labs:processType')}</th>
                <th scope="col">{t('labs:scanResolution')}</th>
                <th scope="col">{t('labs:turnaround')}</th>
                <th scope="col" style={{ textAlign: 'right' }}>{t('labs:price')}</th>
              </tr>
            </thead>
            <tbody>
              {lab.services.map((svc) => (
                <tr key={svc.id}>
                  <td style={{ fontWeight: 600 }}>{svc.name}</td>
                  <td><StatusBadge tone="info">{svc.filmFormat}</StatusBadge></td>
                  <td>{svc.processType}</td>
                  <td>{t(`labs:scanResolutions.${svc.scanResolution}`, { defaultValue: svc.scanResolution })}</td>
                  <td>{svc.turnaroundHours} {t('common:hours')}</td>
                  <td className="fl-price-amount" style={{ textAlign: 'right', fontWeight: 700 }}>
                    {formatCurrencyVnd(svc.priceVnd, i18n.language)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </SpatialCard>
      </section>

      {/* Lab Reviews */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('labs:reviews.title')}</h2>
          <StatusBadge tone="success">★ {lab.ratingAvg.toFixed(2)} ({reviews.length || lab.reviewCount})</StatusBadge>
        </div>

        {user ? (
          <form onSubmit={handleSubmitReview} className="fl-card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <strong style={{ fontSize: '0.9375rem' }}>{t('labs:reviews.writeTitle')}</strong>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <label htmlFor="lab-review-rating" style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                {t('labs:reviews.ratingLabel')}
              </label>
              <select
                id="lab-review-rating"
                name="rating"
                className="fl-select"
                style={{ maxWidth: '140px' }}
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>
                ))}
              </select>
            </div>
            <textarea
              id="lab-review-comment"
              name="comment"
              aria-label={t('labs:reviews.commentPlaceholder')}
              rows={3}
              className="fl-textarea"
              placeholder={t('labs:reviews.commentPlaceholder')}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            {reviewMessage && <div role="status" style={{ fontSize: '0.8125rem', color: 'var(--fl-brand-primary)' }}>{reviewMessage}</div>}
            <div>
              <button type="submit" className="fl-btn-primary" disabled={submitting}>
                {t('labs:reviews.submit')}
              </button>
            </div>
          </form>
        ) : (
          <div className="fl-card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.875rem', color: 'var(--fl-text-secondary)' }}>{t('labs:reviews.signInToReview')}</span>
            <Link to="/login" className="fl-btn-secondary" style={{ fontSize: '0.8125rem', padding: '0.35rem 0.85rem' }}>
              {t('navigation:login')}
            </Link>
          </div>
        )}

        {reviews.length === 0 ? (
          <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)', fontSize: '0.875rem' }}>
            {t('labs:reviews.empty')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {reviews.map((rev) => (
              <article key={rev.id} className="fl-surface-canvas" style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: 'var(--fl-accent-film-amber)' }}>
                    <Star size={14} /> {rev.rating}/5
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                    <span>{formatDateTime(rev.createdAt, i18n.language)}</span>
                    {user && (
                      <button
                        type="button"
                        onClick={() => handleReportReview(rev.id)}
                        style={{ background: 'none', border: 'none', color: 'var(--fl-text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.75rem' }}
                      >
                        <Flag size={12} /> {t('labs:reviews.report')}
                      </button>
                    )}
                  </div>
                </div>
                {rev.comment && <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.55 }}>{rev.comment}</p>}
                {rev.reply && (
                  <div className="fl-card" style={{ padding: '0.7rem 0.9rem', marginTop: '0.25rem', fontSize: '0.8125rem' }}>
                    <strong>{t('labs:reviews.labReply')}: </strong>
                    <span>{rev.reply}</span>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
