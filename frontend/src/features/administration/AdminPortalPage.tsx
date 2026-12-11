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
import { SpatialCard } from '../../components/spatial/SpatialCard';
import {
  DashboardHeroHeader,
  DashboardSection,
  DataTableSurface,
  SpatialMetricCard,
} from '../../components/spatial/DashboardPrimitives';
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
  const [loadingTab, setLoadingTab] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [summary, setSummary] = useState<PlatformSummaryReport | null>(null);
  const [mktListings, setMktListings] = useState<MarketplaceListing[]>([]);
  const [articles, setArticles] = useState<CommunityArticle[]>([]);
  const [reviews, setReviews] = useState<LabReview[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [resolutions, setResolutions] = useState<Record<string, string>>({});

  const loadGovernanceTab = useCallback(async () => {
    if (IS_DEMO_MODE || !hasRole('ADMIN')) return;
    setLoadingTab(true);
    try {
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
    } finally {
      setLoadingTab(false);
    }
  }, [tab, hasRole]);

  useEffect(() => {
    loadGovernanceTab();
  }, [loadGovernanceTab]);

  if (!hasRole('ADMIN')) {
    return (
      <SpatialCard variant="porcelain" className="fl-dash-panel" role="alert">
        <h2 style={{ margin: 0 }}>{t('errors:permissionDeniedTitle')}</h2>
        <p style={{ margin: 0, color: 'var(--fl-text-secondary)' }}>{t('errors:permissionDeniedBody')}</p>
      </SpatialCard>
    );
  }

  const approvedLabsCount = labs.filter((l) => l.status === 'APPROVED').length;
  const pendingLabsCount = labs.filter((l) => l.status === 'PENDING_APPROVAL').length;
  const activeOrdersCount = orders.filter((o) => o.status === 'PENDING' || o.status === 'CONFIRMED').length;
  const completedRollsCount = jobs.filter((j) => j.stage === 'COMPLETED').length;

  const handleModerateListing = async (id: string, status: 'ACTIVE' | 'HIDDEN') => {
    if (IS_DEMO_MODE) return;
    setNotice(null);
    try {
      await apiRequest(`/marketplace/listings/${id}/moderate`, { method: 'PATCH', body: { status } });
      await loadGovernanceTab();
      setNotice(t('common:saved'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleModerateArticle = async (id: string, status: 'PUBLISHED' | 'REJECTED') => {
    if (IS_DEMO_MODE) return;
    setNotice(null);
    try {
      await apiRequest(`/community/articles/${id}/moderate`, { method: 'PATCH', body: { status } });
      await loadGovernanceTab();
      setNotice(t('common:saved'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleApproveKb = async (id: string) => {
    if (IS_DEMO_MODE) return;
    setNotice(null);
    try {
      await apiRequest(`/community/articles/${id}/approve-kb`, { method: 'PATCH', body: {} });
      await loadGovernanceTab();
      setNotice(t('common:saved'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleModerateReview = async (id: string, status: 'PUBLISHED' | 'HIDDEN') => {
    if (IS_DEMO_MODE) return;
    setNotice(null);
    try {
      await apiRequest(`/reviews/${id}/moderate`, { method: 'PATCH', body: { status } });
      await loadGovernanceTab();
      setNotice(t('common:saved'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleResolveDispute = async (id: string) => {
    const resolution = (resolutions[id] || '').trim();
    if (!resolution || IS_DEMO_MODE) return;
    setNotice(null);
    try {
      await apiRequest(`/platform/disputes/${id}/resolve`, { method: 'PATCH', body: { resolution } });
      await loadGovernanceTab();
      setNotice(t('common:saved'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRefundPayment = async (id: string) => {
    if (IS_DEMO_MODE) return;
    setNotice(null);
    try {
      await apiRequest(`/payments/${id}/refund`, { method: 'POST', body: {} });
      await loadGovernanceTab();
      setNotice(t('common:saved'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const tabs: AdminTab[] = ['overview', 'labs', 'users', 'marketplace', 'community', 'reviews', 'payments', 'disputes'];

  return (
    <div className="fl-dash-stack">
      <DashboardHeroHeader
        eyebrow={t('admin:eyebrow')}
        title={t('admin:dashboardTitle')}
        badges={
          <>
            <StatusBadge tone="success">{t('admin:metrics.approvedLabs')}: {approvedLabsCount}</StatusBadge>
            <StatusBadge tone={pendingLabsCount > 0 ? 'warning' : 'neutral'}>
              {t('admin:metrics.pendingLabs')}: {pendingLabsCount}
            </StatusBadge>
          </>
        }
      />

      <div className="fl-subnav-tabs" role="tablist" aria-label={t('admin:dashboardTitle')}>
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

      {notice && (
        <SpatialCard variant="porcelain" role="status" style={{ padding: '0.85rem 1.1rem', fontWeight: 600, color: 'var(--fl-brand-primary)' }}>
          {notice}
        </SpatialCard>
      )}

      {/* OVERVIEW METRICS */}
      {tab === 'overview' && (
        <div className="fl-metric-grid">
          <SpatialMetricCard label={t('admin:metrics.approvedLabs')} value={approvedLabsCount} tone="success" />
          <SpatialMetricCard
            label={t('admin:metrics.pendingLabs')}
            value={pendingLabsCount}
            tone={pendingLabsCount > 0 ? 'warning' : 'neutral'}
          />
          <SpatialMetricCard label={t('admin:metrics.activeOrders')} value={activeOrdersCount} tone="primary" />
          <SpatialMetricCard label={t('admin:metrics.completedRolls')} value={completedRollsCount} tone="success" />
          {summary && (
            <>
              <SpatialMetricCard
                label={t('workspace:admin.openDisputes')}
                value={summary.openDisputes}
                tone={summary.openDisputes > 0 ? 'warning' : 'neutral'}
              />
              <SpatialMetricCard label={t('workspace:admin.resolvedDisputes')} value={summary.resolvedDisputes} tone="success" />
            </>
          )}
        </div>
      )}

      {/* LAB APPROVALS */}
      {(tab === 'overview' || tab === 'labs') && (
        <DashboardSection title={t('admin:pendingLabsTitle')}>
          <DataTableSurface ariaLabel={t('admin:pendingLabsTitle')}>
            <table className="fl-dash-table">
              <thead>
                <tr>
                  <th>{t('common:tables.filmLab')}</th>
                  <th>{t('common:tables.city')}</th>
                  <th>{t('common:status')}</th>
                  <th className="fl-cell-right">{t('common:actions')}</th>
                </tr>
              </thead>
              <tbody>
                {labs.map((lab) => (
                  <tr key={lab.id}>
                    <td style={{ fontWeight: 600 }}>{lab.name}</td>
                    <td>{lab.city}</td>
                    <td>
                      <StatusBadge tone={statusToTone(lab.status)}>{t(`labs:statuses.${lab.status}`)}</StatusBadge>
                    </td>
                    <td className="fl-cell-right">
                      <div style={{ display: 'inline-flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button type="button" className="fl-btn-primary" style={{ padding: '0.32rem 0.78rem', fontSize: '0.75rem' }} disabled={lab.status === 'APPROVED'} onClick={() => setLabApproval(lab.id, 'APPROVED')}>
                          {t('admin:approveLab')}
                        </button>
                        <button type="button" className="fl-btn-danger-outline" style={{ padding: '0.32rem 0.78rem', fontSize: '0.75rem' }} disabled={lab.status === 'REJECTED'} onClick={() => setLabApproval(lab.id, 'REJECTED')}>
                          {t('admin:rejectLab')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableSurface>
        </DashboardSection>
      )}

      {/* USER ROLES */}
      {(tab === 'overview' || tab === 'users') && (
        <DashboardSection title={t('admin:usersTitle')}>
          <DataTableSurface ariaLabel={t('admin:usersTitle')}>
            <table className="fl-dash-table">
              <thead>
                <tr>
                  <th>{t('common:tables.user')}</th>
                  <th>{t('common:tables.email')}</th>
                  <th>{t('admin:assignRole')}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.fullName}</td>
                    <td style={{ color: 'var(--fl-text-secondary)' }}>{u.email}</td>
                    <td>
                      <select
                        id={`admin-role-${u.id}`}
                        name={`role-${u.id}`}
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
          </DataTableSurface>
        </DashboardSection>
      )}

      {/* MARKETPLACE MODERATION */}
      {tab === 'marketplace' && (
        <DashboardSection title={t('workspace:admin.tabs.marketplace')}>
          {loadingTab ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</div>
          ) : mktListings.length === 0 ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:emptyState')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {mktListings.map((l) => (
                <SpatialCard key={l.id} variant="porcelain" className="fl-dash-moderation-row">
                  <div>
                    <strong>{l.title}</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)', marginTop: '2px' }}>
                      {t(`marketplace:categories.${l.category}`, { defaultValue: l.category })} • {t('workspace:admin.reportsCount')}: {l.reportCount} •{' '}
                      <StatusBadge tone={l.status === 'ACTIVE' ? 'success' : 'warning'}>{l.status}</StatusBadge>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button type="button" className="fl-btn-danger-outline" onClick={() => handleModerateListing(l.id, 'HIDDEN')}>
                      {t('workspace:admin.hideItem')}
                    </button>
                    <button type="button" className="fl-btn-primary" style={{ fontSize: '0.75rem' }} onClick={() => handleModerateListing(l.id, 'ACTIVE')}>
                      {t('workspace:admin.restoreItem')}
                    </button>
                  </div>
                </SpatialCard>
              ))}
            </div>
          )}
        </DashboardSection>
      )}

      {/* COMMUNITY & AI KB MODERATION */}
      {tab === 'community' && (
        <DashboardSection title={t('workspace:admin.tabs.community')}>
          {loadingTab ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</div>
          ) : articles.length === 0 ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:emptyState')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {articles.map((art) => (
                <SpatialCard key={art.id} variant="porcelain" className="fl-dash-moderation-row">
                  <div>
                    <strong>{art.title}</strong>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: '4px', flexWrap: 'wrap' }}>
                      <StatusBadge tone="info">{t(`community:categories.${art.category}`, { defaultValue: art.category })}</StatusBadge>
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
                    <button type="button" className="fl-btn-danger-outline" onClick={() => handleModerateArticle(art.id, 'REJECTED')}>
                      {t('workspace:admin.rejectArticle')}
                    </button>
                  </div>
                </SpatialCard>
              ))}
            </div>
          )}
        </DashboardSection>
      )}

      {/* REVIEW MODERATION */}
      {tab === 'reviews' && (
        <DashboardSection title={t('workspace:admin.tabs.reviews')}>
          {loadingTab ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</div>
          ) : reviews.length === 0 ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:emptyState')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {reviews.map((rev) => (
                <SpatialCard key={rev.id} variant="porcelain" className="fl-dash-moderation-row">
                  <div>
                    <strong>★ {rev.rating}/5</strong> — {rev.comment}
                    <div style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>
                      {t('workspace:admin.reportsCount')}: {rev.reportCount ?? 0} • {rev.status}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button type="button" className="fl-btn-danger-outline" onClick={() => handleModerateReview(rev.id, 'HIDDEN')}>
                      {t('workspace:admin.hideItem')}
                    </button>
                    <button type="button" className="fl-btn-primary" style={{ fontSize: '0.75rem' }} onClick={() => handleModerateReview(rev.id, 'PUBLISHED')}>
                      {t('workspace:admin.restoreItem')}
                    </button>
                  </div>
                </SpatialCard>
              ))}
            </div>
          )}
        </DashboardSection>
      )}

      {/* SANDBOX PAYMENTS RECONCILIATION & REFUNDS */}
      {tab === 'payments' && (
        <DashboardSection title={t('workspace:admin.tabs.payments')}>
          {loadingTab ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</div>
          ) : payments.length === 0 ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('workspace:payments.empty')}</div>
          ) : (
            <DataTableSurface ariaLabel={t('workspace:admin.tabs.payments')}>
              <table className="fl-dash-table">
                <thead>
                  <tr>
                    <th>{t('workspace:payments.providerRef')}</th>
                    <th className="fl-cell-right">{t('common:tables.amount')}</th>
                    <th className="fl-cell-right">{t('workspace:payments.platformFee')}</th>
                    <th>{t('common:status')}</th>
                    <th>{t('common:tables.date')}</th>
                    <th className="fl-cell-right">{t('common:actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="fl-dash-mono">{p.providerRef}</td>
                      <td className="fl-cell-right" style={{ fontWeight: 700 }}>{formatCurrencyVnd(p.amountVnd, i18n.language)}</td>
                      <td className="fl-cell-right" style={{ color: 'var(--fl-text-secondary)' }}>{formatCurrencyVnd(p.platformFeeVnd, i18n.language)}</td>
                      <td>
                        <StatusBadge tone={p.status === 'PAID' ? 'success' : p.status === 'REFUNDED' ? 'neutral' : 'warning'}>
                          {t(`workspace:payments.statuses.${p.status}`, { defaultValue: p.status })}
                        </StatusBadge>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>{formatDateTime(p.createdAt, i18n.language)}</td>
                      <td className="fl-cell-right">
                        <button
                          type="button"
                          className="fl-btn-danger-outline"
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
            </DataTableSurface>
          )}
        </DashboardSection>
      )}

      {/* DISPUTES */}
      {tab === 'disputes' && (
        <DashboardSection title={t('workspace:admin.tabs.disputes')}>
          {loadingTab ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</div>
          ) : disputes.length === 0 ? (
            <div style={{ color: 'var(--fl-text-secondary)' }}>{t('common:emptyState')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {disputes.map((d) => (
                <SpatialCard key={d.id} variant="porcelain" className="fl-dash-op-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <strong>{d.reason}</strong>
                    <StatusBadge tone={d.status === 'RESOLVED' ? 'success' : 'warning'}>{d.status}</StatusBadge>
                  </div>
                  {d.status === 'RESOLVED' ? (
                    <div style={{ fontSize: '0.85rem', color: 'var(--fl-text-secondary)' }}>{d.resolution}</div>
                  ) : (
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <input
                        id={`admin-dispute-${d.id}`}
                        name={`resolution-${d.id}`}
                        aria-label={t('workspace:admin.resolutionPlaceholder')}
                        className="fl-input"
                        style={{ flex: '1 1 240px' }}
                        placeholder={t('workspace:admin.resolutionPlaceholder')}
                        value={resolutions[d.id] ?? ''}
                        onChange={(e) => setResolutions((prev) => ({ ...prev, [d.id]: e.target.value }))}
                      />
                      <button type="button" className="fl-btn-primary" onClick={() => handleResolveDispute(d.id)}>
                        {t('workspace:admin.resolveDispute')}
                      </button>
                    </div>
                  )}
                </SpatialCard>
              ))}
            </div>
          )}
        </DashboardSection>
      )}
    </div>
  );
}

export default AdminPortalPage;
