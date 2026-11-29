export function FilmLabLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* 35mm Film Frame (Silver / Metal) */}
      <rect
        x="3"
        y="5"
        width="34"
        height="30"
        rx="5"
        stroke="var(--fl-accent-silver)"
        strokeWidth="2"
        fill="var(--fl-bg-canvas)"
      />
      {/* Sprocket holes top & bottom */}
      <rect x="7" y="8" width="3" height="2.5" rx="0.8" fill="var(--fl-brand-primary)" />
      <rect x="14" y="8" width="3" height="2.5" rx="0.8" fill="var(--fl-brand-primary)" />
      <rect x="23" y="8" width="3" height="2.5" rx="0.8" fill="var(--fl-brand-primary)" />
      <rect x="30" y="8" width="3" height="2.5" rx="0.8" fill="var(--fl-brand-primary)" />
      <rect x="7" y="29.5" width="3" height="2.5" rx="0.8" fill="var(--fl-brand-primary)" />
      <rect x="14" y="29.5" width="3" height="2.5" rx="0.8" fill="var(--fl-brand-primary)" />
      <rect x="23" y="29.5" width="3" height="2.5" rx="0.8" fill="var(--fl-brand-primary)" />
      <rect x="30" y="29.5" width="3" height="2.5" rx="0.8" fill="var(--fl-brand-primary)" />
      {/* Camera Aperture Ring (Royal Blue) */}
      <circle cx="20" cy="20" r="6.5" stroke="var(--fl-brand-primary)" strokeWidth="2.2" />
      <circle cx="20" cy="20" r="2.2" fill="var(--fl-accent-sky)" />
      {/* Fluid Water Wave Arc (Water - Thuy) */}
      <path
        d="M8.5 23.5C12.5 20 16.5 25.5 20 22C23.5 18.5 27.5 24 31.5 20.5"
        stroke="var(--fl-accent-cyan)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
