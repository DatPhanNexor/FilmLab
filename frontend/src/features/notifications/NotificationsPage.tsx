import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { CustomerWorkspaceShell } from '../../components/shared/WorkspaceShell';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { formatDateTime } from '../../utils/format';
import type { NotificationItem } from '../../types/domain';

const DEMO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: '99999999-9999-4999-8999-999999999901',
    userId: '11111111-1111-4111-8111-111111111105',
    eventType: 'order.confirmed.v1',
    title: 'Order Confirmed',
    body: 'Your film processing order FL-261126-DEMO has been confirmed by Saigon Silver Darkroom.',
    isRead: false,
    createdAt: '2026-11-28T06:00:00.000Z',
  },
];

export function NotificationsPage() {
  const { t, i18n } = useTranslation(['workspace', 'common']);
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>(IS_DEMO_MODE ? DEMO_NOTIFICATIONS : []);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!user || IS_DEMO_MODE) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<NotificationItem[]>('/notifications');
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  const handleMarkRead = async (id: string) => {
    if (IS_DEMO_MODE) {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      return;
    }
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH', body: {} });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAllRead = async () => {
    if (IS_DEMO_MODE) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      return;
    }
    await apiRequest('/notifications/read-all', { method: 'PATCH', body: {} });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  return (
    <CustomerWorkspaceShell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <span className="fl-eyebrow">{t('workspace:notifications.eyebrow')}</span>
            <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.45rem' }}>{t('workspace:notifications.title')}</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <StatusBadge tone={unreadCount > 0 ? 'info' : 'neutral'}>
              {t('workspace:notifications.unreadCount', { count: unreadCount })}
            </StatusBadge>
            {unreadCount > 0 && (
              <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.8125rem' }} onClick={handleMarkAllRead}>
                <CheckCheck size={14} /> {t('workspace:notifications.markAllRead')}
              </button>
            )}
          </div>
        </div>

        {error && (
          <SpatialCard variant="porcelain" role="alert" style={{ padding: '0.85rem 1.05rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ color: 'var(--fl-status-danger)', fontSize: '0.875rem' }}>{error}</span>
            <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem' }} onClick={loadNotifications}>
              {t('common:refresh')}
            </button>
          </SpatialCard>
        )}

        {loading ? (
          <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</SpatialCard>
        ) : items.length === 0 ? (
          <SpatialCard variant="porcelain" className="fl-dash-panel" style={{ color: 'var(--fl-text-secondary)' }}>{t('workspace:notifications.empty')}</SpatialCard>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {items.map((n) => (
              <SpatialCard
                as="article"
                key={n.id}
                variant="canvas"
                style={{
                  padding: '1rem 1.15rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '1rem',
                  borderColor: n.isRead ? undefined : 'var(--fl-brand-primary)',
                }}
              >
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <Bell size={16} style={{ color: n.isRead ? 'var(--fl-text-muted)' : 'var(--fl-brand-primary)', marginTop: '3px', flexShrink: 0 }} />
                  <div>
                    <strong style={{ fontSize: '0.9375rem' }}>{n.title}</strong>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.875rem', color: 'var(--fl-text-secondary)' }}>{n.body}</p>
                    <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)', marginTop: '0.35rem' }}>
                      {formatDateTime(n.createdAt, i18n.language)}
                    </div>
                  </div>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    className="fl-btn-secondary"
                    style={{ fontSize: '0.75rem', padding: '0.25rem 0.65rem', flexShrink: 0 }}
                    onClick={() => handleMarkRead(n.id)}
                  >
                    {t('workspace:notifications.markRead')}
                  </button>
                )}
              </SpatialCard>
            ))}
          </div>
        )}
      </div>
    </CustomerWorkspaceShell>
  );
}

export default NotificationsPage;
