import React from 'react';
import { SpatialCard } from './SpatialCard';

export interface DashboardHeroHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  badges?: React.ReactNode;
}

/**
 * Consistent enterprise portal header preserving Water & Metal surface clarity.
 */
export function DashboardHeroHeader({
  eyebrow,
  title,
  subtitle,
  badges,
}: DashboardHeroHeaderProps) {
  return (
    <SpatialCard as="section" variant="glass" className="fl-dash-hero">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', minWidth: 0 }}>
        <span className="fl-eyebrow">{eyebrow}</span>
        <h1 style={{ margin: 0, fontSize: 'clamp(1.45rem, 2.4vw, 1.85rem)' }}>{title}</h1>
        {subtitle && (
          <p style={{ margin: 0, color: 'var(--fl-text-secondary)', maxWidth: '720px', lineHeight: 1.55 }}>
            {subtitle}
          </p>
        )}
      </div>
      {badges && <div className="fl-dash-hero-meta">{badges}</div>}
    </SpatialCard>
  );
}

export interface SpatialMetricCardProps {
  label: string;
  value: React.ReactNode;
  note?: string;
  tone?: 'primary' | 'success' | 'warning' | 'neutral';
}

/**
 * Operational KPI card with tabular numerals and zero hover tilt.
 */
export function SpatialMetricCard({
  label,
  value,
  note,
  tone = 'primary',
}: SpatialMetricCardProps) {
  const toneClass = tone === 'neutral' ? '' : `fl-dash-kpi--${tone}`;
  return (
    <SpatialCard variant="porcelain" className={`fl-dash-kpi ${toneClass}`.trim()}>
      <div className="fl-dash-kpi-label">{label}</div>
      <div className="fl-dash-kpi-value">{value}</div>
      {note && <div className="fl-dash-kpi-note">{note}</div>}
    </SpatialCard>
  );
}

export interface DashboardSectionProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  variant?: 'canvas' | 'porcelain' | 'ivory';
  children: React.ReactNode;
}

export function DashboardSection({
  title,
  subtitle,
  actions,
  variant = 'canvas',
  children,
}: DashboardSectionProps) {
  return (
    <SpatialCard as="section" variant={variant} className="fl-dash-panel">
      {(title || actions) && (
        <div className="fl-dash-section-head">
          <div>
            {title && <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{title}</h2>}
            {subtitle && (
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--fl-text-secondary)' }}>
                {subtitle}
              </p>
            )}
          </div>
          {actions}
        </div>
      )}
      {children}
    </SpatialCard>
  );
}

export function DataTableSurface({
  ariaLabel,
  children,
}: {
  ariaLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <SpatialCard variant="canvas" className="fl-table-surface" role="region" aria-label={ariaLabel} tabIndex={0}>
      {children}
    </SpatialCard>
  );
}

export function AccessibleChartPanel({
  title,
  summary,
  actions,
  children,
}: {
  title: string;
  summary?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <DashboardSection title={title} actions={actions}>
      {summary && <p className="fl-dash-chart-summary">{summary}</p>}
      {children}
    </DashboardSection>
  );
}
