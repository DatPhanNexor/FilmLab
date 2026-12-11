import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Flag, Plus, Search, ShoppingBag, Star, X } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { SpatialCard } from '../../components/spatial/SpatialCard';
import { CinematicImage } from '../../components/spatial/CinematicImage';
import { EquipmentVisual } from '../../components/spatial/EquipmentVisual';
import { EDITORIAL_PHOTOS } from '../../assets/images';
import { formatCurrencyVnd, formatDateTime } from '../../utils/format';
import type { MarketplaceListing, MarketplaceTransaction } from '../../types/domain';

const CATEGORIES = ['ALL', 'CAMERA', 'LENS', 'FILM_ROLL', 'DARKROOM', 'ACCESSORY'] as const;

const DEMO_LISTINGS: MarketplaceListing[] = [
  {
    id: 'aaaa1111-1111-4111-8111-111111111101',
    sellerId: '11111111-1111-4111-8111-111111111102',
    title: 'Nikon FM2n Chrome Body + Nikkor 50mm f/1.4 AIS [Demo]',
    category: 'CAMERA',
    listingType: 'SALE',
    priceVnd: 8500000,
    condition: 'MINT',
    description: 'Accurate light meter, clean viewfinder, fresh light seals.',
    status: 'ACTIVE',
    reportCount: 0,
    createdAt: '2026-11-27T08:00:00.000Z',
  },
  {
    id: 'aaaa1111-1111-4111-8111-111111111102',
    sellerId: '11111111-1111-4111-8111-111111111106',
    title: 'Paterson Super System 4 Developing Tank (2 Reels) [Demo]',
    category: 'DARKROOM',
    listingType: 'EXCHANGE',
    priceVnd: 950000,
    condition: 'GOOD',
    description: 'Includes two adjustable 35mm/120 reels. Open to exchanging for 120 B&W film rolls.',
    status: 'ACTIVE',
    reportCount: 0,
    createdAt: '2026-11-27T09:30:00.000Z',
  },
];

