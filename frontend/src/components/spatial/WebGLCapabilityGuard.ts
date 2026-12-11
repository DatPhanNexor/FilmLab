let cachedWebGL2Support: boolean | null = null;

/**
 * Safely checks whether WebGL2 hardware rendering is available without leaving
 * an active context behind. Returns false in SSR, JSDOM, and software-only environments.
 */
export function isWebGL2Available(): boolean {
  if (cachedWebGL2Support !== null) return cachedWebGL2Support;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGL2Support = false;
    return false;
  }

  // Skip WebGL probe inside JSDOM/headless unit-test runtimes lacking ResizeObserver
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  if (ua.includes('jsdom') || typeof window.ResizeObserver !== 'function') {
    cachedWebGL2Support = false;
    return false;
  }

  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2', {
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) {
      cachedWebGL2Support = false;
      return false;
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedWebGL2Support = true;
    return true;
  } catch {
    cachedWebGL2Support = false;
    return false;
  }
}

export function resetWebGLProbeCacheForTesting(): void {
  cachedWebGL2Support = null;
}
