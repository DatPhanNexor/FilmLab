import React from 'react';

export interface InfoTocSection {
  id: string;
  title: string;
}

export function InfoPageLayout({
  eyebrow,
  title,
  intro,
  tocTitle,
  sections,
  banner,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  tocTitle?: string;
  sections?: InfoTocSection[];
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const hasToc = Boolean(tocTitle && sections && sections.length > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', maxWidth: hasToc ? '1060px' : '820px' }}>
      <header
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
          paddingBottom: '1.25rem',
          borderBottom: '1px solid var(--fl-border-hairline)',
        }}
      >
        <span className="fl-eyebrow">{eyebrow}</span>
        <h1 style={{ margin: 0, fontSize: 'clamp(1.75rem, 2.8vw, 2.25rem)', lineHeight: 1.2 }}>{title}</h1>
        {intro && (
          <p style={{ margin: 0, color: 'var(--fl-text-secondary)', fontSize: '1.05rem', lineHeight: 1.6, maxWidth: '720px' }}>
            {intro}
          </p>
        )}
      </header>

      {banner}

      {hasToc ? (
        <div className="fl-info-grid">
          <nav aria-label={tocTitle} className="fl-card fl-info-toc">
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, marginBottom: '0.65rem', color: 'var(--fl-text-primary)' }}>
              {tocTitle}
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              {sections!.map((sec) => (
                <li key={sec.id}>
                  <a href={`#${sec.id}`} className="fl-info-toc-link">
                    {sec.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>{children}</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>{children}</div>
      )}
    </div>
  );
}
