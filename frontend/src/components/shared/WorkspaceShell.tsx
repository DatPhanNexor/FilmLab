import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, CreditCard, FolderLock, Package, PlusCircle, Truck, User } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';

export interface WorkspaceNavItem {
  to: string;
  label: string;
  icon?: React.ReactNode;
}

export function WorkspaceShell({
  eyebrow,
  title,
  navItems,
  children,
}: {
  eyebrow: string;
  title: string;
  navItems: WorkspaceNavItem[];
  children: React.ReactNode;
}) {
  const { t } = useTranslation(['navigation']);
  const location = useLocation();
  const normalized = location.pathname.replace(/\/+$/, '') || '/';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ borderBottom: '1px solid var(--fl-border-hairline)', paddingBottom: '1rem' }}>
        <span className="fl-eyebrow">{eyebrow}</span>
        <h1 style={{ margin: '0.4rem 0 0', fontSize: 'clamp(1.45rem, 2.4vw, 1.85rem)' }}>{title}</h1>
      </div>

      <div className="fl-workspace-shell">
        <nav
          aria-label={t('navigation:workspaceNav')}
          data-nav-scope="workspace"
          className="fl-card fl-sidebar"
        >
          {navItems.map((item) => {
            const isActive = normalized === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                className={isActive ? 'fl-sidebar-link fl-sidebar-link--active' : 'fl-sidebar-link'}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function CustomerWorkspaceShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation(['workspace', 'common', 'navigation']);
  const { user } = useAuth();

  const navItems: WorkspaceNavItem[] = [
    { to: '/customer/orders', label: t('workspace:customer.nav.orders'), icon: <Package size={16} aria-hidden="true" /> },
    { to: '/customer/orders/new', label: t('workspace:customer.nav.newOrder'), icon: <PlusCircle size={16} aria-hidden="true" /> },
    { to: '/customer/archive', label: t('workspace:customer.nav.archive'), icon: <FolderLock size={16} aria-hidden="true" /> },
    { to: '/customer/payments', label: t('workspace:customer.nav.payments'), icon: <CreditCard size={16} aria-hidden="true" /> },
    { to: '/customer/delivery', label: t('workspace:customer.nav.delivery'), icon: <Truck size={16} aria-hidden="true" /> },
    { to: '/notifications', label: t('workspace:customer.nav.notifications'), icon: <Bell size={16} aria-hidden="true" /> },
    { to: '/profile', label: t('workspace:customer.nav.profile'), icon: <User size={16} aria-hidden="true" /> },
  ];

  if (!user) {
    return (
      <div className="fl-card" style={{ padding: '2rem', maxWidth: '620px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <h1 style={{ margin: 0, fontSize: '1.45rem' }}>{t('common:signInRequiredTitle')}</h1>
        <p style={{ margin: 0, color: 'var(--fl-text-secondary)', lineHeight: 1.6 }}>
          {t('common:signInRequiredBody')}
        </p>
        <div>
          <Link to="/login" className="fl-btn-primary">
            {t('navigation:login')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <WorkspaceShell
      eyebrow={t('workspace:customer.eyebrow')}
      title={t('workspace:customer.title')}
      navItems={navItems}
    >
      {children}
    </WorkspaceShell>
  );
}
