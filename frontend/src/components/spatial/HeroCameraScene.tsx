import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type StudioChapterIndex = 0 | 1 | 2;

export interface HeroCameraSceneProps {
  isDark: boolean;
  chapter: StudioChapterIndex;
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion?: boolean;
  onReadyChange?: (ready: boolean) => void;
}

const CHAPTER_VIEWS: Record<
  StudioChapterIndex,
  { side: number; elev: number; dist: number; yaw: number; pitch: number }
> = {
  // Centered X = 0 front-3/4 studio hero angle showcasing body, lens & FilmLab cassette evenly
  0: { side: 0, elev: 0.08, dist: 1.0, yaw: 0.24, pitch: 0.03 },
  // 02 Tight optical close-up highlighting sapphire-cyan coated 50mm f/1.4 elements
  1: { side: -0.05, elev: 0.04, dist: 0.85, yaw: -0.18, pitch: 0.05 },
  // 03 Top-deck angle highlighting brushed silver rewind, hot shoe & shutter dial
  2: { side: 0.06, elev: 0.24, dist: 0.92, yaw: 0.34, pitch: -0.04 },
};

function createPedestalGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
  grad.addColorStop(0, 'rgba(6, 182, 212, 0.36)');
  grad.addColorStop(0.3, 'rgba(56, 189, 248, 0.24)');
  grad.addColorStop(0.62, 'rgba(186, 230, 253, 0.14)');
  grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function StudioEnvAndControls({ isDark }: { isDark: boolean }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;

    return () => {
      scene.environment = null;
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    const updateEnv = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      scene.environmentIntensity = dark ? 1.24 : 1.42;
    };
    updateEnv();
    const mo = new MutationObserver(updateEnv);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [scene, isDark]);

  return null;
}

