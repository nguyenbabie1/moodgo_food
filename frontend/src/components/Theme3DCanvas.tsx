import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { WeatherTheme } from '../context/WeatherThemeContext';

interface Theme3DCanvasProps {
  theme: WeatherTheme;
  className?: string;
}

interface ParticleLayerState {
  points: THREE.Points;
  material: THREE.PointsMaterial;
  baseSize: number;
  baseOpacity: number;
  velocities: Float32Array;
  phases: Float32Array;
  baseColors: Float32Array;
  count: number;
  boundsX: number;
  boundsY: number;
  zMin: number;
  zMax: number;
  swayAmp: number;
  swayFreq: number;
  twinkleAmp: number;
  twinkleSpeed: number;
  pulseSizeAmp: number;
}

interface FireworkBurst {
  originX: number;
  originY: number;
  originZ: number;
  age: number;
  lifetime: number;
}

interface ThemeVisualPreset {
  bokehPalette: number[];
  bokehCount: number;
  bokehSize: number;
  bokehOpacity: number;
  bokehDriftY: [number, number];
  starPalette: number[];
  starCount: number;
  starSize: number;
  starOpacity: number;
  midSprite: 'snow' | 'petal' | 'bokeh' | 'star' | 'fireworks' | 'rain';
  midPalette: number[];
  midCount: number;
  midSize: number;
  midOpacity: number;
  midDriftX: [number, number];
  midDriftY: [number, number];
  midSwayAmp: number;
}

