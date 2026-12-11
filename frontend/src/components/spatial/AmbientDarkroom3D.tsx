import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { isWebGL2Available } from './WebGLCapabilityGuard';

const BOKEH_COUNT = 92;

const WATER_SILK_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const WATER_SILK_FRAGMENT = `
uniform float uTime;
uniform float uScroll;
uniform float uAspect;
uniform float uIsDark;
uniform vec2 uMouse;
uniform vec3 uMist;
uniform vec3 uCerulean;
uniform vec3 uSkyIce;
uniform vec3 uAquaRibbon;
uniform vec3 uCyanGlow;
uniform vec3 uDeepMist;
uniform vec3 uDeepSea;
uniform vec3 uDeepCyan;
varying vec2 vUv;

void main() {
  vec2 centered = vUv - 0.5;
  vec2 p = centered * vec2(uAspect, 1.0);
  vec2 warp = p + uMouse * 0.042;

  float t = uTime * 0.32;
  float flow = uScroll * 0.14;

  vec2 q = vec2(
    sin(warp.x * 1.85 + warp.y * 1.25 + t + flow),
    cos(warp.y * 2.05 - warp.x * 1.15 + t * 0.86)
  );
  vec2 r = vec2(
    sin((warp.x + q.x * 0.34) * 2.7 - t * 0.72),
    cos((warp.y + q.y * 0.34) * 2.5 + t * 0.64 - flow * 0.55)
  );

  float bandA = smoothstep(-0.35, 0.9, sin(warp.x * 2.15 - warp.y * 1.5 + q.x * 0.92 + t * 0.88));
  float bandB = smoothstep(-0.28, 0.92, cos(warp.x * 1.65 + warp.y * 2.1 + r.y * 0.88 - t * 0.74));
  float silkMix = clamp(bandA * 0.56 + bandB * 0.44, 0.0, 1.0);

  float c1 = abs(sin((warp.x + q.x * 0.26) * 3.5 + t) + cos((warp.y + r.x * 0.26) * 3.3 - t * 0.82));
  float c2 = abs(cos((warp.x - r.y * 0.22) * 4.2 - t * 0.58) + sin((warp.y + q.y * 0.22) * 3.9 + t * 0.76));
  float caustic = pow(clamp(1.0 - min(c1, c2) * 0.52, 0.0, 1.0), 3.4);

  // Soft radial edge fade so body copy and surfaces keep effortless contrast
  float radial = length(centered * vec2(1.08, 1.04));
  float vignette = smoothstep(0.96, 0.14, radial);
  float ribbonSweep = smoothstep(0.0, 0.56, 0.68 - abs(centered.y * 0.82));
  float mask = clamp(vignette * (0.44 + 0.56 * ribbonSweep), 0.0, 1.0);

  vec3 lightCol = mix(uMist, uCerulean, smoothstep(0.12, 0.78, silkMix));
  lightCol = mix(lightCol, uSkyIce, smoothstep(0.32, 0.94, bandA * 0.62 + bandB * 0.38));
  lightCol = mix(lightCol, uAquaRibbon, caustic * 0.54);
  lightCol = mix(lightCol, uCyanGlow, pow(caustic, 1.8) * 0.36);
  lightCol = mix(uMist, lightCol, mask);

  vec3 darkCol = mix(uDeepMist, uDeepSea, silkMix * 0.72);
  darkCol = mix(darkCol, uCyanGlow, caustic * 0.28);
  darkCol = mix(darkCol, uDeepCyan, pow(caustic, 2.0) * 0.22);
  darkCol = mix(uDeepMist, darkCol, mask * 0.84);

  vec3 col = mix(lightCol, darkCol, uIsDark);
  float alpha = mix(0.22 + 0.66 * mask, 0.2 + 0.58 * mask, uIsDark);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

function createBokehTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.36, 'rgba(224, 242, 254, 0.66)');
  grad.addColorStop(0.72, 'rgba(125, 211, 252, 0.22)');
  grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Luminous Water-Silk GLSL shader background + floating silver-aqua bokeh particles:
 * - Light Mode (Mệnh Thủy + Kim sinh Thủy): Serene #F4FAFF Pearl Ice mist with #E0F2FE/#BAE6FD/#7DD3FC/#38BDF8 wave ribbons
 * - Dark Mode (Thủy Đêm): Translucent deep ocean silk caustics with #38BDF8/#22D3EE glints
 * Zero React setState inside animation loop; pauses cleanly when tab is hidden.
 */
export function AmbientDarkroom3D() {
  const canRender =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    !/jsdom/i.test(navigator.userAgent) &&
    isWebGL2Available();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canRender) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return undefined;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 30);
    camera.position.z = 5.4;

    // Layer 1: Fullscreen Luminous Water-Silk Shader Quad
    const silkGeo = new THREE.PlaneGeometry(2, 2);
    const silkUniforms = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
      uIsDark: { value: document.documentElement.dataset.theme === 'dark' ? 1.0 : 0.0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uMist: { value: new THREE.Color('#F4FAFF') },
      uCerulean: { value: new THREE.Color('#E0F2FE') },
      uSkyIce: { value: new THREE.Color('#BAE6FD') },
      uAquaRibbon: { value: new THREE.Color('#7DD3FC') },
      uCyanGlow: { value: new THREE.Color('#38BDF8') },
      uDeepMist: { value: new THREE.Color('#030917') },
      uDeepSea: { value: new THREE.Color('#0C2D59') },
      uDeepCyan: { value: new THREE.Color('#22D3EE') },
    };

    const silkMat = new THREE.ShaderMaterial({
      uniforms: silkUniforms,
      vertexShader: WATER_SILK_VERTEX,
      fragmentShader: WATER_SILK_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    const silkQuad = new THREE.Mesh(silkGeo, silkMat);
    silkQuad.frustumCulled = false;
    silkQuad.renderOrder = -10;
    scene.add(silkQuad);

    // Layer 2: Subtle floating silver-aqua bokeh particles with gentle mouse parallax
    const pPositions = new Float32Array(BOKEH_COUNT * 3);
    for (let i = 0; i < BOKEH_COUNT; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 14;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 8.5;
      pPositions[i * 3 + 2] = -0.6 - Math.random() * 5.2;
    }
    const pColorAttr = new THREE.BufferAttribute(new Float32Array(BOKEH_COUNT * 3), 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    pGeo.setAttribute('color', pColorAttr);

    const bokehTex = createBokehTexture();
    const pMat = new THREE.PointsMaterial({
      map: bokehTex ?? undefined,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    const bokehPoints = new THREE.Points(pGeo, pMat);
    bokehPoints.renderOrder = 1;
    scene.add(bokehPoints);

    const applyThemePalette = () => {
      const isDark = document.documentElement.dataset.theme === 'dark';
      silkUniforms.uIsDark.value = isDark ? 1.0 : 0.0;

      const palette = isDark
        ? [new THREE.Color('#E2E8F0'), new THREE.Color('#38BDF8'), new THREE.Color('#22D3EE')]
        : [new THREE.Color('#FFFFFF'), new THREE.Color('#BAE6FD'), new THREE.Color('#7DD3FC')];

      for (let i = 0; i < BOKEH_COUNT; i++) {
        const c = palette[i % 3];
        pColorAttr.setXYZ(i, c.r, c.g, c.b);
      }
      pColorAttr.needsUpdate = true;
      pMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
      pMat.size = isDark ? 0.2 : 0.24;
      pMat.opacity = isDark ? 0.42 : 0.55;
      pMat.needsUpdate = true;
    };

    applyThemePalette();

    const mo = new MutationObserver(applyThemePalette);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const state = {
      mx: 0,
      my: 0,
      smx: 0,
      smy: 0,
      scrollY: window.scrollY,
      scrollPhase: 0,
      rafId: 0,
      elapsed: 0,
      lastTime: performance.now(),
    };

    const onPointerMove = (e: PointerEvent) => {
      state.mx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      state.my = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    };

    const onScroll = () => {
      const nextY = window.scrollY;
      state.scrollPhase += THREE.MathUtils.clamp((nextY - state.scrollY) * 0.0025, -0.35, 0.35);
      state.scrollY = nextY;
    };

    const onResize = () => {
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, 1);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      silkUniforms.uAspect.value = aspect;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
    };

    const tick = (now: number) => {
      state.rafId = 0;
      if (document.hidden) return;
      const dt = Math.min((now - state.lastTime) / 1000, 0.05);
      state.lastTime = now;
      state.elapsed += dt;

      state.smx = THREE.MathUtils.lerp(state.smx, state.mx, Math.min(dt * 3.2, 1));
      state.smy = THREE.MathUtils.lerp(state.smy, state.my, Math.min(dt * 3.2, 1));
      state.scrollPhase = THREE.MathUtils.lerp(state.scrollPhase, state.scrollY * 0.0018, Math.min(dt * 3.5, 1));

      silkUniforms.uTime.value = state.elapsed;
      silkUniforms.uScroll.value = state.scrollPhase;
      silkUniforms.uMouse.value.set(state.smx, -state.smy);

      const t = state.elapsed;
      bokehPoints.rotation.y = state.smx * 0.065 + Math.sin(t * 0.12) * 0.035;
      bokehPoints.rotation.x = -state.smy * 0.05;
      bokehPoints.position.y = Math.sin(t * 0.28) * 0.16 - (state.scrollY % 1200) * 0.00045;

      renderer.render(scene, camera);
      state.rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden && state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      } else if (!document.hidden && !state.rafId) {
        state.lastTime = performance.now();
        state.rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) {
      state.rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      mo.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      silkGeo.dispose();
      silkMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      bokehTex?.dispose();
      renderer.dispose();
    };
  }, [canRender]);

  if (!canRender) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fl-ambient-3d-canvas"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 0, pointerEvents: 'none' }}
    />
  );
}

export default AmbientDarkroom3D;