function StudioCameraRig({
  chapter,
  scrollProgressRef,
  reducedMotion,
  orbitStateRef,
  onReadyChange,
}: {
  chapter: StudioChapterIndex;
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
  orbitStateRef: React.MutableRefObject<{
    dragging: boolean;
    yawOffset: number;
    pitchOffset: number;
    velYaw: number;
    velPitch: number;
    hoverX: number;
    hoverY: number;
    smoothHoverX: number;
    smoothHoverY: number;
  }>;
  onReadyChange?: (ready: boolean) => void;
}) {
  const { camera, size: viewportSize } = useThree();
  const pivotGroupRef = useRef<THREE.Group>(null);
  const pedestalGroupRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const cyanGlintRef = useRef<THREE.DirectionalLight>(null);

  const loadedSceneRef = useRef<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const clipDurationRef = useRef<number>(4);
  const fitDistRef = useRef<number>(0.15);
  const modelRadiusRef = useRef<number>(0.08);
  const elapsedRef = useRef<number>(0);
  const smoothScrollRef = useRef<number>(0);
  const prevChapterRef = useRef<StudioChapterIndex>(chapter);
  const onReadyRef = useRef(onReadyChange);
  const [modelRoot, setModelRoot] = useState<THREE.Group | null>(null);
  const [themeDark, setThemeDark] = useState<boolean>(
    () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark',
  );
  const pedestalGlowTex = useMemo(() => createPedestalGlowTexture(), []);

  onReadyRef.current = onReadyChange;

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const sync = () => setThemeDark(document.documentElement.dataset.theme === 'dark');
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    if (prevChapterRef.current !== chapter) {
      prevChapterRef.current = chapter;
      orbitStateRef.current.velYaw = 0;
      orbitStateRef.current.velPitch = 0;
      orbitStateRef.current.yawOffset *= 0.25;
      orbitStateRef.current.pitchOffset *= 0.25;
    }
  }, [chapter, orbitStateRef]);

  useEffect(() => {
    return () => {
      pedestalGlowTex?.dispose();
    };
  }, [pedestalGlowTex]);

  // Keep perspective framing tight whenever container resizes
  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    if (!persp.isPerspectiveCamera) return;
    persp.fov = 33;
    persp.aspect = Math.max(viewportSize.width, 1) / Math.max(viewportSize.height, 1);
    persp.updateProjectionMatrix();
    const fovRad = THREE.MathUtils.degToRad(33);
    fitDistRef.current = (modelRadiusRef.current / Math.sin(fovRad / 2)) * 0.78;
  }, [camera, viewportSize.width, viewportSize.height]);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.register((parser) => {
      // Preserve HTMLImageElement-backed TextureLoader so strict connect-src CSP permits embedded GLB blob textures
      const imgTextureLoader = new THREE.TextureLoader(parser.options.manager);
      imgTextureLoader.setCrossOrigin(parser.options.crossOrigin);
      imgTextureLoader.setWithCredentials(parser.options.withCredentials);
      imgTextureLoader.setRequestHeader(parser.options.requestHeader);
      parser.textureLoader = imgTextureLoader;
      return { name: 'FILMLAB_CSP_TEXTURE_LOADER' };
    });

    loader.load(
      '/models/filmlab-analog-camera.glb',
      (gltf) => {
        if (cancelled) {
          disposeObjectTree(gltf.scene);
          return;
        }

        // Exact Box3 centering so geometric center sits locked at (0, 0, 0) inside pivotGroup
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const sphere = box.getBoundingSphere(new THREE.Sphere());
        gltf.scene.position.set(-center.x, -center.y, -center.z);

        const radius = Math.max(sphere.radius, 0.04);
        modelRadiusRef.current = radius;
        const fovRad = THREE.MathUtils.degToRad(33);
        const dist = (radius / Math.sin(fovRad / 2)) * 0.78;
        fitDistRef.current = dist;

        camera.position.set(0, dist * 0.08, dist);
        camera.lookAt(0, 0, 0);

        if (pedestalGroupRef.current) {
          const baseOffset = -size.y * 0.5 - Math.max(size.y * 0.24, radius * 0.14);
          pedestalGroupRef.current.position.set(0, baseOffset, 0);
          const pedScale = Math.max(size.x, size.z, radius * 1.65) * 0.72;
          pedestalGroupRef.current.scale.set(pedScale, pedScale, pedScale);
        }

        // Enhance brushed aluminum silver & deep coated crystal-aqua optical glass
        gltf.scene.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          node.castShadow = false;
          node.receiveShadow = false;
          const mat = node.material;
          if (!(mat instanceof THREE.MeshStandardMaterial)) return;

          const meshOrMat = `${node.name} ${mat.name}`;
          if (/lens|glass|optic|front|element/i.test(meshOrMat)) {
            node.material = new THREE.MeshPhysicalMaterial({
              name: mat.name || node.name,
              color: 0x061428,
              roughness: 0.025,
              metalness: 0.2,
              clearcoat: 1,
              clearcoatRoughness: 0.02,
              ior: 1.56,
              reflectivity: 1.0,
              specularIntensity: 1.0,
              specularColor: new THREE.Color('#06B6D4'),
              envMapIntensity: 1.85,
            });
            mat.dispose();
          } else if (mat.name === 'Mat_OpticalBaffle') {
            mat.color.set('#050a14');
            mat.roughness = 0.94;
            mat.metalness = 0.0;
            mat.envMapIntensity = 0.1;
          } else if (mat.name === 'Mat_Leatherette') {
            mat.envMapIntensity = 0.42;
          } else if (mat.name === 'Mat_BrushedChrome' || mat.metalness >= 0.45) {
            mat.envMapIntensity = 1.75;
          }
        });

        loadedSceneRef.current = gltf.scene;
        if (gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(gltf.scene);
          const action = mixer.clipAction(gltf.animations[0]);
          action.play();
          action.paused = true;
          mixerRef.current = mixer;
          clipDurationRef.current = Math.max(gltf.animations[0].duration, 0.1);
          mixer.setTime(0);
        }

        setModelRoot(gltf.scene);
        onReadyRef.current?.(true);
      },
      undefined,
      () => {
        if (!cancelled) onReadyRef.current?.(false);
      },
    );

    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      if (loadedSceneRef.current) {
        disposeObjectTree(loadedSceneRef.current);
        loadedSceneRef.current = null;
      }
    };
  }, [camera]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current;
    const orbit = orbitStateRef.current;

    orbit.smoothHoverX = THREE.MathUtils.damp(orbit.smoothHoverX, orbit.hoverX, 7.5, dt);
    orbit.smoothHoverY = THREE.MathUtils.damp(orbit.smoothHoverY, orbit.hoverY, 7.5, dt);

    smoothScrollRef.current = THREE.MathUtils.damp(
      smoothScrollRef.current,
      scrollProgressRef.current,
      5.2,
      dt,
    );
    const p = smoothScrollRef.current;
    if (mixerRef.current) {
      mixerRef.current.setTime(THREE.MathUtils.clamp(p * 0.45 + chapter * 0.2, 0, 0.995) * clipDurationRef.current);
    }

    if (!orbit.dragging) {
      orbit.yawOffset += orbit.velYaw * dt;
      orbit.pitchOffset = THREE.MathUtils.clamp(orbit.pitchOffset + orbit.velPitch * dt, -0.55, 0.55);
      orbit.velYaw *= Math.pow(0.05, dt);
      orbit.velPitch *= Math.pow(0.05, dt);
      const autoRotateSpeed = reducedMotion ? 0.08 : 0.22;
      orbit.yawOffset += autoRotateSpeed * dt;
    }

    const view = CHAPTER_VIEWS[chapter];
    const d = fitDistRef.current;
    const floatAmp = reducedMotion ? 0.008 : 0.02;
    const floatY = Math.sin(t * 1.15) * (d * floatAmp);
    const breathTilt = reducedMotion ? 0 : Math.cos(t * 0.8) * 0.026;
    const breathRoll = reducedMotion ? 0 : Math.sin(t * 0.65) * 0.014;

    const goalPosX = d * (view.side + orbit.smoothHoverX * 0.075);
    const goalPosY = d * (view.elev - orbit.smoothHoverY * 0.06 + (p - 0.5) * 0.04);
    const goalPosZ = d * (view.dist - Math.sin(p * Math.PI) * 0.05);

    camera.position.x = THREE.MathUtils.damp(camera.position.x, goalPosX, 5.2, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goalPosY, 5.2, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goalPosZ, 5.2, dt);
    camera.lookAt(0, 0, 0);

    if (rimLightRef.current) {
      rimLightRef.current.position.set(-0.52 + Math.sin(t * 0.65) * 0.16, 0.4, -0.44);
    }
    if (cyanGlintRef.current) {
      cyanGlintRef.current.position.set(0.3 + orbit.smoothHoverX * 0.26, 0.18 - orbit.smoothHoverY * 0.18, 0.48);
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = t * 0.22;
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = -t * 0.14;
      const ripple = 1 + Math.sin(t * 1.15) * 0.014;
      outerRingRef.current.scale.set(ripple, ripple, 1);
    }

    if (pivotGroupRef.current) {
      const targetRotY = view.yaw + orbit.yawOffset + (p - 0.5) * 0.22 + orbit.smoothHoverX * 0.14;
      const targetRotX = THREE.MathUtils.clamp(
        view.pitch + orbit.pitchOffset + breathTilt + orbit.smoothHoverY * 0.08,
        -0.55,
        0.55,
      );
      pivotGroupRef.current.position.set(0, floatY, 0);
      pivotGroupRef.current.rotation.y = THREE.MathUtils.damp(
        pivotGroupRef.current.rotation.y,
        targetRotY,
        orbit.dragging ? 16 : 6.5,
        dt,
      );
      pivotGroupRef.current.rotation.x = THREE.MathUtils.damp(
        pivotGroupRef.current.rotation.x,
        targetRotX,
        orbit.dragging ? 16 : 6.5,
        dt,
      );
      pivotGroupRef.current.rotation.z = THREE.MathUtils.damp(
        pivotGroupRef.current.rotation.z,
        breathRoll - orbit.smoothHoverX * 0.025,
        5.5,
        dt,
      );
    }
  });

  return (
    <>
      {/* 3-Point Optical Studio Lighting: Soft Ice Fill + Crisp Silver Key + Cool Aqua Rim */}
      <hemisphereLight
        args={[themeDark ? '#E0F2FE' : '#F4FAFF', themeDark ? '#0B1F3A' : '#BAE6FD', themeDark ? 0.56 : 0.92]}
      />
      <directionalLight position={[0.54, 0.66, 0.56]} intensity={themeDark ? 2.35 : 2.55} color="#FFFFFF" />
      <directionalLight position={[-0.5, -0.14, 0.44]} intensity={themeDark ? 0.8 : 1.05} color="#E0F2FE" />
      <directionalLight
        ref={rimLightRef}
        position={[-0.52, 0.4, -0.44]}
        intensity={themeDark ? 3.15 : 2.75}
        color="#38BDF8"
      />
      <directionalLight
        ref={cyanGlintRef}
        position={[0.3, 0.18, 0.48]}
        intensity={themeDark ? 1.45 : 1.25}
        color="#06B6D4"
      />
      <group ref={pivotGroupRef} position={[0, 0, 0]}>
        {modelRoot ? <primitive object={modelRoot} /> : null}
      </group>
      {/* Reflective Crystal Water Plinth & Concentric Optical Rings */}
      <group ref={pedestalGroupRef} position={[0, -0.055, 0]}>
        {pedestalGlowTex && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
            <planeGeometry args={[2.0, 2.0]} />
            <meshBasicMaterial
              map={pedestalGlowTex}
              transparent
              depthWrite={false}
              opacity={themeDark ? 0.72 : 0.68}
            />
          </mesh>
        )}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
          <circleGeometry args={[0.74, 72]} />
          <meshPhysicalMaterial
            color={themeDark ? '#0B2545' : '#E0F2FE'}
            roughness={0.06}
            metalness={0.14}
            clearcoat={1}
            clearcoatRoughness={0.03}
            ior={1.48}
            reflectivity={0.98}
            envMapIntensity={themeDark ? 1.55 : 1.95}
            transparent
            opacity={themeDark ? 0.34 : 0.44}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={innerRingRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.642, 84]} />
          <meshBasicMaterial
            color={themeDark ? '#38BDF8' : '#0284C7'}
            transparent
            opacity={themeDark ? 0.72 : 0.52}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={outerRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
          <ringGeometry args={[0.84, 0.854, 84]} />
          <meshBasicMaterial
            color={themeDark ? '#22D3EE' : '#06B6D4'}
            transparent
            opacity={themeDark ? 0.38 : 0.42}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </>
  );
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        for (const key of Object.keys(m)) {
          const val = (m as unknown as Record<string, unknown>)[key];
          if (val instanceof THREE.Texture) {
            val.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}

export function HeroCameraScene({
  isDark,
  chapter,
  scrollProgressRef,
  reducedMotion = false,
  onReadyChange,
}: HeroCameraSceneProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [draggingUi, setDraggingUi] = useState(false);
  const dragPointerRef = useRef<{ id: number; lastX: number; lastY: number; lastT: number } | null>(null);
  const orbitStateRef = useRef({
    dragging: false,
    yawOffset: 0,
    pitchOffset: 0,
    velYaw: 0,
    velPitch: 0,
    hoverX: 0,
    hoverY: 0,
    smoothHoverX: 0,
    smoothHoverY: 0,
  });

  const [isVisible, setIsVisible] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  );

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onVis = () => setIsTabVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragPointerRef.current = {
      id: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
    };
    orbitStateRef.current.dragging = true;
    orbitStateRef.current.velYaw = 0;
    orbitStateRef.current.velPitch = 0;
    setDraggingUi(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragPointerRef.current;
    const width = Math.max(wrapRef.current?.clientWidth ?? 360, 1);
    const height = Math.max(wrapRef.current?.clientHeight ?? 280, 1);

    if (drag && orbitStateRef.current.dragging) {
      const now = performance.now();
      const dtSec = Math.max((now - drag.lastT) / 1000, 0.008);
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      const dYaw = (dx / width) * Math.PI * 1.9;
      const dPitch = (dy / height) * 1.45;

      orbitStateRef.current.yawOffset += dYaw;
      orbitStateRef.current.pitchOffset = THREE.MathUtils.clamp(
        orbitStateRef.current.pitchOffset + dPitch,
        -0.55,
        0.55,
      );
      orbitStateRef.current.velYaw = THREE.MathUtils.clamp(dYaw / dtSec, -10, 10);
      orbitStateRef.current.velPitch = THREE.MathUtils.clamp(dPitch / dtSec, -4, 4);

      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.lastT = now;
      return;
    }

    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    orbitStateRef.current.hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    orbitStateRef.current.hoverY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerRef.current) {
      e.currentTarget.releasePointerCapture?.(dragPointerRef.current.id);
      dragPointerRef.current = null;
    }
    orbitStateRef.current.dragging = false;
    setDraggingUi(false);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    endDrag(e);
    orbitStateRef.current.hoverX = 0;
    orbitStateRef.current.hoverY = 0;
  };

  const shouldRunLoop = isVisible && isTabVisible;

  return (
    <div
      ref={wrapRef}
      className="fl-studio-canvas-wrap"
      style={{
        pointerEvents: 'auto',
        touchAction: 'pan-y',
        cursor: draggingUi ? 'grabbing' : 'grab',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={handlePointerLeave}
    >
      <Canvas
        dpr={[1, 1.5]}
        frameloop={shouldRunLoop ? 'always' : 'never'}
        camera={{ position: [0, 0.015, 0.16], fov: 33, near: 0.01, far: 15 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          gl.shadowMap.enabled = false;
        }}
      >
        <StudioEnvAndControls isDark={isDark} />
        <StudioCameraRig
          chapter={chapter}
          scrollProgressRef={scrollProgressRef}
          reducedMotion={reducedMotion}
          orbitStateRef={orbitStateRef}
          onReadyChange={onReadyChange}
        />
      </Canvas>
    </div>
  );
}

export default HeroCameraScene;
