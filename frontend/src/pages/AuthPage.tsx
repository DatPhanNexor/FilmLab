import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthContext';
import { StatusBadge } from '../components/shared/StatusBadge';
import type { UserRole } from '../types/domain';

function targetRouteForRole(role: UserRole): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'LAB_OWNER' || role === 'STAFF') return '/lab-portal';
  if (role === 'EXPERT') return '/expert';
  if (role === 'DELIVERY_PARTNER') return '/delivery';
  return '/customer/orders';
}

export function AuthPage() {
  const { t } = useTranslation(['auth', 'common']);
  const {
    user,
    isDemoMode,
    isSupabaseConfigured,
    authLoading,
    authError,
    signInDemoRole,
    signInWithPassword,
    signUpWithPassword,
    completeAuthCallback,
    signOut,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isRegisterMode, setIsRegisterMode] = useState(location.pathname === '/register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  useEffect(() => {
    setIsRegisterMode(location.pathname === '/register');
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname !== '/auth/callback') return;
    const raw = location.hash || location.search;
    if (!raw) return;
    completeAuthCallback(raw).then((profile) => {
      if (typeof window !== 'undefined' && window.history.replaceState) {
        window.history.replaceState(null, '', '/auth/callback');
      }
      if (profile) {
        navigate(targetRouteForRole(profile.role), { replace: true });
      }
    });
  }, [location.pathname, location.hash, location.search, completeAuthCallback, navigate]);

  const demoRoles: UserRole[] = [
    'CUSTOMER',
    'LAB_OWNER',
    'STAFF',
    'EXPERT',
    'DELIVERY_PARTNER',
    'ADMIN',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfoNotice(null);
    try {
      if (isRegisterMode) {
        const result = await signUpWithPassword(email, password, fullName);
        if (result.emailConfirmationRequired) {
          setInfoNotice(t('auth:emailConfirmNotice'));
          return;
        }
        if (result.profile) {
          navigate(targetRouteForRole(result.profile.role));
        }
        return;
      }
      const profile = await signInWithPassword(email, password);
      navigate(targetRouteForRole(profile.role));
    } catch {
      // Error surfaced cleanly via authError state
    }
  };

  return (
    <div style={{ maxWidth: '580px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="fl-eyebrow">{t('auth:eyebrow')}</span>
        <h1 style={{ margin: '0.4rem 0 0', fontSize: '1.75rem' }}>
          {isRegisterMode ? t('auth:registerTitle') : t('auth:loginTitle')}
        </h1>
        <p style={{ color: 'var(--fl-text-secondary)', marginTop: '0.4rem' }}>
          {isRegisterMode ? t('auth:registerSubtitle') : t('auth:loginSubtitle')}
        </p>
        <div style={{ marginTop: '0.5rem' }}>
          <StatusBadge tone={isSupabaseConfigured ? 'success' : 'info'}>
            {isSupabaseConfigured ? t('auth:liveAuthReady') : t('auth:liveAuthOffline')}
          </StatusBadge>
        </div>
      </div>

      {location.pathname === '/auth/callback' && authLoading && (
        <div className="fl-card" style={{ padding: '1rem' }}>
          {t('auth:callbackVerifying')}
        </div>
      )}

      {/* Demo Role Switcher Card (enabled only in explicit Demo / Dev mode) */}
      {(isDemoMode || !isSupabaseConfigured) && (
        <section className="fl-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{t('auth:demoSwitcherTitle')}</strong>
            <StatusBadge tone="info">{t('common:demoBadge')}</StatusBadge>
          </div>
          <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
            {t('auth:demoSwitcherNote')}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.5rem' }}>
            {demoRoles.map((role) => (
              <button
                key={role}
                type="button"
                className={user?.role === role ? 'fl-btn-primary' : 'fl-btn-secondary'}
                onClick={async () => {
                  await signInDemoRole(role);
                  navigate(targetRouteForRole(role));
                }}
              >
                {t(`auth:roles.${role}`)}
              </button>
            ))}
          </div>
          {user && (
            <button type="button" className="fl-btn-secondary" onClick={signOut} style={{ alignSelf: 'flex-start' }}>
              {t('auth:signOutLabel', { email: user.email })}
            </button>
          )}
        </section>
      )}

      {/* Standard Supabase Auth Form */}
      <form
        className="fl-surface-canvas"
        style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
        onSubmit={handleSubmit}
      >
        {authError && (
          <div
            role="alert"
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              border: '1px solid var(--fl-status-danger)',
              backgroundColor: 'var(--fl-status-danger-bg)',
              color: 'var(--fl-status-danger)',
            }}
          >
            {authError}
          </div>
        )}
        {infoNotice && (
          <div
            role="status"
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              border: '1px solid var(--fl-status-success)',
              backgroundColor: 'var(--fl-status-success-bg)',
              color: 'var(--fl-status-success)',
            }}
          >
            {infoNotice}
          </div>
        )}
        {isRegisterMode && (
          <div>
            <label htmlFor="auth-fullname" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '4px' }}>
              {t('auth:fullName')}
            </label>
            <input
              id="auth-fullname"
              name="fullName"
              type="text"
              autoComplete="name"
              className="fl-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
        )}
        <div>
          <label htmlFor="auth-email" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '4px' }}>
            {t('auth:email')}
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="fl-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="auth-password" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '4px' }}>
            {t('auth:password')}
          </label>
          <input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
            required
            minLength={6}
            className="fl-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="fl-btn-primary" disabled={authLoading}>
          {authLoading ? t('auth:loadingAction') : isRegisterMode ? t('auth:signUpAction') : t('auth:signInAction')}
        </button>
        <button
          type="button"
          className="fl-btn-secondary"
          onClick={() => setIsRegisterMode((prev) => !prev)}
        >
          {isRegisterMode ? t('auth:switchToLogin') : t('auth:switchToRegister')}
        </button>
      </form>
    </div>
  );
}
