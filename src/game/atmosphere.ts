import * as THREE from 'three';

export type AtmospherePresetId = 'sunset' | 'night' | 'dawn' | 'rain';

export interface AtmospherePreset {
  id: AtmospherePresetId;
  label: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  sunDir: [number, number, number];
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  lampPoolOpacity: number;
  headlightOpacity: number;
  windowGlowBoost: number;
  isRaining: boolean;
  asphaltRoughness: number;
  oceanColor: number;
  exposure: number;
}

export const ATMOSPHERE_ORDER: AtmospherePresetId[] = ['sunset', 'dawn', 'night', 'rain'];

export const ATMOSPHERE_PRESETS: Record<AtmospherePresetId, AtmospherePreset> = {
  sunset: {
    id: 'sunset',
    label: 'Закат',
    skyTop: 0x284a78,
    skyMid: 0x7084a6,
    skyHorizon: 0xf4a568,
    sunDir: [-0.18, 0.13, -0.97],
    fogColor: 0xb99482,
    fogDensity: 0.0024,
    sunColor: 0xffc885,
    sunIntensity: 2.55,
    sunPos: [62, 62, 52],
    hemiSky: 0xa2bce0,
    hemiGround: 0x524236,
    hemiIntensity: 1.4,
    rimColor: 0x6f9ad1,
    rimIntensity: 0.85,
    lampPoolOpacity: 0.2,
    headlightOpacity: 0.12,
    windowGlowBoost: 0.16,
    isRaining: false,
    asphaltRoughness: 0.62,
    oceanColor: 0x274d69,
    exposure: 1.18,
  },
  dawn: {
    id: 'dawn',
    label: 'Рассвет',
    skyTop: 0x3b6ca3,
    skyMid: 0x8eaec9,
    skyHorizon: 0xffcfb0,
    sunDir: [0.42, 0.22, -0.88],
    fogColor: 0xc2b8b4,
    fogDensity: 0.0021,
    sunColor: 0xffe0ba,
    sunIntensity: 2.7,
    sunPos: [82, 74, -40],
    hemiSky: 0xb8d4f2,
    hemiGround: 0x5a5045,
    hemiIntensity: 1.5,
    rimColor: 0x8db2dc,
    rimIntensity: 0.72,
    lampPoolOpacity: 0.08,
    headlightOpacity: 0.05,
    windowGlowBoost: 0.06,
    isRaining: false,
    asphaltRoughness: 0.74,
    oceanColor: 0x2e6485,
    exposure: 1.2,
  },
  night: {
    id: 'night',
    label: 'Ночь',
    skyTop: 0x091326,
    skyMid: 0x162742,
    skyHorizon: 0x3a3245,
    sunDir: [0.22, 0.42, -0.88],
    fogColor: 0x1b2436,
    fogDensity: 0.0038,
    sunColor: 0x9ab8f2,
    sunIntensity: 1.15,
    sunPos: [45, 86, 40],
    hemiSky: 0x3b588c,
    hemiGround: 0x1b1a24,
    hemiIntensity: 0.92,
    rimColor: 0xe8984c,
    rimIntensity: 0.65,
    lampPoolOpacity: 0.58,
    headlightOpacity: 0.62,
    windowGlowBoost: 0.88,
    isRaining: false,
    asphaltRoughness: 0.42,
    oceanColor: 0x0e1f33,
    exposure: 1.14,
  },
  rain: {
    id: 'rain',
    label: 'Ливень',
    skyTop: 0x182330,
    skyMid: 0x2b3947,
    skyHorizon: 0x4b5763,
    sunDir: [-0.28, 0.35, -0.89],
    fogColor: 0x3c4754,
    fogDensity: 0.0046,
    sunColor: 0xb7cde0,
    sunIntensity: 1.35,
    sunPos: [-50, 72, 48],
    hemiSky: 0x627891,
    hemiGround: 0x262930,
    hemiIntensity: 1.12,
    rimColor: 0x7ca2c9,
    rimIntensity: 0.75,
    lampPoolOpacity: 0.5,
    headlightOpacity: 0.52,
    windowGlowBoost: 0.74,
    isRaining: true,
    asphaltRoughness: 0.18,
    oceanColor: 0x162938,
    exposure: 1.16,
  },
};

export function nextAtmospherePreset(current: AtmospherePresetId): AtmospherePresetId {
  const idx = ATMOSPHERE_ORDER.indexOf(current);
  return ATMOSPHERE_ORDER[(idx + 1) % ATMOSPHERE_ORDER.length];
}

export interface SkyController {
  skyMat: THREE.ShaderMaterial;
  uniforms: {
    topColor: { value: THREE.Color };
    midColor: { value: THREE.Color };
    horizonColor: { value: THREE.Color };
    sunDir: { value: THREE.Vector3 };
    time: { value: number };
  };
}

export function createSkyDome(): { mesh: THREE.Mesh; controller: SkyController } {
  const uniforms = {
    topColor: { value: new THREE.Color(ATMOSPHERE_PRESETS.sunset.skyTop) },
    midColor: { value: new THREE.Color(ATMOSPHERE_PRESETS.sunset.skyMid) },
    horizonColor: { value: new THREE.Color(ATMOSPHERE_PRESETS.sunset.skyHorizon) },
    sunDir: { value: new THREE.Vector3(...ATMOSPHERE_PRESETS.sunset.sunDir).normalize() },
    time: { value: 0 },
  };

  const skyGeo = new THREE.SphereGeometry(1150, 36, 22);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform float time;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float h = vDir.y;
        float t1 = smoothstep(-0.05, 0.24, h);
        float t2 = smoothstep(0.18, 0.78, h);
        vec3 col = mix(horizonColor, midColor, t1);
        col = mix(col, topColor, t2);

        // Layered drifting FBM evening clouds
        if (h > 0.0) {
          vec2 cloudUv = vDir.xz / (h + 0.16) * 2.2 + vec2(time * 0.012, time * 0.004);
          float c = noise(cloudUv) * 0.6 + noise(cloudUv * 2.1 + 4.3) * 0.4;
          float cloudMask = smoothstep(0.04, 0.22, h) * smoothstep(0.85, 0.22, h);
          float density = smoothstep(0.42, 0.76, c) * cloudMask;
          vec3 cloudTint = mix(horizonColor * 1.15, midColor * 1.12, smoothstep(0.05, 0.45, h));
          col = mix(col, cloudTint, density * 0.55);
        }

        // Subtle stars appearing in dark night skies
        float nightMask = smoothstep(0.28, 0.08, length(topColor));
        if (nightMask > 0.01 && h > 0.08) {
          float star = hash(floor(vDir.xz * 240.0 + vDir.y * 120.0));
          float twinkle = 0.7 + 0.3 * sin(time * 3.0 + star * 50.0);
          col += vec3(0.95, 0.97, 1.0) * step(0.9965, star) * nightMask * smoothstep(0.08, 0.35, h) * twinkle;
        }

        // Sun / moon glow + crisp disc
        float sunDot = max(0.0, dot(vDir, normalize(sunDir)));
        col += mix(horizonColor, vec3(1.0, 0.92, 0.72), 0.5) * pow(sunDot, 14.0) * 0.68;
        col += vec3(1.0, 0.95, 0.82) * smoothstep(0.9962, 0.9988, sunDot) * 1.35;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.frustumCulled = false;
  return { mesh, controller: { skyMat, uniforms } };
}
