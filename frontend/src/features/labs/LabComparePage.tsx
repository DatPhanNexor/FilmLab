import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { formatCurrencyVnd } from '../../utils/format';

export function LabComparePage() {
  const { t, i18n } = useTranslation(['labs', 'common', 'navigation']);
  const { labs, compareIds } = usePlatformStore();
  const selected = labs.filter((l) => l.status === 'APPROVED' && compareIds.includes(l.id));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="fl-eyebrow">{t('labs:eyebrow')}</span>
        <h1 style={{ margin: '0.45rem 0 0', fontSize: '1.75rem' }}>{t('labs:compareTitle')}</h1>
      </div>

      <nav aria-label={t('navigation:labsSubNav')} className="fl-subnav-tabs" data-nav-scope="labs-subnav">
        <Link to="/labs" className="fl-subnav-tab">
          {t('labs:tabs.directory')}
        </Link>
        <Link to="/labs/compare" aria-current="page" className="fl-subnav-tab fl-subnav-tab--active">
          {t('labs:tabs.compare')} ({compareIds.length})
        </Link>
      </nav>

      {selected.length < 2 ? (
        <div className="fl-card" style={{ padding: '2rem', color: 'var(--fl-text-secondary)' }}>
          {t('labs:compareEmpty')}
        </div>
      ) : (
        <div className="fl-surface-canvas" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--fl-border-hairline)', backgroundColor: 'var(--fl-bg-porcelain)' }}>
                <th style={{ textAlign: 'left', padding: '0.85rem 1rem' }}>{t('common:tables.spec')}</th>
                {selected.map((lab) => (
                  <th key={lab.id} style={{ textAlign: 'left', padding: '0.85rem 1rem' }}>
                    {lab.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                { label: t('labs:rating'), render: (l: typeof selected[number]) => `★ ${l.ratingAvg.toFixed(2)} (${l.reviewCount})` },
                { label: t('labs:turnaround'), render: (l: typeof selected[number]) => `${l.avgTurnaroundHours} ${t('common:hours')}` },
                { label: t('labs:filmFormat'), render: (l: typeof selected[number]) => l.supportedFormats.join(', ') },
                { label: t('labs:processType'), render: (l: typeof selected[number]) => l.supportedProcesses.join(', ') },
                {
                  label: t('labs:price'),
                  render: (l: typeof selected[number]) => {
                    const prices = l.services.map((s) => s.priceVnd);
                    return prices.length > 0 ? formatCurrencyVnd(Math.min(...prices), i18n.language) : '—';
                  },
                },
                {
                  label: t('labs:pickupSupported'),
                  render: (l: typeof selected[number]) => (l.supportsPickup ? t('labs:pickupYes') : t('labs:pickupNo')),
                },
              ].map((row) => (
                <tr key={row.label} style={{ borderBottom: '1px solid var(--fl-border-hairline)' }}>
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: 'var(--fl-text-secondary)' }}>
                    {row.label}
                  </td>
                  {selected.map((lab) => (
                    <td key={lab.id} style={{ padding: '0.85rem 1rem' }}>{row.render(lab)}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <td style={{ padding: '0.85rem 1rem' }} />
                {selected.map((lab) => (
                  <td key={lab.id} style={{ padding: '0.85rem 1rem' }}>
                    {lab.directoryType !== 'DIRECTORY_ONLY' ? (
                      <Link to={`/customer/orders/new?labId=${lab.id}`} className="fl-btn-primary">
                        {t('labs:bookNow')}
                      </Link>
                    ) : (
                      <span style={{ fontSize: '0.8125rem', color: 'var(--fl-text-muted)' }}>
                        {t('labs:map.directoryOnlyBadge')}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
