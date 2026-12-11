export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'filmlab-theme-v2';

export const CHART_PALETTE = {
  light: {
    primary: '#0369A1',
    cobalt: '#0284C7',
    sky: '#0EA5E9',
    cyan: '#06B6D4',
    grid: '#DCE7F3',
    axisText: '#334E68',
  },
  dark: {
    primary: '#38BDF8',
    cobalt: '#0EA5E9',
    sky: '#7DD3FC',
    cyan: '#22D3EE',
    grid: '#1E354D',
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
