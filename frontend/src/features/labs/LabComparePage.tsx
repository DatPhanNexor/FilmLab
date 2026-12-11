import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { formatCurrencyVnd } from '../../utils/format';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import type { FilmLab } from '../../types/domain';

function minServicePrice(lab: FilmLab): number | null {
  const prices = lab.services.map((s) => s.priceVnd).filter((p) => p > 0);
  return prices.length > 0 ? Math.min(...prices) : null;
}

/**
 * Returns ids of the objectively best value(s) for a metric among the compared labs.
 * Returns an empty set when every lab ties (nothing to highlight) or no data exists.
 */
function bestIds(
  labs: FilmLab[],
  pick: (lab: FilmLab) => number | null,
  prefer: 'min' | 'max',
): Set<string> {
  const scored = labs
    .map((lab) => ({ id: lab.id, value: pick(lab) }))
    .filter((entry): entry is { id: string; value: number } => entry.value !== null);
  if (scored.length < 2) return new Set();
  const values = scored.map((s) => s.value);
  const target = prefer === 'min' ? Math.min(...values) : Math.max(...values);
  if (values.every((v) => v === target)) return new Set();
  return new Set(scored.filter((s) => s.value === target).map((s) => s.id));
}

interface CompareRow {
  key: string;
  label: string;
  render: (lab: FilmLab) => string;
  best?: Set<string>;
}

export function LabComparePage() {
  const { t, i18n } = useTranslation(['labs', 'common', 'navigation']);
  const { labs, compareIds } = usePlatformStore();
  const selected = labs.filter((l) => l.status === 'APPROVED' && compareIds.includes(l.id));

  const rows: CompareRow[] = [
    {
      key: 'rating',
      label: t('labs:rating'),
      render: (l) => `★ ${l.ratingAvg.toFixed(2)} (${l.reviewCount})`,
      best: bestIds(selected, (l) => l.ratingAvg, 'max'),
    },
    {
      key: 'turnaround',
      label: t('labs:turnaround'),
      render: (l) => `${l.avgTurnaroundHours} ${t('common:hours')}`,
      best: bestIds(selected, (l) => l.avgTurnaroundHours, 'min'),
    },
    {
      key: 'format',
      label: t('labs:filmFormat'),
      render: (l) => l.supportedFormats.join(', '),
    },
    {
      key: 'process',
      label: t('labs:processType'),
      render: (l) => l.supportedProcesses.join(', '),
    },
    {
      key: 'price',
      label: t('labs:price'),
      render: (l) => {
        const min = minServicePrice(l);
        return min !== null ? formatCurrencyVnd(min, i18n.language) : '—';
      },
      best: bestIds(selected, minServicePrice, 'min'),
    },
    {
      key: 'pickup',
      label: t('labs:pickupSupported'),
      render: (l) => (l.supportsPickup ? t('labs:pickupYes') : t('labs:pickupNo')),
    },
  ];

  const hasAnyBest = rows.some((row) => row.best && row.best.size > 0);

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
        <>
          <SpatialCard variant="canvas" style={{ overflowX: 'auto' }}>
            <table className="fl-compare-table">
              <thead>
                <tr>
                  <th scope="col">{t('common:tables.spec')}</th>
                  {selected.map((lab) => (
                    <th key={lab.id} scope="col">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <span style={{ fontSize: '1rem' }}>{lab.name}</span>
                        <span style={{ fontWeight: 400, fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                          {lab.city}
                        </span>
                        <span>
                          <StatusBadge tone={lab.directoryType === 'DIRECTORY_ONLY' ? 'warning' : 'info'}>
                            {lab.directoryType === 'DIRECTORY_ONLY'
                              ? t('labs:map.directoryOnlyBadge')
                              : t('labs:map.partnerBadge')}
                          </StatusBadge>
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">{row.label}</th>
                    {selected.map((lab) => {
                      const isBest = Boolean(row.best?.has(lab.id));
                      return (
                        <td key={lab.id} data-best={isBest ? 'true' : 'false'}>
                          <span style={{ fontWeight: row.key === 'price' ? 700 : undefined }}>{row.render(lab)}</span>
                          {isBest && <span className="fl-compare-best">★ {t('labs:compareBest')}</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr>
                  <th scope="row" aria-label={t('labs:bookNow')} />
                  {selected.map((lab) => (
                    <td key={lab.id}>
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
          </SpatialCard>
          {hasAnyBest && <p className="fl-compare-note">{t('labs:compareBestNote')}</p>}
        </>
      )}
    </div>
  );
}
