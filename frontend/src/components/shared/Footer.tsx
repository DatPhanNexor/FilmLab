import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FilmLabLogo } from './FilmLabLogo';

export function Footer() {
  const { t } = useTranslation(['footer', 'common']);

  return (
    <footer className="fl-footer">
      <div className="fl-container" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <div className="fl-footer-grid">
          {/* Brand Summary */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxWidth: '340px' }}>
            <Link
              to="/"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', fontWeight: 700 }}
            >
              <FilmLabLogo size={28} />
              <span style={{ fontSize: '1.0625rem', letterSpacing: '-0.02em', color: 'var(--fl-text-primary)' }}>
                Film<span style={{ color: 'var(--fl-brand-primary)' }}>Lab</span>
              </span>
            </Link>
            <p style={{ margin: 0, fontSize: '0.875rem', lineHeight: 1.6, color: 'var(--fl-text-secondary)' }}>
              {t('footer:description')}
            </p>
          </div>

          {/* Explore Links */}
          <nav aria-label={t('footer:exploreHeading')}>
            <h2 className="fl-footer-heading">{t('footer:exploreHeading')}</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <li>
                <Link to="/labs" className="fl-footer-link">
                  {t('footer:explore.discoverLabs')}
                </Link>
              </li>
              <li>
                <Link to="/labs/compare" className="fl-footer-link">
                  {t('footer:explore.compareLabs')}
                </Link>
              </li>
              <li>
                <Link to="/marketplace" className="fl-footer-link">
                  {t('footer:explore.marketplace')}
                </Link>
              </li>
              <li>
                <Link to="/community" className="fl-footer-link">
                  {t('footer:explore.community')}
                </Link>
              </li>
              <li>
                <Link to="/ai" className="fl-footer-link">
                  {t('footer:explore.aiAssistant')}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Information & Support Links */}
          <nav aria-label={t('footer:supportHeading')}>
            <h2 className="fl-footer-heading">{t('footer:supportHeading')}</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <li>
                <Link to="/about" className="fl-footer-link">
                  {t('footer:support.about')}
                </Link>
              </li>
              <li>
                <Link to="/help" className="fl-footer-link">
                  {t('footer:support.help')}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="fl-footer-link">
                  {t('footer:support.privacy')}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="fl-footer-link">
                  {t('footer:support.terms')}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* Timeless Bottom Brand Notice (no hardcoded or displayed copyright year) */}
        <div
          style={{
            borderTop: '1px solid var(--fl-border-hairline)',
            paddingTop: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            fontSize: '0.8125rem',
            color: 'var(--fl-text-muted)',
          }}
        >
          <span>{t('footer:copyright')}</span>
        </div>
      </div>
    </footer>
  );
}
