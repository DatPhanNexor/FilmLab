import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Header } from '../components/shared/Header';
import { Footer } from '../components/shared/Footer';
import { StatusBadge } from '../components/shared/StatusBadge';
import { useAuth } from '../auth/AuthContext';

function resolvePageTitleKey(pathname: string): string {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/labs/compare') return 'compare';
  if (path === '/labs') return 'labs';
  if (path.startsWith('/labs/')) return 'labDetail';
  if (path === '/marketplace' || path.startsWith('/marketplace/')) return 'marketplace';
  if (path === '/community' || path.startsWith('/community/')) return 'community';
  if (path === '/ai' || path.startsWith('/ai/')) return 'ai';
  if (path === '/customer/orders/new') return 'createOrder';
  if (path === '/customer/orders' || path.startsWith('/customer/orders/')) return 'customerOrders';
  if (path === '/customer/archive') return 'archive';
  if (path === '/customer/payments') return 'payments';
  if (path === '/customer/delivery') return 'delivery';
  if (path === '/notifications') return 'notifications';
  if (path === '/profile') return 'profile';
  if (path === '/lab-portal' || path.startsWith('/lab-portal/')) return 'labPortal';
  if (path === '/expert' || path.startsWith('/expert/')) return 'expertPortal';
  if (path === '/delivery' || path.startsWith('/delivery/')) return 'deliveryPortal';
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin';
  if (path === '/login' || path === '/auth/callback') return 'login';
  if (path === '/register') return 'register';
  if (path === '/about') return 'about';
  if (path === '/help') return 'help';
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  return 'home';
}

export function MainLayout({ children }: { children: React.ReactNode }) {
  const { t, i18n } = useTranslation(['common', 'navigation']);
  const { isDemoMode } = useAuth();
  const location = useLocation();
  const currentLang = i18n.language === 'en' ? 'en' : 'vi';

  useEffect(() => {
    const titleKey = resolvePageTitleKey(location.pathname);
    document.title = t(`common:titles.${titleKey}`);
    document.documentElement.setAttribute('lang', currentLang);
  }, [location.pathname, currentLang, t]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <a href="#main-content" className="fl-skip-link">
        {t('common:skipToContent')}
      </a>
      <Header />
      {isDemoMode && (
        <div
          style={{
            backgroundColor: 'var(--fl-bg-ice)',
            borderBottom: '1px solid var(--fl-border-hairline)',
            padding: '0.35rem 0',
          }}
        >
          <div
            className="fl-container"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
              fontSize: '0.8125rem',
              color: 'var(--fl-text-secondary)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <StatusBadge tone="info">{t('common:demoBadge')}</StatusBadge>
              <span>{t('common:demoPreviewNotice')}</span>
            </div>
            <Link to="/community" style={{ color: 'var(--fl-brand-primary)', fontWeight: 600 }}>
              {t('navigation:community')} →
            </Link>
          </div>
        </div>
      )}

      <main id="main-content" tabIndex={-1} style={{ flex: '1 0 auto', padding: '1.75rem 0 2.5rem' }}>
        <div className="fl-container">{children}</div>
      </main>

      <Footer />
    </div>
  );
}
