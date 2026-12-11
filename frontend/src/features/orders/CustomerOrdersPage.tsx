import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, Plus, Truck } from 'lucide-react';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { useAuth } from '../../auth/AuthContext';
import { FILM_JOB_STAGES } from '../../types/domain';
import { formatCurrencyVnd, formatDateTime } from '../../utils/format';
import { StatusBadge, statusToTone } from '../../components/shared/StatusBadge';
import { CustomerWorkspaceShell } from '../../components/shared/WorkspaceShell';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { FilmstripProgressRail } from '../../components/spatial/FilmstripProgressRail';

export function CustomerOrdersPage() {
  const { t, i18n } = useTranslation(['orders', 'workflow', 'common', 'workspace']);
  const { orders, jobs, cancelOrder } = usePlatformStore();
  const { user } = useAuth();

  const myOrders = user ? orders.filter((o) => o.customerId === user.id || user.role === 'ADMIN') : [];

  return (
    <CustomerWorkspaceShell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span className="fl-eyebrow">{t('orders:eyebrow')}</span>
            <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.45rem' }}>{t('orders:myOrdersTitle')}</h2>
          </div>
          <Link to="/customer/orders/new" className="fl-btn-primary">
            <Plus size={16} /> {t('orders:createTitle')}
          </Link>
        </div>

        {myOrders.length === 0 ? (
          <div className="fl-card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--fl-text-secondary)' }}>
            {t('common:emptyState')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {myOrders.map((order) => {
              const orderJobs = jobs.filter((j) => j.orderId === order.id);
              return (
                <SpatialCard
                  as="section"
                  key={order.id}
                  variant="canvas"
                  style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1.05rem' }}>{order.orderCode}</strong>
                        <StatusBadge tone={statusToTone(order.status)}>
                          {t(`orders:statuses.${order.status}`)}
                        </StatusBadge>
                      </div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--fl-text-muted)', marginTop: '4px' }}>
                        {order.labNameSnapshot} • {formatDateTime(order.createdAt, i18n.language)} • {order.items.length} {t('common:rolls')}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
                      <div className="fl-price-amount" style={{ fontWeight: 700, fontSize: '1.15rem' }}>
                        {formatCurrencyVnd(order.totalAmountVnd, i18n.language)}
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <Link
                          to={`/customer/payments?orderId=${order.id}`}
                          className="fl-btn-secondary"
                          style={{ padding: '0.25rem 0.65rem', fontSize: '0.75rem' }}
                        >
                          <CreditCard size={13} /> {t('workspace:customer.nav.payments')}
                        </Link>
                        {order.deliveryMethod === 'PICKUP' && (
                          <Link
                            to={`/customer/delivery?orderId=${order.id}`}
                            className="fl-btn-secondary"
                            style={{ padding: '0.25rem 0.65rem', fontSize: '0.75rem' }}
                          >
                            <Truck size={13} /> {t('workspace:customer.nav.delivery')}
                          </Link>
                        )}
                        {order.status === 'PENDING' && (
                          <button
                            type="button"
                            className="fl-btn-secondary"
                            style={{ padding: '0.25rem 0.7rem', fontSize: '0.75rem' }}
                            onClick={() => cancelOrder(order.id)}
                          >
                            {t('orders:cancelOrder')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Per-Roll 8-Stage Film Processing Timeline */}
                  <div style={{ borderTop: '1px solid var(--fl-border-hairline)', paddingTop: '1rem' }}>
                    <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--fl-text-secondary)', marginBottom: '0.75rem' }}>
                      {t('workflow:timelineTitle')}
                    </div>
                    {orderJobs.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fl-text-muted)' }}>
                        {t('workflow:noJobsYet')}
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {orderJobs.map((job) => {
                          const activeIdx = FILM_JOB_STAGES.indexOf(job.stage);
                          const reachedCount = activeIdx >= 0 ? activeIdx + 1 : 0;
                          return (
                            <SpatialCard key={job.id} variant="ivory" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                                    <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{job.filmStock}</span>
                                    <StatusBadge tone="info">{job.filmFormat}</StatusBadge>
                                    <StatusBadge tone="neutral">{job.processType}</StatusBadge>
                                  </div>
                                  <div style={{ fontSize: '0.78rem', color: 'var(--fl-text-muted)', marginTop: '3px' }}>
                                    {job.serviceNameSnapshot} · {t('workflow:historyCount', { count: reachedCount })}
                                  </div>
                                </div>
                                <StatusBadge tone={statusToTone(job.stage)}>
                                  {t(`workflow:stages.${job.stage}`)}
                                </StatusBadge>
                              </div>
                              <FilmstripProgressRail job={job} />
                            </SpatialCard>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </SpatialCard>
              );
            })}
          </div>
        )}
      </div>
    </CustomerWorkspaceShell>
  );
}