const THEME_PRESETS: Record<WeatherTheme, ThemeVisualPreset> = {
  christmas: {
    bokehPalette: [0xfef08a, 0xfbbf24, 0xfca5a5, 0xfffbeb],
    bokehCount: 34,
    bokehSize: 1.95,
    bokehOpacity: 0.25,
    bokehDriftY: [0.06, 0.16],
    starPalette: [0xffffff, 0xfef9c3, 0xfde047, 0xe0f2fe],
    starCount: 120,
    starSize: 0.34,
    starOpacity: 0.82,
    midSprite: 'snow',
    midPalette: [0xffffff, 0xe0f2fe, 0xfef3c7, 0xdbeafe],
    midCount: 190,
    midSize: 0.48,
    midOpacity: 0.85,
    midDriftX: [-0.22, 0.22],
    midDriftY: [-1.1, -0.52],
    midSwayAmp: 0.42,
  },
  tet: {
    bokehPalette: [0xfde047, 0xfb923c, 0xfda4af, 0xfef08a],
    bokehCount: 36,
    bokehSize: 2.0,
    bokehOpacity: 0.26,
    bokehDriftY: [0.08, 0.2],
    starPalette: [0xfef08a, 0xfbbf24, 0xffffff, 0xfecdd3],
    starCount: 115,
    starSize: 0.34,
    starOpacity: 0.8,
    midSprite: 'petal',
    midPalette: [0xfda4af, 0xfbcfe8, 0xfde047, 0xfed7aa],
    midCount: 140,
    midSize: 0.56,
    midOpacity: 0.78,
    midDriftX: [0.12, 0.42],
    midDriftY: [-0.55, -0.22],
    midSwayAmp: 0.55,
  },
  halloween: {
    bokehPalette: [0xc084fc, 0xa855f7, 0xfb923c, 0xf59e0b],
    bokehCount: 34,
    bokehSize: 2.1,
    bokehOpacity: 0.27,
    bokehDriftY: [0.08, 0.22],
    starPalette: [0xe9d5ff, 0xfed7aa, 0xc084fc, 0xffffff],
    starCount: 110,
    starSize: 0.32,
    starOpacity: 0.78,
    midSprite: 'bokeh',
    midPalette: [0xc084fc, 0xfb923c, 0xa855f7, 0xfde047],
    midCount: 120,
    midSize: 0.52,
    midOpacity: 0.68,
    midDriftX: [-0.18, 0.18],
    midDriftY: [0.18, 0.48],
    midSwayAmp: 0.45,
  },
  valentine: {
    bokehPalette: [0xfda4af, 0xfb7185, 0xfde68a, 0xffe4e6],
    bokehCount: 38,
    bokehSize: 2.15,
    bokehOpacity: 0.27,
    bokehDriftY: [0.08, 0.22],
    starPalette: [0xfff1f2, 0xfda4af, 0xfef08a, 0xffffff],
    starCount: 120,
    starSize: 0.34,
    starOpacity: 0.8,
    midSprite: 'petal',
    midPalette: [0xfb7185, 0xfda4af, 0xfecdd3, 0xfde68a],
    midCount: 135,
    midSize: 0.54,
    midOpacity: 0.76,
    midDriftX: [-0.16, 0.24],
    midDriftY: [0.18, 0.52],
    midSwayAmp: 0.5,
  },
  midautumn: {
    bokehPalette: [0xfde047, 0xfbbf24, 0xf59e0b, 0xfef3c7],
    bokehCount: 36,
    bokehSize: 2.1,
    bokehOpacity: 0.28,
    bokehDriftY: [0.12, 0.28],
    starPalette: [0xfef9c3, 0xfde047, 0xffffff, 0xfed7aa],
    starCount: 130,
    starSize: 0.35,
    starOpacity: 0.85,
    midSprite: 'bokeh',
    midPalette: [0xfde047, 0xfbbf24, 0xfb923c, 0xfef08a],
    midCount: 130,
    midSize: 0.58,
    midOpacity: 0.72,
    midDriftX: [-0.14, 0.14],
    midDriftY: [0.28, 0.68],
    midSwayAmp: 0.36,
  },
  newyear: {
    bokehPalette: [0x22d3ee, 0xfde047, 0xf472b6, 0x60a5fa],
    bokehCount: 32,
    bokehSize: 1.9,
    bokehOpacity: 0.24,
    bokehDriftY: [0.08, 0.18],
    starPalette: [0xffffff, 0x67e8f9, 0xfef08a, 0xf9a8d4],
    starCount: 135,
    starSize: 0.36,
    starOpacity: 0.86,
    midSprite: 'fireworks',
    midPalette: [0xfde047, 0x22d3ee, 0xf472b6, 0x60a5fa, 0xfbbf24],
    midCount: 280,
    midSize: 0.44,
    midOpacity: 0.92,
    midDriftX: [0, 0],
    midDriftY: [0, 0],
    midSwayAmp: 0,
  },
  hot: {
    bokehPalette: [0xfef08a, 0x7dd3fc, 0xbae6fd, 0xffffff],
    bokehCount: 30,
    bokehSize: 2.0,
    bokehOpacity: 0.22,
    bokehDriftY: [0.06, 0.16],
    starPalette: [0xffffff, 0xfef9c3, 0xbae6fd, 0x67e8f9],
    starCount: 100,
    starSize: 0.32,
    starOpacity: 0.74,
    midSprite: 'bokeh',
    midPalette: [0xfde047, 0x38bdf8, 0x67e8f9, 0xfef08a],
    midCount: 105,
    midSize: 0.46,
    midOpacity: 0.62,
    midDriftX: [-0.12, 0.18],
    midDriftY: [0.14, 0.36],
    midSwayAmp: 0.34,
  },
  rainy: {
    bokehPalette: [0xfbbf24, 0xfde68a, 0x93c5fd, 0xfb923c],
    bokehCount: 34,
    bokehSize: 2.15,
    bokehOpacity: 0.24,
    bokehDriftY: [-0.08, 0.08],
    starPalette: [0xbae6fd, 0xfef3c7, 0xe2e8f0],
    starCount: 75,
    starSize: 0.26,
    starOpacity: 0.55,
    midSprite: 'rain',
    midPalette: [0xe2e8f0, 0xbae6fd, 0xfde68a],
    midCount: 250,
    midSize: 0.4,
    midOpacity: 0.44,
    midDriftX: [-0.22, -0.22],
    midDriftY: [-14, -9],
    midSwayAmp: 0,
  },
  cool: {
    bokehPalette: [0x6ee7b7, 0xa7f3d0, 0xd1fae5, 0xfef9c3],
    bokehCount: 32,
    bokehSize: 2.0,
    bokehOpacity: 0.23,
    bokehDriftY: [0.04, 0.14],
    starPalette: [0xffffff, 0xa7f3d0, 0x6ee7b7, 0xfef9c3],
    starCount: 105,
    starSize: 0.32,
    starOpacity: 0.76,
    midSprite: 'petal',
    midPalette: [0x6ee7b7, 0x34d399, 0xa7f3d0, 0xecfdf5],
    midCount: 115,
    midSize: 0.48,
    midOpacity: 0.68,
    midDriftX: [0.14, 0.36],
    midDriftY: [-0.24, 0.12],
    midSwayAmp: 0.48,
  },
};

