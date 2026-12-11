import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Truck } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { useAuth } from '../../auth/AuthContext';
import { CustomerWorkspaceShell } from '../../components/shared/WorkspaceShell';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { formatDateTime } from '../../utils/format';
import type { ShipmentRecord } from '../../types/domain';

export function DeliveryPage() {
  const { t, i18n } = useTranslation(['workspace', 'common']);
  const { orders, labs } = usePlatformStore();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [shipments, setShipments] = useState<ShipmentRecord[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState(searchParams.get('orderId') ?? '');
  const [pickupAddress, setPickupAddress] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState<string | null>(null);

  const myOrders = user ? orders.filter((o) => o.customerId === user.id || user.role === 'ADMIN') : [];

  const loadShipments = useCallback(async () => {
    if (!user || IS_DEMO_MODE) return;
    setLoading(true);
    try {
      const list = await apiRequest<ShipmentRecord[]>('/logistics/shipments');
      setShipments(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadShipments();
  }, [loadShipments]);

  const handleRequestPickup = async (e: React.FormEvent) => {
    e.preventDefault();
    const order = myOrders.find((o) => o.id === (selectedOrderId || myOrders[0]?.id));
    if (!order || !user || !pickupAddress.trim()) return;
    const lab = labs.find((l) => l.id === order.labId);
    const dest = deliveryAddress.trim() || lab?.address || order.labNameSnapshot;
    setError(null);

    if (IS_DEMO_MODE) {
      setShipments((prev) => [
        {
          id: crypto.randomUUID(),
          orderId: order.id,
          customerId: user.id,
          labId: order.labId,
          pickupAddress: pickupAddress.trim(),
          deliveryAddress: dest,
          status: 'REQUESTED',
          trackingCode: `FL-SHIP-${Date.now().toString().slice(-6)}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setPickupAddress('');
      return;
    }

    try {
      await apiRequest<ShipmentRecord>('/logistics/shipments', {
        method: 'POST',
        body: {
          orderId: order.id,
          labId: order.labId,
          pickupAddress: pickupAddress.trim(),
          deliveryAddress: dest,
        },
      });
      setPickupAddress('');
      await loadShipments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <CustomerWorkspaceShell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <span className="fl-eyebrow">{t('workspace:delivery.eyebrow')}</span>
            <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.45rem' }}>{t('workspace:delivery.title')}</h2>
          </div>
          <StatusBadge tone="warning">{t('common:sandboxBadge')}</StatusBadge>
        </div>

        <div className="fl-sandbox-banner">
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{t('workspace:delivery.sandboxNotice')}</span>
        </div>

        {myOrders.length > 0 && (
          <SpatialCard variant="porcelain" className="fl-dash-panel">
            <form onSubmit={handleRequestPickup} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <strong>{t('workspace:delivery.requestTitle')}</strong>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                <div>
                  <label htmlFor="ship-order" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                    {t('workspace:delivery.selectOrder')}
                  </label>
                  <select
                    id="ship-order"
                    name="orderId"
                    className="fl-select"
                    value={selectedOrderId || myOrders[0].id}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                  >
                    {myOrders.map((o) => (
                      <option key={o.id} value={o.id}>{o.orderCode} — {o.labNameSnapshot}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ship-pickup" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                    {t('workspace:delivery.pickupAddress')}
                  </label>
                  <input
                    id="ship-pickup"
                    name="pickupAddress"
                    className="fl-input"
                    required
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="ship-dest" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                    {t('workspace:delivery.deliveryAddress')} ({t('common:optional')})
                  </label>
                  <input
                    id="ship-dest"
                    name="deliveryAddress"
                    className="fl-input"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <button type="submit" className="fl-btn-primary">
                  <Truck size={15} /> {t('workspace:delivery.submitRequest')}
                </button>
              </div>
            </form>
          </SpatialCard>
        )}

        {error && <div role="alert" style={{ color: 'var(--fl-status-danger)', fontSize: '0.875rem' }}>{error}</div>}

        {loading ? (
          <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</SpatialCard>
        ) : shipments.length === 0 ? (
          <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>{t('workspace:delivery.empty')}</SpatialCard>
        ) : (
          <div className="fl-dash-card-grid">
            {shipments.map((s) => (
              <SpatialCard as="article" key={s.id} variant="canvas" className="fl-dash-op-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <strong className="fl-dash-mono">{s.trackingCode}</strong>
                  <StatusBadge tone={s.status === 'COMPLETED' ? 'success' : 'info'}>
                    {t(`workspace:delivery.statuses.${s.status}`, { defaultValue: s.status })}
                  </StatusBadge>
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
                  <div>{t('workspace:delivery.pickupAddress')}: {s.pickupAddress}</div>
                  <div>{t('workspace:delivery.deliveryAddress')}: {s.deliveryAddress}</div>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                  {formatDateTime(s.createdAt, i18n.language)}
                </div>
              </SpatialCard>
            ))}
          </div>
        )}
      </div>
    </CustomerWorkspaceShell>
  );
}

export default DeliveryPage;
