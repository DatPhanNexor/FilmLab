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
    <header className="fl-header-shell">
      <div className="fl-container fl-header-crystal">
        {/* Brand */}
        <Link
          to="/"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', fontWeight: 700, flexShrink: 0 }}
        >
          <FilmLabLogo size={34} />
          <span style={{ fontSize: '1.125rem', letterSpacing: '-0.02em', color: 'var(--fl-text-primary)' }}>
            Film<span style={{ color: 'var(--fl-brand-primary)' }}>Lab</span>
          </span>
        </Link>

        {/* Desktop Primary Nav (5 focused items with luminous aqua pill active state) */}
        <nav
          aria-label={t('navigation:mainNav')}
          data-nav-scope="desktop"
          className="hidden lg:flex fl-header-nav"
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
        <div className="fl-header-controls">
          {workspaceEntry && (
            <Link
              to={workspaceEntry.to}
              className="hidden xl:inline-flex fl-header-pill"
              data-active={isWorkspaceActive ? 'true' : 'false'}
              aria-current={isWorkspaceActive ? 'page' : undefined}
            >
              {t(workspaceEntry.labelKey)}
            </Link>
          )}

          {user && (
            <Link
              to="/notifications"
              className="hidden sm:inline-flex fl-header-icon-btn"
              data-active={location.pathname === '/notifications' ? 'true' : 'false'}
              aria-label={t('navigation:notifications')}
              title={t('navigation:notifications')}
            >
              <Bell size={15} aria-hidden="true" />
            </Link>
          )}

          {/* Language Segmented Control [ VI | EN ] */}
          <div
            role="group"
            aria-label={t('common:language.label')}
            className="fl-header-segment"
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
                  className={active ? 'fl-header-segment-btn is-active' : 'fl-header-segment-btn'}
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
            className="fl-header-segment"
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
                  className={
                    active
                      ? 'fl-header-segment-btn fl-header-segment-btn--icon is-active'
                      : 'fl-header-segment-btn fl-header-segment-btn--icon'
                  }
                >
                  <Icon size={14} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* Role / Login pill */}
          <Link
            to="/login"
            className="hidden sm:inline-flex fl-header-pill fl-header-pill--account"
          >
            {user ? t(`auth:roles.${user.role}`) : t('navigation:login')}
          </Link>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            className="inline-flex lg:hidden fl-header-icon-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={t('navigation:toggleMenu')}
            aria-expanded={mobileOpen}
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
          className="lg:hidden fl-container fl-mobile-drawer"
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
