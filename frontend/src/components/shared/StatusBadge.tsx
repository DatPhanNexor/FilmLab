import React from 'react';

type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_MAP: Record<BadgeTone, { color: string; bg: string }> = {
  success: { color: 'var(--fl-status-success)', bg: 'var(--fl-status-success-bg)' },
  warning: { color: 'var(--fl-status-warning)', bg: 'var(--fl-status-warning-bg)' },
  danger: { color: 'var(--fl-status-danger)', bg: 'var(--fl-status-danger-bg)' },
  info: { color: 'var(--fl-status-info)', bg: 'var(--fl-status-info-bg)' },
  neutral: { color: 'var(--fl-text-secondary)', bg: 'var(--fl-bg-porcelain)' },
};

export function StatusBadge({
  tone = 'neutral',
  children,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
}) {
  const palette = TONE_MAP[tone];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.2rem 0.6rem',
        borderRadius: 'var(--fl-radius-pill)',
        fontSize: '0.75rem',
        fontWeight: 600,
        color: palette.color,
        backgroundColor: palette.bg,
        border: `1px solid ${palette.color}33`,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

export function statusToTone(status: string): BadgeTone {
  if (status === 'APPROVED' || status === 'COMPLETED') return 'success';
  if (status === 'PENDING' || status === 'PENDING_APPROVAL' || status === 'QC' || status === 'DRYING')
    return 'warning';
  if (status === 'REJECTED' || status === 'CANCELLED' || status === 'SUSPENDED') return 'danger';
  return 'info';
}
