export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'filmlab_theme';

export const CHART_PALETTE = {
  light: {
    primary: '#0052CC',
    cobalt: '#2563EB',
    sky: '#0EA5E9',
    cyan: '#06B6D4',
    grid: '#E2E8F0',
    axisText: '#475569',
  },
  dark: {
    primary: '#60A5FA',
    cobalt: '#38BDF8',
    sky: '#22D3EE',
    cyan: '#06B6D4',
    grid: '#334155',
    axisText: '#CBD5E1',
  },
} as const;

export function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? resolveSystemTheme() : pref;
}

export function applyThemeToDom(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-pref', pref);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
  }
  return resolved;
}
