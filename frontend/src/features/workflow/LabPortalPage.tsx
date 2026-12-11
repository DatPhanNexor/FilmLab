import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useTheme } from '../../theme/ThemeContext';
import { CHART_PALETTE } from '../../theme';
import { FILM_JOB_STAGES, LabReview, LabStaffMember } from '../../types/domain';
import { formatCurrencyVnd } from '../../utils/format';
import { StatusBadge, statusToTone } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import {
  AccessibleChartPanel,
  DashboardHeroHeader,
  DashboardSection,
  DataTableSurface,
  SpatialMetricCard,
} from '../../components/spatial/DashboardPrimitives';

const LazyLabWorkflowBarChart = lazy(() => import('./LabWorkflowBarChart'));

type LabTab = 'overview' | 'orders' | 'kanban' | 'scans' | 'services' | 'staff' | 'reviews';

export function LabPortalPage() {
  const { t, i18n } = useTranslation(['orders', 'workflow', 'errors', 'common', 'workspace', 'labs', 'auth']);
  const { user, hasRole } = useAuth();
  const { labs, orders, jobs, confirmOrder, rejectOrder, advanceJobStage, refreshData } = usePlatformStore();
  const { resolved } = useTheme();

  const isOwnerOrAdmin = hasRole('LAB_OWNER', 'ADMIN');
  const [activeTab, setActiveTab] = useState<LabTab>('overview');
  const [notice, setNotice] = useState<string | null>(null);

  // Active managed lab (first lab owned or first approved lab for Admin)
  const managedLab =
    labs.find((l) => user && l.ownerId === user.id) ?? labs.find((l) => l.status === 'APPROVED') ?? labs[0];

  // Scan Upload state
  const [scanJobId, setScanJobId] = useState('');
  const [scanFileName, setScanFileName] = useState('frame_01_noritsu.jpg');
  const [scanMime, setScanMime] = useState<'image/jpeg' | 'image/png' | 'image/webp' | 'image/tiff'>('image/jpeg');
  const [scanCamera, setScanCamera] = useState('');
  const [scanSpec, setScanSpec] = useState('Noritsu HS-1800 High-Res');

  // Service creation state (LAB_OWNER / ADMIN only)
  const [svcName, setSvcName] = useState('');
  const [svcFormat, setSvcFormat] = useState('35mm');
  const [svcProcess, setSvcProcess] = useState('C-41');
  const [svcResolution, setSvcResolution] = useState('STANDARD');
  const [svcPrice, setSvcPrice] = useState(85000);
  const [svcHours, setSvcHours] = useState(24);

  // Staff state (LAB_OWNER / ADMIN only)
  const [staffList, setStaffList] = useState<LabStaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [newStaffUserId, setNewStaffUserId] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'STAFF' | 'LAB_OWNER'>('STAFF');

  // Reviews state
  const [labReviews, setLabReviews] = useState<LabReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadLabExtras = useCallback(async () => {
    if (!managedLab || IS_DEMO_MODE) return;
    if (activeTab === 'staff' && isOwnerOrAdmin) {
      setStaffLoading(true);
      try {
        const staff = await apiRequest<LabStaffMember[]>(`/labs/${managedLab.id}/staff`).catch(() => []);
        setStaffList(Array.isArray(staff) ? staff : []);
      } finally {
        setStaffLoading(false);
      }
    }
    if (activeTab === 'reviews') {
      setReviewsLoading(true);
      try {
        const rev = await apiRequest<{ items: LabReview[] }>(`/reviews?targetId=${managedLab.id}`).catch(() => ({
          items: [],
        }));
        setLabReviews(Array.isArray(rev.items) ? rev.items : []);
      } finally {
        setReviewsLoading(false);
      }
    }
  }, [managedLab, activeTab, isOwnerOrAdmin]);

  useEffect(() => {
    loadLabExtras();
  }, [loadLabExtras]);

  if (!hasRole('LAB_OWNER', 'STAFF', 'ADMIN')) {
    return (
      <SpatialCard variant="porcelain" className="fl-dash-panel" role="alert">
        <h2 style={{ margin: 0 }}>{t('errors:permissionDeniedTitle')}</h2>
        <p style={{ margin: 0, color: 'var(--fl-text-secondary)' }}>{t('errors:permissionDeniedBody')}</p>
      </SpatialCard>
    );
  }

  const palette = CHART_PALETTE[resolved];
  const chartData = FILM_JOB_STAGES.map((stage) => ({
    stage: t(`workflow:stages.${stage}`),
    count: jobs.filter((j) => j.stage === stage).length,
  }));

  const visibleTabs: LabTab[] = isOwnerOrAdmin
    ? ['overview', 'orders', 'kanban', 'scans', 'services', 'staff', 'reviews']
    : ['overview', 'orders', 'kanban', 'scans', 'reviews'];

  const handleRegisterScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const job = jobs.find((j) => j.id === (scanJobId || jobs[0]?.id));
    if (!job) return;
    setNotice(null);
    if (IS_DEMO_MODE) {
      setNotice(t('workspace:labPortal.scanUpload.success'));
      return;
    }
    try {
      const session = await apiRequest<{ uploadSessionId: string }>('/media/scans/upload-session', {
        method: 'POST',
        body: {
          orderId: job.orderId,
          jobId: job.id,
          customerId: job.customerId,
          labId: job.labId,
          fileName: scanFileName.trim(),
          mimeType: scanMime,
          fileSizeBytes: 3_500_000,
        },
      });
      await apiRequest('/media/scans', {
        method: 'POST',
        body: {
          orderId: job.orderId,
          jobId: job.id,
          customerId: job.customerId,
          labId: job.labId,
          uploadSessionId: session.uploadSessionId,
          fileName: scanFileName.trim(),
          mimeType: scanMime,
          fileSizeBytes: 3_500_000,
          filmStock: job.filmStock,
          camera: scanCamera.trim() || undefined,
          processType: job.processType,
          scanSpec: scanSpec.trim() || undefined,
        },
      });
      setNotice(t('workspace:labPortal.scanUpload.success'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedLab || !isOwnerOrAdmin || !svcName.trim()) return;
    setNotice(null);
    try {
      if (!IS_DEMO_MODE) {
        await apiRequest(`/labs/${managedLab.id}/services`, {
          method: 'POST',
          body: {
            name: svcName.trim(),
            filmFormat: svcFormat,
            processType: svcProcess,
            scanResolution: svcResolution,
            priceVnd: Number(svcPrice),
            turnaroundHours: Number(svcHours),
          },
        });
        await refreshData();
      }
      setSvcName('');
      setNotice(t('common:saved'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedLab || !isOwnerOrAdmin || !newStaffUserId.trim()) return;
    setNotice(null);
    try {
      if (!IS_DEMO_MODE) {
        await apiRequest(`/labs/${managedLab.id}/staff`, {
          method: 'POST',
          body: { userId: newStaffUserId.trim(), staffRole: newStaffRole },
        });
        await loadLabExtras();
      }
      setNewStaffUserId('');
      setNotice(t('common:saved'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRemoveStaff = async (userId: string) => {
    if (!managedLab || !isOwnerOrAdmin || IS_DEMO_MODE) return;
    try {
      await apiRequest(`/labs/${managedLab.id}/staff/${userId}`, { method: 'DELETE' });
      await loadLabExtras();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleReplyReview = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] || '').trim();
    if (!reply || !isOwnerOrAdmin) return;
    try {
      if (!IS_DEMO_MODE) {
        await apiRequest(`/reviews/${reviewId}/reply`, { method: 'PATCH', body: { reply } });
        await loadLabExtras();
      }
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const pendingOrdersCount = orders.filter((o) => o.status === 'PENDING').length;
  const confirmedOrdersCount = orders.filter((o) => o.status === 'CONFIRMED').length;
  const inProgressRollsCount = jobs.filter((j) => j.stage !== 'COMPLETED').length;
  const completedRollsCount = jobs.filter((j) => j.stage === 'COMPLETED').length;

  return (
    <div className="fl-dash-stack">
      <DashboardHeroHeader
        eyebrow={t('workflow:eyebrow')}
        title={t('orders:labOrdersTitle')}
        subtitle={managedLab ? `${managedLab.name} • ${managedLab.city}` : undefined}
        badges={
          <>
            {user && <StatusBadge tone="info">{t(`auth:roles.${user.role}`, { defaultValue: user.role })}</StatusBadge>}
            {managedLab && <StatusBadge tone={statusToTone(managedLab.status)}>{t(`labs:statuses.${managedLab.status}`)}</StatusBadge>}
          </>
        }
      />

      {/* Role-Aware Lab Tabs (Services & Staff strictly hidden from STAFF role) */}
      <div className="fl-subnav-tabs" role="tablist" aria-label={t('orders:labOrdersTitle')}>
        {visibleTabs.map((tabId) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={activeTab === tabId}
            className={activeTab === tabId ? 'fl-subnav-tab fl-subnav-tab--active' : 'fl-subnav-tab'}
            onClick={() => setActiveTab(tabId)}
          >
            {t(`workspace:labPortal.tabs.${tabId}`)}
          </button>
        ))}
      </div>

      {notice && (
        <SpatialCard variant="porcelain" role="status" style={{ padding: '0.85rem 1.1rem', fontWeight: 600, color: 'var(--fl-brand-primary)' }}>
          {notice}
        </SpatialCard>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="fl-dash-stack">
          <div className="fl-metric-grid">
            <SpatialMetricCard
              label={t('orders:statuses.PENDING')}
              value={pendingOrdersCount}
              tone={pendingOrdersCount > 0 ? 'warning' : 'neutral'}
            />
            <SpatialMetricCard
              label={t('orders:statuses.CONFIRMED')}
              value={confirmedOrdersCount}
              tone="primary"
            />
            <SpatialMetricCard
              label={t('workflow:kanbanTitle')}
              value={inProgressRollsCount}
              tone="primary"
            />
            <SpatialMetricCard
              label={t('workflow:stages.COMPLETED')}
              value={completedRollsCount}
              tone="success"
            />
          </div>

          <AccessibleChartPanel
            title={t('workflow:kanbanTitle')}
            summary={`${t('workflow:kanbanTitle')}: ${inProgressRollsCount} / ${completedRollsCount} ${t('workflow:stages.COMPLETED')}`}
          >
            <Suspense fallback={<div className="fl-skeleton" style={{ height: 240, width: '100%' }} />}>
              <LazyLabWorkflowBarChart data={chartData} palette={palette} ariaLabel={t('workflow:kanbanTitle')} />
            </Suspense>
          </AccessibleChartPanel>
        </div>
      )}

      {/* ORDERS */}
      {activeTab === 'orders' && (
        orders.length === 0 ? (
          <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>
            {t('common:emptyState')}
          </SpatialCard>
        ) : (
          <DataTableSurface ariaLabel={t('workspace:labPortal.tabs.orders')}>
            <table className="fl-dash-table">
              <thead>
                <tr>
                  <th>{t('common:tables.order')}</th>
                  <th>{t('common:rolls')}</th>
                  <th>{t('common:status')}</th>
                  <th className="fl-cell-right">{t('common:tables.total')}</th>
                  <th className="fl-cell-right">{t('common:actions')}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <span className="fl-dash-mono" style={{ fontWeight: 700 }}>{order.orderCode}</span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>{order.labNameSnapshot}</div>
                    </td>
                    <td>{order.items.length}</td>
                    <td>
                      <StatusBadge tone={statusToTone(order.status)}>{t(`orders:statuses.${order.status}`)}</StatusBadge>
                    </td>
                    <td className="fl-cell-right" style={{ fontWeight: 700 }}>
                      {formatCurrencyVnd(order.totalAmountVnd, i18n.language)}
                    </td>
                    <td className="fl-cell-right">
                      {order.status === 'PENDING' ? (
                        <div style={{ display: 'inline-flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button type="button" className="fl-btn-primary" style={{ padding: '0.32rem 0.78rem', fontSize: '0.75rem' }} onClick={() => confirmOrder(order.id)}>
                            {t('orders:confirmOrder')}
                          </button>
                          <button type="button" className="fl-btn-danger-outline" style={{ padding: '0.32rem 0.78rem', fontSize: '0.75rem' }} onClick={() => rejectOrder(order.id)}>
                            {t('orders:rejectOrder')}
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableSurface>
        )
      )}

      {/* KANBAN */}
      {activeTab === 'kanban' && (
        jobs.length === 0 ? (
          <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>
            {t('workflow:noJobsYet')}
          </SpatialCard>
        ) : (
          <section className="fl-dash-card-grid">
            {jobs.map((job) => {
              const stageIdx = FILM_JOB_STAGES.indexOf(job.stage);
              return (
                <SpatialCard as="article" key={job.id} variant="canvas" className="fl-dash-op-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <strong className="fl-dash-mono">{job.orderCode}</strong>
                    <StatusBadge tone={statusToTone(job.stage)}>{t(`workflow:stages.${job.stage}`)}</StatusBadge>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '1.02rem' }}>{job.filmStock}</div>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
                    {job.filmFormat} • {job.processType} • {t(`labs:scanResolutions.${job.scanResolution}`, { defaultValue: job.scanResolution })}
                  </div>
                  <div className="fl-dash-stage-track" aria-hidden="true">
                    {FILM_JOB_STAGES.map((st, idx) => (
                      <div
                        key={st}
                        className={`fl-dash-stage-pip ${
                          idx < stageIdx || job.stage === 'COMPLETED'
                            ? 'fl-dash-stage-pip--done'
                            : idx === stageIdx
                              ? 'fl-dash-stage-pip--active'
                              : ''
                        }`}
                      />
                    ))}
                  </div>
                  {job.stage !== 'COMPLETED' ? (
                    <button
                      type="button"
                      className="fl-btn-primary"
                      style={{ marginTop: 'auto', fontSize: '0.8125rem', padding: '0.45rem 0.9rem' }}
                      onClick={() => advanceJobStage(job.id, user?.role ?? 'STAFF')}
                    >
                      {t('workflow:advanceStage')} <ArrowRight size={14} />
                    </button>
                  ) : (
                    <div style={{ marginTop: 'auto', fontSize: '0.8125rem', color: 'var(--fl-status-success)', fontWeight: 600 }}>
                      ✓ {t('workflow:completedAll')}
                    </div>
                  )}
                </SpatialCard>
              );
            })}
          </section>
        )
      )}

      {/* SCAN UPLOAD DELIVERY */}
      {activeTab === 'scans' && (
        <DashboardSection
          title={t('workspace:labPortal.scanUpload.title')}
          subtitle={t('workspace:labPortal.scanUpload.description')}
        >
          <form onSubmit={handleRegisterScan} style={{ maxWidth: '720px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label htmlFor="lab-scan-job" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                {t('workspace:labPortal.scanUpload.selectJob')}
              </label>
              <select id="lab-scan-job" name="jobId" className="fl-select" value={scanJobId || jobs[0]?.id || ''} onChange={(e) => setScanJobId(e.target.value)}>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>{j.orderCode} — {j.filmStock} ({t(`workflow:stages.${j.stage}`)})</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
              <div>
                <label htmlFor="lab-scan-file" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('workspace:labPortal.scanUpload.fileName')}
                </label>
                <input id="lab-scan-file" name="fileName" className="fl-input" required value={scanFileName} onChange={(e) => setScanFileName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="lab-scan-mime" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('workspace:labPortal.scanUpload.mimeType')}
                </label>
                <select id="lab-scan-mime" name="mimeType" className="fl-select" value={scanMime} onChange={(e) => setScanMime(e.target.value as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/tiff')}>
                  <option value="image/jpeg">image/jpeg</option>
                  <option value="image/png">image/png</option>
                  <option value="image/webp">image/webp</option>
                  <option value="image/tiff">image/tiff</option>
                </select>
              </div>
              <div>
                <label htmlFor="lab-scan-camera" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('workspace:labPortal.scanUpload.camera')}
                </label>
                <input id="lab-scan-camera" name="camera" className="fl-input" value={scanCamera} onChange={(e) => setScanCamera(e.target.value)} />
              </div>
              <div>
                <label htmlFor="lab-scan-spec" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('workspace:labPortal.scanUpload.scanSpec')}
                </label>
                <input id="lab-scan-spec" name="scanSpec" className="fl-input" value={scanSpec} onChange={(e) => setScanSpec(e.target.value)} />
              </div>
            </div>
            <div>
              <button type="submit" className="fl-btn-primary" disabled={jobs.length === 0}>
                <Upload size={15} /> {t('workspace:labPortal.scanUpload.submit')}
              </button>
            </div>
          </form>
        </DashboardSection>
      )}

      {/* SERVICES & PRICING (LAB_OWNER / ADMIN ONLY) */}
      {activeTab === 'services' && isOwnerOrAdmin && managedLab && (
        <div className="fl-dash-stack">
          <DashboardSection title={`${t('workspace:labPortal.services.addTitle')} (${managedLab.name})`} variant="porcelain">
            <form onSubmit={handleCreateService} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
                <div>
                  <label htmlFor="lab-svc-name" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.services.name')}</label>
                  <input id="lab-svc-name" name="name" className="fl-input" placeholder={t('workspace:labPortal.services.name')} required value={svcName} onChange={(e) => setSvcName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="lab-svc-format" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>{t('labs:filmFormat')}</label>
                  <select id="lab-svc-format" name="filmFormat" className="fl-select" value={svcFormat} onChange={(e) => setSvcFormat(e.target.value)}>
                    <option value="35mm">35mm</option>
                    <option value="120">120</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="lab-svc-process" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>{t('labs:processType')}</label>
                  <select id="lab-svc-process" name="processType" className="fl-select" value={svcProcess} onChange={(e) => setSvcProcess(e.target.value)}>
                    {['C-41', 'B&W', 'ECN-2', 'E-6'].map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="lab-svc-res" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>{t('labs:scanResolutions.STANDARD')}</label>
                  <select id="lab-svc-res" name="scanResolution" className="fl-select" value={svcResolution} onChange={(e) => setSvcResolution(e.target.value)}>
                    {['STANDARD', 'HIGH_RES', 'TIFF_PRO', 'DEV_ONLY'].map((r) => (
                      <option key={r} value={r}>{t(`labs:scanResolutions.${r}`, { defaultValue: r })}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="lab-svc-price" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.services.priceVnd')}</label>
                  <input id="lab-svc-price" name="priceVnd" type="number" min={1000} className="fl-input" value={svcPrice} onChange={(e) => setSvcPrice(Number(e.target.value))} />
                </div>
                <div>
                  <label htmlFor="lab-svc-hours" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.services.turnaround')}</label>
                  <input id="lab-svc-hours" name="turnaroundHours" type="number" min={1} className="fl-input" value={svcHours} onChange={(e) => setSvcHours(Number(e.target.value))} />
                </div>
              </div>
              <div>
                <button type="submit" className="fl-btn-primary"><Plus size={15} /> {t('workspace:labPortal.services.addAction')}</button>
              </div>
            </form>
          </DashboardSection>

          <DataTableSurface ariaLabel={t('workspace:labPortal.tabs.services')}>
            <table className="fl-dash-table">
              <thead>
                <tr>
                  <th>{t('common:tables.package')}</th>
                  <th>{t('labs:filmFormat')}</th>
                  <th>{t('labs:processType')}</th>
                  <th className="fl-cell-right">{t('labs:price')}</th>
                </tr>
              </thead>
              <tbody>
                {managedLab.services.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td>{s.filmFormat}</td>
                    <td>{s.processType}</td>
                    <td className="fl-cell-right" style={{ fontWeight: 700, color: 'var(--fl-brand-primary)' }}>
                      {formatCurrencyVnd(s.priceVnd, i18n.language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableSurface>
        </div>
      )}

      {/* STAFF MANAGEMENT (LAB_OWNER / ADMIN ONLY) */}
      {activeTab === 'staff' && isOwnerOrAdmin && managedLab && (
        <div className="fl-dash-stack">
          <DashboardSection title={t('workspace:labPortal.staff.addTitle')} variant="porcelain">
            <form onSubmit={handleAddStaff} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'end' }}>
              <div style={{ flex: '1 1 260px' }}>
                <label htmlFor="lab-staff-uid" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.staff.userId')}</label>
                <input id="lab-staff-uid" name="userId" className="fl-input" required value={newStaffUserId} onChange={(e) => setNewStaffUserId(e.target.value)} />
              </div>
              <div>
                <label htmlFor="lab-staff-role" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.staff.role')}</label>
                <select id="lab-staff-role" name="staffRole" className="fl-select" value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value as 'STAFF' | 'LAB_OWNER')}>
                  <option value="STAFF">STAFF</option>
                  <option value="LAB_OWNER">LAB_OWNER</option>
                </select>
              </div>
              <button type="submit" className="fl-btn-primary">{t('workspace:labPortal.staff.addAction')}</button>
            </form>
          </DashboardSection>

          {staffLoading ? (
            <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</SpatialCard>
          ) : staffList.length === 0 ? (
            <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>{t('workspace:labPortal.staff.empty')}</SpatialCard>
          ) : (
            <DashboardSection title={t('workspace:labPortal.tabs.staff')}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {staffList.map((m) => (
                  <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', padding: '0.55rem 0', borderBottom: '1px solid var(--fl-border-hairline)' }}>
                    <span>
                      <strong className="fl-dash-mono">{m.userId}</strong> — <StatusBadge tone="info">{m.staffRole}</StatusBadge>
                    </span>
                    <button type="button" className="fl-btn-danger-outline" onClick={() => handleRemoveStaff(m.userId)}>
                      <Trash2 size={13} /> {t('workspace:labPortal.staff.removeAction')}
                    </button>
                  </div>
                ))}
              </div>
            </DashboardSection>
          )}
        </div>
      )}

      {/* LAB REVIEWS */}
      {activeTab === 'reviews' && (
        <div className="fl-dash-stack">
          {reviewsLoading ? (
            <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</SpatialCard>
          ) : labReviews.length === 0 ? (
            <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>{t('workspace:labPortal.reviews.empty')}</SpatialCard>
          ) : (
            labReviews.map((rev) => (
              <SpatialCard key={rev.id} variant="canvas" className="fl-dash-panel">
                <strong>★ {rev.rating}/5</strong>
                <p style={{ margin: 0 }}>{rev.comment}</p>
                {rev.reply ? (
                  <SpatialCard variant="porcelain" style={{ padding: '0.75rem 0.95rem', fontSize: '0.85rem' }}>
                    <strong>{t('workspace:labPortal.reviews.replied')}: </strong>{rev.reply}
                  </SpatialCard>
                ) : isOwnerOrAdmin ? (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <input
                      id={`lab-reply-${rev.id}`}
                      name={`reply-${rev.id}`}
                      aria-label={t('workspace:labPortal.reviews.replyPlaceholder')}
                      className="fl-input"
                      style={{ flex: '1 1 240px' }}
                      placeholder={t('workspace:labPortal.reviews.replyPlaceholder')}
                      value={replyDrafts[rev.id] ?? ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                    />
                    <button type="button" className="fl-btn-primary" onClick={() => handleReplyReview(rev.id)}>
                      {t('workspace:labPortal.reviews.replyAction')}
                    </button>
                  </div>
                ) : null}
              </SpatialCard>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default LabPortalPage;
