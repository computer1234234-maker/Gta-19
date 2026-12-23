import * as THREE from 'three';

export type TexturePackId = 'hd' | 'classic' | 'neon';

export const TEXTURE_PACK_ORDER: TexturePackId[] = ['hd', 'classic', 'neon'];

export const TEXTURE_PACK_LABELS: Record<TexturePackId, string> = {
  hd: 'HD Фото',
  classic: 'Либерти 2001',
  neon: 'Неон Нуар',
};

export function nextTexturePack(current: TexturePackId): TexturePackId {
  const idx = TEXTURE_PACK_ORDER.indexOf(current);
  return TEXTURE_PACK_ORDER[(idx + 1) % TEXTURE_PACK_ORDER.length];
}

export interface ProceduralTexturePack {
  asphaltRoad: THREE.CanvasTexture;
  asphaltPlain: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  facadeGlass: THREE.CanvasTexture;
  facadeBrick: THREE.CanvasTexture;
  facadeConcrete: THREE.CanvasTexture;
  facadeIndustrial: THREE.CanvasTexture;
  facadeDiner: THREE.CanvasTexture;
  facadeGlassEmissive: THREE.CanvasTexture;
  facadeBrickEmissive: THREE.CanvasTexture;
  facadeConcreteEmissive: THREE.CanvasTexture;
  facadeIndustrialEmissive: THREE.CanvasTexture;
  facadeDinerEmissive: THREE.CanvasTexture;
  bumpAsphalt: THREE.CanvasTexture;
  bumpSidewalk: THREE.CanvasTexture;
  bumpBrick: THREE.CanvasTexture;
  bumpConcrete: THREE.CanvasTexture;
  bumpIndustrial: THREE.CanvasTexture;
  faceTextures: THREE.CanvasTexture[];
  femaleFaceTextures: THREE.CanvasTexture[];
  officerFaceTextures: THREE.CanvasTexture[];
  jacketTextures: THREE.CanvasTexture[];
  policeUniformTexture: THREE.CanvasTexture;
  swatUniformTexture: THREE.CanvasTexture;
  barkTexture: THREE.CanvasTexture;
  setPack: (id: TexturePackId) => void;
  getPack: () => TexturePackId;
  dispose: () => void;
}

const HD_IMAGE_URLS = {
  asphalt: '/src/assets/images/tex_asphalt_1797945586415.jpg',
  sidewalk: '/src/assets/images/tex_sidewalk_1797945586211.jpg',
  grass: '/src/assets/images/tex_grass_1797945587045.jpg',
  water: '/src/assets/images/tex_water_1797945605816.jpg',
  brick: '/src/assets/images/tex_facade_brick_1797945587492.jpg',
  office: '/src/assets/images/tex_facade_office_1797945587744.jpg',
  stone: '/src/assets/images/tex_facade_stone_1797945586391.jpg',
  industrial: '/src/assets/images/tex_facade_industrial_1797945603649.jpg',
  diner: '/src/assets/images/tex_facade_diner_clean_1797945618735.jpg',
} as const;

type HdImageKey = keyof typeof HD_IMAGE_URLS;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  wrapRepeat = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function addNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  strength: number,
) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * strength;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Generates a realistic painterly human face CanvasTexture (male, female, or officer).
 * Smooth skin gradients, natural nose bridge/jawline contour, layered iris + catchlights,
 * eyelashes for women, and subtle natural lips (no cartoonish cheek circles).
 */
