import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Truck } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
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

  const loadShipments = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    const list = await apiRequest<ShipmentRecord[]>('/logistics/shipments').catch(() => []);
    setShipments(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => {
    if (hasRole('DELIVERY_PARTNER', 'ADMIN')) {
      loadShipments();
    }
  }, [hasRole, loadShipments]);

  if (!hasRole('DELIVERY_PARTNER', 'ADMIN')) {
    return (
      <div className="fl-card" style={{ padding: '2rem' }}>
        <h2 style={{ marginTop: 0 }}>{t('errors:permissionDeniedTitle')}</h2>
        <p style={{ color: 'var(--fl-text-secondary)' }}>{t('errors:permissionDeniedBody')}</p>
      </div>
    );
  }

  const handleAdvance = async (shipment: ShipmentRecord) => {
    const idx = SHIPMENT_FLOW.indexOf(shipment.status as ShipmentStatus);
    if (idx < 0 || idx >= SHIPMENT_FLOW.length - 1) return;
    const nextStatus = SHIPMENT_FLOW[idx + 1];
    if (IS_DEMO_MODE) {
      setShipments((prev) => prev.map((s) => (s.id === shipment.id ? { ...s, status: nextStatus } : s)));
      return;
    }
    await apiRequest(`/logistics/shipments/${shipment.id}/status`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });
    await loadShipments();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="fl-eyebrow">{t('workspace:deliveryPortal.eyebrow')}</span>
        <h1 style={{ margin: '0.4rem 0 0', fontSize: '1.8rem' }}>{t('workspace:deliveryPortal.title')}</h1>
        <p style={{ margin: '0.4rem 0 0', color: 'var(--fl-text-secondary)', maxWidth: '720px' }}>
          {t('workspace:deliveryPortal.subtitle')}
        </p>
      </div>

      {shipments.length === 0 ? (
        <div className="fl-card" style={{ padding: '2rem', color: 'var(--fl-text-secondary)' }}>
          {t('workspace:deliveryPortal.empty')}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem' }}>
          {shipments.map((s) => {
            const idx = SHIPMENT_FLOW.indexOf(s.status as ShipmentStatus);
            const nextStatus = idx >= 0 && idx < SHIPMENT_FLOW.length - 1 ? SHIPMENT_FLOW[idx + 1] : null;
            return (
              <article key={s.id} className="fl-surface-canvas" style={{ padding: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Truck size={15} /> {s.trackingCode}
                  </strong>
                  <StatusBadge tone={s.status === 'COMPLETED' ? 'success' : 'info'}>
                    {t(`workspace:delivery.statuses.${s.status}`, { defaultValue: s.status })}
                  </StatusBadge>
                </div>
                <div style={{ fontSize: '0.825rem', color: 'var(--fl-text-secondary)' }}>
                  <div>{t('workspace:delivery.pickupAddress')}: {s.pickupAddress}</div>
                  <div>{t('workspace:delivery.deliveryAddress')}: {s.deliveryAddress}</div>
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
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DeliveryPartnerPortalPage;
