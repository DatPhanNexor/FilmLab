import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, BookOpen, Cpu, Network, Search, ShieldAlert, Sparkles } from 'lucide-react';
import { apiRequest, IS_DEMO_MODE } from '../../api/httpClient';
import { useAuth } from '../../auth/AuthContext';
import { usePlatformStore } from '../../api/PlatformStoreContext';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { formatCurrencyVnd } from '../../utils/format';
import type {
  AiAssistantResponse,
  AiKgGraphResponse,
  AiRecommendationResponse,
  AiScanQualityResponse,
  AiSemanticSearchResponse,
} from '../../types/domain';

type AiTab = 'assistant' | 'recommender' | 'semantic' | 'graph' | 'scanQuality';

const SAMPLE_LUMINANCE_PRESETS: Record<'balanced' | 'underexposed' | 'overexposed', number[]> = {
  balanced: [110, 124, 138, 129, 145, 118, 132, 141],
  underexposed: [18, 24, 31, 22, 36, 28, 19, 25],
  overexposed: [224, 232, 241, 228, 245, 236, 229, 239],
};

const DEMO_GRAPH: AiKgGraphResponse = {
  persistence: 'memory',
  entities: [
    { id: 'stock-portra-400', type: 'FILM_STOCK', name: 'Kodak Portra 400' },
    { id: 'stock-hp5-400', type: 'FILM_STOCK', name: 'Ilford HP5 Plus 400' },
    { id: 'proc-c41', type: 'PROCESSING_METHOD', name: 'C-41' },
    { id: 'proc-bw', type: 'PROCESSING_METHOD', name: 'B&W' },
    { id: 'fmt-35mm', type: 'FILM_FORMAT', name: '35mm' },
    { id: 'fmt-120', type: 'FILM_FORMAT', name: '120' },
  ],
  relations: [
    { from: 'stock-portra-400', relation: 'PROCESSED_BY', to: 'proc-c41' },
    { from: 'stock-portra-400', relation: 'AVAILABLE_IN', to: 'fmt-35mm' },
    { from: 'stock-portra-400', relation: 'AVAILABLE_IN', to: 'fmt-120' },
    { from: 'stock-hp5-400', relation: 'PROCESSED_BY', to: 'proc-bw' },
    { from: 'stock-hp5-400', relation: 'AVAILABLE_IN', to: 'fmt-35mm' },
    { from: 'stock-hp5-400', relation: 'AVAILABLE_IN', to: 'fmt-120' },
  ],
};