function makeFaceTexture(
  skinHex: string,
  eyeColor: string,
  hairColor: string,
  hasStubble: boolean,
  hasSunglasses: boolean,
  aniso: number,
  isFemale = false,
  lipHex = '#9e5c53',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle soft skin micro-grain so faces never look like plastic
  addNoise(ctx, 256, 256, isFemale ? 91 : 47, 5);

  // Center T-zone warm highlight & soft natural outer jaw contour
  const glow = ctx.createRadialGradient(128, 120, 14, 128, 128, 124);
  glow.addColorStop(0, 'rgba(255, 232, 212, 0.30)');
  glow.addColorStop(0.55, 'rgba(255, 218, 192, 0.05)');
  glow.addColorStop(1, 'rgba(78, 44, 28, 0.30)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);

  // Soft side cheekbone sculpting (very subtle gradients, never discrete dots)
  const leftContour = ctx.createLinearGradient(0, 0, 96, 0);
  leftContour.addColorStop(0, 'rgba(62, 34, 22, 0.24)');
  leftContour.addColorStop(1, 'rgba(62, 34, 22, 0)');
  ctx.fillStyle = leftContour;
  ctx.fillRect(0, 95, 96, 161);
  const rightContour = ctx.createLinearGradient(256, 0, 160, 0);
  rightContour.addColorStop(0, 'rgba(62, 34, 22, 0.24)');
  rightContour.addColorStop(1, 'rgba(62, 34, 22, 0)');
  ctx.fillStyle = rightContour;
  ctx.fillRect(160, 95, 96, 161);

  if (isFemale) {
    // Very soft diffused rosy blush glow
    for (const bx of [98, 158]) {
      const blush = ctx.createRadialGradient(bx, 148, 2, bx, 148, 22);
      blush.addColorStop(0, 'rgba(218, 110, 102, 0.22)');
      blush.addColorStop(1, 'rgba(218, 110, 102, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.arc(bx, 148, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Feathered natural hairline
  const hlGrad = ctx.createLinearGradient(0, 0, 0, 68);
  hlGrad.addColorStop(0, hairColor);
  hlGrad.addColorStop(0.76, hairColor);
  hlGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hlGrad;
  ctx.fillRect(0, 0, 256, 68);

  // Sculpted eye sockets subtle ambient occlusion
  for (const ex of [108, 148]) {
    const sock = ctx.createRadialGradient(ex, 128, 4, ex, 128, 20);
    sock.addColorStop(0, 'rgba(72, 42, 30, 0.22)');
    sock.addColorStop(1, 'rgba(72, 42, 30, 0)');
    ctx.fillStyle = sock;
    ctx.beginPath();
    ctx.arc(ex, 128, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Natural arched eyebrows (sleeker for women, stronger/firmer for men & officers)
  ctx.strokeStyle = hairColor;
  ctx.lineWidth = isFemale ? 3.2 : 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(94, isFemale ? 114 : 116);
  ctx.quadraticCurveTo(107, isFemale ? 105 : 110, 121, 114);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(135, 114);
  ctx.quadraticCurveTo(149, isFemale ? 105 : 110, 162, isFemale ? 114 : 116);
  ctx.stroke();

  if (hasSunglasses) {
    // Sleek tactical/aviator sunglasses with realistic metallic rim & sky glint
    ctx.fillStyle = '#0c1118';
    ctx.beginPath();
    ctx.roundRect(92, 118, 32, 22, 6);
    ctx.roundRect(132, 118, 32, 22, 6);
    ctx.fill();
    ctx.strokeStyle = '#7c8ca1';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillRect(121, 122, 14, 3);
    const lensGlint = ctx.createLinearGradient(96, 118, 120, 138);
    lensGlint.addColorStop(0, 'rgba(185, 220, 255, 0.42)');
    lensGlint.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
    lensGlint.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lensGlint;
    ctx.fillRect(96, 120, 24, 14);
    ctx.fillRect(136, 120, 24, 14);
  } else {
    for (const ex of [108, 148]) {
      // Sclera with soft top shadow
      ctx.fillStyle = '#f5f1ec';
      ctx.beginPath();
      ctx.ellipse(ex, 129, isFemale ? 11 : 10, isFemale ? 7.2 : 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(70, 58, 52, 0.16)';
      ctx.beginPath();
      ctx.ellipse(ex, 125.5, isFemale ? 10.5 : 9.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris gradient
      const iris = ctx.createRadialGradient(ex, 129, 1.2, ex, 129, 5.0);
      iris.addColorStop(0, '#14171c');
      iris.addColorStop(0.42, eyeColor);
      iris.addColorStop(0.92, '#1f232b');
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.arc(ex, 129, isFemale ? 5.0 : 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Pupil + sharp specular catchlight
      ctx.fillStyle = '#090b0f';
      ctx.beginPath();
      ctx.arc(ex, 129, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 1.6, 127.1, 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Upper eyelid crease & defined eyelashes (fuller flick for women)
      ctx.strokeStyle = '#191310';
      ctx.lineWidth = isFemale ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(ex, 130, isFemale ? 11.2 : 10.2, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      if (isFemale) {
        ctx.lineWidth = 2.0;
        const dir = ex < 128 ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(ex + dir * 10, 126.5);
        ctx.lineTo(ex + dir * 14, 123.5);
        ctx.stroke();
      }
    }
  }

  // Refined nose bridge highlight & subtle underside shadow
  const noseShadow = ctx.createLinearGradient(118, 128, 138, 128);
  noseShadow.addColorStop(0, 'rgba(90, 52, 34, 0.24)');
  noseShadow.addColorStop(0.5, 'rgba(255, 236, 218, 0.24)');
  noseShadow.addColorStop(1, 'rgba(90, 52, 34, 0.24)');
  ctx.fillStyle = noseShadow;
  ctx.fillRect(119, 126, 18, 25);
  ctx.fillStyle = 'rgba(58, 30, 20, 0.42)';
  ctx.beginPath();
  ctx.ellipse(123.5, 152, 2.5, 1.4, 0, 0, Math.PI * 2);
  ctx.ellipse(132.5, 152, 2.5, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft masculine stubble / jawline shadow
  if (hasStubble && !isFemale) {
    const stubGrad = ctx.createRadialGradient(128, 182, 8, 128, 182, 46);
    stubGrad.addColorStop(0, 'rgba(28, 22, 18, 0.28)');
    stubGrad.addColorStop(1, 'rgba(28, 22, 18, 0)');
    ctx.fillStyle = stubGrad;
    ctx.beginPath();
    ctx.arc(128, 182, 46, 0, Math.PI * 2);
    ctx.fill();
  }

  // Natural shaped lips
  ctx.fillStyle = lipHex;
  ctx.beginPath();
  if (isFemale) {
    ctx.moveTo(113, 169);
    ctx.quadraticCurveTo(123, 163.5, 128, 166.5);
    ctx.quadraticCurveTo(133, 163.5, 143, 169);
    ctx.quadraticCurveTo(128, 177.5, 113, 169);
  } else {
    ctx.moveTo(114, 169.5);
    ctx.quadraticCurveTo(128, 166.5, 142, 169.5);
    ctx.quadraticCurveTo(128, 174.5, 114, 169.5);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 28, 26, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(114, 169);
  ctx.quadraticCurveTo(128, 171, 142, 169);
  ctx.stroke();
  if (isFemale) {
    ctx.fillStyle = 'rgba(255, 232, 228, 0.42)';
    ctx.beginPath();
    ctx.ellipse(128, 172.2, 6, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(c, aniso, 1, 1, true, false);
}

function makeJacketTexture(baseHex: string, accentHex: string, aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  addNoise(ctx, 256, 256, 42, 16);

  // Subtle fabric weave vertical micro-stripes
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let x = 0; x < 256; x += 6) ctx.fillRect(x, 0, 2, 256);

  // Side tailoring ambient occlusion shading
  const lShade = ctx.createLinearGradient(0, 0, 46, 0);
  lShade.addColorStop(0, 'rgba(0,0,0,0.34)');
  lShade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lShade;
  ctx.fillRect(0, 0, 46, 256);
  const rShade = ctx.createLinearGradient(256, 0, 210, 0);
  rShade.addColorStop(0, 'rgba(0,0,0,0.34)');
  rShade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rShade;
  ctx.fillRect(210, 0, 46, 256);

  // Inner shirt / collar V-neck
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(96, 0);
  ctx.lineTo(160, 0);
  ctx.lineTo(128, 66);
  ctx.closePath();
  ctx.fill();

  // Tailored lapel folds + crisp zipper
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 0);
  ctx.lineTo(124, 72);
  ctx.moveTo(160, 0);
  ctx.lineTo(132, 72);
  ctx.stroke();

  ctx.fillStyle = '#aeb5be';
  ctx.fillRect(126, 60, 4, 196);
  // Subtle chest & waist pocket flaps
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 166, 54, 10);
  ctx.strokeRect(166, 166, 54, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(36, 168, 54, 7);
  ctx.fillRect(166, 168, 54, 7);

  // Hem ribbing
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 232, 256, 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(0, 232);
  ctx.lineTo(256, 232);
  ctx.stroke();

  return configureTexture(c, aniso, 1, 1, true, false);
}

/**
 * Detailed tactical police uniform texture (navy shirt + Kevlar vest + silver star badge + pouches)
 * and SWAT heavy ballistic plate-carrier texture.
 */
function makePoliceUniformTexture(isSwat: boolean, aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  // Base uniform fabric
  ctx.fillStyle = isSwat ? '#191d24' : '#24354e';
  ctx.fillRect(0, 0, 256, 256);
  addNoise(ctx, 256, 256, isSwat ? 88 : 64, 14);

  // Shirt collar V-neck
  ctx.fillStyle = isSwat ? '#111419' : '#182436';
  ctx.beginPath();
  ctx.moveTo(98, 0);
  ctx.lineTo(158, 0);
  ctx.lineTo(128, 48);
  ctx.closePath();
  ctx.fill();

  // Kevlar ballistic carrier vest panel across chest & abdomen
  ctx.fillStyle = isSwat ? '#252a32' : '#18202c';
  ctx.beginPath();
  ctx.roundRect(42, 42, 172, 164, 14);
  ctx.fill();
  ctx.strokeStyle = isSwat ? '#3e4552' : '#2b384c';
  ctx.lineWidth = 3;
  ctx.stroke();

  // MOLLE tactical webbing stripes across lower vest
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  for (let y = 114; y <= 178; y += 18) {
    ctx.fillRect(52, y, 152, 7);
  }
  // Pouches
  ctx.fillStyle = isSwat ? '#1d2128' : '#131922';
  for (const px of [58, 108, 158]) {
    ctx.beginPath();
    ctx.roundRect(px, 128, 38, 44, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Reflective chest strip & crisp Russian lettering
  ctx.fillStyle = isSwat ? '#f0c44d' : '#c9d6e8';
  ctx.fillRect(66, 72, 124, 22);
  ctx.fillStyle = '#0d1118';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isSwat ? 'СПЕЦНАЗ' : 'ПОЛИЦИЯ', 128, 83);

  // Metallic shield badge on left chest
  ctx.fillStyle = isSwat ? '#e5b84b' : '#d8dde6';
  ctx.beginPath();
  ctx.moveTo(80, 48);
  ctx.lineTo(94, 52);
  ctx.lineTo(92, 66);
  ctx.lineTo(80, 72);
  ctx.lineTo(68, 66);
  ctx.lineTo(66, 52);
  ctx.closePath();
  ctx.fill();

  // Radio shoulder strap + coiled wire on right shoulder
  ctx.strokeStyle = '#0f1217';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(186, 6);
  ctx.lineTo(170, 62);
  ctx.stroke();
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(162, 50, 18, 22);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(169, 54, 4, 4);

  // Duty belt across bottom
  ctx.fillStyle = '#12151a';
  ctx.fillRect(0, 212, 256, 30);
  ctx.fillStyle = '#c9cdd4';
  ctx.fillRect(114, 215, 28, 24);

  return configureTexture(c, aniso, 1, 1, true, false);
}

function makeBarkTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#4e392a';
  ctx.fillRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(26,18,12,0.4)' : 'rgba(110,82,58,0.22)';
    ctx.fillRect(x, 0, 4, 256);
  }
  addNoise(ctx, 128, 256, 333, 24);
  return configureTexture(c, aniso, 1, 2, true);
}

function makeContactShadow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCrosswalk(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(232, 228, 218, 0.88)';
  for (let x = 14; x < 246; x += 36) {
    ctx.fillRect(x, 12, 20, 104);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, aniso);
  return tex;
}

function drawRoadMarkings(ctx: CanvasRenderingContext2D, neon: boolean) {
  // Subtle damp tire tracks
  ctx.fillStyle = neon ? 'rgba(6, 10, 22, 0.38)' : 'rgba(12, 14, 18, 0.25)';
  ctx.fillRect(92, 0, 68, 512);
  ctx.fillRect(352, 0, 68, 512);

  // Crisp edge lines
  ctx.fillStyle = neon ? '#38e8ff' : '#dad6cb';
  ctx.fillRect(18, 0, 10, 512);
  ctx.fillRect(484, 0, 10, 512);

  // Double amber/pink center dashed stripes
  ctx.fillStyle = neon ? '#ff3dc2' : '#e0ad3e';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(244, y + 12, 8, 72);
    ctx.fillRect(260, y + 12, 8, 72);
  }
}

function drawClassicWindowGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cols: number,
  rows: number,
  seed: number,
  litColors: string[],
  unlitColor: string,
  padX: number,
  padY: number,
) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const cw = w / cols;
  const ch = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rand() < 0.44;
      ctx.fillStyle = lit ? litColors[Math.floor(rand() * litColors.length)] : unlitColor;
      ctx.fillRect(c * cw + padX, r * ch + padY, cw - padX * 2, ch - padY * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(c * cw + padX, r * ch + padY, cw - padX * 2, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(c * cw + cw / 2 - 1, r * ch + padY, 2, ch - padY * 2);
    }
  }
}

/**
 * Computes a grayscale bump map canvas from an albedo canvas for crisp PBR relief.
 */
function buildBumpFromCanvas(src: HTMLCanvasElement, dst: HTMLCanvasElement, contrast = 1.4) {
  const w = dst.width;
  const h = dst.height;
  const sctx = src.getContext('2d')!;
  const dctx = dst.getContext('2d')!;
  dctx.drawImage(src, 0, 0, w, h);
  const img = dctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    const v = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  dctx.putImageData(img, 0, 0);
  void sctx;
}

/**
 * Computes an emissive window glow mask so ONLY warm lit windows shine at night (never dark brick walls).
 */
function buildEmissiveMask(
  src: HTMLCanvasElement,
  dst: HTMLCanvasElement,
  warmThreshold: number,
  neonTint: boolean,
) {
  const w = dst.width;
  const h = dst.height;
  const dctx = dst.getContext('2d')!;
  dctx.drawImage(src, 0, 0, w, h);
  const img = dctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    const warmBoost = Math.max(0, r - b * 0.72) * 0.85;
    const score = lum + (neonTint ? 0 : warmBoost * 0.45);
    if (score > warmThreshold) {
      const k = Math.min(1, (score - warmThreshold) / 70);
      if (neonTint) {
        const cyan = (i / 4) % 3 === 0;
        d[i] = Math.round((cyan ? 40 : 255) * k);
        d[i + 1] = Math.round((cyan ? 235 : 58) * k);
        d[i + 2] = Math.round((cyan ? 255 : 196) * k);
      } else {
        d[i] = Math.round(r * k * 1.15);
        d[i + 1] = Math.round(g * k * 0.96);
        d[i + 2] = Math.round(b * k * 0.65);
      }
    } else {
      d[i] = 0;
      d[i + 1] = 0;
      d[i + 2] = 0;
    }
    d[i + 3] = 255;
  }
  dctx.putImageData(img, 0, 0);
}

/**
 * Draws a procedural fallback or stylized pack texture onto an existing canvas in place.
 */
function paintClassicOrNeon(
  pack: 'classic' | 'neon',
  canvases: Record<string, HTMLCanvasElement>,
) {
  const isNeon = pack === 'neon';

  // Asphalt plain
  {
    const c = canvases.asphaltPlain;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#14172a' : '#2a2e36';
    ctx.fillRect(0, 0, c.width, c.height);
    addNoise(ctx, c.width, c.height, 202, isNeon ? 20 : 28);
  }

  // Asphalt road
  {
    const c = canvases.asphaltRoad;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#15192e' : '#2d3139';
    ctx.fillRect(0, 0, c.width, c.height);
    addNoise(ctx, c.width, c.height, 101, 28);
    drawRoadMarkings(ctx, isNeon);
  }

  // Sidewalk
  {
    const c = canvases.sidewalk;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#262b42' : '#73767b';
    ctx.fillRect(0, 0, c.width, c.height);
    addNoise(ctx, c.width, c.height, 303, 24);
    ctx.strokeStyle = isNeon ? 'rgba(56,232,255,0.22)' : 'rgba(34, 37, 42, 0.52)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= c.width; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, c.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(c.width, i);
      ctx.stroke();
    }
  }

  // Grass
  {
    const c = canvases.grass;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#16383e' : '#405a39';
    ctx.fillRect(0, 0, c.width, c.height);
    addNoise(ctx, c.width, c.height, 404, 34);
  }

  // Water
  {
    const c = canvases.water;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#0f1838' : '#1b3447';
    ctx.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 90; i++) {
      const x = (i * 71) % 512;
      const y = (i * 113) % 512;
      ctx.fillStyle = isNeon
        ? (i % 2 === 0 ? 'rgba(56, 224, 255, 0.25)' : 'rgba(255, 62, 194, 0.16)')
        : (i % 2 === 0 ? 'rgba(92, 138, 172, 0.25)' : 'rgba(14, 28, 42, 0.3)');
      ctx.fillRect(x, y, 64 + (i % 48), 5);
    }
  }

  // Glass office
  {
    const c = canvases.facadeGlass;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#181e3b' : '#334254';
    ctx.fillRect(0, 0, 512, 512);
    addNoise(ctx, 512, 512, 505, 16);
    drawClassicWindowGrid(
      ctx, 512, 470, 8, 10, 777,
      isNeon ? ['#38e8ff', '#ff47c2', '#8f7cff'] : ['#f0c478', '#f8dc9d', '#7da8cc', '#c9dceb'],
      isNeon ? '#0c1026' : '#1c2836',
      8, 7,
    );
    ctx.fillStyle = isNeon ? '#0e1328' : '#252a33';
    ctx.fillRect(0, 466, 512, 46);
    ctx.fillStyle = isNeon ? '#38e8ff' : '#ebd09a';
    ctx.fillRect(24, 478, 120, 34);
    ctx.fillRect(192, 478, 128, 34);
    ctx.fillRect(368, 478, 120, 34);
  }

  // Brick
  {
    const c = canvases.facadeBrick;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#2a1e38' : '#754b3c';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(20, 14, 18, 0.38)';
    for (let y = 0; y < 512; y += 16) ctx.fillRect(0, y, 512, 2);
    addNoise(ctx, 512, 512, 606, 26);
    ctx.fillStyle = isNeon ? '#161124' : '#3d3936';
    ctx.fillRect(0, 444, 512, 68);
    drawClassicWindowGrid(
      ctx, 512, 430, 5, 6, 888,
      isNeon ? ['#ff47c2', '#ffd166', '#45e0ff'] : ['#ebb865', '#f5d28e', '#d69d52'],
      isNeon ? '#120f1e' : '#231f20',
      18, 12,
    );
  }

  // Concrete
  {
    const c = canvases.facadeConcrete;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#21263d' : '#686b72';
    ctx.fillRect(0, 0, 512, 512);
    addNoise(ctx, 512, 512, 707, 20);
    drawClassicWindowGrid(
      ctx, 512, 460, 6, 7, 999,
      isNeon ? ['#38e8ff', '#a78bfa', '#ff5cc8'] : ['#ecc174', '#9cb9d1', '#f3d8a0'],
      isNeon ? '#111426' : '#212730',
      14, 13,
    );
  }

  // Industrial
  {
    const c = canvases.facadeIndustrial;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#1e2033' : '#5c544c';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, 0, 6, 512);
    }
    ctx.fillStyle = isNeon ? '#121524' : '#2d323a';
    ctx.fillRect(54, 300, 152, 212);
    ctx.fillRect(304, 300, 152, 212);
    ctx.fillStyle = isNeon ? '#ff47c2' : '#dfb868';
    ctx.fillRect(62, 96, 114, 44);
    ctx.fillRect(334, 96, 114, 44);
  }

  // Diner
  {
    const c = canvases.facadeDiner;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = isNeon ? '#261a36' : '#736152';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = (x / 64) % 2 === 0 ? (isNeon ? '#ff3dc2' : '#b23e2d') : (isNeon ? '#1c2440' : '#f0e6d2');
      ctx.fillRect(x, 238, 64, 52);
    }
    ctx.fillStyle = isNeon ? '#38e8ff' : '#f5bd4b';
    ctx.fillRect(0, 212, 512, 22);
    ctx.fillStyle = isNeon ? '#7beaff' : '#f7d996';
    ctx.fillRect(36, 316, 184, 146);
    ctx.fillRect(292, 316, 184, 146);
    ctx.fillStyle = '#2d241e';
    ctx.fillRect(232, 332, 48, 180);
  }
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const faceTextures = [
    makeFaceTexture('#e3b490', '#3d6385', '#2a1f18', true, false, maxAnisotropy, false, '#9c5f55'),
    makeFaceTexture('#e8be9c', '#4a6e54', '#3b2416', false, false, maxAnisotropy, false, '#a5675d'),
    makeFaceTexture('#d8a682', '#3c4d66', '#1e1b18', true, false, maxAnisotropy, false, '#965a50'),
    makeFaceTexture('#f0c8ab', '#527396', '#7d4d2c', false, false, maxAnisotropy, false, '#ab6e62'),
    makeFaceTexture('#c8926e', '#322620', '#181412', false, true, maxAnisotropy, false, '#8d5349'),
  ];

  const femaleFaceTextures = [
    makeFaceTexture('#f2cfbc', '#477694', '#3d2417', false, false, maxAnisotropy, true, '#be5e66'),
    makeFaceTexture('#ecd0bc', '#4c7554', '#7a4a2a', false, false, maxAnisotropy, true, '#c26968'),
    makeFaceTexture('#e5b99b', '#4d3b2d', '#1f1714', false, false, maxAnisotropy, true, '#b3555c'),
    makeFaceTexture('#f5d7c4', '#5b7e99', '#b58d58', false, false, maxAnisotropy, true, '#c77074'),
  ];

  const officerFaceTextures = [
    makeFaceTexture('#e2b692', '#3b5169', '#1e1916', true, true, maxAnisotropy, false, '#945b51'),
    makeFaceTexture('#d8a580', '#3a4654', '#2c221b', true, false, maxAnisotropy, false, '#8f584e'),
  ];

  const jacketTextures = [
    makeJacketTexture('#28323e', '#d6dde6', maxAnisotropy),
    makeJacketTexture('#7d3e34', '#ebe3d5', maxAnisotropy),
    makeJacketTexture('#375a4a', '#e8e2d5', maxAnisotropy),
    makeJacketTexture('#515472', '#e0b868', maxAnisotropy),
    makeJacketTexture('#223047', '#b7c7d9', maxAnisotropy),
  ];

  const policeUniformTexture = makePoliceUniformTexture(false, maxAnisotropy);
  const swatUniformTexture = makePoliceUniformTexture(true, maxAnisotropy);

  const canvases = {
    asphaltRoad: makeCanvas(512, 512)[0],
    asphaltPlain: makeCanvas(512, 512)[0],
    sidewalk: makeCanvas(512, 512)[0],
    grass: makeCanvas(512, 512)[0],
    water: makeCanvas(512, 512)[0],
    facadeGlass: makeCanvas(512, 512)[0],
    facadeBrick: makeCanvas(512, 512)[0],
    facadeConcrete: makeCanvas(512, 512)[0],
    facadeIndustrial: makeCanvas(512, 512)[0],
    facadeDiner: makeCanvas(512, 512)[0],
    facadeGlassEmissive: makeCanvas(256, 256)[0],
    facadeBrickEmissive: makeCanvas(256, 256)[0],
    facadeConcreteEmissive: makeCanvas(256, 256)[0],
    facadeIndustrialEmissive: makeCanvas(256, 256)[0],
    facadeDinerEmissive: makeCanvas(256, 256)[0],
    bumpAsphalt: makeCanvas(256, 256)[0],
    bumpSidewalk: makeCanvas(256, 256)[0],
    bumpBrick: makeCanvas(256, 256)[0],
    bumpConcrete: makeCanvas(256, 256)[0],
    bumpIndustrial: makeCanvas(256, 256)[0],
  };

  // Seed instantly with classic crisp canvases so Frame 0 is never blank
  paintClassicOrNeon('classic', canvases);

  const textures = {
    asphaltRoad: configureTexture(canvases.asphaltRoad, maxAnisotropy, 1, 20, true),
    asphaltPlain: configureTexture(canvases.asphaltPlain, maxAnisotropy, 4, 4, true),
    sidewalk: configureTexture(canvases.sidewalk, maxAnisotropy, 42, 42, true),
    grass: configureTexture(canvases.grass, maxAnisotropy, 5, 5, true),
    water: configureTexture(canvases.water, maxAnisotropy, 24, 24, true),
    facadeGlass: configureTexture(canvases.facadeGlass, maxAnisotropy, 1, 1, true),
    facadeBrick: configureTexture(canvases.facadeBrick, maxAnisotropy, 1, 1, true),
    facadeConcrete: configureTexture(canvases.facadeConcrete, maxAnisotropy, 1, 1, true),
    facadeIndustrial: configureTexture(canvases.facadeIndustrial, maxAnisotropy, 1, 1, true),
    facadeDiner: configureTexture(canvases.facadeDiner, maxAnisotropy, 1, 1, true),
    facadeGlassEmissive: configureTexture(canvases.facadeGlassEmissive, maxAnisotropy, 1, 1, true),
    facadeBrickEmissive: configureTexture(canvases.facadeBrickEmissive, maxAnisotropy, 1, 1, true),
    facadeConcreteEmissive: configureTexture(canvases.facadeConcreteEmissive, maxAnisotropy, 1, 1, true),
    facadeIndustrialEmissive: configureTexture(canvases.facadeIndustrialEmissive, maxAnisotropy, 1, 1, true),
    facadeDinerEmissive: configureTexture(canvases.facadeDinerEmissive, maxAnisotropy, 1, 1, true),
    bumpAsphalt: configureTexture(canvases.bumpAsphalt, maxAnisotropy, 1, 20, false),
    bumpSidewalk: configureTexture(canvases.bumpSidewalk, maxAnisotropy, 42, 42, false),
    bumpBrick: configureTexture(canvases.bumpBrick, maxAnisotropy, 1, 1, false),
    bumpConcrete: configureTexture(canvases.bumpConcrete, maxAnisotropy, 1, 1, false),
    bumpIndustrial: configureTexture(canvases.bumpIndustrial, maxAnisotropy, 1, 1, false),
  };

  let currentPack: TexturePackId = 'hd';
  const hdImages: Partial<Record<HdImageKey, HTMLImageElement>> = {};

  function refreshAllMaps(neonTint: boolean) {
    buildBumpFromCanvas(canvases.asphaltRoad, canvases.bumpAsphalt, 1.5);
    buildBumpFromCanvas(canvases.sidewalk, canvases.bumpSidewalk, 1.8);
    buildBumpFromCanvas(canvases.facadeBrick, canvases.bumpBrick, 1.9);
    buildBumpFromCanvas(canvases.facadeConcrete, canvases.bumpConcrete, 1.7);
    buildBumpFromCanvas(canvases.facadeIndustrial, canvases.bumpIndustrial, 2.0);

    buildEmissiveMask(canvases.facadeGlass, canvases.facadeGlassEmissive, neonTint ? 115 : 168, neonTint);
    buildEmissiveMask(canvases.facadeBrick, canvases.facadeBrickEmissive, neonTint ? 105 : 145, neonTint);
    buildEmissiveMask(canvases.facadeConcrete, canvases.facadeConcreteEmissive, neonTint ? 110 : 158, neonTint);
    buildEmissiveMask(canvases.facadeIndustrial, canvases.facadeIndustrialEmissive, neonTint ? 95 : 140, neonTint);
    buildEmissiveMask(canvases.facadeDiner, canvases.facadeDinerEmissive, neonTint ? 105 : 152, neonTint);

    Object.values(textures).forEach((t) => {
      t.needsUpdate = true;
    });
  }

  function applyHdIfReady() {
    if (currentPack !== 'hd') return;
    if (hdImages.asphalt) {
      const ctxP = canvases.asphaltPlain.getContext('2d')!;
      ctxP.drawImage(hdImages.asphalt, 0, 0, 512, 512);
      const ctxR = canvases.asphaltRoad.getContext('2d')!;
      ctxR.drawImage(hdImages.asphalt, 0, 0, 512, 512);
      drawRoadMarkings(ctxR, false);
    }
    if (hdImages.sidewalk) {
      canvases.sidewalk.getContext('2d')!.drawImage(hdImages.sidewalk, 0, 0, 512, 512);
    }
    if (hdImages.grass) {
      canvases.grass.getContext('2d')!.drawImage(hdImages.grass, 0, 0, 512, 512);
    }
    if (hdImages.water) {
      canvases.water.getContext('2d')!.drawImage(hdImages.water, 0, 0, 512, 512);
    }
    if (hdImages.office) {
      canvases.facadeGlass.getContext('2d')!.drawImage(hdImages.office, 0, 0, 512, 512);
    }
    if (hdImages.brick) {
      canvases.facadeBrick.getContext('2d')!.drawImage(hdImages.brick, 0, 0, 512, 512);
    }
    if (hdImages.stone) {
      canvases.facadeConcrete.getContext('2d')!.drawImage(hdImages.stone, 0, 0, 512, 512);
    }
    if (hdImages.industrial) {
      canvases.facadeIndustrial.getContext('2d')!.drawImage(hdImages.industrial, 0, 0, 512, 512);
    }
    if (hdImages.diner) {
      // Crop tiny white side margins from generated cafe elevation so edges wrap seamlessly
      const img = hdImages.diner;
      const crop = Math.round(img.naturalWidth * 0.045);
      canvases.facadeDiner.getContext('2d')!.drawImage(
        img,
        crop,
        0,
        img.naturalWidth - crop * 2,
        img.naturalHeight,
        0,
        0,
        512,
        512,
      );
    }
    refreshAllMaps(false);
  }

  function applyPack(id: TexturePackId) {
    currentPack = id;
    if (id === 'hd') {
      applyHdIfReady();
    } else {
      paintClassicOrNeon(id, canvases);
      refreshAllMaps(id === 'neon');
    }
  }

  // Kick off instant parallel loading of all 9 photorealistic HD textures
  (Object.keys(HD_IMAGE_URLS) as HdImageKey[]).forEach((key) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      hdImages[key] = img;
      if (currentPack === 'hd') {
        applyHdIfReady();
      }
    };
    img.src = HD_IMAGE_URLS[key];
  });

  // Initial bump & emissive setup while HD JPEGs decode
  refreshAllMaps(false);

  const packObj: ProceduralTexturePack = {
    ...textures,
    contactShadow: makeContactShadow(),
    crosswalk: makeCrosswalk(maxAnisotropy),
    faceTextures,
    femaleFaceTextures,
    officerFaceTextures,
    jacketTextures,
    policeUniformTexture,
    swatUniformTexture,
    barkTexture: makeBarkTexture(maxAnisotropy),
    setPack: applyPack,
    getPack: () => currentPack,
    dispose() {
      Object.values(textures).forEach((t) => t.dispose());
      this.contactShadow.dispose();
      this.crosswalk.dispose();
      this.faceTextures.forEach((t) => t.dispose());
      this.femaleFaceTextures.forEach((t) => t.dispose());
      this.officerFaceTextures.forEach((t) => t.dispose());
      this.jacketTextures.forEach((t) => t.dispose());
      this.policeUniformTexture.dispose();
      this.swatUniformTexture.dispose();
      this.barkTexture.dispose();
    },
  };
  return packObj;
}
