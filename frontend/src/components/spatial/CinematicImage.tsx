export interface CinematicImageProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  aspectRatio?: string;
  focalPosition?: 'center' | 'top';
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  sizes?: string;
  className?: string;
  caption?: string;
  badge?: string;
}

/**
 * Aspect-locked photographic frame preventing CLS while preserving crisp
 * analog tone, calibrated optical bezel hairline, and GPU-composited hover zoom.
 */
export function CinematicImage({
  src,
  alt,
  width,
  height,
  aspectRatio = '3 / 2',
  focalPosition = 'center',
  loading = 'lazy',
  fetchPriority = 'auto',
  sizes,
  className = '',
  caption,
  badge,
}: CinematicImageProps) {
  const imgClass =
    focalPosition === 'top' ? 'fl-editorial-img fl-editorial-img--top' : 'fl-editorial-img';

  return (
    <div className={['fl-cinematic-media', className].filter(Boolean).join(' ')} style={{ aspectRatio }}>
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        className={imgClass}
      />
      {(caption || badge) && (
        <div className="fl-caption-bar">
          {caption ? <span>{caption}</span> : <span />}
          {badge && <strong style={{ color: 'var(--fl-brand-primary)' }}>{badge}</strong>}
        </div>
      )}
    </div>
  );
}