export function AiWorkspacePage() {
  const { t, i18n } = useTranslation(['ai', 'common', 'navigation', 'labs']);
  const { user } = useAuth();
  const { labs } = usePlatformStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as AiTab | null) ?? 'assistant';
  const [activeTab, setActiveTab] = useState<AiTab>(
    (['assistant', 'recommender', 'semantic', 'graph', 'scanQuality'] as const).includes(initialTab)
      ? initialTab
      : 'assistant',
  );

  // Module 1: RAG Assistant
  const [question, setQuestion] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askRes, setAskRes] = useState<AiAssistantResponse | null>(null);
  const [askError, setAskError] = useState<string | null>(null);

  // Module 2: Recommender
  const [recFormat, setRecFormat] = useState('35mm');
  const [recProcess, setRecProcess] = useState('C-41');
  const [recCity, setRecCity] = useState('');
  const [recMaxPrice, setRecMaxPrice] = useState('150000');
  const [recStrategy, setRecStrategy] = useState<'hybrid' | 'rule' | 'content' | 'popularity'>('hybrid');
  const [recRes, setRecRes] = useState<AiRecommendationResponse | null>(null);
  const [recLoading, setRecLoading] = useState(false);

  // Module 3: Semantic Search
  const [semQuery, setSemQuery] = useState('C-41 Portra 400');
  const [semCategory, setSemCategory] = useState('');
  const [semRes, setSemRes] = useState<AiSemanticSearchResponse | null>(null);
  const [semLoading, setSemLoading] = useState(false);

  // Module 4: Knowledge Graph
  const [kgGraph, setKgGraph] = useState<AiKgGraphResponse>(DEMO_GRAPH);
  const [selectedEntityId, setSelectedEntityId] = useState<string>('stock-portra-400');
  const [kgQuery, setKgQuery] = useState('Portra');

  // Module 5: Scan Quality (CV)
  const [cvAssetId, setCvAssetId] = useState(searchParams.get('assetId') || 'sample-scan-001');
  const [cvConsent, setCvConsent] = useState(searchParams.get('consent') === 'true');
  const [cvPreset, setCvPreset] = useState<'balanced' | 'underexposed' | 'overexposed'>('balanced');
  const [cvRes, setCvRes] = useState<AiScanQualityResponse | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);

  const selectTab = (tab: AiTab) => {
    setActiveTab(tab);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    });
  };

  // Load Knowledge Graph live on mount (public read-only ontology)
  useEffect(() => {
    if (IS_DEMO_MODE) return;
    apiRequest<AiKgGraphResponse>('/ai/knowledge-graph/graph')
      .then((g) => {
        if (g?.entities?.length) {
          setKgGraph(g);
          setSelectedEntityId(g.entities[0].id);
        }
      })
      .catch(() => undefined);
  }, []);

  const handleAsk = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q || !user) return;
    setQuestion(q);
    setAskLoading(true);
    setAskError(null);
    try {
      if (IS_DEMO_MODE) {
        const blocked = /ignore\s+.*previous\s+instructions|drop\s+table|promote\s+me\s+to\s+admin/i.test(q);
        setAskRes(
          blocked
            ? {
                blocked: true,
                reason: 'PROMPT_INJECTION_DETECTED',
                answer: t('ai:assistant.injectionBlockedNote'),
                provider: 'security-guard',
                sources: [],
              }
            : {
                blocked: false,
                answer:
                  'C-41 color negative film develops at 38.0°C (100°F). Ilford HP5 Plus 400 pushes cleanly to ISO 800 or 1600 in XTOL, Microphen, or D-76.',
                provider: 'offline-grounded-fallback',
                modelId: 'extractive-fallback',
                degraded: true,
                sources: [
                  {
                    sourceId: 'kb-c41-guide',
                    sourceTitle: 'C-41 Color Negative Film Processing Standard',
                    version: 1,
                    relevanceScore: 0.72,
                  },
                ],
              },
        );
      } else {
        const res = await apiRequest<AiAssistantResponse>('/ai/assistant/ask', {
          method: 'POST',
          body: { question: q, lang: i18n.language === 'en' ? 'en' : 'vi' },
        });
        setAskRes(res);
      }
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Error');
    } finally {
      setAskLoading(false);
    }
  };

  const handleRecommend = useCallback(async () => {
    const approvedLabs = labs.filter((l) => l.status === 'APPROVED' && l.directoryType !== 'DIRECTORY_ONLY');
    const candidates = approvedLabs.map((l) => ({
      labId: l.id,
      name: l.name,
      city: l.city,
      supportedFormats: l.supportedFormats,
      supportedProcesses: l.supportedProcesses,
      minPriceVnd: l.services.length > 0 ? Math.min(...l.services.map((s) => s.priceVnd)) : 80000,
      avgTurnaroundHours: l.avgTurnaroundHours,
      ratingAvg: l.ratingAvg,
      reviewCount: l.reviewCount,
    }));
    setRecLoading(true);
    try {
      if (IS_DEMO_MODE) {
        const eligible = candidates.filter(
          (c) => c.supportedFormats.includes(recFormat) && c.supportedProcesses.includes(recProcess),
        );
        setRecRes({
          hardConstraints: { filmFormat: recFormat, processType: recProcess },
          eligibleCount: eligible.length,
          excludedIncompatibleCount: candidates.length - eligible.length,
          results: eligible.map((c, idx) => ({
            ...c,
            strategy: recStrategy,
            score: Number((0.88 - idx * 0.08).toFixed(4)),
            evaluationStatus: 'NOT_EVALUATED',
          })),
        });
      } else {
        const res = await apiRequest<AiRecommendationResponse>('/ai/recommendations/labs', {
          method: 'POST',
          body: {
            filmFormat: recFormat,
            processType: recProcess,
            preferredCity: recCity || undefined,
            maxPriceVnd: recMaxPrice ? Number(recMaxPrice) : undefined,
            strategy: recStrategy,
            candidates,
          },
        });
        setRecRes(res);
      }
    } finally {
      setRecLoading(false);
    }
  }, [labs, recFormat, recProcess, recCity, recMaxPrice, recStrategy]);

  useEffect(() => {
    if (activeTab === 'recommender' && labs.length > 0 && !recRes) {
      handleRecommend();
    }
  }, [activeTab, labs.length, recRes, handleRecommend]);

  const handleSemanticSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !semQuery.trim()) return;
    setSemLoading(true);
    try {
      if (IS_DEMO_MODE) {
        setSemRes({
          embeddingMode: 'local-hashed-64d-cosine',
          evaluationStatus: 'NOT_EVALUATED',
          results: [
            {
              sourceId: 'kb-c41-guide',
              sourceTitle: 'C-41 Color Negative Film Processing Standard',
              category: 'TUTORIAL',
              snippet: 'C-41 is the standard chromogenic color negative process operating at 38.0°C (100°F) for Kodak Portra 400.',
              hybridScore: 0.74,
            },
          ],
        });
      } else {
        const res = await apiRequest<AiSemanticSearchResponse>('/ai/semantic-search', {
          method: 'POST',
          body: { query: semQuery.trim(), category: semCategory || undefined },
        });
        setSemRes(res);
      }
    } finally {
      setSemLoading(false);
    }
  };

  const handleScanQuality = async (e: React.FormEvent) => {
    e.preventDefault();
    setCvError(null);
    setCvRes(null);
    if (!cvConsent) {
      setCvError(t('ai:scanQuality.consentRequiredError'));
      return;
    }
    const samples = SAMPLE_LUMINANCE_PRESETS[cvPreset];
    if (IS_DEMO_MODE) {
      const mean = samples.reduce((s, v) => s + v, 0) / samples.length;
      const variance = samples.reduce((s, v) => s + (v - mean) ** 2, 0) / samples.length;
      setCvRes({
        allowed: true,
        assetId: cvAssetId,
        methodology: 'HEURISTIC_IMAGE_PROCESSING',
        heuristicMetrics: {
          meanLuminance: Number(mean.toFixed(2)),
          rmsContrast: Number(Math.sqrt(variance).toFixed(2)),
          gradientSharpnessProxy: 11.4,
          exposureAssessment: mean < 45 ? 'UNDEREXPOSED' : mean > 215 ? 'OVEREXPOSED' : 'BALANCED',
        },
        onnxModelInference: {
          status: 'NOT_EVALUATED',
          detail: 'No trained ONNX defect/dust-scratch weights loaded in this environment.',
        },
      });
      return;
    }
    try {
      const res = await apiRequest<AiScanQualityResponse>('/ai/cv/scan-quality', {
        method: 'POST',
        body: {
          assetId: cvAssetId.trim() || 'sample-scan',
          aiConsent: cvConsent,
          sampleLuminanceValues: samples,
        },
      });
      setCvRes(res);
    } catch (err) {
      setCvError(err instanceof Error ? err.message : 'Error');
    }
  };

  // Layout coordinates for clean SVG Knowledge Graph visualization
  const graphNodes = useMemo(() => {
    const byType: Record<string, typeof kgGraph.entities> = {
      FILM_STOCK: [],
      PROCESSING_METHOD: [],
      FILM_FORMAT: [],
    };
    for (const ent of kgGraph.entities) {
      (byType[ent.type] ??= []).push(ent);
    }
    const cols: Array<[string, number]> = [
      ['FILM_STOCK', 120],
      ['PROCESSING_METHOD', 350],
      ['FILM_FORMAT', 580],
    ];
    const positioned: Array<{ id: string; name: string; type: string; x: number; y: number }> = [];
    for (const [typeKey, x] of cols) {
      const list = byType[typeKey] ?? [];
      list.forEach((ent, i) => {
        const y = 70 + i * 95;
        positioned.push({ id: ent.id, name: ent.name, type: ent.type, x, y });
      });
    }
    return positioned;
  }, [kgGraph]);

  const selectedEntity = kgGraph.entities.find((e) => e.id === selectedEntityId) ?? kgGraph.entities[0] ?? null;
  const selectedNeighbors = useMemo(() => {
    if (!selectedEntity) return [];
    return kgGraph.relations
      .filter((r) => r.from === selectedEntity.id || r.to === selectedEntity.id)
      .map((r) => {
        const otherId = r.from === selectedEntity.id ? r.to : r.from;
        const other = kgGraph.entities.find((e) => e.id === otherId);
        return { relation: r.relation, other };
      });
  }, [kgGraph, selectedEntity]);

  const suggestedPrompts = t('ai:assistant.suggested', { returnObjects: true }) as string[];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="fl-eyebrow">{t('ai:eyebrow')}</span>
        <h1 style={{ margin: '0.45rem 0 0', fontSize: 'clamp(1.5rem, 2.6vw, 1.95rem)' }}>{t('ai:title')}</h1>
        <p style={{ margin: '0.4rem 0 0', color: 'var(--fl-text-secondary)', maxWidth: '760px', lineHeight: 1.6 }}>
          {t('ai:subtitle')}
        </p>
      </div>

      {/* 5-Module AI Tab Bar */}
      <div className="fl-subnav-tabs" role="tablist" aria-label={t('ai:eyebrow')}>
        {(
          [
            ['assistant', Sparkles],
            ['recommender', BookOpen],
            ['semantic', Search],
            ['graph', Network],
            ['scanQuality', Cpu],
          ] as const
        ).map(([tabId, Icon]) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={activeTab === tabId}
            className={activeTab === tabId ? 'fl-subnav-tab fl-subnav-tab--active' : 'fl-subnav-tab'}
            onClick={() => selectTab(tabId)}
          >
            <Icon size={15} aria-hidden="true" />
            {t(`ai:tabs.${tabId}`)}
          </button>
        ))}
      </div>

      {/* MODULE 1: PHOTOGRAPHY ASSISTANT (RAG) */}
      {activeTab === 'assistant' && (
        <section className="fl-surface-canvas" style={{ padding: '1.4rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('ai:assistant.title')}</h2>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: 'var(--fl-text-secondary)' }}>
              {t('ai:assistant.description')}
            </p>
          </div>

          <div className="fl-sandbox-banner">
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{t('ai:assistant.privacyWarning')}</span>
          </div>

          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--fl-text-muted)', marginBottom: '0.45rem' }}>
              {t('ai:assistant.suggestedTitle')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {Array.isArray(suggestedPrompts) &&
                suggestedPrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="fl-pill-filter"
                    onClick={() => (user ? handleAsk(p) : setQuestion(p))}
                  >
                    {p}
                  </button>
                ))}
            </div>
          </div>

          {!user ? (
            <div className="fl-card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.9rem' }}>{t('ai:assistant.signInPrompt')}</span>
              <Link to="/login" className="fl-btn-primary">{t('navigation:login')}</Link>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAsk();
              }}
              style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}
            >
              <input
                className="fl-input"
                style={{ flex: '1 1 280px' }}
                placeholder={t('ai:assistant.placeholder')}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                required
              />
              <button type="submit" className="fl-btn-primary" disabled={askLoading}>
                <Sparkles size={15} />
                {askLoading ? t('ai:assistant.asking') : t('ai:assistant.askButton')}
              </button>
            </form>
          )}

          {askError && <div role="alert" style={{ color: 'var(--fl-status-danger)', fontSize: '0.875rem' }}>{askError}</div>}

          {askRes && (
            <div className="fl-card" style={{ padding: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <StatusBadge tone={askRes.blocked ? 'danger' : askRes.degraded ? 'warning' : 'success'}>
                  {askRes.blocked
                    ? t('ai:badges.blocked')
                    : askRes.degraded
                      ? t('ai:badges.degraded')
                      : t('ai:badges.live')}
                </StatusBadge>
                <span style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>
                  {t('ai:assistant.providerLabel')}: {askRes.provider}
                  {askRes.modelId ? ` (${askRes.modelId})` : ''}
                </span>
              </div>
              <p style={{ margin: 0, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>{askRes.answer}</p>
              <div style={{ borderTop: '1px solid var(--fl-border-hairline)', paddingTop: '0.75rem' }}>
                <strong style={{ fontSize: '0.8125rem' }}>{t('ai:assistant.sourcesTitle')}</strong>
                {askRes.sources.length === 0 ? (
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.8125rem', color: 'var(--fl-text-muted)' }}>
                    {t('ai:assistant.noSources')}
                  </p>
                ) : (
                  <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem', fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
                    {askRes.sources.map((s) => (
                      <li key={`${s.sourceId}-${s.version}`}>
                        <strong>{s.sourceTitle}</strong> (v{s.version} • score {s.relevanceScore})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* MODULE 2: HARD-CONSTRAINT LAB RECOMMENDER */}
      {activeTab === 'recommender' && (
        <section className="fl-surface-canvas" style={{ padding: '1.4rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('ai:recommender.title')}</h2>
              <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: 'var(--fl-text-secondary)' }}>
                {t('ai:recommender.description')}
              </p>
            </div>
            <StatusBadge tone="warning">{t('ai:badges.notEvaluated')}</StatusBadge>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
            <div>
              <label htmlFor="rec-fmt" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('ai:recommender.filmFormat')}</label>
              <select id="rec-fmt" className="fl-select" value={recFormat} onChange={(e) => setRecFormat(e.target.value)}>
                <option value="35mm">35mm</option>
                <option value="120">120</option>
              </select>
            </div>
            <div>
              <label htmlFor="rec-proc" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('ai:recommender.processType')}</label>
              <select id="rec-proc" className="fl-select" value={recProcess} onChange={(e) => setRecProcess(e.target.value)}>
                {['C-41', 'B&W', 'ECN-2', 'E-6'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="rec-city" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('ai:recommender.preferredCity')}</label>
              <select id="rec-city" className="fl-select" value={recCity} onChange={(e) => setRecCity(e.target.value)}>
                <option value="">{t('ai:recommender.allCities')}</option>
                <option value="Ho Chi Minh City">Ho Chi Minh City</option>
                <option value="Hanoi">Hanoi</option>
              </select>
            </div>
            <div>
              <label htmlFor="rec-budget" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('ai:recommender.maxPriceVnd')}</label>
              <input id="rec-budget" type="number" className="fl-input" value={recMaxPrice} onChange={(e) => setRecMaxPrice(e.target.value)} />
            </div>
            <div>
              <label htmlFor="rec-strat" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>{t('ai:recommender.strategy')}</label>
              <select id="rec-strat" className="fl-select" value={recStrategy} onChange={(e) => setRecStrategy(e.target.value as 'hybrid' | 'rule' | 'content' | 'popularity')}>
                {(['hybrid', 'rule', 'content', 'popularity'] as const).map((s) => (
                  <option key={s} value={s}>{t(`ai:recommender.strategies.${s}`)}</option>
                ))}
              </select>
            </div>
            <button type="button" className="fl-btn-primary" onClick={handleRecommend} disabled={recLoading}>
              {t('ai:recommender.runButton')}
            </button>
          </div>

          {recRes && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--fl-brand-primary)' }}>
                {t('ai:recommender.eligibleSummary', {
                  eligible: recRes.eligibleCount,
                  excluded: recRes.excludedIncompatibleCount,
                })}
              </div>
              {recRes.results.length === 0 ? (
                <div className="fl-card" style={{ padding: '1.25rem', color: 'var(--fl-text-secondary)' }}>
                  {t('ai:recommender.noMatch')}
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                  {recRes.results.map((r) => (
                    <article key={r.labId} className="fl-card" style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                        <strong>{r.name}</strong>
                        <StatusBadge tone="info">{t('ai:recommender.scoreLabel')}: {r.score}</StatusBadge>
                      </div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
                        {r.city} • ★ {r.ratingAvg.toFixed(2)} • {r.avgTurnaroundHours} {t('common:hours')} • {formatCurrencyVnd(r.minPriceVnd, i18n.language)}
                      </div>
                      <Link to={`/customer/orders/new?labId=${r.labId}`} className="fl-btn-primary" style={{ alignSelf: 'flex-start', fontSize: '0.8rem', padding: '0.35rem 0.85rem' }}>
                        {t('ai:recommender.bookThisLab')}
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* MODULE 3: SEMANTIC SEARCH */}
      {activeTab === 'semantic' && (
        <section className="fl-surface-canvas" style={{ padding: '1.4rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('ai:semantic.title')}</h2>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: 'var(--fl-text-secondary)' }}>
              {t('ai:semantic.description')}
            </p>
          </div>

          {!user ? (
            <div className="fl-card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.9rem' }}>{t('ai:semantic.signInPrompt')}</span>
              <Link to="/login" className="fl-btn-primary">{t('navigation:login')}</Link>
            </div>
          ) : (
            <form onSubmit={handleSemanticSearch} style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <input
                className="fl-input"
                style={{ flex: '1 1 260px' }}
                placeholder={t('ai:semantic.placeholder')}
                value={semQuery}
                onChange={(e) => setSemQuery(e.target.value)}
                required
              />
              <select className="fl-select" style={{ maxWidth: '180px' }} value={semCategory} onChange={(e) => setSemCategory(e.target.value)}>
                <option value="">{t('ai:semantic.allCategories')}</option>
                <option value="TUTORIAL">TUTORIAL</option>
                <option value="REVIEW">REVIEW</option>
                <option value="QA">QA</option>
              </select>
              <button type="submit" className="fl-btn-primary" disabled={semLoading}>
                <Search size={15} /> {t('ai:semantic.searchButton')}
              </button>
            </form>
          )}

          {semRes && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <StatusBadge tone="info">{t('ai:semantic.embeddingMode')}: {semRes.embeddingMode}</StatusBadge>
                <StatusBadge tone="warning">{t('ai:badges.notEvaluated')}</StatusBadge>
              </div>
              {semRes.results.length === 0 ? (
                <div className="fl-card" style={{ padding: '1.25rem', color: 'var(--fl-text-secondary)' }}>{t('ai:semantic.noResults')}</div>
              ) : (
                semRes.results.map((r) => (
                  <article key={r.sourceId} className="fl-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong>{r.sourceTitle}</strong>
                      <StatusBadge tone="success">{t('ai:semantic.hybridScore')}: {r.hybridScore}</StatusBadge>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fl-text-secondary)', lineHeight: 1.55 }}>{r.snippet}</p>
                  </article>
                ))
              )}
            </div>
          )}
        </section>
      )}

      {/* MODULE 4: KNOWLEDGE GRAPH EXPLORER */}
      {activeTab === 'graph' && (
        <section className="fl-surface-canvas" style={{ padding: '1.4rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('ai:graph.title')}</h2>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: 'var(--fl-text-secondary)' }}>
              {t('ai:graph.description')}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              className="fl-input"
              style={{ maxWidth: '300px' }}
              placeholder={t('ai:graph.searchPlaceholder')}
              value={kgQuery}
              onChange={(e) => {
                setKgQuery(e.target.value);
                const match = kgGraph.entities.find((ent) => ent.name.toLowerCase().includes(e.target.value.toLowerCase()));
                if (match) setSelectedEntityId(match.id);
              }}
            />
          </div>

          {/* Interactive Accessible SVG Graph */}
          <div className="fl-card" style={{ padding: '1rem', overflowX: 'auto' }}>
            <svg
              viewBox="0 0 700 240"
              style={{ width: '100%', minWidth: '520px', height: '240px', display: 'block' }}
              role="img"
              aria-label={t('ai:graph.title')}
            >
              {kgGraph.relations.map((rel) => {
                const a = graphNodes.find((n) => n.id === rel.from);
                const b = graphNodes.find((n) => n.id === rel.to);
                if (!a || !b) return null;
                const highlighted = a.id === selectedEntityId || b.id === selectedEntityId;
                return (
                  <line
                    key={`${rel.from}-${rel.relation}-${rel.to}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={highlighted ? 'var(--fl-brand-primary)' : 'var(--fl-border-strong)'}
                    strokeWidth={highlighted ? 2.5 : 1.2}
                    strokeDasharray={rel.relation === 'AVAILABLE_IN' ? '4 3' : undefined}
                  />
                );
              })}
              {graphNodes.map((node) => {
                const active = node.id === selectedEntityId;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedEntityId(node.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={node.x - 86}
                      y={node.y - 22}
                      width={172}
                      height={44}
                      rx={10}
                      fill={active ? 'var(--fl-brand-primary)' : 'var(--fl-bg-canvas)'}
                      stroke={active ? 'var(--fl-brand-primary)' : 'var(--fl-border-strong)'}
                      strokeWidth={active ? 2 : 1.2}
                    />
                    <text
                      x={node.x}
                      y={node.y - 3}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="700"
                      fill={active ? 'var(--fl-brand-on-primary)' : 'var(--fl-text-primary)'}
                    >
                      {node.name}
                    </text>
                    <text
                      x={node.x}
                      y={node.y + 13}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill={active ? 'var(--fl-brand-on-primary)' : 'var(--fl-text-muted)'}
                    >
                      {t(`ai:graph.entityTypes.${node.type}`, { defaultValue: node.type })}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {selectedEntity && (
            <div className="fl-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <strong>{t('ai:graph.neighborsTitle', { name: selectedEntity.name })}</strong>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.875rem', color: 'var(--fl-text-secondary)' }}>
                {selectedNeighbors.map((item, i) => (
                  <li key={`${item.relation}-${i}`}>
                    <strong>{t(`ai:graph.relationTypes.${item.relation}`, { defaultValue: item.relation })}</strong> →{' '}
                    {item.other?.name} ({t(`ai:graph.entityTypes.${item.other?.type ?? ''}`, { defaultValue: item.other?.type })})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* MODULE 5: CONSENT-GATED SCAN QUALITY ANALYSIS (CV) */}
      {activeTab === 'scanQuality' && (
        <section className="fl-surface-canvas" style={{ padding: '1.4rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{t('ai:scanQuality.title')}</h2>
              <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: 'var(--fl-text-secondary)' }}>
                {t('ai:scanQuality.description')}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <StatusBadge tone="info">{t('ai:badges.heuristic')}</StatusBadge>
              <StatusBadge tone="warning">{t('ai:badges.onnxNotEvaluated')}</StatusBadge>
            </div>
          </div>

          <div className="fl-sandbox-banner">
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{t('ai:scanQuality.honestyBanner')}</span>
          </div>

          {!user ? (
            <div className="fl-card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.9rem' }}>{t('ai:scanQuality.signInPrompt')}</span>
              <Link to="/login" className="fl-btn-primary">{t('navigation:login')}</Link>
            </div>
          ) : (
            <form onSubmit={handleScanQuality} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', maxWidth: '640px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                <div>
                  <label htmlFor="cv-asset" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                    {t('ai:scanQuality.assetIdLabel')}
                  </label>
                  <input id="cv-asset" className="fl-input" value={cvAssetId} onChange={(e) => setCvAssetId(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="cv-preset" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                    {t('ai:scanQuality.samplePresetLabel')}
                  </label>
                  <select id="cv-preset" className="fl-select" value={cvPreset} onChange={(e) => setCvPreset(e.target.value as 'balanced' | 'underexposed' | 'overexposed')}>
                    <option value="balanced">{t('ai:scanQuality.presets.balanced')}</option>
                    <option value="underexposed">{t('ai:scanQuality.presets.underexposed')}</option>
                    <option value="overexposed">{t('ai:scanQuality.presets.overexposed')}</option>
                  </select>
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={cvConsent} onChange={(e) => setCvConsent(e.target.checked)} style={{ marginTop: '3px' }} />
                <span>{t('ai:scanQuality.consentCheckbox')}</span>
              </label>

              {cvError && <div role="alert" style={{ color: 'var(--fl-status-danger)', fontSize: '0.875rem', fontWeight: 600 }}>{cvError}</div>}

              <div>
                <button type="submit" className="fl-btn-primary">
                  <Cpu size={15} /> {t('ai:scanQuality.runButton')}
                </button>
              </div>
            </form>
          )}

          {cvRes && (
            <div className="fl-card" style={{ padding: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div className="fl-metric-grid">
                <div className="fl-surface-canvas" style={{ padding: '0.85rem' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>{t('ai:scanQuality.metrics.meanLuminance')}</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--fl-brand-primary)' }}>{cvRes.heuristicMetrics.meanLuminance}</div>
                </div>
                <div className="fl-surface-canvas" style={{ padding: '0.85rem' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>{t('ai:scanQuality.metrics.rmsContrast')}</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--fl-brand-primary)' }}>{cvRes.heuristicMetrics.rmsContrast}</div>
                </div>
                <div className="fl-surface-canvas" style={{ padding: '0.85rem' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>{t('ai:scanQuality.metrics.sharpness')}</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--fl-brand-primary)' }}>{cvRes.heuristicMetrics.gradientSharpnessProxy}</div>
                </div>
                <div className="fl-surface-canvas" style={{ padding: '0.85rem' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--fl-text-muted)' }}>{t('ai:scanQuality.metrics.exposure')}</div>
                  <div style={{ marginTop: '4px' }}>
                    <StatusBadge tone={cvRes.heuristicMetrics.exposureAssessment === 'BALANCED' ? 'success' : 'warning'}>
                      {t(`ai:scanQuality.exposureLabels.${cvRes.heuristicMetrics.exposureAssessment}`)}
                    </StatusBadge>
                  </div>
                </div>
              </div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--fl-text-secondary)' }}>
                <strong>ONNX ({cvRes.onnxModelInference.status}):</strong> {cvRes.onnxModelInference.detail}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default AiWorkspacePage;
