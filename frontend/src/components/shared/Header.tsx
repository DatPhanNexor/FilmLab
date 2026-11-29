import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, Contrast, Menu, Moon, Sun, X } from 'lucide-react';
import { changeAppLanguage, SupportedLanguage } from '../../i18n';
import { useTheme } from '../../theme/ThemeContext';
import { ThemePreference } from '../../theme';
import { useAuth } from '../../auth/AuthContext';
import type { UserRole } from '../../types/domain';
import { FilmLabLogo } from './FilmLabLogo';

export type MainNavPath = '/' | '/labs' | '/marketplace' | '/community' | '/ai';

/**
 * Single source of truth resolving the exclusive active primary navigation item from router pathname.
 * At most one primary navigation link may carry active styling at any time.
 */
export function resolveActiveNavPath(pathname: string): MainNavPath | null {
  const pathOnly = pathname.split(/[?#]/, 1)[0] ?? '/';
  const normalized = pathOnly.replace(/\/+$/, '') || '/';
  if (normalized === '/') return '/';
  if (normalized === '/labs' || normalized.startsWith('/labs/')) return '/labs';
  if (normalized === '/marketplace' || normalized.startsWith('/marketplace/')) return '/marketplace';
  if (normalized === '/community' || normalized.startsWith('/community/')) return '/community';
  if (normalized === '/ai' || normalized.startsWith('/ai/')) return '/ai';
  return null;
}

export function resolveWorkspaceEntryForRole(role: UserRole): { to: string; labelKey: string } {
  if (role === 'ADMIN') return { to: '/admin', labelKey: 'navigation:adminPortal' };
  if (role === 'LAB_OWNER' || role === 'STAFF') return { to: '/lab-portal', labelKey: 'navigation:labPortal' };
  if (role === 'EXPERT') return { to: '/expert', labelKey: 'navigation:expertPortal' };
  if (role === 'DELIVERY_PARTNER') return { to: '/delivery', labelKey: 'navigation:deliveryPortal' };
  return { to: '/customer/orders', labelKey: 'navigation:customerPortal' };
}

export function Header() {
  const { t, i18n } = useTranslation(['navigation', 'common', 'auth']);
  const { preference, setPreference } = useTheme();
  const { user } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentLang = (i18n.language === 'en' ? 'en' : 'vi') as SupportedLanguage;
  const activeNavPath = resolveActiveNavPath(location.pathname);

  const themeOptions: Array<{ mode: ThemePreference; icon: typeof Sun; label: string }> = [
    { mode: 'light', icon: Sun, label: t('common:theme.light') },
    { mode: 'dark', icon: Moon, label: t('common:theme.dark') },
    { mode: 'system', icon: Contrast, label: t('common:theme.system') },
  ];

  // Clean 5-link public primary navigation — never exposes Admin/Lab internal portals to unauthorized visitors
  const navLinks: Array<{ to: MainNavPath; label: string }> = [
    { to: '/', label: t('navigation:explore') },
    { to: '/labs', label: t('navigation:discoverLabs') },
    { to: '/marketplace', label: t('navigation:marketplace') },
    { to: '/community', label: t('navigation:community') },
    { to: '/ai', label: t('navigation:aiAssistant') },
  ];

  const workspaceEntry = user ? resolveWorkspaceEntryForRole(user.role) : null;
  const isWorkspaceActive =
    workspaceEntry !== null &&
    (location.pathname === workspaceEntry.to ||
      (user?.role === 'CUSTOMER' &&
        (location.pathname.startsWith('/customer/') ||
          location.pathname === '/profile' ||
          location.pathname === '/notifications')));

  return (
    <header
      style={{
        backgroundColor: 'var(--fl-bg-nav)',
        borderBottom: '1px solid var(--fl-border-hairline)',
        position: 'sticky',
        top: 0,
        zIndex: 40,
      }}
    >
      <div
        className="fl-container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: '64px',
          gap: '0.75rem',
        }}
      >
        {/* Brand */}
        <Link
          to="/"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', fontWeight: 700, flexShrink: 0 }}
        >
          <FilmLabLogo size={34} />
          <span style={{ fontSize: '1.125rem', letterSpacing: '-0.02em' }}>
            Film<span style={{ color: 'var(--fl-brand-primary)' }}>Lab</span>
          </span>
        </Link>

        {/* Desktop Primary Nav (5 focused items) */}
        <nav
          aria-label={t('navigation:mainNav')}
          data-nav-scope="desktop"
          className="hidden lg:flex"
          style={{ alignItems: 'center', gap: '1.35rem' }}
        >
          {navLinks.map((item) => {
            const isActive = activeNavPath === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                data-active={isActive ? 'true' : 'false'}
                className={isActive ? 'fl-nav-link fl-nav-link--active' : 'fl-nav-link'}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Workspace (role-scoped) + Notifications + [ VI | EN ] + [ ☀ | ☾ | ◐ ] + Account */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {workspaceEntry && (
            <Link
              to={workspaceEntry.to}
              className="hidden xl:inline-flex"
              aria-current={isWorkspaceActive ? 'page' : undefined}
              style={{
                alignItems: 'center',
                padding: '0.35rem 0.8rem',
                borderRadius: 'var(--fl-radius-pill)',
                border: isWorkspaceActive
                  ? '1px solid var(--fl-brand-primary)'
                  : '1px solid var(--fl-border-strong)',
                fontSize: '0.8125rem',
                fontWeight: 600,
                backgroundColor: isWorkspaceActive ? 'var(--fl-bg-ice)' : 'transparent',
                color: isWorkspaceActive ? 'var(--fl-brand-primary)' : 'var(--fl-text-primary)',
                whiteSpace: 'nowrap',
              }}
            >
              {t(workspaceEntry.labelKey)}
            </Link>
          )}

          {user && (
            <Link
              to="/notifications"
              className="hidden sm:inline-flex"
              aria-label={t('navigation:notifications')}
              title={t('navigation:notifications')}
              style={{
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: 'var(--fl-radius-pill)',
                border: '1px solid var(--fl-border-strong)',
                color: location.pathname === '/notifications' ? 'var(--fl-brand-primary)' : 'var(--fl-text-secondary)',
                backgroundColor: location.pathname === '/notifications' ? 'var(--fl-bg-ice)' : 'transparent',
              }}
            >
              <Bell size={15} aria-hidden="true" />
            </Link>
          )}

          {/* Language Segmented Control [ VI | EN ] */}
          <div
            role="group"
            aria-label={t('common:language.label')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '2px',
              borderRadius: 'var(--fl-radius-pill)',
              border: '1px solid var(--fl-border-strong)',
              backgroundColor: 'var(--fl-bg-porcelain)',
            }}
          >
            {(['vi', 'en'] as const).map((lang) => {
              const active = currentLang === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => changeAppLanguage(lang)}
                  aria-pressed={active}
                  aria-label={t(`common:language.${lang}`)}
                  title={t(`common:language.${lang}`)}
                  style={{
                    padding: '0.25rem 0.55rem',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    borderRadius: 'var(--fl-radius-pill)',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: active ? 'var(--fl-brand-primary)' : 'transparent',
                    color: active ? 'var(--fl-brand-on-primary)' : 'var(--fl-text-secondary)',
                  }}
                >
                  {lang.toUpperCase()}
                </button>
              );
            })}
          </div>

          {/* 3-Mode Theme Segmented Control [ ☀ | ☾ | ◐ ] */}
          <div
            role="group"
            aria-label={t('common:theme.label')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '2px',
              borderRadius: 'var(--fl-radius-pill)',
              border: '1px solid var(--fl-border-strong)',
              backgroundColor: 'var(--fl-bg-porcelain)',
            }}
          >
            {themeOptions.map(({ mode, icon: Icon, label }) => {
              const active = preference === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPreference(mode)}
                  aria-pressed={active}
                  aria-label={label}
                  title={label}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '28px',
                    height: '26px',
                    borderRadius: 'var(--fl-radius-pill)',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: active ? 'var(--fl-brand-primary)' : 'transparent',
                    color: active ? 'var(--fl-brand-on-primary)' : 'var(--fl-text-secondary)',
                  }}
                >
                  <Icon size={14} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* Role / Login pill */}
          <Link
            to="/login"
            className="hidden sm:inline-flex"
            style={{
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.35rem 0.8rem',
              borderRadius: 'var(--fl-radius-pill)',
              border: '1px solid var(--fl-border-strong)',
              fontSize: '0.8125rem',
              fontWeight: 600,
              backgroundColor: 'var(--fl-bg-ice)',
              color: 'var(--fl-text-primary)',
              whiteSpace: 'nowrap',
            }}
          >
            {user ? t(`auth:roles.${user.role}`) : t('navigation:login')}
          </Link>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            className="inline-flex lg:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={t('navigation:toggleMenu')}
            aria-expanded={mobileOpen}
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.4rem',
              background: 'transparent',
              border: '1px solid var(--fl-border-strong)',
              borderRadius: 'var(--fl-radius-sm)',
              color: 'var(--fl-text-primary)',
              cursor: 'pointer',
            }}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label={t('navigation:mobileNav')}
          data-nav-scope="mobile"
          className="lg:hidden"
          style={{
            borderTop: '1px solid var(--fl-border-hairline)',
            backgroundColor: 'var(--fl-bg-nav)',
            padding: '0.75rem 1.25rem 1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
          }}
        >
          {navLinks.map((item) => {
            const isActive = activeNavPath === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                data-active={isActive ? 'true' : 'false'}
                onClick={() => setMobileOpen(false)}
                className={isActive ? 'fl-mobile-nav-link fl-mobile-nav-link--active' : 'fl-mobile-nav-link'}
              >
                {item.label}
              </Link>
            );
          })}
          {workspaceEntry && (
            <Link
              to={workspaceEntry.to}
              onClick={() => setMobileOpen(false)}
              className="fl-mobile-nav-link"
              style={{ borderTop: '1px solid var(--fl-border-hairline)', marginTop: '0.35rem', paddingTop: '0.65rem' }}
            >
              {t(workspaceEntry.labelKey)}
            </Link>
          )}
          {user && (
            <>
              <Link to="/notifications" onClick={() => setMobileOpen(false)} className="fl-mobile-nav-link">
                {t('navigation:notifications')}
              </Link>
              <Link to="/profile" onClick={() => setMobileOpen(false)} className="fl-mobile-nav-link">
                {t('navigation:profile')}
              </Link>
            </>
          )}
          <Link to="/login" onClick={() => setMobileOpen(false)} style={{ padding: '0.45rem 0.75rem', fontWeight: 600 }}>
            {user ? `${user.fullName} (${t(`auth:roles.${user.role}`)})` : t('navigation:login')}
          </Link>
        </nav>
      )}
    </header>
  );
}