/**
 * Procedural Texture 1: Cinematic circular lens bokeh with soft luminous rim.
 */
function createBokehTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const half = size / 2;

    // Dreamy soft interior glow
    const fillGrad = ctx.createRadialGradient(half, half, 0, half, half, half);
    fillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    fillGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.28)');
    fillGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0.52)');
    fillGrad.addColorStop(0.86, 'rgba(255, 255, 255, 0.18)');
    fillGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = fillGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle aperture highlight ring
    ctx.beginPath();
    ctx.arc(half, half, half * 0.74, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Procedural Texture 2: Ultra-fine 4-point twinkling starlight sparkle.
 */
function createStarSparkleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const half = size / 2;

    // Luminous core halo
    const coreGrad = ctx.createRadialGradient(
      half,
      half,
      0,
      half,
      half,
      half * 0.55
    );
    coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    coreGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.65)');
    coreGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.12)');
    coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGrad;
    ctx.fillRect(0, 0, size, size);

    // 4-point tapered light rays (horizontal & vertical)
    const drawRay = (angleRad: number, length: number, thickness: number) => {
      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(angleRad);
      const grad = ctx.createLinearGradient(-length, 0, length, 0);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.35)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
      grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.35)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-length, 0);
      ctx.quadraticCurveTo(0, -thickness, length, 0);
      ctx.quadraticCurveTo(0, thickness, -length, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    drawRay(0, half * 0.92, 3.2);
    drawRay(Math.PI / 2, half * 0.92, 3.2);
    drawRay(Math.PI / 4, half * 0.42, 1.5);
    drawRay(-Math.PI / 4, half * 0.42, 1.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Procedural Texture 3: Organic soft snow crystal or blossom petal sprite.
 */
function createOrganicSpriteTexture(
  variant: 'snow' | 'petal'
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const half = size / 2;

    if (variant === 'snow') {
      // Soft atmospheric snow glow
      const glow = ctx.createRadialGradient(half, half, 0, half, half, half);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      glow.addColorStop(0.35, 'rgba(224, 242, 254, 0.55)');
      glow.addColorStop(0.72, 'rgba(224, 242, 254, 0.12)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      // Feathered 6-arm crystal branches
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3;
        ctx.save();
        ctx.translate(half, half);
        ctx.rotate(angle);

        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(36, 0);
        ctx.stroke();

        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(26, -8);
        ctx.moveTo(18, 0);
        ctx.lineTo(26, 8);
        ctx.stroke();

        ctx.restore();
      }
    } else {
      // Organic soft blossom petal with subtle luminous halo
      const halo = ctx.createRadialGradient(
        half,
        half,
        0,
        half,
        half,
        half * 0.9
      );
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      halo.addColorStop(0.6, 'rgba(255, 255, 255, 0.14)');
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(-Math.PI / 6);

      const petalGrad = ctx.createRadialGradient(0, -4, 2, 0, 0, 34);
      petalGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      petalGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.72)');
      petalGrad.addColorStop(1, 'rgba(255, 255, 255, 0.08)');

      ctx.fillStyle = petalGrad;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.bezierCurveTo(26, -20, 24, 18, 0, 30);
      ctx.bezierCurveTo(-24, 18, -26, -20, 0, -32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickPaletteColor(palette: number[]): THREE.Color {
  const hex = palette[Math.floor(Math.random() * palette.length)];
  return new THREE.Color(hex);
}

export function Theme3DCanvas({ theme, className = '' }: Theme3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Respect prefers-reduced-motion strictly
    const reducedMotionQuery = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );
    if (reducedMotionQuery.matches) {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      // Graceful silent fallback when WebGL is unavailable
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);

    const domElement = renderer.domElement;
    domElement.style.width = '100%';
    domElement.style.height = '100%';
    domElement.style.display = 'block';
    container.appendChild(domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.set(0, 0, 14);

    // Track disposable GPU resources for 100% leak-free cleanup
    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const texturesToDispose: THREE.Texture[] = [];

    const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometriesToDispose.push(g);
      return g;
    };
    const registerMat = <T extends THREE.Material>(m: T): T => {
      materialsToDispose.push(m);
      return m;
    };
    const registerTex = <T extends THREE.Texture>(t: T): T => {
      texturesToDispose.push(t);
      return t;
    };

    const preset = THEME_PRESETS[theme];

    // Create shared procedural sprite textures
    const bokehTex = registerTex(createBokehTexture());
    const starTex = registerTex(createStarSparkleTexture());
    const organicTex =
      preset.midSprite === 'snow' || preset.midSprite === 'petal'
        ? registerTex(createOrganicSpriteTexture(preset.midSprite))
        : null;

    const layers: ParticleLayerState[] = [];

    const createParticleLayer = (opts: {
      count: number;
      palette: number[];
      size: number;
      opacity: number;
      texture: THREE.CanvasTexture;
      boundsX: number;
      boundsY: number;
      zMin: number;
      zMax: number;
      vxRange: [number, number];
      vyRange: [number, number];
      vzRange: [number, number];
      swayAmp: number;
      swayFreq: number;
      twinkleAmp: number;
      twinkleSpeed: number;
      pulseSizeAmp: number;
    }): ParticleLayerState => {
      const { count, palette, boundsX, boundsY, zMin, zMax } = opts;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const baseColors = new Float32Array(count * 3);
      const velocities = new Float32Array(count * 3);
      const phases = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        positions[i3] = randomRange(-boundsX, boundsX);
        positions[i3 + 1] = randomRange(-boundsY, boundsY);
        positions[i3 + 2] = randomRange(zMin, zMax);

        const c = pickPaletteColor(palette);
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;
        baseColors[i3] = c.r;
        baseColors[i3 + 1] = c.g;
        baseColors[i3 + 2] = c.b;

        velocities[i3] = randomRange(opts.vxRange[0], opts.vxRange[1]);
        velocities[i3 + 1] = randomRange(opts.vyRange[0], opts.vyRange[1]);
        velocities[i3 + 2] = randomRange(opts.vzRange[0], opts.vzRange[1]);

        phases[i] = Math.random() * Math.PI * 2;
      }

      const geo = registerGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = registerMat(
        new THREE.PointsMaterial({
          size: opts.size,
          map: opts.texture,
          vertexColors: true,
          transparent: true,
          opacity: opts.opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          sizeAttenuation: true,
        })
      );

      const points = new THREE.Points(geo, mat);
      scene.add(points);

      const layerState: ParticleLayerState = {
        points,
        material: mat,
        baseSize: opts.size,
        baseOpacity: opts.opacity,
        velocities,
        phases,
        baseColors,
        count,
        boundsX,
        boundsY,
        zMin,
        zMax,
        swayAmp: opts.swayAmp,
        swayFreq: opts.swayFreq,
        twinkleAmp: opts.twinkleAmp,
        twinkleSpeed: opts.twinkleSpeed,
        pulseSizeAmp: opts.pulseSizeAmp,
      };
      layers.push(layerState);
      return layerState;
    };

    // LAYER 1: Foreground Soft Depth-of-Field Lens Bokeh (large, dreamy, near camera)
    createParticleLayer({
      count: preset.bokehCount,
      palette: preset.bokehPalette,
      size: preset.bokehSize,
      opacity: preset.bokehOpacity,
      texture: bokehTex,
      boundsX: 15,
      boundsY: 9,
      zMin: 1.8,
      zMax: 6.4,
      vxRange: [-0.14, 0.14],
      vyRange: preset.bokehDriftY,
      vzRange: [-0.06, 0.06],
      swayAmp: 0.28,
      swayFreq: 0.55,
      twinkleAmp: 0.28,
      twinkleSpeed: 1.15,
      pulseSizeAmp: 0.06,
    });

    // LAYER 2: Deep Background Twinkling 4-Point Starlight (distant, shimmering)
    createParticleLayer({
      count: preset.starCount,
      palette: preset.starPalette,
      size: preset.starSize,
      opacity: preset.starOpacity,
      texture: starTex,
      boundsX: 18,
      boundsY: 11,
      zMin: -7.5,
      zMax: -1.6,
      vxRange: [-0.04, 0.04],
      vyRange: [-0.03, 0.05],
      vzRange: [0, 0],
      swayAmp: 0.08,
      swayFreq: 0.4,
      twinkleAmp: 0.55,
      twinkleSpeed: 2.4,
      pulseSizeAmp: 0,
    });

    // LAYER 3: Midground Theme-Signature Layer (organic sprites, fireworks, or rain streaks)
    let fireworkPoints: THREE.Points | null = null;
    const fireworkBursts: FireworkBurst[] = [];
    let fireworkDirs: Float32Array | null = null;
    let fireworkBurstIdx: Uint8Array | null = null;
    let fireworkBaseColors: Float32Array | null = null;

    let rainLines: THREE.LineSegments | null = null;
    let rainSpeeds: Float32Array | null = null;
    let rainLengths: Float32Array | null = null;
    const RAIN_BOUNDS_X = 16;
    const RAIN_BOUNDS_Y = 9.5;

    if (preset.midSprite === 'fireworks') {
      const count = preset.midCount;
      const BURST_COUNT = 4;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      fireworkBaseColors = new Float32Array(count * 3);
      fireworkDirs = new Float32Array(count * 3);
      fireworkBurstIdx = new Uint8Array(count);

      for (let b = 0; b < BURST_COUNT; b++) {
        fireworkBursts.push({
          originX: randomRange(-8.5, 8.5),
          originY: randomRange(0.4, 4.8),
          originZ: randomRange(-2.5, 3.2),
          age: (b / BURST_COUNT) * 2.8,
          lifetime: randomRange(2.5, 3.4),
        });
      }

      for (let i = 0; i < count; i++) {
        const bIdx = i % BURST_COUNT;
        fireworkBurstIdx[i] = bIdx;

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = randomRange(1.5, 3.5);
        const i3 = i * 3;

        fireworkDirs[i3] = Math.sin(phi) * Math.cos(theta) * speed;
        fireworkDirs[i3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
        fireworkDirs[i3 + 2] = Math.cos(phi) * speed * 0.65;

        const burst = fireworkBursts[bIdx];
        positions[i3] = burst.originX;
        positions[i3 + 1] = burst.originY;
        positions[i3 + 2] = burst.originZ;

        const c = pickPaletteColor(preset.midPalette);
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;
        fireworkBaseColors[i3] = c.r;
        fireworkBaseColors[i3 + 1] = c.g;
        fireworkBaseColors[i3 + 2] = c.b;
      }

      const fwGeo = registerGeo(new THREE.BufferGeometry());
      fwGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      fwGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const fwMat = registerMat(
        new THREE.PointsMaterial({
          size: preset.midSize,
          map: starTex,
          vertexColors: true,
          transparent: true,
          opacity: preset.midOpacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          sizeAttenuation: true,
        })
      );

      fireworkPoints = new THREE.Points(fwGeo, fwMat);
      scene.add(fireworkPoints);
    } else if (preset.midSprite === 'rain') {
      const count = preset.midCount;
      const positions = new Float32Array(count * 2 * 3);
      const colors = new Float32Array(count * 2 * 3);
      rainSpeeds = new Float32Array(count);
      rainLengths = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const x = randomRange(-RAIN_BOUNDS_X, RAIN_BOUNDS_X);
        const y = randomRange(-RAIN_BOUNDS_Y, RAIN_BOUNDS_Y);
        const z = randomRange(-4, 4.5);
        const len = randomRange(0.55, 1.2);
        rainLengths[i] = len;
        rainSpeeds[i] = randomRange(9.5, 15.5);

        const i6 = i * 6;
        positions[i6] = x;
        positions[i6 + 1] = y;
        positions[i6 + 2] = z;
        positions[i6 + 3] = x - len * 0.22;
        positions[i6 + 4] = y - len;
        positions[i6 + 5] = z;

        const c = pickPaletteColor(preset.midPalette);
        colors[i6] = c.r;
        colors[i6 + 1] = c.g;
        colors[i6 + 2] = c.b;
        colors[i6 + 3] = c.r * 0.35;
        colors[i6 + 4] = c.g * 0.35;
        colors[i6 + 5] = c.b * 0.35;
      }

      const rainGeo = registerGeo(new THREE.BufferGeometry());
      rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      rainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const rainMat = registerMat(
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: preset.midOpacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );

      rainLines = new THREE.LineSegments(rainGeo, rainMat);
      scene.add(rainLines);
    } else {
      const midTex =
        organicTex ?? (preset.midSprite === 'star' ? starTex : bokehTex);
      createParticleLayer({
        count: preset.midCount,
        palette: preset.midPalette,
        size: preset.midSize,
        opacity: preset.midOpacity,
        texture: midTex,
        boundsX: 15,
        boundsY: 9,
        zMin: -2.8,
        zMax: 3.4,
        vxRange: preset.midDriftX,
        vyRange: preset.midDriftY,
        vzRange: [-0.14, 0.14],
        swayAmp: preset.midSwayAmp,
        swayFreq: 0.95,
        twinkleAmp: 0.22,
        twinkleSpeed: 1.7,
        pulseSizeAmp: 0,
      });
    }

    // Smooth pointer parallax tracking (zero React state)
    let targetPointerX = 0;
    let targetPointerY = 0;

    const handlePointerMove = (event: PointerEvent) => {
      const vw = Math.max(window.innerWidth, 1);
      const vh = Math.max(window.innerHeight, 1);
      targetPointerX = (event.clientX / vw - 0.5) * 2;
      targetPointerY = (event.clientY / vh - 0.5) * 2;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    // Handle WebGL context lost gracefully
    let isContextLost = false;
    let rafId = 0;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      isContextLost = true;
      window.cancelAnimationFrame(rafId);
    };
    domElement.addEventListener('webglcontextlost', handleContextLost, false);

    // Main 60fps animation loop (zero allocations, zero React setState)
    let lastTime = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      if (isContextLost) return;
      rafId = window.requestAnimationFrame(animate);

      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += delta;

      // Smooth camera parallax lerp for real 3D depth separation across Z layers
      const desiredCamX = targetPointerX * 1.1;
      const desiredCamY = -targetPointerY * 0.68;
      const lerpAlpha = Math.min(1, delta * 3.0);
      camera.position.x += (desiredCamX - camera.position.x) * lerpAlpha;
      camera.position.y += (desiredCamY - camera.position.y) * lerpAlpha;
      camera.lookAt(0, 0, 0);

      // Animate all Depth-of-Field Bokeh / Starlight / Organic Sprite layers
      for (let l = 0; l < layers.length; l++) {
        const layer = layers[l];
        const posAttr = layer.points.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;

        const colAttr = layer.points.geometry.getAttribute(
          'color'
        ) as THREE.BufferAttribute;
        const colArr = colAttr.array as Float32Array;

        const {
          count,
          velocities,
          phases,
          baseColors,
          boundsX,
          boundsY,
          zMin,
          zMax,
          swayAmp,
          swayFreq,
          twinkleAmp,
          twinkleSpeed,
        } = layer;

        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const phase = phases[i];

          // Organic sinusoidal lateral drift
          const swayX = Math.sin(elapsed * swayFreq + phase) * swayAmp * delta;
          posArr[i3] += velocities[i3] * delta + swayX;
          posArr[i3 + 1] += velocities[i3 + 1] * delta;
          posArr[i3 + 2] += velocities[i3 + 2] * delta;

          // Smooth wrap around bounds
          if (posArr[i3 + 1] < -boundsY) {
            posArr[i3 + 1] = boundsY;
            posArr[i3] = randomRange(-boundsX, boundsX);
          } else if (posArr[i3 + 1] > boundsY) {
            posArr[i3 + 1] = -boundsY;
            posArr[i3] = randomRange(-boundsX, boundsX);
          }

          if (posArr[i3] < -boundsX) posArr[i3] = boundsX;
          else if (posArr[i3] > boundsX) posArr[i3] = -boundsX;

          if (posArr[i3 + 2] < zMin) posArr[i3 + 2] = zMax;
          else if (posArr[i3 + 2] > zMax) posArr[i3 + 2] = zMin;

          // Subtle per-particle twinkle / breathing luminance
          const shimmer =
            1 - twinkleAmp * 0.5 + Math.sin(elapsed * twinkleSpeed + phase) * (twinkleAmp * 0.5);
          colArr[i3] = baseColors[i3] * shimmer;
          colArr[i3 + 1] = baseColors[i3 + 1] * shimmer;
          colArr[i3 + 2] = baseColors[i3 + 2] * shimmer;
        }

        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;

        if (layer.pulseSizeAmp > 0) {
          layer.material.size =
            layer.baseSize * (1 + Math.sin(elapsed * 0.8) * layer.pulseSizeAmp);
        }
      }

      // Animate New Year 3D firework bursts with graceful fade-out
      if (
        fireworkPoints &&
        fireworkDirs &&
        fireworkBurstIdx &&
        fireworkBaseColors
      ) {
        for (let b = 0; b < fireworkBursts.length; b++) {
          const burst = fireworkBursts[b];
          burst.age += delta;
          if (burst.age >= burst.lifetime) {
            burst.age = 0;
            burst.originX = randomRange(-9, 9);
            burst.originY = randomRange(0.2, 4.8);
            burst.originZ = randomRange(-2.5, 3.5);
          }
        }

        const posAttr = fireworkPoints.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;
        const colAttr = fireworkPoints.geometry.getAttribute(
          'color'
        ) as THREE.BufferAttribute;
        const colArr = colAttr.array as Float32Array;

        const fwCount = fireworkBurstIdx.length;
        for (let i = 0; i < fwCount; i++) {
          const burst = fireworkBursts[fireworkBurstIdx[i]];
          const t = burst.age;
          const progress = Math.min(1, t / burst.lifetime);
          const drag = 1 - Math.exp(-t * 1.2);
          const fade = Math.max(0, 1 - progress * progress);
          const i3 = i * 3;

          posArr[i3] = burst.originX + fireworkDirs[i3] * drag * 1.38;
          posArr[i3 + 1] =
            burst.originY + fireworkDirs[i3 + 1] * drag * 1.38 - 0.62 * t * t;
          posArr[i3 + 2] = burst.originZ + fireworkDirs[i3 + 2] * drag * 1.38;

          colArr[i3] = fireworkBaseColors[i3] * fade;
          colArr[i3 + 1] = fireworkBaseColors[i3 + 1] * fade;
          colArr[i3 + 2] = fireworkBaseColors[i3 + 2] * fade;
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      }

      // Animate 3D slanted rain streaks
      if (rainLines && rainSpeeds && rainLengths) {
        const posAttr = rainLines.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const count = rainSpeeds.length;

        for (let i = 0; i < count; i++) {
          const i6 = i * 6;
          const speed = rainSpeeds[i];
          const dx = -speed * 0.22 * delta;
          const dy = -speed * delta;

          arr[i6] += dx;
          arr[i6 + 1] += dy;
          arr[i6 + 3] += dx;
          arr[i6 + 4] += dy;

          if (arr[i6 + 1] < -RAIN_BOUNDS_Y - 1.5) {
            const nx = randomRange(-RAIN_BOUNDS_X, RAIN_BOUNDS_X) + 2;
            const ny = RAIN_BOUNDS_Y + randomRange(0.5, 3);
            const len = rainLengths[i];
            arr[i6] = nx;
            arr[i6 + 1] = ny;
            arr[i6 + 3] = nx - len * 0.22;
            arr[i6 + 4] = ny - len;
          }
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      domElement.removeEventListener('webglcontextlost', handleContextLost);

      for (const geo of geometriesToDispose) {
        geo.dispose();
      }
      for (const mat of materialsToDispose) {
        mat.dispose();
      }
      for (const tex of texturesToDispose) {
        tex.dispose();
      }

      renderer.dispose();
      if (domElement.parentNode === container) {
        container.removeChild(domElement);
      }
    };
  }, [theme]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    />
  );
}

export default Theme3DCanvas;
