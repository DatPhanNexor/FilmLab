import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowRight, RefreshCw, Truck } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { DashboardHeroHeader, SpatialMetricCard } from '../../components/spatial/DashboardPrimitives';
import { formatDateTime } from '../../utils/format';
import type { ShipmentRecord, ShipmentStatus } from '../../types/domain';

const SHIPMENT_FLOW: ShipmentStatus[] = [
  'REQUESTED',
  'ASSIGNED',
  'PICKED_UP',
  'DELIVERED_TO_LAB',
  'RETURNING_TO_CUSTOMER',
  'COMPLETED',
];

const DEMO_SHIPMENTS: ShipmentRecord[] = [
  {
    id: 'bbbb1111-1111-4111-8111-111111111101',
    orderId: '44444444-4444-4444-8444-444444444401',
    customerId: '11111111-1111-4111-8111-111111111105',
    labId: '22222222-2222-4222-8222-222222222201',
    pickupAddress: '215 Lý Tự Trọng, Quận 1, TP.HCM',
    deliveryAddress: '42 Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
    status: 'ASSIGNED',
    trackingCode: 'FL-SHIP-DEMO01',
    createdAt: '2026-11-28T07:00:00.000Z',
  },
];

export function DeliveryPartnerPortalPage() {
  const { t, i18n } = useTranslation(['workspace', 'errors', 'common']);
  const { hasRole } = useAuth();
  const [shipments, setShipments] = useState<ShipmentRecord[]>(IS_DEMO_MODE ? DEMO_SHIPMENTS : []);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [filterMode, setFilterMode] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  const loadShipments = useCallback(async () => {
    if (IS_DEMO_MODE) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await apiRequest<ShipmentRecord[]>('/logistics/shipments');
      setShipments(Array.isArray(list) ? list : []);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasRole('DELIVERY_PARTNER', 'ADMIN')) {
      loadShipments();
    } else {
      setLoading(false);
    }
  }, [hasRole, loadShipments]);

  if (!hasRole('DELIVERY_PARTNER', 'ADMIN')) {
    return (
      <SpatialCard variant="porcelain" className="fl-dash-panel" role="alert">
        <h2 style={{ margin: 0 }}>{t('errors:permissionDeniedTitle')}</h2>
        <p style={{ margin: 0, color: 'var(--fl-text-secondary)' }}>{t('errors:permissionDeniedBody')}</p>
      </SpatialCard>
    );
  }

  const handleAdvance = async (shipment: ShipmentRecord) => {
    const idx = SHIPMENT_FLOW.indexOf(shipment.status as ShipmentStatus);
    if (idx < 0 || idx >= SHIPMENT_FLOW.length - 1) return;
    const nextStatus = SHIPMENT_FLOW[idx + 1];
    setNotice(null);
    if (IS_DEMO_MODE) {
      setShipments((prev) => prev.map((s) => (s.id === shipment.id ? { ...s, status: nextStatus } : s)));
      return;
    }
    try {
      await apiRequest(`/logistics/shipments/${shipment.id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      await loadShipments();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const activeCount = shipments.filter((s) => s.status !== 'COMPLETED').length;
  const completedCount = shipments.filter((s) => s.status === 'COMPLETED').length;
  const visibleShipments = shipments.filter((s) => {
    if (filterMode === 'ACTIVE') return s.status !== 'COMPLETED';
    if (filterMode === 'COMPLETED') return s.status === 'COMPLETED';
    return true;
  });

  return (
    <div className="fl-dash-stack">
      <DashboardHeroHeader
        eyebrow={t('workspace:deliveryPortal.eyebrow')}
        title={t('workspace:deliveryPortal.title')}
        subtitle={t('workspace:deliveryPortal.subtitle')}
        badges={
          <>
            <StatusBadge tone="warning">{t('common:sandboxBadge')}</StatusBadge>
            <StatusBadge tone="info">{t('workspace:delivery.trackingCode')}: {shipments.length}</StatusBadge>
          </>
        }
      />

      <div className="fl-sandbox-banner">
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
        <span>{t('workspace:delivery.sandboxNotice')}</span>
      </div>

      <div className="fl-metric-grid">
        <SpatialMetricCard label={t('workspace:delivery.trackingCode')} value={shipments.length} tone="primary" />
        <SpatialMetricCard label={t('workspace:delivery.statuses.PICKED_UP')} value={activeCount} tone="warning" />
        <SpatialMetricCard label={t('workspace:deliveryPortal.completedLabel')} value={completedCount} tone="success" />
      </div>

      <SpatialCard variant="porcelain" style={{ padding: '0.85rem 1.05rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          <button type="button" className="fl-pill-filter" aria-pressed={filterMode === 'ALL'} onClick={() => setFilterMode('ALL')}>
            {t('common:actions')} ({shipments.length})
          </button>
          <button type="button" className="fl-pill-filter" aria-pressed={filterMode === 'ACTIVE'} onClick={() => setFilterMode('ACTIVE')}>
            {t('workspace:delivery.statuses.ASSIGNED')} ({activeCount})
          </button>
          <button type="button" className="fl-pill-filter" aria-pressed={filterMode === 'COMPLETED'} onClick={() => setFilterMode('COMPLETED')}>
            {t('workspace:delivery.statuses.COMPLETED')} ({completedCount})
          </button>
        </div>
        {!IS_DEMO_MODE && (
          <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }} onClick={loadShipments}>
            <RefreshCw size={14} /> {t('common:refresh')}
          </button>
        )}
      </SpatialCard>

      {notice && (
        <SpatialCard variant="porcelain" role="alert" style={{ padding: '0.85rem 1.05rem', color: 'var(--fl-status-danger)', fontWeight: 600 }}>
          {notice}
        </SpatialCard>
      )}

      {loading ? (
        <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>
          {t('common:loading')}
        </SpatialCard>
      ) : visibleShipments.length === 0 ? (
        <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>
          {t('workspace:deliveryPortal.empty')}
        </SpatialCard>
      ) : (
        <div className="fl-dash-card-grid">
          {visibleShipments.map((s) => {
            const idx = SHIPMENT_FLOW.indexOf(s.status as ShipmentStatus);
            const nextStatus = idx >= 0 && idx < SHIPMENT_FLOW.length - 1 ? SHIPMENT_FLOW[idx + 1] : null;
            return (
              <SpatialCard as="article" key={s.id} variant="canvas" className="fl-dash-op-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <strong className="fl-dash-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Truck size={15} /> {s.trackingCode}
                  </strong>
                  <StatusBadge tone={s.status === 'COMPLETED' ? 'success' : 'info'}>
                    {t(`workspace:delivery.statuses.${s.status}`, { defaultValue: s.status })}
                  </StatusBadge>
                </div>

                <div className="fl-dash-stage-track" aria-hidden="true">
                  {SHIPMENT_FLOW.map((step, stepIdx) => (
                    <div
                      key={step}
                      className={`fl-dash-stage-pip ${
                        stepIdx < idx || s.status === 'COMPLETED'
                          ? 'fl-dash-stage-pip--done'
                          : stepIdx === idx
                            ? 'fl-dash-stage-pip--active'
                            : ''
                      }`}
                    />
                  ))}
                </div>

                <div style={{ fontSize: '0.825rem', color: 'var(--fl-text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <div><strong>{t('workspace:delivery.pickupAddress')}:</strong> {s.pickupAddress}</div>
                  <div><strong>{t('workspace:delivery.deliveryAddress')}:</strong> {s.deliveryAddress}</div>
                </div>

                <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                  {formatDateTime(s.createdAt, i18n.language)}
                </div>

                {nextStatus ? (
                  <button type="button" className="fl-btn-primary" style={{ marginTop: 'auto', fontSize: '0.8125rem' }} onClick={() => handleAdvance(s)}>
                    {t('workspace:deliveryPortal.advanceAction', {
                      stage: t(`workspace:delivery.statuses.${nextStatus}`, { defaultValue: nextStatus }),
                    })}{' '}
                    <ArrowRight size={14} />
                  </button>
                ) : (
                  <div style={{ marginTop: 'auto', color: 'var(--fl-status-success)', fontWeight: 600, fontSize: '0.8125rem' }}>
                    ✓ {t('workspace:deliveryPortal.completedLabel')}
                  </div>
                )}
              </SpatialCard>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DeliveryPartnerPortalPage;
