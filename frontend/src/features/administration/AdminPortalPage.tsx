import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/AuthContext';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import {
  CommunityArticle,
  DisputeRecord,
  LabReview,
  MarketplaceListing,
  PaymentRecord,
  PlatformSummaryReport,
  UserRole,
} from '../../types/domain';
import { StatusBadge, statusToTone } from '../../components/shared/StatusBadge';
import { formatCurrencyVnd, formatDateTime } from '../../utils/format';

type AdminTab = 'overview' | 'labs' | 'users' | 'marketplace' | 'community' | 'reviews' | 'payments' | 'disputes';

const ASSIGNABLE_ROLES: UserRole[] = [
  'CUSTOMER',
  'LAB_OWNER',
  'STAFF',
  'EXPERT',
  'DELIVERY_PARTNER',
  'ADMIN',
];

export function AdminPortalPage() {
  const { t, i18n } = useTranslation(['admin', 'labs', 'auth', 'errors', 'common', 'workspace', 'marketplace', 'community']);
  const { hasRole } = useAuth();
  const { labs, orders, jobs, users, setLabApproval, updateUserRole } = usePlatformStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [summary, setSummary] = useState<PlatformSummaryReport | null>(null);
  const [mktListings, setMktListings] = useState<MarketplaceListing[]>([]);
  const [articles, setArticles] = useState<CommunityArticle[]>([]);
  const [reviews, setReviews] = useState<LabReview[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [resolutions, setResolutions] = useState<Record<string, string>>({});

  const loadGovernanceTab = useCallback(async () => {
    if (IS_DEMO_MODE || !hasRole('ADMIN')) return;
    if (tab === 'overview') {
      const rep = await apiRequest<PlatformSummaryReport>('/platform/reports/summary').catch(() => null);
      setSummary(rep);
    } else if (tab === 'marketplace') {
      const list = await apiRequest<MarketplaceListing[]>('/marketplace/listings/moderation').catch(() => []);
      setMktListings(Array.isArray(list) ? list : []);
    } else if (tab === 'community') {
      const list = await apiRequest<CommunityArticle[]>('/community/articles/mine').catch(() => []);
      setArticles(Array.isArray(list) ? list : []);
    } else if (tab === 'reviews') {
      const list = await apiRequest<LabReview[]>('/reviews/moderation').catch(() => []);
      setReviews(Array.isArray(list) ? list : []);
    } else if (tab === 'payments') {
      const list = await apiRequest<PaymentRecord[]>('/payments/my').catch(() => []);
      setPayments(Array.isArray(list) ? list : []);
    } else if (tab === 'disputes') {
      const list = await apiRequest<DisputeRecord[]>('/platform/disputes').catch(() => []);
      setDisputes(Array.isArray(list) ? list : []);
    }
  }, [tab, hasRole]);

  useEffect(() => {
    loadGovernanceTab();
  }, [loadGovernanceTab]);

  if (!hasRole('ADMIN')) {
    return (
      <div className="fl-card" style={{ padding: '2rem' }}>
        <h2 style={{ marginTop: 0 }}>{t('errors:permissionDeniedTitle')}</h2>
        <p style={{ color: 'var(--fl-text-secondary)' }}>{t('errors:permissionDeniedBody')}</p>
      </div>
    );
  }

  const metrics = [
    { label: t('admin:metrics.approvedLabs'), value: labs.filter((l) => l.status === 'APPROVED').length },
    { label: t('admin:metrics.pendingLabs'), value: labs.filter((l) => l.status === 'PENDING_APPROVAL').length },
    { label: t('admin:metrics.activeOrders'), value: orders.filter((o) => o.status === 'PENDING' || o.status === 'CONFIRMED').length },
    { label: t('admin:metrics.completedRolls'), value: jobs.filter((j) => j.stage === 'COMPLETED').length },
    ...(summary
      ? [
          { label: t('workspace:admin.openDisputes'), value: summary.openDisputes },
          { label: t('workspace:admin.resolvedDisputes'), value: summary.resolvedDisputes },
        ]
      : []),
  ];

  const handleModerateListing = async (id: string, status: 'ACTIVE' | 'HIDDEN') => {
    if (!IS_DEMO_MODE) {
      await apiRequest(`/marketplace/listings/${id}/moderate`, { method: 'PATCH', body: { status } });
      await loadGovernanceTab();
    }
  };

  const handleModerateArticle = async (id: string, status: 'PUBLISHED' | 'REJECTED') => {
    if (!IS_DEMO_MODE) {
      await apiRequest(`/community/articles/${id}/moderate`, { method: 'PATCH', body: { status } });
      await loadGovernanceTab();
    }
  };

  const handleApproveKb = async (id: string) => {
    if (!IS_DEMO_MODE) {
      await apiRequest(`/community/articles/${id}/approve-kb`, { method: 'PATCH', body: {} });
      await loadGovernanceTab();
    }
  };

  const handleModerateReview = async (id: string, status: 'PUBLISHED' | 'HIDDEN') => {
    if (!IS_DEMO_MODE) {
      await apiRequest(`/reviews/${id}/moderate`, { method: 'PATCH', body: { status } });
      await loadGovernanceTab();
    }
  };

  const handleResolveDispute = async (id: string) => {
    const resolution = (resolutions[id] || '').trim();
    if (!resolution) return;
    if (!IS_DEMO_MODE) {
      await apiRequest(`/platform/disputes/${id}/resolve`, { method: 'PATCH', body: { resolution } });
      await loadGovernanceTab();
    }
  };

  const handleRefundPayment = async (id: string) => {
    if (!IS_DEMO_MODE) {
      await apiRequest(`/payments/${id}/refund`, { method: 'POST', body: {} });
      await loadGovernanceTab();
    }
  };

  const tabs: AdminTab[] = ['overview', 'labs', 'users', 'marketplace', 'community', 'reviews', 'payments', 'disputes'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="fl-eyebrow">{t('admin:eyebrow')}</span>
        <h1 style={{ margin: '0.4rem 0 0', fontSize: '1.75rem' }}>{t('admin:dashboardTitle')}</h1>
      </div>

      <div className="fl-subnav-tabs" role="tablist">
        {tabs.map((tabId) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={tab === tabId}
            className={tab === tabId ? 'fl-subnav-tab fl-subnav-tab--active' : 'fl-subnav-tab'}
            onClick={() => setTab(tabId)}
          >
            {t(`workspace:admin.tabs.${tabId}`)}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="fl-metric-grid">
          {metrics.map((m) => (
            <div key={m.label} className="fl-card" style={{ padding: '1.15rem' }}>
              <div style={{ fontSize: '0.8125rem', color: 'var(--fl-text-muted)' }}>{m.label}</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--fl-brand-primary)', marginTop: '0.3rem' }}>
                {m.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LAB APPROVALS */}
      {(tab === 'overview' || tab === 'labs') && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('admin:pendingLabsTitle')}</h2>
          <div className="fl-surface-canvas" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--fl-bg-porcelain)', borderBottom: '1px solid var(--fl-border-hairline)' }}>
                  <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('common:tables.filmLab')}</th>
                  <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('common:tables.city')}</th>
                  <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('common:status')}</th>
                  <th style={{ textAlign: 'right', padding: '0.8rem 1rem' }}>{t('common:actions')}</th>
                </tr>
              </thead>
              <tbody>
                {labs.map((lab) => (
                  <tr key={lab.id} style={{ borderBottom: '1px solid var(--fl-border-hairline)' }}>
                    <td style={{ padding: '0.8rem 1rem', fontWeight: 600 }}>{lab.name}</td>
                    <td style={{ padding: '0.8rem 1rem' }}>{lab.city}</td>
                    <td style={{ padding: '0.8rem 1rem' }}>
                      <StatusBadge tone={statusToTone(lab.status)}>{t(`labs:statuses.${lab.status}`)}</StatusBadge>
                    </td>
                    <td style={{ padding: '0.8rem 1rem', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                        <button type="button" className="fl-btn-primary" style={{ padding: '0.3rem 0.75rem', fontSize: '0.75rem' }} disabled={lab.status === 'APPROVED'} onClick={() => setLabApproval(lab.id, 'APPROVED')}>
                          {t('admin:approveLab')}
                        </button>
                        <button type="button" className="fl-btn-secondary" style={{ padding: '0.3rem 0.75rem', fontSize: '0.75rem' }} disabled={lab.status === 'REJECTED'} onClick={() => setLabApproval(lab.id, 'REJECTED')}>
                          {t('admin:rejectLab')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* USER ROLES */}
      {(tab === 'overview' || tab === 'users') && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('admin:usersTitle')}</h2>
          <div className="fl-surface-canvas" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--fl-bg-porcelain)', borderBottom: '1px solid var(--fl-border-hairline)' }}>
                  <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('common:tables.user')}</th>
                  <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('common:tables.email')}</th>
                  <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('admin:assignRole')}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid var(--fl-border-hairline)' }}>
                    <td style={{ padding: '0.8rem 1rem', fontWeight: 600 }}>{u.fullName}</td>
                    <td style={{ padding: '0.8rem 1rem', color: 'var(--fl-text-secondary)' }}>{u.email}</td>
                    <td style={{ padding: '0.8rem 1rem' }}>
                      <select
                        className="fl-select"
                        style={{ maxWidth: '220px' }}
                        aria-label={t('admin:roleForUser', { email: u.email })}
                        value={u.role}
                        onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                      >
                        {ASSIGNABLE_ROLES.map((r) => (
                          <option key={r} value={r}>{t(`auth:roles.${r}`)}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* MARKETPLACE MODERATION */}
      {tab === 'marketplace' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {mktListings.length === 0 ? (
            <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)' }}>{t('common:emptyState')}</div>
          ) : (
            mktListings.map((l) => (
              <div key={l.id} className="fl-surface-canvas" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <strong>{l.title}</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>
                    {l.category} • {t('workspace:admin.reportsCount')}: {l.reportCount} • <StatusBadge tone={l.status === 'ACTIVE' ? 'success' : 'warning'}>{l.status}</StatusBadge>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem' }} onClick={() => handleModerateListing(l.id, 'HIDDEN')}>{t('workspace:admin.hideItem')}</button>
                  <button type="button" className="fl-btn-primary" style={{ fontSize: '0.75rem' }} onClick={() => handleModerateListing(l.id, 'ACTIVE')}>{t('workspace:admin.restoreItem')}</button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* COMMUNITY & AI KB MODERATION */}
      {tab === 'community' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {articles.length === 0 ? (
            <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)' }}>{t('common:emptyState')}</div>
          ) : (
            articles.map((art) => (
              <div key={art.id} className="fl-surface-canvas" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <strong>{art.title}</strong>
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '4px', flexWrap: 'wrap' }}>
                    <StatusBadge tone="info">{art.category}</StatusBadge>
                    <StatusBadge tone={art.status === 'PUBLISHED' ? 'success' : 'warning'}>{art.status}</StatusBadge>
                    {art.kbApproved && <StatusBadge tone="success">{t('community:approvedBadge')}</StatusBadge>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  {!art.kbApproved && (
                    <button type="button" className="fl-btn-primary" style={{ fontSize: '0.75rem' }} onClick={() => handleApproveKb(art.id)}>
                      {t('workspace:admin.approveKb')}
                    </button>
                  )}
                  <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem' }} onClick={() => handleModerateArticle(art.id, 'PUBLISHED')}>
                    {t('workspace:admin.approveArticle')}
                  </button>
                  <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem' }} onClick={() => handleModerateArticle(art.id, 'REJECTED')}>
                    {t('workspace:admin.rejectArticle')}
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* REVIEW MODERATION */}
      {tab === 'reviews' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {reviews.length === 0 ? (
            <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)' }}>{t('common:emptyState')}</div>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="fl-surface-canvas" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <strong>★ {rev.rating}/5</strong> — {rev.comment}
                  <div style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>
                    {t('workspace:admin.reportsCount')}: {rev.reportCount ?? 0} • {rev.status}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem' }} onClick={() => handleModerateReview(rev.id, 'HIDDEN')}>{t('workspace:admin.hideItem')}</button>
                  <button type="button" className="fl-btn-primary" style={{ fontSize: '0.75rem' }} onClick={() => handleModerateReview(rev.id, 'PUBLISHED')}>{t('workspace:admin.restoreItem')}</button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* SANDBOX PAYMENTS RECONCILIATION & REFUNDS */}
      {tab === 'payments' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {payments.length === 0 ? (
            <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)' }}>{t('workspace:payments.empty')}</div>
          ) : (
            <div className="fl-surface-canvas" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--fl-bg-porcelain)', borderBottom: '1px solid var(--fl-border-hairline)' }}>
                    <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('workspace:payments.providerRef')}</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('common:tables.amount')}</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('workspace:payments.platformFee')}</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('common:status')}</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('common:tables.date')}</th>
                    <th style={{ textAlign: 'right', padding: '0.75rem 1rem' }}>{t('common:actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--fl-border-hairline)' }}>
                      <td style={{ padding: '0.75rem 1rem', fontFamily: 'var(--fl-font-mono)', fontSize: '0.8rem' }}>{p.providerRef}</td>
                      <td style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>{formatCurrencyVnd(p.amountVnd, i18n.language)}</td>
                      <td style={{ padding: '0.75rem 1rem', color: 'var(--fl-text-secondary)' }}>{formatCurrencyVnd(p.platformFeeVnd, i18n.language)}</td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <StatusBadge tone={p.status === 'PAID' ? 'success' : p.status === 'REFUNDED' ? 'neutral' : 'warning'}>
                          {t(`workspace:payments.statuses.${p.status}`, { defaultValue: p.status })}
                        </StatusBadge>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>{formatDateTime(p.createdAt, i18n.language)}</td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                        <button
                          type="button"
                          className="fl-btn-secondary"
                          style={{ fontSize: '0.75rem', padding: '0.3rem 0.7rem' }}
                          disabled={p.status === 'REFUNDED'}
                          onClick={() => handleRefundPayment(p.id)}
                        >
                          {t('workspace:payments.refundAction')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* DISPUTES */}
      {tab === 'disputes' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {disputes.length === 0 ? (
            <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)' }}>{t('common:emptyState')}</div>
          ) : (
            disputes.map((d) => (
              <div key={d.id} className="fl-surface-canvas" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{d.reason}</strong>
                  <StatusBadge tone={d.status === 'RESOLVED' ? 'success' : 'warning'}>{d.status}</StatusBadge>
                </div>
                {d.status === 'RESOLVED' ? (
                  <div style={{ fontSize: '0.85rem', color: 'var(--fl-text-secondary)' }}>{d.resolution}</div>
                ) : (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      className="fl-input"
                      placeholder={t('workspace:admin.resolutionPlaceholder')}
                      value={resolutions[d.id] ?? ''}
                      onChange={(e) => setResolutions((prev) => ({ ...prev, [d.id]: e.target.value }))}
                    />
                    <button type="button" className="fl-btn-primary" onClick={() => handleResolveDispute(d.id)}>
                      {t('workspace:admin.resolveDispute')}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}

export default AdminPortalPage;
