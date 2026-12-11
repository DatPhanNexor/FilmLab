import React, { useEffect, useRef } from 'react';

export type SpatialCardVariant = 'porcelain' | 'canvas' | 'ivory' | 'glass';

export interface SpatialCardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'article' | 'section';
  variant?: SpatialCardVariant;
  interactive?: boolean;
  children: React.ReactNode;
}

const VARIANT_CLASS: Record<SpatialCardVariant, string> = {
  porcelain: 'fl-spatial-card fl-spatial-card--porcelain',
  canvas: 'fl-spatial-card fl-spatial-card--canvas',
  ivory: 'fl-spatial-card fl-spatial-card--ivory',
  glass: 'fl-spatial-card fl-spatial-card--glass',
};

const MAX_TILT_DEG = 4;

/**
 * Tactile 3D Liquid Crystal Glass card with transient +/-4deg mouse tilt,
 * specular light sheen following cursor, and smooth spring reset via CSS variables.
 */
export function SpatialCard({
  as: Tag = 'div',
  variant = 'canvas',
  interactive = false,
  className = '',
  children,
  onMouseMove,
  onMouseLeave,
  ...rest
}: SpatialCardProps) {
  const rafRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    onMouseMove?.(e);
    if (!interactive) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const el = e.currentTarget;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
      const ny = Math.min(Math.max((clientY - rect.top) / rect.height, 0), 1);
      const rx = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, (ny - 0.5) * -2 * MAX_TILT_DEG));
      const ry = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, (nx - 0.5) * 2 * MAX_TILT_DEG));
      el.style.setProperty('--fl-card-rx', `${rx.toFixed(2)}deg`);
      el.style.setProperty('--fl-card-ry', `${ry.toFixed(2)}deg`);
      el.style.setProperty('--fl-spot-x', `${(nx * 100).toFixed(1)}%`);
      el.style.setProperty('--fl-spot-y', `${(ny * 100).toFixed(1)}%`);
    });
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLElement>) => {
    onMouseLeave?.(e);
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (!interactive) return;
    const el = e.currentTarget;
    el.style.setProperty('--fl-card-rx', '0deg');
    el.style.setProperty('--fl-card-ry', '0deg');
    el.style.setProperty('--fl-spot-x', '18%');
    el.style.setProperty('--fl-spot-y', '12%');
  };

  const classes = [
    VARIANT_CLASS[variant],
    interactive ? 'fl-spatial-card--interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag
      className={classes}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      {...rest}
    >
      {children}
    </Tag>
  );
}
