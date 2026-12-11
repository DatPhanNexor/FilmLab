import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { StatusBadge } from '../shared/StatusBadge';
import { formatDateTime } from '../../utils/format';
import type { ScanAsset } from '../../types/domain';

export interface SignedUrlRecord {
  url: string;
  expiresAt: string;
  provider: string;
}

export interface LightTableViewerProps {
  scan: ScanAsset;
  scans: readonly ScanAsset[];
  signed?: SignedUrlRecord;
  onSelectScan: (scan: ScanAsset) => void;
  onRequestSignedUrl: (scanId: string) => void;
  onClose: () => void;
}

const ZOOM_STEPS = [1, 2, 3] as const;

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function isRenderableSignedImage(signed?: SignedUrlRecord): boolean {
  if (!signed?.url) return false;
  if (signed.url.includes('?demo=true') || signed.url.startsWith('/private-storage/')) return false;
  return true;
}

/**
 * Illuminated Light Table & Optical Loupe Inspection Dialog for Digital Film Archive.
 * Uses GPU CSS transforms (`scale` / `translate3d`) instead of an extra WebGL canvas,
 * keeps original customer scans completely unaltered, and never fabricates CV metrics.
 */
export function LightTableViewer({
  scan,
  scans,
  signed,
  onSelectScan,
  onRequestSignedUrl,
  onClose,
}: LightTableViewerProps) {
  const { t, i18n } = useTranslation(['archive', 'common']);
  const [zoomIdx, setZoomIdx] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [imgFailed, setImgFailed] = useState(false);

  const zoom = ZOOM_STEPS[zoomIdx];
  const viewerIdx = scans.findIndex((s) => s.id === scan.id);
  const hasMultipleScans = scans.length > 1 && viewerIdx >= 0;
  const canRenderOriginal = isRenderableSignedImage(signed) && !imgFailed;

  const stepScan = (delta: number) => {
    if (!hasMultipleScans) return;
    const nextIdx = (viewerIdx + delta + scans.length) % scans.length;
    setZoomIdx(0);
    setPan({ x: 0, y: 0 });
    setImgFailed(false);
    onSelectScan(scans[nextIdx]);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && hasMultipleScans) {
        e.preventDefault();
        const nextIdx = (viewerIdx - 1 + scans.length) % scans.length;
        setZoomIdx(0);
        setPan({ x: 0, y: 0 });
        setImgFailed(false);
        onSelectScan(scans[nextIdx]);
      } else if (e.key === 'ArrowRight' && hasMultipleScans) {
        e.preventDefault();
        const nextIdx = (viewerIdx + 1) % scans.length;
        setZoomIdx(0);
        setPan({ x: 0, y: 0 });
        setImgFailed(false);
        onSelectScan(scans[nextIdx]);
      } else if (e.key === '+' || e.key === '=') {
        setZoomIdx((prev) => Math.min(ZOOM_STEPS.length - 1, prev + 1));
      } else if (e.key === '-') {
        setZoomIdx((prev) => {
          const next = Math.max(0, prev - 1);
          if (next === 0) setPan({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        setZoomIdx(0);
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasMultipleScans, onClose, onSelectScan, scans, viewerIdx]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const maxShift = (zoom - 1) * 28;
    setPan({ x: -nx * maxShift, y: -ny * maxShift });
  };

  const resetZoom = () => {
    setZoomIdx(0);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div
      className="fl-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('archive:viewerTitle')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fl-modal-panel fl-lighttable-modal">
        {/* Header Bar */}
        <div className="fl-lighttable-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: '1.125rem' }}>{t('archive:viewerTitle')}</h3>
            {hasMultipleScans && (
              <StatusBadge tone="neutral">
                {viewerIdx + 1} / {scans.length}
              </StatusBadge>
            )}
            <StatusBadge tone={scan.aiConsent ? 'success' : 'neutral'}>
              {scan.aiConsent ? t('archive:actions.aiConsentOn') : t('archive:actions.aiConsentOff')}
            </StatusBadge>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <div className="fl-loupe-toolbar" role="group" aria-label={t('archive:lightTable.surfaceLabel')}>
              <button
                type="button"
                className="fl-btn-secondary"
                style={{ padding: '0.28rem 0.5rem' }}
                onClick={() => {
                  const next = Math.max(0, zoomIdx - 1);
                  setZoomIdx(next);
                  if (next === 0) setPan({ x: 0, y: 0 });
                }}
                disabled={zoomIdx === 0}
                aria-label={t('archive:lightTable.zoomOut')}
                title={t('archive:lightTable.zoomOut')}
              >
                <ZoomOut size={14} aria-hidden="true" />
              </button>
              <span className="fl-loupe-readout" aria-live="polite">
                {t('archive:lightTable.zoomLevel', { zoom })}
              </span>
              <button
                type="button"
                className="fl-btn-secondary"
                style={{ padding: '0.28rem 0.5rem' }}
                onClick={() => setZoomIdx((prev) => Math.min(ZOOM_STEPS.length - 1, prev + 1))}
                disabled={zoomIdx === ZOOM_STEPS.length - 1}
                aria-label={t('archive:lightTable.zoomIn')}
                title={t('archive:lightTable.zoomIn')}
              >
                <ZoomIn size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="fl-btn-secondary"
                style={{ padding: '0.28rem 0.5rem' }}
                onClick={resetZoom}
                disabled={zoomIdx === 0}
                aria-label={t('archive:lightTable.zoomReset')}
                title={t('archive:lightTable.zoomReset')}
              >
                <RotateCcw size={13} aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              className="fl-btn-secondary"
              style={{ padding: '0.35rem' }}
              onClick={onClose}
              aria-label={t('common:close')}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Light Table Split Stage + Metadata Inspector */}
        <div className="fl-lighttable-body">
          <div className="fl-lighttable-stage-col">
            <div
              className="fl-lighttable-platen"
              data-zoomed={zoom > 1 ? 'true' : 'false'}
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setPan({ x: 0, y: 0 })}
              onClick={() => setZoomIdx((prev) => (prev + 1) % ZOOM_STEPS.length)}
            >
              <div className="fl-lighttable-ruler" aria-hidden="true">
                <span>mm 0</span>
                <span>12</span>
                <span>24</span>
                <span>36</span>
              </div>

              <div
                className="fl-lighttable-filmholder"
                style={{
                  transform: `translate3d(${pan.x}%, ${pan.y}%, 0) scale(${zoom})`,
                }}
              >
                <div className="fl-lighttable-edge-marks" aria-hidden="true">
                  <span>{String((viewerIdx >= 0 ? viewerIdx : 0) + 1).padStart(2, '0')}A</span>
                  <span>{scan.filmStock || 'ANALOG'}</span>
                  <span>{scan.processType || 'C-41'}</span>
                </div>

                {canRenderOriginal && signed ? (
                  <img
                    src={signed.url}
                    alt={scan.fileName}
                    onError={() => setImgFailed(true)}
                    className="fl-lighttable-scan-img"
                  />
                ) : (
                  <div className="fl-lighttable-private-frame">
                    <Lock size={24} style={{ color: 'var(--fl-brand-primary)' }} aria-hidden="true" />
                    <strong style={{ fontSize: '0.9375rem' }}>{scan.fileName}</strong>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--fl-text-secondary)', maxWidth: '340px' }}>
                      {t('archive:lightTable.privateLockedTitle')}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)', maxWidth: '360px' }}>
                      {t('archive:lightTable.privateLockedHint')}
                    </span>
                  </div>
                )}

                <div className="fl-lighttable-edge-marks fl-lighttable-edge-marks--bottom" aria-hidden="true">
                  <span>FILMLAB ARCHIVE</span>
                  <span>{scan.scanSpec || scan.mimeType}</span>
                </div>
              </div>
            </div>

            {/* Contact sheet strip when navigating scans */}
            {scans.length > 0 && (
              <div
                className="fl-lighttable-strip"
                role="group"
                aria-label={t('archive:lightTable.frameStripLabel')}
              >
                {scans.map((item, idx) => {
                  const active = item.id === scan.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="fl-lighttable-strip-item"
                      data-active={active ? 'true' : 'false'}
                      aria-current={active ? 'true' : undefined}
                      onClick={() => {
                        setZoomIdx(0);
                        setPan({ x: 0, y: 0 });
                        setImgFailed(false);
                        onSelectScan(item);
                      }}
                    >
                      <span className="fl-filmstrip-index">{String(idx + 1).padStart(2, '0')}A</span>
                      <span className="fl-lighttable-strip-name">{item.fileName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="fl-lighttable-inspector">
            <div className="fl-card" style={{ padding: '1rem', fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <strong style={{ wordBreak: 'break-word', fontSize: '0.95rem' }}>{scan.fileName}</strong>
              <dl className="fl-exif-list">
                <div>
                  <dt>{t('archive:metadata.filmStock')}</dt>
                  <dd>{scan.filmStock || '—'}</dd>
                </div>
                <div>
                  <dt>{t('archive:metadata.camera')}</dt>
                  <dd>{scan.camera || '—'}</dd>
                </div>
                <div>
                  <dt>{t('archive:metadata.lens')}</dt>
                  <dd>{scan.lens || '—'}</dd>
                </div>
                <div>
                  <dt>{t('archive:metadata.processType')}</dt>
                  <dd>{scan.processType || '—'}</dd>
                </div>
                <div>
                  <dt>{t('archive:metadata.scanSpec')}</dt>
                  <dd>{`${scan.scanSpec || scan.mimeType} (${formatBytes(scan.fileSizeBytes)})`}</dd>
                </div>
                {scan.shootingDate && (
                  <div>
                    <dt>{t('archive:lightTable.shootingDate')}</dt>
                    <dd>{formatDateTime(scan.shootingDate, i18n.language)}</dd>
                  </div>
                )}
                <div>
                  <dt>{t('archive:lightTable.capturedAt')}</dt>
                  <dd>{formatDateTime(scan.createdAt, i18n.language)}</dd>
                </div>
              </dl>
              <p style={{ margin: '0.35rem 0 0', fontSize: '0.75rem', color: 'var(--fl-text-muted)', lineHeight: 1.45 }}>
                {t('archive:lightTable.cvNotRequested')}
              </p>
            </div>

            <div className="fl-card" style={{ padding: '0.85rem 1rem', fontSize: '0.78rem', color: 'var(--fl-text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span>{t('archive:viewerPrivateNote', { provider: signed?.provider ?? 'private-bucket' })}</span>
              {signed && (
                <div style={{ wordBreak: 'break-all' }}>
                  <div style={{ color: 'var(--fl-status-success)', fontWeight: 600 }}>
                    {t('archive:actions.signedReady', { time: formatDateTime(signed.expiresAt, i18n.language) })}
                  </div>
                  <a
                    href={signed.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--fl-brand-primary)', textDecoration: 'underline' }}
                  >
                    {signed.url}
                  </a>
                </div>
              )}
            </div>

            <div className="fl-lighttable-actions">
              {hasMultipleScans && (
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="fl-btn-secondary"
                    style={{ padding: '0.35rem 0.7rem' }}
                    onClick={() => stepScan(-1)}
                    aria-label={t('archive:actions.prevScan')}
                  >
                    <ChevronLeft size={15} aria-hidden="true" /> {t('archive:actions.prevScan')}
                  </button>
                  <button
                    type="button"
                    className="fl-btn-secondary"
                    style={{ padding: '0.35rem 0.7rem' }}
                    onClick={() => stepScan(1)}
                    aria-label={t('archive:actions.nextScan')}
                  >
                    {t('archive:actions.nextScan')} <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </div>
              )}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="fl-btn-primary"
                  onClick={() => onRequestSignedUrl(scan.id)}
                >
                  <Download size={15} aria-hidden="true" /> {t('archive:actions.signedDownload')}
                </button>
                <button type="button" className="fl-btn-secondary" onClick={onClose}>
                  {t('common:close')}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
