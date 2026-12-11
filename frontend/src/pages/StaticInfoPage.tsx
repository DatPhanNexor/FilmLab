import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { InfoPageLayout, InfoTocSection } from '../components/shared/InfoPageLayout';
import { StatusBadge } from '../components/shared/StatusBadge';
import { CommunityPage } from '../features/community/CommunityPage';

interface TextSection extends InfoTocSection {
  paragraphs: string[];
}

interface HelpFaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

const HELP_CATEGORIES = [
  'ALL',
  'account',
  'labs',
  'orders',
  'payments',
  'scansPrivacy',
  'delivery',
  'technical',
] as const;

function AboutView() {
  const { t } = useTranslation('about');
  const sections = t('sections', { returnObjects: true }) as TextSection[];

  return (
    <InfoPageLayout eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')}>
      <div className="fl-surface-canvas" style={{ padding: '1.5rem', lineHeight: 1.7, color: 'var(--fl-text-secondary)' }}>
        <p style={{ margin: 0, fontSize: '1rem', color: 'var(--fl-text-primary)' }}>{t('body')}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
        {sections.map((sec) => (
          <section
            key={sec.id}
            id={sec.id}
            className="fl-card fl-info-section"
            style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
          >
            <h2 style={{ margin: 0, fontSize: '1.0625rem', color: 'var(--fl-text-primary)' }}>{sec.title}</h2>
            {sec.paragraphs.map((p, idx) => (
              <p key={idx} style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.65, color: 'var(--fl-text-secondary)' }}>
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.5rem' }}>
        <Link to="/labs" className="fl-btn-primary">
          {t('cta.discoverLabs')}
        </Link>
        <Link to="/labs/compare" className="fl-btn-secondary">
          {t('cta.compareLabs')}
        </Link>
        <Link to="/community" className="fl-btn-secondary">
          {t('cta.exploreCommunity')}
        </Link>
      </div>
    </InfoPageLayout>
  );
}

function HelpCenterView() {
  const { t } = useTranslation('help');
  const faqs = t('faqs', { returnObjects: true }) as HelpFaqItem[];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<(typeof HELP_CATEGORIES)[number]>('ALL');
  const [openIds, setOpenIds] = useState<string[]>(() => (faqs[0] ? [faqs[0].id] : []));

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
      if (!q) return true;
      const catLabel = t(`categories.${item.category}`).toLowerCase();
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [faqs, selectedCategory, searchQuery, t]);

  const toggleFaq = (id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  return (
    <InfoPageLayout eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')}>
      <p style={{ margin: 0, color: 'var(--fl-text-secondary)', lineHeight: 1.6 }}>{t('subtitle')}</p>

      {/* Search & Categories */}
      <div className="fl-card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            aria-hidden="true"
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--fl-text-muted)' }}
          />
          <input
            id="help-faq-search"
            name="faqSearch"
            type="search"
            className="fl-input"
            style={{ paddingLeft: '2.35rem' }}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchLabel')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }} role="group" aria-label={t('allCategories')}>
          {HELP_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const label = cat === 'ALL' ? t('allCategories') : t(`categories.${cat}`);
            return (
              <button
                key={cat}
                type="button"
                className="fl-pill-filter"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Accessible FAQ Accordions */}
      {filteredFaqs.length === 0 ? (
        <div className="fl-surface-canvas" style={{ padding: '2rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.85rem', alignItems: 'center' }}>
          <p style={{ margin: 0, color: 'var(--fl-text-secondary)' }}>{t('noResults')}</p>
          <button
            type="button"
            className="fl-btn-secondary"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
            }}
          >
            {t('resetSearch')}
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {filteredFaqs.map((faq) => {
            const isOpen = openIds.includes(faq.id);
            const panelId = `faq-panel-${faq.id}`;
            const headerId = `faq-btn-${faq.id}`;
            return (
              <div key={faq.id} className="fl-surface-canvas">
                <h2 style={{ margin: 0 }}>
                  <button
                    id={headerId}
                    type="button"
                    className="fl-accordion-btn"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleFaq(faq.id)}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}>
                      <StatusBadge tone="info">{t(`categories.${faq.category}`)}</StatusBadge>
                      <span>{faq.question}</span>
                    </span>
                    {isOpen ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                  </button>
                </h2>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={headerId}
                    style={{
                      padding: '0 1.15rem 1.1rem',
                      borderTop: '1px solid var(--fl-border-hairline)',
                      paddingTop: '0.85rem',
                      fontSize: '0.925rem',
                      lineHeight: 1.65,
                      color: 'var(--fl-text-secondary)',
                    }}
                  >
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Self-service Guidance */}
      <section className="fl-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.0625rem' }}>{t('selfServiceTitle')}</h2>
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--fl-text-secondary)', lineHeight: 1.6 }}>
          {t('selfServiceBody')}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', paddingTop: '0.25rem' }}>
          <Link to="/login" className="fl-btn-secondary">{t('links.login')}</Link>
          <Link to="/labs" className="fl-btn-secondary">{t('links.labs')}</Link>
          <Link to="/customer/orders" className="fl-btn-secondary">{t('links.orders')}</Link>
          <Link to="/privacy" className="fl-btn-secondary">{t('links.privacy')}</Link>
          <Link to="/terms" className="fl-btn-secondary">{t('links.terms')}</Link>
        </div>
      </section>
    </InfoPageLayout>
  );
}

function LegalPolicyView({ ns }: { ns: 'privacy' | 'terms' }) {
  const { t } = useTranslation(ns);
  const sections = t('sections', { returnObjects: true }) as TextSection[];

  return (
    <InfoPageLayout
      eyebrow={t('eyebrow')}
      title={t('title')}
      intro={t('subtitle')}
      tocTitle={t('tocTitle')}
      sections={sections}
      banner={
        <div
          role="note"
          className="fl-card"
          style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <StatusBadge tone="warning">{t('draftNoticeTitle')}</StatusBadge>
          </div>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fl-text-secondary)', lineHeight: 1.6 }}>
            {t('draftNoticeBody')}
          </p>
        </div>
      }
    >
      {sections.map((sec) => (
        <section
          key={sec.id}
          id={sec.id}
          aria-labelledby={`${sec.id}-heading`}
          className="fl-surface-canvas fl-info-section"
          style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
        >
          <h2 id={`${sec.id}-heading`} style={{ margin: 0, fontSize: '1.125rem', color: 'var(--fl-text-primary)' }}>
            {sec.title}
          </h2>
          {sec.paragraphs.map((p, idx) => (
            <p key={idx} style={{ margin: 0, fontSize: '0.9375rem', lineHeight: 1.7, color: 'var(--fl-text-secondary)' }}>
              {p}
            </p>
          ))}
        </section>
      ))}
    </InfoPageLayout>
  );
}

export function StaticInfoPage({ section }: { section: 'about' | 'help' | 'privacy' | 'terms' | 'phase2' }) {
  if (section === 'about') return <AboutView />;
  if (section === 'help') return <HelpCenterView />;
  if (section === 'privacy') return <LegalPolicyView ns="privacy" />;
  if (section === 'terms') return <LegalPolicyView ns="terms" />;
  return <CommunityPage />;
}
