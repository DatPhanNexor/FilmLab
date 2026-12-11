import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { changeAppLanguage } from '../../i18n';
import { CustomerWorkspaceShell } from '../../components/shared/WorkspaceShell';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';

export function ProfileSettingsPage() {
  const { t, i18n } = useTranslation(['workspace', 'common', 'auth']);
  const { user, updateCurrentUserProfile } = useAuth();
  const { preference, setPreference } = useTheme();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    try {
      await updateCurrentUserProfile({
        fullName: fullName.trim() || user?.fullName || '',
        phone: phone.trim() || null,
        city: city.trim() || null,
        locale: i18n.language === 'en' ? 'en' : 'vi',
        themePref: preference,
      });
      setSavedNotice(t('common:saved'));
    } catch (err) {
      setSavedNotice(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <CustomerWorkspaceShell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '720px' }}>
        <div>
          <span className="fl-eyebrow">{t('workspace:profile.eyebrow')}</span>
          <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.45rem' }}>{t('workspace:profile.title')}</h2>
        </div>

        <SpatialCard variant="canvas" className="fl-dash-panel">
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.875rem', color: 'var(--fl-text-secondary)' }}>
                {t('workspace:profile.email')}: <strong>{user?.email}</strong>
              </span>
              {user && <StatusBadge tone="info">{t(`auth:roles.${user.role}`)}</StatusBadge>}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label htmlFor="prof-name" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('workspace:profile.fullName')}
                </label>
                <input id="prof-name" name="fullName" className="fl-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div>
                <label htmlFor="prof-phone" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('workspace:profile.phone')}
                </label>
                <input id="prof-phone" name="phone" className="fl-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <label htmlFor="prof-city" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('workspace:profile.city')}
                </label>
                <input id="prof-city" name="city" className="fl-input" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--fl-border-hairline)', paddingTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.8125rem', fontWeight: 600, marginBottom: '6px' }}>{t('common:language.label')}</div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  {(['vi', 'en'] as const).map((lng) => (
                    <button
                      key={lng}
                      type="button"
                      className="fl-pill-filter"
                      aria-pressed={i18n.language === lng}
                      onClick={() => changeAppLanguage(lng)}
                    >
                      {t(`common:language.${lng}`)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.8125rem', fontWeight: 600, marginBottom: '6px' }}>{t('common:theme.label')}</div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  {(['light', 'dark', 'system'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className="fl-pill-filter"
                      aria-pressed={preference === mode}
                      onClick={() => setPreference(mode)}
                    >
                      {t(`common:theme.${mode}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {savedNotice && <div role="status" style={{ fontSize: '0.875rem', color: 'var(--fl-status-success)', fontWeight: 600 }}>{savedNotice}</div>}

            <div>
              <button type="submit" className="fl-btn-primary" disabled={saving}>
                {t('workspace:profile.saveAction')}
              </button>
            </div>
          </form>
        </SpatialCard>

        <SpatialCard variant="porcelain" style={{ padding: '1rem', display: 'flex', gap: '0.65rem', alignItems: 'flex-start', fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
          <ShieldCheck size={16} style={{ color: 'var(--fl-brand-primary)', flexShrink: 0, marginTop: '2px' }} />
          <span>{t('workspace:profile.privacyNote')}</span>
        </SpatialCard>
      </div>
    </CustomerWorkspaceShell>
  );
}

export default ProfileSettingsPage;