export function MarketplacePage() {
  const { t, i18n } = useTranslation(['marketplace', 'common', 'navigation']);
  const { user } = useAuth();

  const [tab, setTab] = useState<'browse' | 'myTransactions' | 'create'>('browse');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('ALL');
  const [search, setSearch] = useState('');
  const [listings, setListings] = useState<MarketplaceListing[]>(IS_DEMO_MODE ? DEMO_LISTINGS : []);
  const [transactions, setTransactions] = useState<MarketplaceTransaction[]>([]);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Create form state
  const [title, setTitle] = useState('');
  const [formCat, setFormCat] = useState('CAMERA');
  const [listingType, setListingType] = useState('SALE');
  const [priceVnd, setPriceVnd] = useState(1500000);
  const [condition, setCondition] = useState('GOOD');
  const [description, setDescription] = useState('');

  // Offer modal state
  const [offerListing, setOfferListing] = useState<MarketplaceListing | null>(null);
  const [offerType, setOfferType] = useState<'PURCHASE' | 'EXCHANGE'>('PURCHASE');
  const [offerPriceVnd, setOfferPriceVnd] = useState(0);
  const [offerNote, setOfferNote] = useState('');
  const [ratingTx, setRatingTx] = useState<MarketplaceTransaction | null>(null);
  const [sellerRating, setSellerRating] = useState(5);
  const [sellerComment, setSellerComment] = useState('');

  const loadListings = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams();
      if (category !== 'ALL') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());
      const data = await apiRequest<MarketplaceListing[]>(
        `/marketplace/listings${params.toString() ? `?${params.toString()}` : ''}`,
      );
      setListings(Array.isArray(data) ? data : []);
    } catch {
      setListings([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  const loadTransactions = useCallback(async () => {
    if (!user || IS_DEMO_MODE) return;
    const data = await apiRequest<MarketplaceTransaction[]>('/marketplace/transactions/my').catch(() => []);
    setTransactions(Array.isArray(data) ? data : []);
  }, [user]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  useEffect(() => {
    if (tab === 'myTransactions' && user) loadTransactions();
  }, [tab, user, loadTransactions]);

  useEffect(() => {
    if (!offerListing && !ratingTx) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOfferListing(null);
        setRatingTx(null);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [offerListing, ratingTx]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setNotice(null);
    if (IS_DEMO_MODE) {
      const created: MarketplaceListing = {
        id: crypto.randomUUID(),
        sellerId: user.id,
        title: title.trim(),
        category: formCat,
        listingType,
        priceVnd: Number(priceVnd) || 0,
        condition,
        description: description.trim() || null,
        status: 'ACTIVE',
        reportCount: 0,
        createdAt: new Date().toISOString(),
      };
      setListings((prev) => [created, ...prev]);
      setTitle('');
      setDescription('');
      setNotice(t('marketplace:createForm.created'));
      setTab('browse');
      return;
    }
    try {
      await apiRequest('/marketplace/listings', {
        method: 'POST',
        body: {
          title: title.trim(),
          category: formCat,
          listingType,
          priceVnd: Number(priceVnd) || 0,
          condition,
          description: description.trim() || undefined,
        },
      });
      setTitle('');
      setDescription('');
      setNotice(t('marketplace:createForm.created'));
      setTab('browse');
      await loadListings();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerListing || !user) return;
    if (IS_DEMO_MODE) {
      setTransactions((prev) => [
        {
          id: crypto.randomUUID(),
          listingId: offerListing.id,
          buyerId: user.id,
          sellerId: offerListing.sellerId,
          offerType,
          offerPriceVnd: Number(offerPriceVnd) || 0,
          note: offerNote.trim() || null,
          status: 'PENDING_SANDBOX',
          isSandbox: true,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setOfferListing(null);
      setOfferNote('');
      setNotice(t('marketplace:actions.offerSubmitted'));
      return;
    }
    try {
      await apiRequest(`/marketplace/listings/${offerListing.id}/transactions`, {
        method: 'POST',
        body: { offerType, offerPriceVnd: Number(offerPriceVnd) || 0, note: offerNote.trim() || undefined },
      });
      setOfferListing(null);
      setOfferNote('');
      setNotice(t('marketplace:actions.offerSubmitted'));
      await loadTransactions();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleMarkSold = async (id: string) => {
    if (IS_DEMO_MODE) {
      setListings((prev) => prev.map((l) => (l.id === id ? { ...l, status: 'SOLD' } : l)));
      return;
    }
    await apiRequest(`/marketplace/listings/${id}`, { method: 'PATCH', body: { status: 'SOLD' } });
    await loadListings();
  };

  const handleReport = async (id: string) => {
    if (!user) return;
    if (!IS_DEMO_MODE) {
      await apiRequest(`/marketplace/listings/${id}/report`, { method: 'POST', body: {} });
    }
    setNotice(t('marketplace:actions.reported'));
  };

  const handleTransactionStatus = async (txId: string, status: 'ACCEPTED' | 'DECLINED' | 'CANCELLED') => {
    if (!user) return;
    setNotice(null);
    if (IS_DEMO_MODE) {
      setTransactions((prev) => prev.map((tx) => (tx.id === txId ? { ...tx, status } : tx)));
      if (status === 'ACCEPTED') {
        const target = transactions.find((tx) => tx.id === txId);
        if (target) {
          setListings((prev) => prev.map((l) => (l.id === target.listingId ? { ...l, status: 'SOLD' } : l)));
        }
      }
      setNotice(t('marketplace:actions.offerUpdated'));
      return;
    }
    try {
      await apiRequest(`/marketplace/transactions/${txId}/status`, { method: 'PATCH', body: { status } });
      setNotice(t('marketplace:actions.offerUpdated'));
      await Promise.all([loadTransactions(), loadListings()]);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingTx || !user) return;
    setNotice(null);
    if (!IS_DEMO_MODE) {
      try {
        await apiRequest('/reviews', {
          method: 'POST',
          body: {
            targetType: 'SELLER',
            targetId: ratingTx.sellerId,
            rating: sellerRating,
            comment: sellerComment.trim() || undefined,
          },
        });
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Error');
        return;
      }
    }
    setRatingTx(null);
    setSellerComment('');
    setNotice(t('marketplace:actions.sellerRated'));
  };

  const visibleListings = IS_DEMO_MODE
    ? listings.filter((l) => {
        if (l.status !== 'ACTIVE') return false;
        if (category !== 'ALL' && l.category !== category) return false;
        if (search.trim() && !l.title.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      })
    : listings;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <SpatialCard as="section" variant="glass" className="fl-mkt-hero">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span className="fl-eyebrow">{t('marketplace:eyebrow')}</span>
            <StatusBadge tone="warning">{t('common:sandboxBadge')}</StatusBadge>
          </div>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 2.6vw, 1.95rem)' }}>{t('marketplace:title')}</h1>
          <p style={{ margin: 0, color: 'var(--fl-text-secondary)', maxWidth: '640px', lineHeight: 1.55 }}>
            {t('marketplace:subtitle')}
          </p>
          <span style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
            {t('marketplace:editorialCaption')}
          </span>
        </div>
        <div className="fl-mkt-hero-media">
          <CinematicImage
            src={EDITORIAL_PHOTOS.marketplaceCameras.src}
            alt={t('marketplace:editorialPhotoAlt')}
            width={EDITORIAL_PHOTOS.marketplaceCameras.width}
            height={EDITORIAL_PHOTOS.marketplaceCameras.height}
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 860px) 100vw, 420px"
          />
        </div>
      </SpatialCard>

      <div className="fl-mkt-sandbox-pill">
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--fl-brand-primary)' }} />
        <span>{t('marketplace:sandboxNotice')}</span>
      </div>

      {/* Tabs */}
      <div className="fl-subnav-tabs" role="tablist">
        {(['browse', 'myTransactions', 'create'] as const).map((tabId) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={tab === tabId}
            className={tab === tabId ? 'fl-subnav-tab fl-subnav-tab--active' : 'fl-subnav-tab'}
            onClick={() => setTab(tabId)}
          >
            {tabId === 'create' && <Plus size={14} />}
            {t(`marketplace:tabs.${tabId}`)}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" className="fl-card" style={{ padding: '0.75rem 1rem', color: 'var(--fl-brand-primary)', fontWeight: 600, fontSize: '0.875rem' }}>
          {notice}
        </div>
      )}

      {tab === 'browse' && (
        <>
          <SpatialCard variant="glass" className="fl-mkt-toolbar">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="fl-pill-filter"
                  aria-pressed={category === cat}
                  onClick={() => setCategory(cat)}
                >
                  {t(`marketplace:categories.${cat}`)}
                </button>
              ))}
            </div>
            <div style={{ position: 'relative', minWidth: '220px', flex: '1 1 280px', maxWidth: '340px' }}>
              <Search size={15} aria-hidden="true" style={{ position: 'absolute', left: '10px', top: '12px', color: 'var(--fl-text-muted)' }} />
              <input
                id="mkt-search"
                name="search"
                type="search"
                className="fl-input"
                style={{ paddingLeft: '2rem' }}
                aria-label={t('marketplace:searchPlaceholder')}
                placeholder={t('marketplace:searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </SpatialCard>

          {loading ? (
            <div className="fl-mkt-grid" aria-busy="true" aria-label={t('common:loading')}>
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <SpatialCard key={idx} variant="canvas" className="fl-mkt-skeleton-card">
                  <div className="fl-skeleton" style={{ height: '108px', width: '100%' }} />
                  <div className="fl-skeleton" style={{ height: '20px', width: '78%' }} />
                  <div className="fl-skeleton" style={{ height: '14px', width: '92%' }} />
                  <div className="fl-skeleton" style={{ height: '24px', width: '44%', marginTop: 'auto' }} />
                </SpatialCard>
              ))}
            </div>
          ) : loadError ? (
            <SpatialCard variant="porcelain" className="fl-mkt-panel" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <span style={{ color: 'var(--fl-status-danger)' }}>{t('marketplace:loadError')}</span>
              <button type="button" className="fl-btn-secondary" onClick={loadListings}>
                {t('common:refresh')}
              </button>
            </SpatialCard>
          ) : visibleListings.length === 0 ? (
            <SpatialCard variant="porcelain" className="fl-mkt-panel" style={{ color: 'var(--fl-text-secondary)' }}>
              {t('marketplace:empty')}
            </SpatialCard>
          ) : (
            <div className="fl-mkt-grid">
              {visibleListings.map((item) => {
                const isMine = user && item.sellerId === user.id;
                const categoryLabel = t(`marketplace:categories.${item.category}`, { defaultValue: item.category });
                const typeLabel = t(`marketplace:listingTypes.${item.listingType}`, { defaultValue: item.listingType });
                const conditionLabel = t(`marketplace:conditions.${item.condition}`, { defaultValue: item.condition });
                return (
                  <SpatialCard as="article" key={item.id} variant="canvas" interactive className="fl-mkt-card">
                    <EquipmentVisual
                      category={item.category}
                      title={item.title}
                      categoryLabel={categoryLabel}
                      typeLabel={typeLabel}
                      conditionLabel={conditionLabel}
                      referenceLabel={t('marketplace:createForm.condition')}
                    />
                    <div className="fl-mkt-card-body">
                      {item.status !== 'ACTIVE' && (
                        <div>
                          <StatusBadge tone="neutral">{t(`marketplace:statuses.${item.status}`, { defaultValue: item.status })}</StatusBadge>
                        </div>
                      )}
                      <h2 style={{ margin: 0, fontSize: '1.05rem', lineHeight: 1.35 }}>{item.title}</h2>
                      {item.description && (
                        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fl-text-secondary)', lineHeight: 1.55 }}>
                          {item.description}
                        </p>
                      )}
                      <div className="fl-price-block" style={{ marginTop: '0.15rem' }}>
                        <span className="fl-price-label">{t('marketplace:createForm.priceVnd')}</span>
                        <strong className="fl-price-amount">
                          {formatCurrencyVnd(item.priceVnd, i18n.language)}
                        </strong>
                      </div>
                      <div className="fl-mkt-card-footer">
                        {isMine ? (
                          <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }} onClick={() => handleMarkSold(item.id)}>
                            <CheckCircle2 size={14} /> {t('marketplace:actions.markSold')}
                          </button>
                        ) : user ? (
                          <button
                            type="button"
                            className="fl-btn-primary"
                            style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem' }}
                            onClick={() => {
                              setOfferListing(item);
                              setOfferType(item.listingType === 'EXCHANGE' ? 'EXCHANGE' : 'PURCHASE');
                              setOfferPriceVnd(item.priceVnd);
                            }}
                          >
                            <ShoppingBag size={14} /> {t('marketplace:actions.offer')}
                          </button>
                        ) : (
                          <Link to="/login" className="fl-btn-secondary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}>
                            {t('navigation:login')}
                          </Link>
                        )}
                        {user && !isMine && (
                          <button
                            type="button"
                            onClick={() => handleReport(item.id)}
                            style={{ background: 'none', border: 'none', color: 'var(--fl-text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem' }}
                          >
                            <Flag size={13} /> {t('marketplace:actions.report')}
                          </button>
                        )}
                      </div>
                    </div>
                  </SpatialCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'myTransactions' && (
        !user ? (
          <div className="fl-card" style={{ padding: '2rem' }}>
            <p style={{ marginTop: 0 }}>{t('common:signInRequiredBody')}</p>
            <Link to="/login" className="fl-btn-primary">{t('navigation:login')}</Link>
          </div>
        ) : transactions.length === 0 ? (
          <div className="fl-card" style={{ padding: '2rem', color: 'var(--fl-text-secondary)' }}>{t('marketplace:emptyTransactions')}</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {transactions.map((tx) => {
              const isSeller = user.id === tx.sellerId;
              const isBuyer = user.id === tx.buyerId;
              return (
                <SpatialCard key={tx.id} variant="canvas" style={{ padding: '1rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong>{tx.offerType}</strong>
                      <StatusBadge tone={tx.status === 'ACCEPTED' ? 'success' : tx.status === 'PENDING_SANDBOX' ? 'warning' : 'neutral'}>
                        {t(`marketplace:statuses.${tx.status}`, { defaultValue: tx.status })}
                      </StatusBadge>
                    </div>
                    {tx.note && <div style={{ fontSize: '0.85rem', color: 'var(--fl-text-secondary)', marginTop: '4px' }}>{tx.note}</div>}
                    <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)', marginTop: '4px' }}>{formatDateTime(tx.createdAt, i18n.language)}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: 'var(--fl-brand-primary)' }}>{formatCurrencyVnd(tx.offerPriceVnd, i18n.language)}</strong>
                    {tx.status === 'PENDING_SANDBOX' && isSeller && (
                      <>
                        <button type="button" className="fl-btn-primary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.7rem' }} onClick={() => handleTransactionStatus(tx.id, 'ACCEPTED')}>
                          {t('marketplace:actions.acceptOffer')}
                        </button>
                        <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.7rem' }} onClick={() => handleTransactionStatus(tx.id, 'DECLINED')}>
                          {t('marketplace:actions.declineOffer')}
                        </button>
                      </>
                    )}
                    {tx.status === 'PENDING_SANDBOX' && isBuyer && (
                      <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.7rem' }} onClick={() => handleTransactionStatus(tx.id, 'CANCELLED')}>
                        {t('marketplace:actions.cancelOffer')}
                      </button>
                    )}
                    {tx.status === 'ACCEPTED' && isBuyer && (
                      <button type="button" className="fl-btn-secondary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.7rem' }} onClick={() => setRatingTx(tx)}>
                        <Star size={13} /> {t('marketplace:actions.rateSeller')}
                      </button>
                    )}
                  </div>
                </SpatialCard>
              );
            })}
          </div>
        )
      )}

      {tab === 'create' && (
        !user ? (
          <div className="fl-card" style={{ padding: '2rem' }}>
            <p style={{ marginTop: 0 }}>{t('common:signInRequiredBody')}</p>
            <Link to="/login" className="fl-btn-primary">{t('navigation:login')}</Link>
          </div>
        ) : (
          <SpatialCard variant="porcelain" className="fl-mkt-panel" style={{ maxWidth: '680px' }}>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label htmlFor="mkt-title" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  {t('marketplace:createForm.title')}
                </label>
                <input id="mkt-title" name="title" className="fl-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
                <div>
                  <label htmlFor="mkt-cat" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>{t('marketplace:createForm.category')}</label>
                  <select id="mkt-cat" name="category" className="fl-select" value={formCat} onChange={(e) => setFormCat(e.target.value)}>
                    {(['CAMERA', 'LENS', 'FILM_ROLL', 'DARKROOM', 'ACCESSORY'] as const).map((c) => (
                      <option key={c} value={c}>{t(`marketplace:categories.${c}`)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mkt-type" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>{t('marketplace:createForm.listingType')}</label>
                  <select id="mkt-type" name="listingType" className="fl-select" value={listingType} onChange={(e) => setListingType(e.target.value)}>
                    <option value="SALE">{t('marketplace:listingTypes.SALE')}</option>
                    <option value="EXCHANGE">{t('marketplace:listingTypes.EXCHANGE')}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="mkt-cond" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>{t('marketplace:createForm.condition')}</label>
                  <select id="mkt-cond" name="condition" className="fl-select" value={condition} onChange={(e) => setCondition(e.target.value)}>
                    {(['NEW', 'MINT', 'GOOD', 'FAIR'] as const).map((c) => (
                      <option key={c} value={c}>{t(`marketplace:conditions.${c}`)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mkt-price" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>{t('marketplace:createForm.priceVnd')}</label>
                  <input id="mkt-price" name="priceVnd" type="number" min={0} className="fl-input" required value={priceVnd} onChange={(e) => setPriceVnd(Number(e.target.value))} />
                </div>
              </div>
              <div>
                <label htmlFor="mkt-desc" style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>{t('marketplace:createForm.description')}</label>
                <textarea id="mkt-desc" name="description" rows={3} className="fl-textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div>
                <button type="submit" className="fl-btn-primary">{t('marketplace:createForm.submit')}</button>
              </div>
            </form>
          </SpatialCard>
        )
      )}

      {/* Offer Modal */}
      {offerListing && (
        <div className="fl-modal-backdrop" role="dialog" aria-modal="true" aria-label={t('marketplace:offerModal.title')}>
          <form onSubmit={handleOfferSubmit} className="fl-modal-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>{t('marketplace:offerModal.title')}</h3>
              <button type="button" className="fl-btn-secondary" style={{ padding: '0.3rem' }} onClick={() => setOfferListing(null)} aria-label={t('common:close')}>
                <X size={16} />
              </button>
            </div>
            <div style={{ fontWeight: 600 }}>{offerListing.title}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label htmlFor="mkt-offer-type" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('marketplace:offerModal.offerType')}</label>
                <select id="mkt-offer-type" name="offerType" className="fl-select" value={offerType} onChange={(e) => setOfferType(e.target.value as 'PURCHASE' | 'EXCHANGE')}>
                  <option value="PURCHASE">{t('marketplace:offerModal.purchase')}</option>
                  <option value="EXCHANGE">{t('marketplace:offerModal.exchange')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="mkt-offer-price" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('marketplace:offerModal.offerPrice')}</label>
                <input id="mkt-offer-price" name="offerPriceVnd" type="number" min={0} className="fl-input" value={offerPriceVnd} onChange={(e) => setOfferPriceVnd(Number(e.target.value))} />
              </div>
            </div>
            <div>
              <label htmlFor="mkt-offer-note" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('marketplace:offerModal.note')}</label>
              <textarea id="mkt-offer-note" name="note" rows={2} className="fl-textarea" value={offerNote} onChange={(e) => setOfferNote(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="fl-btn-secondary" onClick={() => setOfferListing(null)}>{t('common:cancel')}</button>
              <button type="submit" className="fl-btn-primary">{t('marketplace:offerModal.submit')}</button>
            </div>
          </form>
        </div>
      )}
      {/* Seller Rating Modal */}
      {ratingTx && (
        <div className="fl-modal-backdrop" role="dialog" aria-modal="true" aria-label={t('marketplace:actions.rateSeller')}>
          <form onSubmit={handleRateSeller} className="fl-modal-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>{t('marketplace:actions.rateSeller')}</h3>
              <button type="button" className="fl-btn-secondary" style={{ padding: '0.3rem' }} onClick={() => setRatingTx(null)} aria-label={t('common:close')}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="fl-pill-filter"
                  aria-pressed={sellerRating === n}
                  onClick={() => setSellerRating(n)}
                >
                  ★ {n}
                </button>
              ))}
            </div>
            <label htmlFor="mkt-seller-comment" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>
              {t('marketplace:actions.rateSeller')}
            </label>
            <textarea
              id="mkt-seller-comment"
              name="comment"
              rows={3}
              className="fl-textarea"
              placeholder={t('marketplace:actions.sellerReviewPlaceholder')}
              value={sellerComment}
              onChange={(e) => setSellerComment(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="fl-btn-secondary" onClick={() => setRatingTx(null)}>{t('common:cancel')}</button>
              <button type="submit" className="fl-btn-primary">{t('common:submit')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default MarketplacePage;
