import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Download, Eye, FolderLock, FolderPlus, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { CustomerWorkspaceShell } from '../../components/shared/WorkspaceShell';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { EDITORIAL_PHOTOS } from '../../assets/images';
import { formatDateTime } from '../../utils/format';
import type { ArchiveAlbum, ScanAsset } from '../../types/domain';

const DEMO_ALBUMS: ArchiveAlbum[] = [
  {
    id: '77777777-7777-4777-8777-777777777701',
    ownerId: '11111111-1111-4111-8111-111111111105',
    title: 'Saigon Morning Light — Portra 400',
    description: 'Nikon FM2n + 50mm f/1.4 AIS',
    isPrivate: true,
    createdAt: '2026-11-26T08:30:00.000Z',
  },
];

const DEMO_SCANS: ScanAsset[] = [
  {
    id: '88888888-8888-4888-8888-888888888801',
    orderId: '44444444-4444-4444-8444-444444444401',
    jobId: '66666666-6666-4666-8666-666666666601',
    customerId: '11111111-1111-4111-8111-111111111105',
    labId: '22222222-2222-4222-8222-222222222201',
    albumId: '77777777-7777-4777-8777-777777777701',
    fileName: 'portra400_frame12_noritsu.jpg',
    mimeType: 'image/jpeg',
    fileSizeBytes: 6_420_000,
    filmStock: 'Kodak Portra 400',
    camera: 'Nikon FM2n',
    lens: 'Nikkor 50mm f/1.4',
    processType: 'C-41',
    scanSpec: 'Noritsu HS-1800 High-Res',
    aiConsent: false,
    createdAt: '2026-11-27T10:15:00.000Z',
  },
];

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function DigitalArchivePage() {
  const { t, i18n } = useTranslation(['archive', 'common']);
  const { user } = useAuth();
  const [albums, setAlbums] = useState<ArchiveAlbum[]>(IS_DEMO_MODE ? DEMO_ALBUMS : []);
  const [scans, setScans] = useState<ScanAsset[]>(IS_DEMO_MODE ? DEMO_SCANS : []);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [stockFilter, setStockFilter] = useState('');
  const [cameraFilter, setCameraFilter] = useState('');
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumDesc, setAlbumDesc] = useState('');
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [viewerScan, setViewerScan] = useState<ScanAsset | null>(null);
  const [signedInfo, setSignedInfo] = useState<Record<string, { url: string; expiresAt: string; provider: string }>>({});

  const loadArchive = useCallback(async () => {
    if (!user || IS_DEMO_MODE) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (stockFilter.trim()) params.set('filmStock', stockFilter.trim());
      if (cameraFilter.trim()) params.set('camera', cameraFilter.trim());
      if (selectedAlbumId) params.set('albumId', selectedAlbumId);
      const [albumList, scanList] = await Promise.all([
        apiRequest<ArchiveAlbum[]>('/media/albums'),
        apiRequest<ScanAsset[]>(`/media/archive${params.toString() ? `?${params.toString()}` : ''}`),
      ]);
      setAlbums(Array.isArray(albumList) ? albumList : []);
      setScans(Array.isArray(scanList) ? scanList : []);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [user, stockFilter, cameraFilter, selectedAlbumId]);

  useEffect(() => {
    loadArchive();
  }, [loadArchive]);

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumTitle.trim() || !user) return;
    if (IS_DEMO_MODE) {
      const created: ArchiveAlbum = {
        id: crypto.randomUUID(),
        ownerId: user.id,
        title: albumTitle.trim(),
        description: albumDesc.trim() || null,
        isPrivate: true,
        createdAt: new Date().toISOString(),
      };
      setAlbums((prev) => [created, ...prev]);
      setAlbumTitle('');
      setAlbumDesc('');
      return;
    }
    await apiRequest<ArchiveAlbum>('/media/albums', {
      method: 'POST',
      body: { title: albumTitle.trim(), description: albumDesc.trim() || undefined },
    });
    setAlbumTitle('');
    setAlbumDesc('');
    await loadArchive();
  };

  const handleDeleteAlbum = async (albumId: string) => {
    if (IS_DEMO_MODE) {
      setAlbums((prev) => prev.filter((a) => a.id !== albumId));
      setScans((prev) => prev.map((s) => (s.albumId === albumId ? { ...s, albumId: null } : s)));
      if (selectedAlbumId === albumId) setSelectedAlbumId('');
      return;
    }
    await apiRequest(`/media/albums/${albumId}`, { method: 'DELETE' });
    if (selectedAlbumId === albumId) setSelectedAlbumId('');
    await loadArchive();
  };

  const handleUpdateScan = async (scanId: string, patch: { albumId?: string | null; aiConsent?: boolean }) => {
    if (IS_DEMO_MODE) {
      setScans((prev) => prev.map((s) => (s.id === scanId ? { ...s, ...patch } : s)));
      if (viewerScan?.id === scanId) setViewerScan((prev) => (prev ? { ...prev, ...patch } : null));
      return;
    }
    const updated = await apiRequest<ScanAsset>(`/media/scans/${scanId}`, { method: 'PATCH', body: patch });
    setScans((prev) => prev.map((s) => (s.id === scanId ? updated : s)));
    if (viewerScan?.id === scanId) setViewerScan(updated);
  };

  const handleDeleteScan = async (scanId: string) => {
    if (IS_DEMO_MODE) {
      setScans((prev) => prev.filter((s) => s.id !== scanId));
      if (viewerScan?.id === scanId) setViewerScan(null);
      return;
    }
    await apiRequest(`/media/scans/${scanId}`, { method: 'DELETE' });
    if (viewerScan?.id === scanId) setViewerScan(null);
    await loadArchive();
  };

  useEffect(() => {
    if (!viewerScan) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewerScan(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewerScan]);

  const handleGetSignedUrl = async (scanId: string) => {
    setStatusMsg(null);
    if (IS_DEMO_MODE) {
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      setSignedInfo((prev) => ({
        ...prev,
        [scanId]: {
          url: `/private-storage/film-scans/${scanId}?demo=true`,
          expiresAt,
          provider: 'local-signed-staging',
        },
      }));
      return;
    }
    try {
      const res = await apiRequest<{ signedUrl: string; expiresAt: string; storageProvider?: string }>(
        `/media/scans/${scanId}/signed-url`,
      );
      setSignedInfo((prev) => ({
        ...prev,
        [scanId]: {
          url: res.signedUrl,
          expiresAt: res.expiresAt,
          provider: res.storageProvider ?? 'private-storage',
        },
      }));
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Error');
    }
  };

  const visibleScans = IS_DEMO_MODE
    ? scans.filter((s) => {
        if (selectedAlbumId && s.albumId !== selectedAlbumId) return false;
        if (stockFilter.trim() && !(s.filmStock ?? '').toLowerCase().includes(stockFilter.toLowerCase())) return false;
        if (cameraFilter.trim() && !(s.camera ?? '').toLowerCase().includes(cameraFilter.toLowerCase())) return false;
        return true;
      })
    : scans;

  return (
    <CustomerWorkspaceShell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div>
          <span className="fl-eyebrow">{t('archive:eyebrow')}</span>
          <h2 style={{ margin: '0.35rem 0 0', fontSize: '1.45rem' }}>{t('archive:title')}</h2>
          <p style={{ margin: '0.35rem 0 0', color: 'var(--fl-text-secondary)', fontSize: '0.9rem' }}>
            {t('archive:subtitle')}
          </p>
        </div>

        <div className="fl-card" style={{ padding: '0.85rem 1rem', display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.8125rem' }}>
          <ShieldCheck size={16} style={{ color: 'var(--fl-brand-primary)', flexShrink: 0 }} />
          <span>{t('archive:privacyNotice')}</span>
        </div>

        {/* Albums Strip + Create Album */}
        <section className="fl-surface-canvas" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong>{t('archive:albumsTitle')}</strong>
            <StatusBadge tone="info">{t('archive:scanCount', { count: visibleScans.length })}</StatusBadge>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="fl-pill-filter"
              aria-pressed={selectedAlbumId === ''}
              onClick={() => setSelectedAlbumId('')}
            >
              {t('archive:allScans')}
            </button>
            {albums.map((album) => (
              <div key={album.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <button
                  type="button"
                  className="fl-pill-filter"
                  aria-pressed={selectedAlbumId === album.id}
                  onClick={() => setSelectedAlbumId(album.id)}
                >
                  <FolderLock size={12} style={{ marginRight: '4px', display: 'inline' }} />
                  {album.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteAlbum(album.id)}
                  aria-label={`${t('archive:deleteAlbum')}: ${album.title}`}
                  style={{ background: 'none', border: 'none', color: 'var(--fl-text-muted)', cursor: 'pointer', padding: '0.2rem' }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateAlbum} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem', alignItems: 'end' }}>
            <input
              className="fl-input"
              placeholder={t('archive:albumTitlePlaceholder')}
              value={albumTitle}
              onChange={(e) => setAlbumTitle(e.target.value)}
              required
            />
            <input
              className="fl-input"
              placeholder={t('archive:albumDescPlaceholder')}
              value={albumDesc}
              onChange={(e) => setAlbumDesc(e.target.value)}
            />
            <button type="submit" className="fl-btn-secondary">
              <FolderPlus size={15} /> {t('archive:createAlbumAction')}
            </button>
          </form>
        </section>

        {/* Scan Filters */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
          <input
            type="search"
            className="fl-input"
            placeholder={t('archive:filterStockPlaceholder')}
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
          />
          <input
            type="search"
            className="fl-input"
            placeholder={t('archive:filterCameraPlaceholder')}
            value={cameraFilter}
            onChange={(e) => setCameraFilter(e.target.value)}
          />
        </div>

        {statusMsg && <div role="alert" style={{ color: 'var(--fl-status-danger)', fontSize: '0.875rem' }}>{statusMsg}</div>}

        {loading ? (
          <div className="fl-card" style={{ padding: '2rem', color: 'var(--fl-text-secondary)' }}>{t('common:loading')}</div>
        ) : visibleScans.length === 0 ? (
          <div className="fl-editorial-banner">
            <p style={{ margin: 0, color: 'var(--fl-text-secondary)', lineHeight: 1.6 }}>
              {t('archive:emptyScans')}
            </p>
            <div style={{ aspectRatio: '3 / 2', width: '100%', overflow: 'hidden', borderRadius: 'var(--fl-radius-md)', border: '1px solid var(--fl-border-hairline)' }}>
              <img
                src={EDITORIAL_PHOTOS.serviceArchiveRolls.src}
                alt={t('archive:emptyIllustrationAlt')}
                width={EDITORIAL_PHOTOS.serviceArchiveRolls.width}
                height={EDITORIAL_PHOTOS.serviceArchiveRolls.height}
                loading="lazy"
                decoding="async"
                className="fl-editorial-img"
              />
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
            {visibleScans.map((scan) => {
              const signed = signedInfo[scan.id];
              return (
                <article key={scan.id} className="fl-surface-canvas" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <strong style={{ fontSize: '0.95rem', wordBreak: 'break-word' }}>{scan.fileName}</strong>
                    <StatusBadge tone={scan.aiConsent ? 'success' : 'neutral'}>
                      {scan.aiConsent ? t('archive:actions.aiConsentOn') : t('archive:actions.aiConsentOff')}
                    </StatusBadge>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem', fontSize: '0.8rem', color: 'var(--fl-text-secondary)' }}>
                    <span>{t('archive:metadata.filmStock')}: <strong>{scan.filmStock || '—'}</strong></span>
                    <span>{t('archive:metadata.camera')}: <strong>{scan.camera || '—'}</strong></span>
                    <span>{t('archive:metadata.processType')}: <strong>{scan.processType || '—'}</strong></span>
                    <span>{t('archive:metadata.fileSize')}: <strong>{formatFileSize(scan.fileSizeBytes)}</strong></span>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--fl-text-muted)', marginBottom: '4px' }}>
                      {t('archive:metadata.album')}
                    </label>
                    <select
                      className="fl-select"
                      value={scan.albumId ?? ''}
                      onChange={(e) => handleUpdateScan(scan.id, { albumId: e.target.value || null })}
                    >
                      <option value="">{t('archive:metadata.unassigned')}</option>
                      {albums.map((a) => (
                        <option key={a.id} value={a.id}>{a.title}</option>
                      ))}
                    </select>
                  </div>

                  {signed && (
                    <div className="fl-card" style={{ padding: '0.6rem 0.75rem', fontSize: '0.75rem', wordBreak: 'break-all' }}>
                      <div style={{ color: 'var(--fl-status-success)', fontWeight: 600 }}>
                        {t('archive:actions.signedReady', { time: formatDateTime(signed.expiresAt, i18n.language) })}
                      </div>
                      <a href={signed.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--fl-brand-primary)', textDecoration: 'underline' }}>
                        {signed.url.slice(0, 72)}...
                      </a>
                    </div>
                  )}

                  <div style={{ marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--fl-border-hairline)', display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem' }} onClick={() => setViewerScan(scan)}>
                      <Eye size={13} /> {t('archive:actions.view')}
                    </button>
                    <button type="button" className="fl-btn-primary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem' }} onClick={() => handleGetSignedUrl(scan.id)}>
                      <Download size={13} /> {t('archive:actions.signedDownload')}
                    </button>
                    <button
                      type="button"
                      className="fl-btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem' }}
                      onClick={() => handleUpdateScan(scan.id, { aiConsent: !scan.aiConsent })}
                    >
                      {t('archive:actions.toggleConsent')}
                    </button>
                    <Link
                      to={`/ai?tab=scanQuality&assetId=${encodeURIComponent(scan.id)}&consent=${scan.aiConsent ? 'true' : 'false'}`}
                      className="fl-btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem' }}
                    >
                      <Sparkles size={13} /> {t('archive:actions.analyzeQuality')}
                    </Link>
                    <button
                      type="button"
                      className="fl-btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem', color: 'var(--fl-status-danger)' }}
                      onClick={() => handleDeleteScan(scan.id)}
                    >
                      <Trash2 size={13} /> {t('common:delete')}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Scan Detail Modal */}
        {viewerScan && (() => {
          const viewerIdx = visibleScans.findIndex((s) => s.id === viewerScan.id);
          const hasMultipleScans = visibleScans.length > 1 && viewerIdx >= 0;
          const stepViewerScan = (delta: number) => {
            if (!hasMultipleScans) return;
            const nextIdx = (viewerIdx + delta + visibleScans.length) % visibleScans.length;
            setViewerScan(visibleScans[nextIdx]);
          };
          return (
            <div
              className="fl-modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={t('archive:viewerTitle')}
              onClick={(e) => {
                if (e.target === e.currentTarget) setViewerScan(null);
              }}
            >
              <div className="fl-modal-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <h3 style={{ margin: 0 }}>{t('archive:viewerTitle')}</h3>
                    {hasMultipleScans && (
                      <StatusBadge tone="neutral">
                        {viewerIdx + 1} / {visibleScans.length}
                      </StatusBadge>
                    )}
                  </div>
                  <button type="button" className="fl-btn-secondary" style={{ padding: '0.3rem' }} onClick={() => setViewerScan(null)} aria-label={t('common:close')}>
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <div className="fl-card" style={{ padding: '1rem', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <strong>{viewerScan.fileName}</strong>
                  <span>{t('archive:metadata.filmStock')}: {viewerScan.filmStock || '—'}</span>
                  <span>{t('archive:metadata.camera')}: {viewerScan.camera || '—'} • {t('archive:metadata.lens')}: {viewerScan.lens || '—'}</span>
                  <span>{t('archive:metadata.scanSpec')}: {viewerScan.scanSpec || viewerScan.mimeType} ({formatFileSize(viewerScan.fileSizeBytes)})</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--fl-text-muted)' }}>
                    {t('archive:viewerPrivateNote', { provider: signedInfo[viewerScan.id]?.provider ?? 'private-bucket' })}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                  {hasMultipleScans ? (
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        type="button"
                        className="fl-btn-secondary"
                        style={{ padding: '0.35rem 0.7rem' }}
                        onClick={() => stepViewerScan(-1)}
                        aria-label={t('archive:actions.prevScan')}
                      >
                        <ChevronLeft size={15} aria-hidden="true" /> {t('archive:actions.prevScan')}
                      </button>
                      <button
                        type="button"
                        className="fl-btn-secondary"
                        style={{ padding: '0.35rem 0.7rem' }}
                        onClick={() => stepViewerScan(1)}
                        aria-label={t('archive:actions.nextScan')}
                      >
                        {t('archive:actions.nextScan')} <ChevronRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <span />
                  )}
                  <div style={{ display: 'flex', gap: '0.6rem' }}>
                    <button type="button" className="fl-btn-primary" onClick={() => handleGetSignedUrl(viewerScan.id)}>
                      <Download size={15} aria-hidden="true" /> {t('archive:actions.signedDownload')}
                    </button>
                    <button type="button" className="fl-btn-secondary" onClick={() => setViewerScan(null)}>
                      {t('common:close')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </CustomerWorkspaceShell>
  );
}

export default DigitalArchivePage;
