import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Plus, Trash2, Upload } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../../auth/AuthContext';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useTheme } from '../../theme/ThemeContext';
import { CHART_PALETTE } from '../../theme';
import { FILM_JOB_STAGES, LabReview, LabStaffMember } from '../../types/domain';
import { formatCurrencyVnd } from '../../utils/format';
import { StatusBadge, statusToTone } from '../../components/shared/StatusBadge';

type LabTab = 'overview' | 'orders' | 'kanban' | 'scans' | 'services' | 'staff' | 'reviews';

export function LabPortalPage() {
  const { t, i18n } = useTranslation(['orders', 'workflow', 'errors', 'common', 'workspace', 'labs']);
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
  const [newStaffUserId, setNewStaffUserId] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'STAFF' | 'LAB_OWNER'>('STAFF');

  // Reviews state
  const [labReviews, setLabReviews] = useState<LabReview[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadLabExtras = useCallback(async () => {
    if (!managedLab || IS_DEMO_MODE) return;
    if (activeTab === 'staff' && isOwnerOrAdmin) {
      const staff = await apiRequest<LabStaffMember[]>(`/labs/${managedLab.id}/staff`).catch(() => []);
      setStaffList(Array.isArray(staff) ? staff : []);
    }
    if (activeTab === 'reviews') {
      const rev = await apiRequest<{ items: LabReview[] }>(`/reviews?targetId=${managedLab.id}`).catch(() => ({ items: [] }));
      setLabReviews(Array.isArray(rev.items) ? rev.items : []);
    }
  }, [managedLab, activeTab, isOwnerOrAdmin]);

  useEffect(() => {
    loadLabExtras();
  }, [loadLabExtras]);

  if (!hasRole('LAB_OWNER', 'STAFF', 'ADMIN')) {
    return (
      <div className="fl-card" style={{ padding: '2rem' }}>
        <h2 style={{ marginTop: 0 }}>{t('errors:permissionDeniedTitle')}</h2>
        <p style={{ color: 'var(--fl-text-secondary)' }}>{t('errors:permissionDeniedBody')}</p>
      </div>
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
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedLab || !isOwnerOrAdmin || !newStaffUserId.trim()) return;
    if (!IS_DEMO_MODE) {
      await apiRequest(`/labs/${managedLab.id}/staff`, {
        method: 'POST',
        body: { userId: newStaffUserId.trim(), staffRole: newStaffRole },
      });
      await loadLabExtras();
    }
    setNewStaffUserId('');
  };

  const handleRemoveStaff = async (userId: string) => {
    if (!managedLab || !isOwnerOrAdmin || IS_DEMO_MODE) return;
    await apiRequest(`/labs/${managedLab.id}/staff/${userId}`, { method: 'DELETE' });
    await loadLabExtras();
  };

  const handleReplyReview = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] || '').trim();
    if (!reply || !isOwnerOrAdmin) return;
    if (!IS_DEMO_MODE) {
      await apiRequest(`/reviews/${reviewId}/reply`, { method: 'PATCH', body: { reply } });
      await loadLabExtras();
    }
    setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="fl-eyebrow">{t('workflow:eyebrow')}</span>
        <h1 style={{ margin: '0.4rem 0 0', fontSize: '1.75rem' }}>{t('orders:labOrdersTitle')}</h1>
      </div>

      {/* Role-Aware Lab Tabs (Services & Staff strictly hidden from STAFF role!) */}
      <div className="fl-subnav-tabs" role="tablist">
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
        <div role="status" className="fl-card" style={{ padding: '0.75rem 1rem', fontWeight: 600, color: 'var(--fl-brand-primary)' }}>
          {notice}
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="fl-metric-grid">
            <div className="fl-card" style={{ padding: '1.1rem' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>{t('orders:statuses.PENDING')}</div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--fl-brand-primary)' }}>
                {orders.filter((o) => o.status === 'PENDING').length}
              </div>
            </div>
            <div className="fl-card" style={{ padding: '1.1rem' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>{t('orders:statuses.CONFIRMED')}</div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--fl-brand-primary)' }}>
                {orders.filter((o) => o.status === 'CONFIRMED').length}
              </div>
            </div>
            <div className="fl-card" style={{ padding: '1.1rem' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>{t('workflow:kanbanTitle')}</div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--fl-brand-primary)' }}>
                {jobs.filter((j) => j.stage !== 'COMPLETED').length}
              </div>
            </div>
            <div className="fl-card" style={{ padding: '1.1rem' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>{t('workflow:stages.COMPLETED')}</div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--fl-status-success)' }}>
                {jobs.filter((j) => j.stage === 'COMPLETED').length}
              </div>
            </div>
          </div>

          <section className="fl-surface-canvas" style={{ padding: '1.25rem' }}>
            <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>{t('workflow:kanbanTitle')}</h2>
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} />
                  <XAxis dataKey="stage" tick={{ fill: palette.axisText, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: palette.axisText, fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill={palette.primary} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* ORDERS */}
      {activeTab === 'orders' && (
        <section className="fl-surface-canvas" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--fl-bg-porcelain)', borderBottom: '1px solid var(--fl-border-hairline)' }}>
                <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('common:tables.order')}</th>
                <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('common:rolls')}</th>
                <th style={{ textAlign: 'left', padding: '0.8rem 1rem' }}>{t('common:status')}</th>
                <th style={{ textAlign: 'right', padding: '0.8rem 1rem' }}>{t('common:tables.total')}</th>
                <th style={{ textAlign: 'right', padding: '0.8rem 1rem' }}>{t('common:actions')}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} style={{ borderBottom: '1px solid var(--fl-border-hairline)' }}>
                  <td style={{ padding: '0.8rem 1rem', fontWeight: 600 }}>
                    {order.orderCode}
                    <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)', fontWeight: 400 }}>{order.labNameSnapshot}</div>
                  </td>
                  <td style={{ padding: '0.8rem 1rem' }}>{order.items.length}</td>
                  <td style={{ padding: '0.8rem 1rem' }}>
                    <StatusBadge tone={statusToTone(order.status)}>{t(`orders:statuses.${order.status}`)}</StatusBadge>
                  </td>
                  <td style={{ padding: '0.8rem 1rem', textAlign: 'right', fontWeight: 700 }}>
                    {formatCurrencyVnd(order.totalAmountVnd, i18n.language)}
                  </td>
                  <td style={{ padding: '0.8rem 1rem', textAlign: 'right' }}>
                    {order.status === 'PENDING' ? (
                      <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                        <button type="button" className="fl-btn-primary" style={{ padding: '0.3rem 0.75rem', fontSize: '0.75rem' }} onClick={() => confirmOrder(order.id)}>
                          {t('orders:confirmOrder')}
                        </button>
                        <button type="button" className="fl-btn-secondary" style={{ padding: '0.3rem 0.75rem', fontSize: '0.75rem' }} onClick={() => rejectOrder(order.id)}>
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
        </section>
      )}

      {/* KANBAN */}
      {activeTab === 'kanban' && (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
          {jobs.map((job) => (
            <div key={job.id} className="fl-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.875rem' }}>{job.orderCode}</strong>
                <StatusBadge tone={statusToTone(job.stage)}>{t(`workflow:stages.${job.stage}`)}</StatusBadge>
              </div>
              <div style={{ fontWeight: 600 }}>{job.filmStock}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
                {job.filmFormat} • {job.processType} • {t(`labs:scanResolutions.${job.scanResolution}`, { defaultValue: job.scanResolution })}
              </div>
              {job.stage !== 'COMPLETED' ? (
                <button type="button" className="fl-btn-primary" style={{ marginTop: 'auto', fontSize: '0.8125rem', padding: '0.4rem 0.85rem' }} onClick={() => advanceJobStage(job.id, user?.role ?? 'STAFF')}>
                  {t('workflow:advanceStage')} <ArrowRight size={14} />
                </button>
              ) : (
                <div style={{ marginTop: 'auto', fontSize: '0.8125rem', color: 'var(--fl-status-success)', fontWeight: 600 }}>
                  ✓ {t('workflow:completedAll')}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* SCAN UPLOAD DELIVERY */}
      {activeTab === 'scans' && (
        <form onSubmit={handleRegisterScan} className="fl-surface-canvas" style={{ padding: '1.35rem', maxWidth: '680px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t('workspace:labPortal.scanUpload.title')}</h2>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem', color: 'var(--fl-text-secondary)' }}>
              {t('workspace:labPortal.scanUpload.description')}
            </p>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.scanUpload.selectJob')}</label>
            <select className="fl-select" value={scanJobId || jobs[0]?.id || ''} onChange={(e) => setScanJobId(e.target.value)}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.orderCode} — {j.filmStock} ({j.stage})</option>
              ))}
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.scanUpload.fileName')}</label>
              <input className="fl-input" required value={scanFileName} onChange={(e) => setScanFileName(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.scanUpload.mimeType')}</label>
              <select className="fl-select" value={scanMime} onChange={(e) => setScanMime(e.target.value as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/tiff')}>
                <option value="image/jpeg">image/jpeg</option>
                <option value="image/png">image/png</option>
                <option value="image/webp">image/webp</option>
                <option value="image/tiff">image/tiff</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.scanUpload.camera')}</label>
              <input className="fl-input" value={scanCamera} onChange={(e) => setScanCamera(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.scanUpload.scanSpec')}</label>
              <input className="fl-input" value={scanSpec} onChange={(e) => setScanSpec(e.target.value)} />
            </div>
          </div>
          <div>
            <button type="submit" className="fl-btn-primary" disabled={jobs.length === 0}>
              <Upload size={15} /> {t('workspace:labPortal.scanUpload.submit')}
            </button>
          </div>
        </form>
      )}

      {/* SERVICES & PRICING (LAB_OWNER / ADMIN ONLY) */}
      {activeTab === 'services' && isOwnerOrAdmin && managedLab && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <form onSubmit={handleCreateService} className="fl-surface-canvas" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <strong>{t('workspace:labPortal.services.addTitle')} ({managedLab.name})</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
              <input className="fl-input" placeholder={t('workspace:labPortal.services.name')} required value={svcName} onChange={(e) => setSvcName(e.target.value)} />
              <select className="fl-select" value={svcFormat} onChange={(e) => setSvcFormat(e.target.value)}>
                <option value="35mm">35mm</option>
                <option value="120">120</option>
              </select>
              <select className="fl-select" value={svcProcess} onChange={(e) => setSvcProcess(e.target.value)}>
                {['C-41', 'B&W', 'ECN-2', 'E-6'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select className="fl-select" value={svcResolution} onChange={(e) => setSvcResolution(e.target.value)}>
                {['STANDARD', 'HIGH_RES', 'TIFF_PRO', 'DEV_ONLY'].map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <input type="number" min={1000} className="fl-input" value={svcPrice} onChange={(e) => setSvcPrice(Number(e.target.value))} />
              <input type="number" min={1} className="fl-input" value={svcHours} onChange={(e) => setSvcHours(Number(e.target.value))} />
            </div>
            <div>
              <button type="submit" className="fl-btn-primary"><Plus size={15} /> {t('workspace:labPortal.services.addAction')}</button>
            </div>
          </form>

          <div className="fl-surface-canvas" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--fl-bg-porcelain)', borderBottom: '1px solid var(--fl-border-hairline)' }}>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('common:tables.package')}</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('labs:filmFormat')}</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('labs:processType')}</th>
                  <th style={{ textAlign: 'right', padding: '0.75rem 1rem' }}>{t('labs:price')}</th>
                </tr>
              </thead>
              <tbody>
                {managedLab.services.map((s) => (
                  <tr key={s.id} style={{ borderBottom: '1px solid var(--fl-border-hairline)' }}>
                    <td style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>{s.name}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>{s.filmFormat}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>{s.processType}</td>
                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 700 }}>{formatCurrencyVnd(s.priceVnd, i18n.language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STAFF MANAGEMENT (LAB_OWNER / ADMIN ONLY) */}
      {activeTab === 'staff' && isOwnerOrAdmin && managedLab && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <form onSubmit={handleAddStaff} className="fl-surface-canvas" style={{ padding: '1.25rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'end' }}>
            <div style={{ flex: '1 1 260px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.staff.userId')}</label>
              <input className="fl-input" required value={newStaffUserId} onChange={(e) => setNewStaffUserId(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('workspace:labPortal.staff.role')}</label>
              <select className="fl-select" value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value as 'STAFF' | 'LAB_OWNER')}>
                <option value="STAFF">STAFF</option>
                <option value="LAB_OWNER">LAB_OWNER</option>
              </select>
            </div>
            <button type="submit" className="fl-btn-primary">{t('workspace:labPortal.staff.addAction')}</button>
          </form>

          {staffList.length === 0 ? (
            <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)' }}>{t('workspace:labPortal.staff.empty')}</div>
          ) : (
            <div className="fl-surface-canvas" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {staffList.map((m) => (
                <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid var(--fl-border-hairline)' }}>
                  <span><strong>{m.userId}</strong> — <StatusBadge tone="info">{m.staffRole}</StatusBadge></span>
                  <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }} onClick={() => handleRemoveStaff(m.userId)}>
                    <Trash2 size={13} /> {t('workspace:labPortal.staff.removeAction')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* LAB REVIEWS */}
      {activeTab === 'reviews' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {labReviews.length === 0 ? (
            <div className="fl-card" style={{ padding: '1.5rem', color: 'var(--fl-text-secondary)' }}>{t('workspace:labPortal.reviews.empty')}</div>
          ) : (
            labReviews.map((rev) => (
              <div key={rev.id} className="fl-surface-canvas" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <strong>★ {rev.rating}/5</strong>
                <p style={{ margin: 0 }}>{rev.comment}</p>
                {rev.reply ? (
                  <div className="fl-card" style={{ padding: '0.65rem 0.85rem', fontSize: '0.85rem' }}>
                    <strong>{t('workspace:labPortal.reviews.replied')}: </strong>{rev.reply}
                  </div>
                ) : isOwnerOrAdmin ? (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      className="fl-input"
                      placeholder={t('workspace:labPortal.reviews.replyPlaceholder')}
                      value={replyDrafts[rev.id] ?? ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                    />
                    <button type="button" className="fl-btn-primary" onClick={() => handleReplyReview(rev.id)}>
                      {t('workspace:labPortal.reviews.replyAction')}
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default LabPortalPage;
