import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CreditCard, RotateCcw } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { useAuth } from '../../auth/AuthContext';
import { CustomerWorkspaceShell } from '../../components/shared/WorkspaceShell';
import { StatusBadge, statusToTone } from '../../components/shared/StatusBadge';
import { formatCurrencyVnd, formatDateTime } from '../../utils/format';
import type { PaymentRecord } from '../../types/domain';

export function PaymentsPage() {
  const { t, i18n } = useTranslation(['workspace', 'common']);
  const { orders } = usePlatformStore();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState(searchParams.get('orderId') ?? '');
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [message, setMessage] = useState<string | null>(null);

  const myOrders = user ? orders.filter((o) => o.customerId === user.id || user.role === 'ADMIN') : [];

  const loadPayments = useCallback(async () => {
    if (!user || IS_DEMO_MODE) return;
    setLoading(true);
    try {
      const list = await apiRequest<PaymentRecord[]>('/payments/my');
      setPayments(Array.isArray(list) ? list : []);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const order = myOrders.find((o) => o.id === (selectedOrderId || myOrders[0]?.id));
    if (!order || !user) return;
    setMessage(null);
    if (IS_DEMO_MODE) {
      const fee = Math.round(order.totalAmountVnd * 0.05);
      setPayments((prev) => [
        {
          id: crypto.randomUUID(),
          orderId: order.id,
          customerId: user.id,
          labId: order.labId,
          amountVnd: order.totalAmountVnd,
          platformFeeVnd: fee,
          currency: 'VND',
          status: 'PENDING',
          provider: 'SANDBOX',
          providerRef: `SBX-${Date.now().toString().slice(-6)}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }
    try {
      await apiRequest<PaymentRecord>('/payments/intents', {
        method: 'POST',
        body: { orderId: order.id, labId: order.labId, amountVnd: order.totalAmountVnd },
      });
      await loadPayments();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRefund = async (paymentId: string) => {
    if (IS_DEMO_MODE) {
      setPayments((prev) => prev.map((p) => (p.id === paymentId ? { ...p, status: 'REFUNDED' } : p)));
      return;
    }
    try {
      await apiRequest(`/payments/${paymentId}/refund`, { method: 'POST', body: {} });
      await loadPayments();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <CustomerWorkspaceShell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <span className="fl-eyebrow">{t('workspace:payments.eyebrow')}</span>
            <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.45rem' }}>{t('workspace:payments.title')}</h2>
          </div>
          <StatusBadge tone="warning">{t('common:sandboxBadge')}</StatusBadge>
        </div>

        <div className="fl-sandbox-banner">
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{t('workspace:payments.sandboxNotice')}</span>
        </div>

        {myOrders.length > 0 && (
          <form onSubmit={handleCreatePayment} className="fl-surface-canvas" style={{ padding: '1.15rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'end' }}>
            <div style={{ flex: '1 1 260px' }}>
              <label htmlFor="pay-order" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                {t('workspace:payments.selectOrder')}
              </label>
              <select
                id="pay-order"
                className="fl-select"
                value={selectedOrderId || myOrders[0].id}
                onChange={(e) => setSelectedOrderId(e.target.value)}
              >
                {myOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderCode} — {o.labNameSnapshot} ({formatCurrencyVnd(o.totalAmountVnd, i18n.language)})
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="fl-btn-primary">
              <CreditCard size={15} /> {t('workspace:payments.initiateAction')}
            </button>
          </form>
        )}

        {message && <div role="alert" style={{ color: 'var(--fl-status-danger)', fontSize: '0.875rem' }}>{message}</div>}

        {loading ? (
          <div className="fl-card" style={{ padding: '2rem', color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</div>
        ) : payments.length === 0 ? (
          <div className="fl-card" style={{ padding: '2rem', color: 'var(--fl-text-secondary)' }}>{t('workspace:payments.empty')}</div>
        ) : (
          <div className="fl-surface-canvas" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--fl-bg-porcelain)', borderBottom: '1px solid var(--fl-border-hairline)' }}>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('workspace:payments.providerRef')}</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('common:status')}</th>
                  <th style={{ textAlign: 'right', padding: '0.75rem 1rem' }}>{t('common:tables.amount')}</th>
                  <th style={{ textAlign: 'right', padding: '0.75rem 1rem' }}>{t('workspace:payments.platformFee')}</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>{t('common:tables.date')}</th>
                  <th style={{ textAlign: 'right', padding: '0.75rem 1rem' }}>{t('common:actions')}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--fl-border-hairline)' }}>
                    <td style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>{p.providerRef || p.id.slice(0, 8)}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <StatusBadge tone={statusToTone(p.status === 'PAID' ? 'COMPLETED' : p.status)}>
                        {t(`workspace:payments.statuses.${p.status}`, { defaultValue: p.status })}
                      </StatusBadge>
                    </td>
                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 700 }}>
                      {formatCurrencyVnd(p.amountVnd, i18n.language)}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: 'var(--fl-text-muted)' }}>
                      {formatCurrencyVnd(p.platformFeeVnd, i18n.language)}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>
                      {formatDateTime(p.createdAt, i18n.language)}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                      {p.status === 'PAID' ? (
                        <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.65rem' }} onClick={() => handleRefund(p.id)}>
                          <RotateCcw size={13} /> {t('workspace:payments.refundAction')}
                        </button>
                      ) : (
                        <span style={{ color: 'var(--fl-text-muted)', fontSize: '0.75rem' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </CustomerWorkspaceShell>
  );
}

export default PaymentsPage;
