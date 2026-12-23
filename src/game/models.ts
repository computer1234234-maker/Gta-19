import * as THREE from 'three';
import type { VehicleArchetype } from '../shared/catalog';
import type { RagdollState } from './ragdoll';
import {
  ISLAND_HALF,
  REPAIR_BAYS,
  ROAD_CENTERS,
  ROAD_HALF_WIDTH,
  WORLD_BENCHES,
  WORLD_BUILDINGS,
  WORLD_LAMPS,
  WORLD_TREES,
} from './worldData';
import type { ProceduralTexturePack } from './textures';
import { createSkyDome, type SkyController } from './atmosphere';
import { buildLivingWorldProps, type AnimatedWorldProps } from './streetProps';

export interface VehicleVisual {
  group: THREE.Group;
  chassisGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  wheelMounts: THREE.Group[];
  bodyShells: THREE.Object3D[];
  bodyMaterials: THREE.MeshStandardMaterial[];
  accentMaterials: THREE.MeshStandardMaterial[];
  origColor: number;
  origAccentColor: number;
  sirenRed?: THREE.MeshBasicMaterial;
  sirenBlue?: THREE.MeshBasicMaterial;
  sirenRedPool?: THREE.MeshBasicMaterial;
  sirenBluePool?: THREE.MeshBasicMaterial;
  brakeMat: THREE.MeshBasicMaterial;
  headlightConeMat: THREE.MeshBasicMaterial;
  nitroFlames: THREE.Mesh[];
  driverHead: THREE.Object3D;
  hoodBuckle: THREE.Mesh;
  frontGrille?: THREE.Object3D;
  rearBumper?: THREE.Object3D;
  leftMirror?: THREE.Object3D;
  rightMirror?: THREE.Object3D;
  spoilerGroup?: THREE.Group;
  windshield?: THREE.Mesh;
  rearGlass?: THREE.Mesh;
  headlightL?: THREE.Mesh;
  headlightR?: THREE.Mesh;
  taillightL?: THREE.Mesh;
  taillightR?: THREE.Mesh;
  roofAccessory?: THREE.Object3D;
}

export interface CityEnvHandles {
  beaconLightMesh: THREE.Mesh;
  skyController: SkyController;
  livingProps: AnimatedWorldProps;
  oceanMat: THREE.MeshStandardMaterial;
  roadMats: THREE.MeshStandardMaterial[];
  lampPoolMat: THREE.MeshBasicMaterial;
  facadeMats: THREE.MeshStandardMaterial[];
}

export interface CharacterVisual {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  waistPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftKnee?: THREE.Object3D;
  rightKnee?: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftElbow?: THREE.Object3D;
  rightElbow?: THREE.Object3D;
  torsoMat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  muzzleFlash?: THREE.Mesh;
  weaponRecoil?: THREE.Object3D;
}

const SHARED_WHEEL_GEO = new THREE.CylinderGeometry(0.37, 0.37, 0.28, 16);
SHARED_WHEEL_GEO.rotateZ(Math.PI / 2);
const SHARED_RIM_GEO = new THREE.CylinderGeometry(0.22, 0.22, 0.30, 12);
SHARED_RIM_GEO.rotateZ(Math.PI / 2);
const SHARED_SPOKE_GEO = new THREE.BoxGeometry(0.31, 0.38, 0.06);

const TIRE_MAT = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.9, metalness: 0.08 });
const RIM_MAT = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.2, metalness: 0.9 });
const CHROME_MAT = new THREE.MeshStandardMaterial({ color: 0xd4d9e0, roughness: 0.16, metalness: 0.92 });
const TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.52, metalness: 0.45 });
const GLASS_MAT = new THREE.MeshPhysicalMaterial({
  color: 0x0b1522,
  roughness: 0.12,
  metalness: 0.32,
  clearcoat: 0.92,
  clearcoatRoughness: 0.06,
});
const SHATTERED_GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0x8ea0b2,
  roughness: 0.78,
  metalness: 0.12,
});
const HEADLIGHT_MAT = new THREE.MeshBasicMaterial({ color: 0xfff2c9 });

let _headlightBeamTex: THREE.CanvasTexture | null = null;
function getHeadlightBeamTexture(): THREE.CanvasTexture {
  if (_headlightBeamTex) return _headlightBeamTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  // Soft longitudinal beam fan originating at bottom center (y=256 = bumper) expanding toward top (y=0 = road ahead)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(52, 252);
  ctx.lineTo(6, 12);
  ctx.lineTo(122, 12);
  ctx.lineTo(76, 252);
  ctx.closePath();
  ctx.clip();

  const grad = ctx.createLinearGradient(0, 252, 0, 12);
  grad.addColorStop(0.0, 'rgba(255, 240, 195, 0.92)');
  grad.addColorStop(0.28, 'rgba(255, 232, 175, 0.45)');
  grad.addColorStop(0.68, 'rgba(255, 224, 155, 0.12)');
  grad.addColorStop(1.0, 'rgba(255, 220, 145, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.restore();

  // Horizontal edge feather pass so side edges melt smoothly into asphalt
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.78, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';

  _headlightBeamTex = new THREE.CanvasTexture(canvas);
  _headlightBeamTex.colorSpace = THREE.SRGBColorSpace;
  return _headlightBeamTex;
}

/**
 * Creates a smooth beveled side-profile ExtrudeGeometry aligned along +Z (forward).
 */
function buildExtrudedProfile(points: Array<[number, number]>, width: number, bevel = 0.14): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerW = Math.max(0.4, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.72,
    bevelSegments: 3,
    curveSegments: 8,
  });
  // Center along extrusion Z, then rotate so profile X maps to vehicle +Z forward
  geo.translate(0, 0, -innerW / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth sculpted GTA 3-era vehicle THREE.Group using beveled ExtrudeGeometry silhouettes,
 * glossy clearcoat metallic paint, chrome trim, side mirrors, exhausts, and 5-spoke wheels.
 */
export function buildVehicleMesh(
  archetype: VehicleArchetype,
  contactShadowTex: THREE.CanvasTexture,
): VehicleVisual {
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);
  const { width: w, length: l, height: h, kind } = archetype;
  const hl = l / 2;

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: archetype.color,
    roughness: 0.22,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: archetype.accentColor,
    roughness: 0.36,
    metalness: 0.42,
  });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0x9e1f1a });
  const headlightConeMat = new THREE.MeshBasicMaterial({
    map: getHeadlightBeamTexture(),
    color: 0xffe8b0,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  // Soft contact shadow directly under vehicle
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(w + 1.15, l + 1.25),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.035;
  group.add(shadowPlane);

  // Subtle driver silhouette visible inside cabin (shown when occupied)
  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: 0.7 }),
  );
  driverHead.position.set(-w * 0.2, kind === 'coupe' ? 1.08 : 1.24, 0.02);
  driverHead.visible = false;
  chassisGroup.add(driverHead);

  // Buckled hood damage plate (hidden until front crumples; sits high enough to be visible from chase cam)
  const hoodBuckle = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.78, 0.14, l * 0.28),
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.75, metalness: 0.4 }),
  );
  hoodBuckle.position.set(0, kind === 'coupe' ? 0.94 : 1.06, hl * 0.56);
  hoodBuckle.visible = false;
  chassisGroup.add(hoodBuckle);

  let sirenRed: THREE.MeshBasicMaterial | undefined;
  let sirenBlue: THREE.MeshBasicMaterial | undefined;
  let sirenRedPool: THREE.MeshBasicMaterial | undefined;
  let sirenBluePool: THREE.MeshBasicMaterial | undefined;

  const bodyShells: THREE.Object3D[] = [];
  let leftMirror: THREE.Object3D | undefined;
  let rightMirror: THREE.Object3D | undefined;
  let spoilerGroup: THREE.Group | undefined;
  let windshield: THREE.Mesh | undefined;
  let rearGlass: THREE.Mesh | undefined;
  let roofAccessory: THREE.Object3D | undefined;

  if (kind === 'truck') {
    const cabProfile: Array<[number, number]> = [
      [0.25, 0.38],
      [hl * 0.98, 0.38],
      [hl * 0.98, 1.18],
      [hl * 0.85, 1.48],
      [hl * 0.72, 2.38],
      [0.12, 2.42],
      [0.12, 0.38],
    ];
    const cabMesh = new THREE.Mesh(buildExtrudedProfile(cabProfile, w * 0.94, 0.13), bodyMat);
    cabMesh.castShadow = true;
    cabMesh.receiveShadow = true;
    chassisGroup.add(cabMesh);
    bodyShells.push(cabMesh);

    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.58, 0.95), GLASS_MAT);
    cabGlass.position.set(0, 1.88, hl * 0.56);
    chassisGroup.add(cabGlass);
    windshield = cabGlass;

    const bedGeo = buildExtrudedProfile(
      [
        [-hl * 0.96, 0.48],
        [0.05, 0.48],
        [0.05, h * 0.98],
        [-hl * 0.96, h * 0.98],
      ],
      w * 0.96,
      0.1,
    );
    const bed = new THREE.Mesh(bedGeo, accentMat);
    bed.castShadow = true;
    chassisGroup.add(bed);
    bodyShells.push(bed);
  } else if (kind === 'bus') {
    const busProfile: Array<[number, number]> = [
      [-hl * 0.98, 0.42],
      [hl * 0.98, 0.42],
      [hl * 0.98, h * 0.96],
      [hl * 0.92, h],
      [-hl * 0.96, h],
      [-hl * 0.98, h * 0.92],
    ];
    const busMesh = new THREE.Mesh(buildExtrudedProfile(busProfile, w, 0.14), bodyMat);
    busMesh.castShadow = true;
    busMesh.receiveShadow = true;
    chassisGroup.add(busMesh);
    bodyShells.push(busMesh);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.36, l * 0.96), accentMat);
    stripe.position.set(0, 1.05, 0);
    chassisGroup.add(stripe);

    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.98, l * 0.86), GLASS_MAT);
    sideWin.position.set(0, 2.02, -0.05);
    chassisGroup.add(sideWin);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 1.05, 0.18), GLASS_MAT);
    ws.position.set(0, 2.0, hl * 0.97);
    chassisGroup.add(ws);
    windshield = ws;

    const rWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.72, 0.16), GLASS_MAT);
    rWin.position.set(0, 2.05, -hl * 0.97);
    chassisGroup.add(rWin);
    rearGlass = rWin;

    // Destination LED sign
    const dest = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.56, 0.24, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xffc857 }),
    );
    dest.position.set(0, h - 0.22, hl + 0.02);
    chassisGroup.add(dest);
    roofAccessory = dest;
  } else if (kind === 'ambulance') {
    const cabProfile: Array<[number, number]> = [
      [0.35, 0.4],
      [hl * 0.96, 0.4],
      [hl * 0.98, 1.06],
      [hl * 0.76, 1.38],
      [hl * 0.56, 2.15],
      [0.32, 2.15],
    ];
    const cabMesh = new THREE.Mesh(buildExtrudedProfile(cabProfile, w * 0.94, 0.12), bodyMat);
    cabMesh.castShadow = true;
    cabMesh.receiveShadow = true;
    chassisGroup.add(cabMesh);
    bodyShells.push(cabMesh);

    const box = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h - 0.42, l * 0.62), bodyMat);
    box.position.set(0, 0.42 + (h - 0.42) / 2, -hl * 0.34);
    box.castShadow = true;
    box.receiveShadow = true;
    chassisGroup.add(box);
    bodyShells.push(box);

    const redStripe = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, 0.24, l * 0.64), accentMat);
    redStripe.position.set(0, 1.24, -hl * 0.34);
    chassisGroup.add(redStripe);

    // Medical cross on both sides of the ambulance box
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(w * 1.07, 0.18, 0.56), accentMat);
    crossH.position.set(0, 1.85, -hl * 0.34);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(w * 1.07, 0.56, 0.18), accentMat);
    crossV.position.set(0, 1.85, -hl * 0.34);
    chassisGroup.add(crossH, crossV);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.62, 0.18), GLASS_MAT);
    ws.position.set(0, 1.66, hl * 0.72);
    ws.rotation.x = -0.34;
    chassisGroup.add(ws);
    windshield = ws;

    sirenRed = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    sirenBlue = new THREE.MeshBasicMaterial({ color: 0xffecec });
    const bar = new THREE.Group();
    bar.position.set(0, h + 0.08, -0.05);
    const redL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.28), sirenRed);
    redL.position.x = -0.45;
    const redR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.28), sirenBlue);
    redR.position.x = 0.45;
    bar.add(redL, redR);
    chassisGroup.add(bar);
    roofAccessory = bar;
  } else if (kind === 'suv') {
    const suvProfile: Array<[number, number]> = [
      [-hl * 0.96, 0.42],
      [hl * 0.96, 0.42],
      [hl * 0.98, 0.96],
      [hl * 0.82, 1.12],
      [hl * 0.46, 1.16],
      [hl * 0.24, h * 0.98],
      [-hl * 0.84, h * 0.98],
      [-hl * 0.96, 1.24],
    ];
    const suvMesh = new THREE.Mesh(buildExtrudedProfile(suvProfile, w, 0.14), bodyMat);
    suvMesh.castShadow = true;
    suvMesh.receiveShadow = true;
    chassisGroup.add(suvMesh);
    bodyShells.push(suvMesh);

    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.56, l * 0.56), GLASS_MAT);
    sideWin.position.set(0, 1.5, -0.34);
    chassisGroup.add(sideWin);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.62, 0.14), GLASS_MAT);
    ws.position.set(0, 1.52, hl * 0.36);
    ws.rotation.x = -0.48;
    chassisGroup.add(ws);
    windshield = ws;

    const rWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.54, 0.14), GLASS_MAT);
    rWin.position.set(0, 1.56, -hl * 0.88);
    rWin.rotation.x = 0.24;
    chassisGroup.add(rWin);
    rearGlass = rWin;

    // Roof rack bars
    const rack = new THREE.Group();
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, l * 0.48), accentMat);
    railL.position.set(-w * 0.34, h + 0.03, -0.42);
    const railR = railL.clone();
    railR.position.x = w * 0.34;
    rack.add(railL, railR);
    chassisGroup.add(rack);
    roofAccessory = rack;

    // Rear-mounted spare tire
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14), TIRE_MAT);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, 1.05, -hl - 0.1);
    chassisGroup.add(spare);
  } else if (kind === 'van') {
    const vanProfile: Array<[number, number]> = [
      [-hl * 0.96, 0.4],
      [hl * 0.96, 0.4],
      [hl * 0.98, 1.05],
      [hl * 0.78, 1.38],
      [hl * 0.56, h * 0.95],
      [-hl * 0.9, h * 0.96],
    ];
    const vanMesh = new THREE.Mesh(buildExtrudedProfile(vanProfile, w, 0.15), bodyMat);
    vanMesh.castShadow = true;
    vanMesh.receiveShadow = true;
    chassisGroup.add(vanMesh);
    bodyShells.push(vanMesh);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.58, 0.18), GLASS_MAT);
    ws.position.set(0, 1.66, hl * 0.72);
    ws.rotation.x = -0.34;
    chassisGroup.add(ws);
    windshield = ws;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.18, l * 0.88), accentMat);
    stripe.position.set(0, 1.0, -0.05);
    chassisGroup.add(stripe);
  } else {
    // Sleek contoured sedan / coupe / muscle / limo / taxi / police silhouette
    const isCoupe = kind === 'coupe';
    const isMuscle = kind === 'muscle';
    const isLimo = kind === 'limo';
    const beltY = isCoupe || isMuscle ? 0.88 : 0.98;
    const roofY = isCoupe || isMuscle ? 1.32 : isLimo ? 1.48 : 1.52;
    const profile: Array<[number, number]> =
      isCoupe || isMuscle
      ? [
          [-hl * 0.96, 0.36],
          [hl * 0.94, 0.36],
          [hl * 0.98, 0.72],
          [hl * 0.78, 0.86],
          [hl * 0.36, beltY],
          [hl * 0.04, roofY],
          [-hl * 0.38, roofY],
          [-hl * 0.72, beltY + 0.04],
          [-hl * 0.98, beltY],
        ]
      : [
          [-hl * 0.96, 0.38],
          [hl * 0.94, 0.38],
          [hl * 0.98, 0.78],
          [hl * 0.82, 0.94],
          [hl * 0.42, beltY],
          [hl * 0.18, roofY],
          [-hl * 0.42, roofY],
          [-hl * 0.68, beltY + 0.02],
          [-hl * 0.98, beltY - 0.06],
        ];

    const bodyGeo = buildExtrudedProfile(profile, w, 0.14);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    chassisGroup.add(bodyMesh);
    bodyShells.push(bodyMesh);

    // Crisp tinted greenhouse windows placed OUTSIDE the beveled cabin shell so they never clip inside
    const winH = roofY - beltY - 0.1;
    const winLen = isLimo ? l * 0.6 : isCoupe || isMuscle ? l * 0.34 : l * 0.44;
    const winZ = isLimo ? -0.18 : isCoupe || isMuscle ? -0.3 : -0.14;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, winH, winLen), GLASS_MAT);
    sideGlass.position.set(0, beltY + winH / 2 + 0.04, winZ);
    chassisGroup.add(sideGlass);

    // Front windshield flush on hood->roof slope
    const fWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, winH * 1.24, 0.12), GLASS_MAT);
    fWin.position.set(0, beltY + winH / 2 + 0.12, isCoupe || isMuscle ? hl * 0.27 : hl * 0.39);
    fWin.rotation.x = isCoupe || isMuscle ? -0.94 : -0.68;
    chassisGroup.add(fWin);
    windshield = fWin;

    // Rear window flush on roof->trunk slope (clearly visible behind driver camera!)
    const rWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, winH * 1.28, 0.14), GLASS_MAT);
    rWin.position.set(0, beltY + winH / 2 + 0.14, isCoupe || isMuscle ? -hl * 0.62 : -hl * 0.64);
    rWin.rotation.x = isCoupe || isMuscle ? 0.92 : 0.68;
    chassisGroup.add(rWin);
    rearGlass = rWin;

    // Side wing mirrors
    const mGeo = new THREE.BoxGeometry(0.18, 0.11, 0.14);
    const mL = new THREE.Mesh(mGeo, bodyMat);
    mL.position.set(-w / 2 - 0.08, beltY + 0.06, isCoupe || isMuscle ? 0.36 : 0.52);
    const mR = mL.clone();
    mR.position.x = w / 2 + 0.08;
    chassisGroup.add(mL, mR);
    leftMirror = mL;
    rightMirror = mR;

    if (isMuscle) {
      // Twin classic racing stripes & raised hood blower scoop
      const sL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, l * 0.92), accentMat);
      sL.position.set(-0.24, 0.9, 0.05);
      const sR = sL.clone();
      sR.position.x = 0.24;
      chassisGroup.add(sL, sR);

      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.72), TRIM_MAT);
      scoop.position.set(0, 0.96, hl * 0.56);
      chassisGroup.add(scoop);
    }

    if (isLimo) {
      const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, l * 0.88), accentMat);
      chromeTrim.position.set(0, 0.62, 0);
      chassisGroup.add(chromeTrim);
    }

    if (isCoupe) {
      // Racing twin stripe & curved rear spoiler
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, l * 0.9), accentMat);
      stripe.position.set(0, 0.89, 0.1);
      chassisGroup.add(stripe);

      spoilerGroup = new THREE.Group();
      const wing = new THREE.Mesh(
        buildExtrudedProfile(
          [
            [-0.18, 0],
            [0.18, 0],
            [0.2, 0.08],
            [-0.18, 0.08],
          ],
          w * 0.92,
          0.03,
        ),
        accentMat,
      );
      wing.position.set(0, beltY + 0.34, -hl + 0.22);
      const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.2), accentMat);
      strutL.position.set(-w * 0.32, beltY + 0.16, -hl + 0.26);
      const strutR = strutL.clone();
      strutR.position.x = w * 0.32;
      spoilerGroup.add(wing, strutL, strutR);
      chassisGroup.add(spoilerGroup);
    }

    if (kind === 'taxi') {
      const sign = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11, 0.42, 4, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe07d }),
      );
      sign.rotation.z = Math.PI / 2;
      sign.position.set(0, roofY + 0.14, -0.14);
      chassisGroup.add(sign);
      roofAccessory = sign;
    }

    if (kind === 'police') {
      const doorBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.62, l * 0.42), accentMat);
      doorBand.position.set(0, 0.72, -0.05);
      chassisGroup.add(doorBand);

      sirenRed = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
      sirenBlue = new THREE.MeshBasicMaterial({ color: 0x2b7bff });
      sirenRedPool = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        color: 0xff2b2b,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      sirenBluePool = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        color: 0x2b7bff,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const barGroup = new THREE.Group();
      barGroup.position.set(0, roofY + 0.08, -0.12);
      const barBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.95, 4, 8), TRIM_MAT);
      barBase.rotation.z = Math.PI / 2;
      const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), sirenRed);
      redLight.scale.set(1.8, 0.9, 1.0);
      redLight.position.set(-0.34, 0.06, 0);
      const blueLight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), sirenBlue);
      blueLight.scale.set(1.8, 0.9, 1.0);
      blueLight.position.set(0.34, 0.06, 0);
      barGroup.add(barBase, redLight, blueLight);
      chassisGroup.add(barGroup);
      roofAccessory = barGroup;

      const poolGeo = new THREE.PlaneGeometry(10.5, 10.5);
      poolGeo.rotateX(-Math.PI / 2);
      const redPool = new THREE.Mesh(poolGeo, sirenRedPool);
      redPool.position.set(-1.6, 0.06, -0.2);
      const bluePool = new THREE.Mesh(poolGeo, sirenBluePool);
      bluePool.position.set(1.6, 0.06, -0.2);
      group.add(redPool, bluePool);
    }
  }

  const visual: VehicleVisual = {
    group,
    chassisGroup,
    wheels: [],
    frontWheelPivots: [],
    wheelMounts: [],
    bodyShells,
    bodyMaterials: [bodyMat],
    accentMaterials: [accentMat],
    origColor: archetype.color,
    origAccentColor: archetype.accentColor,
    sirenRed,
    sirenBlue,
    sirenRedPool,
    sirenBluePool,
    brakeMat,
    headlightConeMat,
    nitroFlames: [],
    driverHead,
    hoodBuckle,
    leftMirror,
    rightMirror,
    spoilerGroup,
    windshield,
    rearGlass,
    roofAccessory,
  };
  addDetailsAndWheels(visual, w, l);
  return visual;
}

function addDetailsAndWheels(visual: VehicleVisual, w: number, l: number) {
  const { group, chassisGroup, brakeMat, headlightConeMat } = visual;
  const hl = l / 2;

  // Chrome front grille & bumpers
  const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.18, 0.08), CHROME_MAT);
  grille.position.set(0, 0.62, hl + 0.03);
  chassisGroup.add(grille);
  visual.frontGrille = grille;

  // Dual chrome exhaust tips at rear + twin nitro flame cones
  const exGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.24, 8);
  exGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exGeo, CHROME_MAT);
  exL.position.set(-w * 0.26, 0.34, -hl - 0.05);
  const exR = exL.clone();
  exR.position.x = w * 0.26;
  chassisGroup.add(exL, exR);

  const flameGeo = new THREE.ConeGeometry(0.11, 0.95, 10);
  flameGeo.rotateX(-Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x3db8ff,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-w * 0.26, 0.34, -hl - 0.56);
  flameL.visible = false;
  const flameR = flameL.clone();
  flameR.position.x = w * 0.26;
  chassisGroup.add(flameL, flameR);
  visual.nitroFlames.push(flameL, flameR);

  // Headlights (+Z front) + feathered ground light pool projected smoothly onto asphalt
  const hlGeo = new THREE.CapsuleGeometry(0.08, 0.22, 4, 6);
  hlGeo.rotateZ(Math.PI / 2);
  const hlL = new THREE.Mesh(hlGeo, HEADLIGHT_MAT);
  hlL.position.set(-w * 0.33, 0.68, hl + 0.02);
  const hlR = hlL.clone();
  hlR.position.x = w * 0.33;
  chassisGroup.add(hlL, hlR);
  visual.headlightL = hlL;
  visual.headlightR = hlR;

  const beamGeo = new THREE.PlaneGeometry(w * 2.15, 11.5);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.rotateY(Math.PI);
  const beamPool = new THREE.Mesh(beamGeo, headlightConeMat);
  beamPool.position.set(0, 0.055, hl + 5.6);
  group.add(beamPool);

  // Taillights (-Z rear)
  const tlL = new THREE.Mesh(hlGeo, brakeMat);
  tlL.position.set(-w * 0.33, 0.72, -hl - 0.02);
  const tlR = tlL.clone();
  tlR.position.x = w * 0.33;
  chassisGroup.add(tlL, tlR);
  visual.taillightL = tlL;
  visual.taillightR = tlR;

  // Rear dark trim recess & bright license plate for GTA rear-view detail
  const plateRecess = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.06), TRIM_MAT);
  plateRecess.position.set(0, 0.56, -hl - 0.02);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.16, 0.07),
    new THREE.MeshBasicMaterial({ color: 0xe6e0d0 }),
  );
  plate.position.set(0, 0.56, -hl - 0.025);
  chassisGroup.add(plateRecess, plate);

  // Subtle dark lower rear bumper lip
  const rearLip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.1, 0.14), TRIM_MAT);
  rearLip.position.set(0, 0.37, -hl + 0.02);
  chassisGroup.add(rearLip);
  visual.rearBumper = rearLip;

  // 4 rotating wheels with metallic spokes (front pair wrapped in steering pivots!)
  const isLong = l > 6.8;
  const wheelZ = isLong ? l * 0.33 : l * 0.31;
  const wheelX = w / 2 + (isLong ? 0.09 : -0.03);
  const wheelScale = l > 8 ? 1.18 : 1.0;
  const positions: Array<[number, number, boolean]> = [
    [-wheelX, wheelZ, true],
    [wheelX, wheelZ, true],
    [-wheelX, -wheelZ, false],
    [wheelX, -wheelZ, false],
  ];
  for (const [wx, wz, isFront] of positions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.37 * wheelScale, wz);
    const wheelPivot = new THREE.Group();
    wheelPivot.scale.setScalar(wheelScale);
    const tire = new THREE.Mesh(SHARED_WHEEL_GEO, TIRE_MAT);
    const rim = new THREE.Mesh(SHARED_RIM_GEO, RIM_MAT);
    const spoke1 = new THREE.Mesh(SHARED_SPOKE_GEO, RIM_MAT);
    const spoke2 = new THREE.Mesh(SHARED_SPOKE_GEO, RIM_MAT);
    spoke2.rotation.x = Math.PI / 2;
    wheelPivot.add(tire, rim, spoke1, spoke2);
    steerPivot.add(wheelPivot);
    group.add(steerPivot);
    visual.wheels.push(wheelPivot);
    visual.wheelMounts.push(steerPivot);
    if (isFront) visual.frontWheelPivots.push(steerPivot);
  }
}

export interface VehicleDamageState {
  frontDmg: number;
  rearDmg: number;
  leftDmg: number;
  rightDmg: number;
  frontBumperOff: boolean;
  rearBumperOff: boolean;
  leftMirrorOff: boolean;
  rightMirrorOff: boolean;
  spoilerOff: boolean;
  windshieldState: 0 | 1 | 2; // 0=intact, 1=cracked, 2=blown out
  headlightBrokenL: boolean;
  headlightBrokenR: boolean;
  damagedWheelIdx: number;
  wrecked: boolean;
  hpRatio: number;
}

/**
 * Applies physical crumple, buckled hood, broken lights, missing parts, wheel camber,
 * and charred metal finish to a VehicleVisual based on its damage state.
 */
export function applyVehicleDeformation(visual: VehicleVisual, d: VehicleDamageState) {
  const crumpleZ = 1 - Math.min(0.16, (d.frontDmg + d.rearDmg) * 0.072);
  const crumpleX = 1 - Math.min(0.12, (d.leftDmg + d.rightDmg) * 0.058);
  const crushY = d.wrecked ? 0.74 : 1 - Math.min(0.11, (d.frontDmg + d.rearDmg) * 0.045);
  for (const shell of visual.bodyShells) {
    shell.scale.set(crumpleX, crushY, crumpleZ);
  }

  // Permanent structural chassis bend & crooked suspension sag
  visual.chassisGroup.position.y = d.wrecked ? -0.16 : 0;
  visual.chassisGroup.rotation.y = (d.leftDmg - d.rightDmg) * 0.055;

  // Buckled hood rises/tilts visibly as front damage accumulates
  if (d.frontDmg > 0.2 || d.wrecked) {
    visual.hoodBuckle.visible = true;
    const f = Math.min(1, d.frontDmg);
    visual.hoodBuckle.rotation.x = -0.24 - f * 0.28;
    visual.hoodBuckle.rotation.z = (d.leftDmg - d.rightDmg) * 0.18 + 0.07;
  } else {
    visual.hoodBuckle.visible = false;
  }

  // Front grille/bumper & rear bumper droop or detach
  if (visual.frontGrille) {
    visual.frontGrille.visible = !d.frontBumperOff && !d.wrecked;
    if (visual.frontGrille.visible) {
      visual.frontGrille.rotation.z = d.frontDmg * 0.16;
      visual.frontGrille.rotation.x = d.frontDmg * 0.2;
    }
  }
  if (visual.rearBumper) {
    visual.rearBumper.visible = !d.rearBumperOff && !d.wrecked;
    if (visual.rearBumper.visible) {
      visual.rearBumper.rotation.z = -d.rearDmg * 0.18;
    }
  }

  if (visual.leftMirror) visual.leftMirror.visible = !d.leftMirrorOff && !d.wrecked;
  if (visual.rightMirror) visual.rightMirror.visible = !d.rightMirrorOff && !d.wrecked;
  if (visual.spoilerGroup) {
    visual.spoilerGroup.visible = !d.spoilerOff && !d.wrecked;
    if (visual.spoilerGroup.visible) {
      visual.spoilerGroup.rotation.z = (d.leftDmg - d.rightDmg) * 0.14;
      visual.spoilerGroup.rotation.x = -d.rearDmg * 0.12;
    }
  }

  if (visual.windshield) {
    visual.windshield.visible = d.windshieldState < 2 && !d.wrecked;
    visual.windshield.material = d.windshieldState === 1 ? SHATTERED_GLASS_MAT : GLASS_MAT;
  }
  if (visual.rearGlass) {
    visual.rearGlass.visible = !d.wrecked && d.rearDmg < 0.78;
    visual.rearGlass.material = d.rearDmg > 0.35 ? SHATTERED_GLASS_MAT : GLASS_MAT;
  }

  if (visual.headlightL) {
    visual.headlightL.material = d.headlightBrokenL || d.wrecked ? TRIM_MAT : HEADLIGHT_MAT;
  }
  if (visual.headlightR) {
    visual.headlightR.material = d.headlightBrokenR || d.wrecked ? TRIM_MAT : HEADLIGHT_MAT;
  }
  if (visual.taillightL) {
    visual.taillightL.visible = !(d.rearDmg > 0.65 || d.wrecked);
  }
  if (visual.taillightR) {
    visual.taillightR.visible = !(d.rearDmg > 0.72 || d.wrecked);
  }
  if (visual.roofAccessory) {
    visual.roofAccessory.visible = !d.wrecked;
    visual.roofAccessory.rotation.z = (d.leftDmg - d.rightDmg) * 0.22;
  }

  // Damaged wheel cants/collapses or disappears when wrecked
  visual.wheelMounts.forEach((mount, idx) => {
    if (d.wrecked && idx === d.damagedWheelIdx) {
      mount.visible = false;
    } else {
      mount.visible = true;
      const isDamagedWheel = idx === d.damagedWheelIdx;
      mount.rotation.z = isDamagedWheel ? (idx % 2 === 0 ? 0.34 : -0.34) : d.wrecked ? (idx % 2 === 0 ? 0.22 : -0.22) : 0;
    }
  });

  // Paint scorching as car approaches wreck
  if (d.wrecked) {
    visual.bodyMaterials.forEach((m) => {
      m.color.setHex(0x1b1d21);
      m.roughness = 0.96;
      m.metalness = 0.12;
      if ('clearcoat' in m) (m as THREE.MeshPhysicalMaterial).clearcoat = 0.0;
    });
    visual.accentMaterials.forEach((m) => {
      m.color.setHex(0x141619);
      m.roughness = 0.96;
    });
  } else if (d.hpRatio < 0.45) {
    const darken = 0.45 + 0.55 * Math.max(0, d.hpRatio / 0.45);
    visual.bodyMaterials.forEach((m) => {
      m.color.setHex(visual.origColor).multiplyScalar(darken);
      m.roughness = 0.22 + (1 - darken) * 0.55;
      if ('clearcoat' in m) (m as THREE.MeshPhysicalMaterial).clearcoat = Math.max(0.15, darken);
    });
  }
}

/**
 * Fully restores a repaired/resprayed vehicle mesh and optional new paint color.
 */
export function restoreVehicleVisual(visual: VehicleVisual, paintHex?: number) {
  if (typeof paintHex === 'number') {
    visual.origColor = paintHex;
  }
  visual.bodyShells.forEach((s) => s.scale.set(1, 1, 1));
  visual.chassisGroup.position.y = 0;
  visual.chassisGroup.rotation.set(0, 0, 0);
  visual.hoodBuckle.visible = false;
  if (visual.frontGrille) {
    visual.frontGrille.visible = true;
    visual.frontGrille.rotation.set(0, 0, 0);
  }
  if (visual.rearBumper) {
    visual.rearBumper.visible = true;
    visual.rearBumper.rotation.set(0, 0, 0);
  }
  if (visual.leftMirror) visual.leftMirror.visible = true;
  if (visual.rightMirror) visual.rightMirror.visible = true;
  if (visual.spoilerGroup) {
    visual.spoilerGroup.visible = true;
    visual.spoilerGroup.rotation.set(0, 0, 0);
  }
  if (visual.windshield) {
    visual.windshield.visible = true;
    visual.windshield.material = GLASS_MAT;
  }
  if (visual.rearGlass) {
    visual.rearGlass.visible = true;
    visual.rearGlass.material = GLASS_MAT;
  }
  if (visual.headlightL) visual.headlightL.material = HEADLIGHT_MAT;
  if (visual.headlightR) visual.headlightR.material = HEADLIGHT_MAT;
  if (visual.taillightL) visual.taillightL.visible = true;
  if (visual.taillightR) visual.taillightR.visible = true;
  if (visual.roofAccessory) {
    visual.roofAccessory.visible = true;
    visual.roofAccessory.rotation.set(0, 0, 0);
  }
  visual.wheelMounts.forEach((mount) => {
    mount.visible = true;
    mount.rotation.z = 0;
  });
  visual.bodyMaterials.forEach((m) => {
    m.color.setHex(visual.origColor);
    m.roughness = 0.22;
    m.metalness = 0.45;
    if ('clearcoat' in m) (m as THREE.MeshPhysicalMaterial).clearcoat = 1.0;
  });
  visual.accentMaterials.forEach((m) => {
    m.color.setHex(visual.origAccentColor);
    m.roughness = 0.36;
  });
}

/**
 * Builds a sculpted rounded NPC character with expressive CanvasTexture FACE, ears, nose,
 * hair cap, articulated knee/elbow Capsule limbs, and textured jacket. Front faces +Z.
 */
export interface CharacterBuildOptions {
  gender?: 'male' | 'female';
  hairColor?: number;
  hairStyle?: 'short' | 'long' | 'bob' | 'ponytail' | 'bun';
  outfitColor?: number;
  skirt?: boolean;
  hasHandbag?: boolean;
  hasPistol?: boolean;
  isSwat?: boolean;
  weaponKind?: 'none' | 'pistol' | 'rifle';
}

export function buildCharacterMesh(
  variantIdx: number,
  pantsColor: number,
  skinHex: number,
  textures: ProceduralTexturePack,
  hasBadgeHat = false,
  options?: CharacterBuildOptions,
): CharacterVisual {
  const isFemale = options?.gender === 'female';
  const isSwat = Boolean(options?.isSwat);
  const isOfficer = hasBadgeHat || isSwat;
  const weaponKind: 'none' | 'pistol' | 'rifle' =
    options?.weaponKind ?? (isSwat ? 'rifle' : options?.hasPistol ? 'pistol' : 'none');

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  if (isFemale) {
    bodyGroup.scale.set(0.9, 0.96, 0.9);
  } else if (isSwat) {
    bodyGroup.scale.set(1.04, 1.03, 1.04);
  }

  // Waist-centered pivot (y = 0.92) for realistic center-of-mass ragdoll tumbling & spine bending
  const waistPivot = new THREE.Group();
  waistPivot.position.set(0, 0.92, 0);
  bodyGroup.add(waistPivot);

  const torsoPivot = new THREE.Group();
  waistPivot.add(torsoPivot);

  // Contact shadow disc anchored to asphalt (shrinks/fades with ragdoll height)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  });
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(isSwat ? 0.62 : 0.54, 18),
    shadowMat,
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  group.add(shadowMesh);

  const skinColor = new THREE.Color(skinHex);
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62, metalness: 0.0 });
  const facePool = isOfficer
    ? textures.officerFaceTextures
    : isFemale
      ? textures.femaleFaceTextures
      : textures.faceTextures;
  const faceTex = facePool[variantIdx % facePool.length];
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    color: 0xffffff,
    roughness: isFemale ? 0.52 : 0.58,
    metalness: 0.02,
  });
  const jacketTex = textures.jacketTextures[variantIdx % textures.jacketTextures.length];
  const torsoMat = isOfficer
    ? new THREE.MeshStandardMaterial({
        map: isSwat ? textures.swatUniformTexture : textures.policeUniformTexture,
        color: 0xffffff,
        roughness: isSwat ? 0.72 : 0.58,
        metalness: isSwat ? 0.14 : 0.1,
      })
    : options?.outfitColor !== undefined
      ? new THREE.MeshStandardMaterial({
          color: options.outfitColor,
          roughness: isFemale ? 0.56 : 0.62,
          metalness: 0.04,
        })
      : new THREE.MeshStandardMaterial({
          map: jacketTex,
          color: 0xffffff,
          roughness: 0.6,
          metalness: 0.06,
        });

  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.82, metalness: 0.0 });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: isOfficer ? 0x101318 : isFemale ? 0x2f1e22 : 0x1d2028,
    roughness: isOfficer ? 0.36 : 0.48,
    metalness: isOfficer ? 0.22 : 0.12,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: isFemale ? 0x1c1415 : 0xd5d8de,
    roughness: 0.72,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: isOfficer ? 0x12151b : 0x241c18,
    roughness: 0.44,
    metalness: 0.22,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: isSwat ? 0x1f242b : 0x151d29,
    roughness: 0.84,
    metalness: 0.1,
  });

  // Tapered realistic legs (thigh -> knee -> tapered calf -> detailed shoe/boot)
  const thighGeo = new THREE.CylinderGeometry(isFemale ? 0.095 : 0.106, isFemale ? 0.072 : 0.084, 0.41, 12);
  const shinGeo = new THREE.CylinderGeometry(isFemale ? 0.068 : 0.079, isFemale ? 0.049 : 0.059, 0.39, 12);
  const kneeCapGeo = new THREE.SphereGeometry(isFemale ? 0.071 : 0.082, 10, 8);
  const shoeUpperGeo = new THREE.CapsuleGeometry(isFemale ? 0.056 : 0.066, isFemale ? 0.12 : 0.145, 5, 10);
  shoeUpperGeo.rotateX(Math.PI / 2);
  const soleGeo = new THREE.BoxGeometry(isFemale ? 0.11 : 0.132, 0.032, isFemale ? 0.22 : 0.26);

  const makeNpcLeg = (xPos: number) => {
    const hip = new THREE.Group();
    hip.position.set(xPos, -0.04, 0);
    const legSkinOrPants = isFemale && options?.skirt ? skinMat : pantsMat;
    const thigh = new THREE.Mesh(thighGeo, legSkinOrPants);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    const kneeCap = new THREE.Mesh(kneeCapGeo, legSkinOrPants);
    const shin = new THREE.Mesh(shinGeo, legSkinOrPants);
    shin.position.y = -0.19;
    shin.castShadow = true;
    const shoe = new THREE.Mesh(shoeUpperGeo, shoeMat);
    shoe.position.set(0, -0.39, 0.055);
    shoe.scale.set(1, 0.72, 1);
    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.43, 0.055);
    knee.add(kneeCap, shin, shoe, sole);
    if (isSwat) {
      const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.06), vestMat);
      kneePad.position.set(0, 0, 0.078);
      knee.add(kneePad);
    }
    hip.add(thigh, knee);
    waistPivot.add(hip);
    return { hip, knee };
  };

  const legL = makeNpcLeg(isFemale ? -0.115 : -0.128);
  const legR = makeNpcLeg(isFemale ? 0.115 : 0.128);

  // Sculpted torso (athletic taper for men/officers, sleek hourglass taper for women)
  const torsoGeo = new THREE.CapsuleGeometry(isFemale ? 0.175 : 0.215, 0.34, 10, 16);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.scale.set(isFemale ? 0.62 : 0.68, 1.0, isFemale ? 1.04 : 1.15);
  torso.rotation.y = -Math.PI / 2;
  torso.position.set(0, 0.29, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Waist belt + gleaming metallic buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.168 : 0.206, isFemale ? 0.174 : 0.212, 0.075, 16), beltMat);
  belt.scale.set(1.06, 1, 0.72);
  belt.position.set(0, 0.04, 0);
  torsoPivot.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.052, 0.025), CHROME_MAT);
  buckle.position.set(0, 0.04, isFemale ? 0.128 : 0.156);
  torsoPivot.add(buckle);

  // Female pleated A-line skirt or hip contour
  if (isFemale && options?.skirt) {
    const skirtMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.64, metalness: 0.03 });
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.29, 0.36, 18), skirtMat);
    skirt.scale.set(1.02, 1, 0.88);
    skirt.position.set(0, -0.09, 0);
    skirt.castShadow = true;
    waistPivot.add(skirt);
    const hemTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.296, 0.028, 18), skirtMat);
    hemTrim.scale.set(1.02, 1, 0.88);
    hemTrim.position.set(0, -0.26, 0);
    waistPivot.add(hemTrim);
  } else if (isFemale) {
    const blouseTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.172, 0.162, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: 0xf4eee8, roughness: 0.5 }),
    );
    blouseTrim.scale.set(0.95, 1, 0.68);
    blouseTrim.position.set(0, 0.52, 0);
    torsoPivot.add(blouseTrim);
  }

  // Police & SWAT 3D Kevlar ballistic vest, pouches, holster & radio shoulder mic
  if (isOfficer) {
    const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.34, 0.085), vestMat);
    plateF.position.set(0, 0.32, 0.125);
    plateF.castShadow = true;
    const plateB = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.34, 0.08), vestMat);
    plateB.position.set(0, 0.32, -0.12);
    const shoulderStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.28), vestMat);
    shoulderStrapL.position.set(-0.12, 0.52, 0);
    const shoulderStrapR = shoulderStrapL.clone();
    shoulderStrapR.position.x = 0.12;
    torsoPivot.add(plateF, plateB, shoulderStrapL, shoulderStrapR);

    // Duty belt mag pouches & right-hip holster
    for (const px of [-0.14, -0.05, 0.09]) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.06), vestMat);
      pouch.position.set(px, 0.04, 0.16);
      torsoPivot.add(pouch);
    }
    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.16, 0.1), beltMat);
    holster.position.set(0.22, -0.02, 0.02);
    torsoPivot.add(holster);

    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.028, 0.015, 6),
      isSwat ? new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.85, roughness: 0.25 }) : CHROME_MAT,
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.095, 0.38, 0.172);
    torsoPivot.add(badge);

    // Shoulder radio mic with subtle blue LED
    const mic = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.065, 0.038), beltMat);
    mic.position.set(0.115, 0.48, 0.155);
    const micLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.014, 0.014),
      new THREE.MeshBasicMaterial({ color: isSwat ? 0xf59e0b : 0x38bdf8 }),
    );
    micLed.position.set(0.122, 0.502, 0.174);
    torsoPivot.add(mic, micLed);
  }

  // Slender neck + collar ring
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.066 : 0.078, isFemale ? 0.08 : 0.094, 0.17, 12), skinMat);
  neck.position.set(0, 0.61, 0);
  torsoPivot.add(neck);

  // Tapered articulated arms (shoulder -> upper arm -> elbow -> forearm -> hand)
  const upperArmGeo = new THREE.CylinderGeometry(isFemale ? 0.058 : 0.07, isFemale ? 0.048 : 0.058, 0.27, 10);
  const forearmGeo = new THREE.CylinderGeometry(isFemale ? 0.047 : 0.056, isFemale ? 0.038 : 0.045, 0.26, 10);
  const elbowCapGeo = new THREE.SphereGeometry(isFemale ? 0.049 : 0.058, 8, 6);
  const shoulderGeo = new THREE.SphereGeometry(isFemale ? 0.068 : 0.084, 10, 8);
  const handGeo = new THREE.SphereGeometry(isFemale ? 0.048 : 0.058, 10, 8);
  const handMat = isSwat ? vestMat : skinMat;
  const sleeveMat = isFemale ? torsoMat : torsoMat;

  const makeNpcArm = (xPos: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xPos, 0.49, 0);
    const sMesh = new THREE.Mesh(shoulderGeo, sleeveMat);
    const uaMesh = new THREE.Mesh(upperArmGeo, sleeveMat);
    uaMesh.position.y = -0.13;
    uaMesh.castShadow = true;
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    const eCap = new THREE.Mesh(elbowCapGeo, sleeveMat);
    const faMesh = new THREE.Mesh(forearmGeo, isFemale ? skinMat : sleeveMat);
    faMesh.position.y = -0.125;
    faMesh.castShadow = true;
    const hMesh = new THREE.Mesh(handGeo, handMat);
    hMesh.scale.set(0.85, 1.15, 0.72);
    hMesh.position.y = -0.265;
    elbow.add(eCap, faMesh, hMesh);
    shoulder.add(sMesh, uaMesh, elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  };

  const armL = makeNpcArm(isFemale ? -0.228 : isSwat ? -0.295 : -0.275);
  const armR = makeNpcArm(isFemale ? 0.228 : isSwat ? 0.295 : 0.275);

  if (options?.hasHandbag) {
    const bagMat = new THREE.MeshStandardMaterial({ color: variantIdx % 2 === 0 ? 0x5c2632 : 0x2a1f1b, roughness: 0.42, metalness: 0.16 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.19, 0.24), bagMat);
    bag.position.set(-0.04, -0.28, 0.02);
    bag.castShadow = true;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.032, 0.045), CHROME_MAT);
    clasp.position.set(-0.088, -0.24, 0.02);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 12, Math.PI), bagMat);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(-0.04, -0.18, 0.02);
    armL.elbow.add(bag, clasp, strap);
  }

  // Composite weapon (pistol or SWAT carbine rifle) + glowing additive muzzle flash mesh
  let muzzleFlash: THREE.Mesh | undefined;
  let weaponRecoil: THREE.Object3D | undefined;
  if (weaponKind !== 'none') {
    const wPivot = new THREE.Group();
    wPivot.position.set(0, -0.26, 0.04);
    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.34, metalness: 0.85 });
    const gunPolymer = new THREE.MeshStandardMaterial({ color: 0x25282f, roughness: 0.68, metalness: 0.18 });

    if (weaponKind === 'rifle') {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.095, 0.22), gunPolymer);
      stock.position.set(0, 0.01, -0.16);
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.09, 0.3), gunMetal);
      receiver.position.set(0, 0.025, 0.08);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.15, 0.068), gunPolymer);
      mag.position.set(0, -0.065, 0.14);
      mag.rotation.x = 0.22;
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.068, 0.24), gunPolymer);
      handguard.position.set(0, 0.024, 0.33);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), gunMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.03, 0.52);
      const optic = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.046, 0.085), gunMetal);
      optic.position.set(0, 0.09, 0.09);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.055), gunPolymer);
      grip.position.set(0, -0.05, 0.0);
      grip.rotation.x = -0.25;
      wPivot.add(stock, receiver, mag, handguard, barrel, optic, grip);

      const flashGeo = new THREE.ConeGeometry(0.09, 0.36, 7);
      flashGeo.rotateX(Math.PI / 2);
      muzzleFlash = new THREE.Mesh(
        flashGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffe478,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      muzzleFlash.position.set(0, 0.03, 0.78);
      muzzleFlash.visible = false;
      wPivot.add(muzzleFlash);
    } else {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.048, 0.2), gunPolymer);
      frame.position.set(0, 0.01, 0.1);
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.048, 0.23), gunMetal);
      slide.position.set(0, 0.042, 0.12);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.125, 0.056), gunPolymer);
      grip.position.set(0, -0.04, 0.025);
      grip.rotation.x = -0.2;
      wPivot.add(frame, slide, grip);

      const flashGeo = new THREE.ConeGeometry(0.072, 0.26, 7);
      flashGeo.rotateX(Math.PI / 2);
      muzzleFlash = new THREE.Mesh(
        flashGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffd65c,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      muzzleFlash.position.set(0, 0.04, 0.34);
      muzzleFlash.visible = false;
      wPivot.add(muzzleFlash);
    }

    armR.elbow.add(wPivot);
    weaponRecoil = wPivot;
  }

  // Refined oval head sphere with expressive painterly FACE texture facing +Z
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.81, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.172 : 0.184, 20, 16), faceMat);
  head.scale.set(0.9, 1.09, 0.94);
  head.rotation.y = -Math.PI / 2;
  head.castShadow = true;
  headGroup.add(head);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.027 : 0.032, 10, 8), skinMat);
  nose.scale.set(0.78, 1.25, 1.28);
  nose.position.set(0, -0.015, isFemale ? 0.165 : 0.177);
  headGroup.add(nose);

  const earGeo = new THREE.SphereGeometry(isFemale ? 0.036 : 0.042, 8, 6);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.55, 1.15, 0.8);
  earL.position.set(isFemale ? -0.155 : -0.165, 0, -0.01);
  const earR = earL.clone();
  earR.position.x = isFemale ? 0.155 : 0.165;
  headGroup.add(earL, earR);

  const hairMat = new THREE.MeshStandardMaterial({
    color: isSwat ? 0x161920 : hasBadgeHat ? 0x1a263a : (options?.hairColor ?? (variantIdx === 3 ? 0x7d4d2c : 0x261d17)),
    roughness: isFemale ? 0.56 : 0.72,
    metalness: isFemale ? 0.08 : 0.02,
  });

  if (isSwat) {
    // Ballistic FAST helmet + tactical dark visor + side mount
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.206, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      vestMat,
    );
    helmet.position.set(0, 0.025, -0.01);
    helmet.castShadow = true;
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.194, 0.196, 0.095, 14, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      new THREE.MeshPhysicalMaterial({ color: 0x0a1018, roughness: 0.1, metalness: 0.6, clearcoat: 1 }),
    );
    visor.position.set(0, 0.028, 0.012);
    const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.045), beltMat);
    nvgMount.position.set(0, 0.14, 0.175);
    headGroup.add(helmet, visor, nvgMount);
  } else if (hasBadgeHat) {
    // Structured police peaked cap with glossy black brim & gleaming shield badge
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.196, 0.176, 0.095, 16), hairMat);
    capCrown.position.set(0, 0.145, -0.005);
    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.178, 0.036, 16), beltMat);
    capBand.position.set(0, 0.105, -0.002);
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.215, 0.022, 14, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
      new THREE.MeshStandardMaterial({ color: 0x0d1015, roughness: 0.22, metalness: 0.25 }),
    );
    brim.position.set(0, 0.092, 0.095);
    brim.rotation.x = 0.08;
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.032, 8), CHROME_MAT);
    badge.position.set(0, 0.155, 0.184);
    headGroup.add(capCrown, capBand, brim, badge);
  } else {
    // Sculpted layered hair cap for civilians (lower back coverage framing ears & nape cleanly)
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(isFemale ? 0.184 : 0.191, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairCap.scale.set(0.92, 1.03, 0.98);
    hairCap.rotation.x = -0.34;
    hairCap.position.set(0, 0.042, -0.02);
    headGroup.add(hairCap);

    if (isFemale) {
      const style = options?.hairStyle ?? 'long';
      // Soft side curtain bangs framing forehead cleanly
      const bangL = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.09, 5, 8), hairMat);
      bangL.position.set(-0.082, 0.115, 0.118);
      bangL.rotation.set(0.32, 0.2, 0.45);
      const bangR = bangL.clone();
      bangR.position.x = 0.082;
      bangR.rotation.z = -0.45;
      headGroup.add(bangL, bangR);

      if (style === 'long') {
        const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.132, 0.3, 6, 12), hairMat);
        backHair.scale.set(1.16, 1.0, 0.56);
        backHair.position.set(0, -0.11, -0.125);
        backHair.castShadow = true;
        const lockL = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 5, 8), hairMat);
        lockL.position.set(-0.145, -0.06, -0.02);
        const lockR = lockL.clone();
        lockR.position.x = 0.145;
        headGroup.add(backHair, lockL, lockR);
      } else if (style === 'bob') {
        const sideHairL = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 5, 10), hairMat);
        sideHairL.position.set(-0.15, -0.04, -0.03);
        const sideHairR = sideHairL.clone();
        sideHairR.position.x = 0.15;
        const backBob = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.12, 6, 10), hairMat);
        backBob.scale.set(1.22, 1.0, 0.62);
        backBob.position.set(0, -0.04, -0.118);
        headGroup.add(sideHairL, sideHairR, backBob);
      } else if (style === 'ponytail') {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.052, 0.015, 6, 12),
          new THREE.MeshStandardMaterial({ color: 0xd9467a, roughness: 0.4 }),
        );
        band.position.set(0, 0.05, -0.175);
        band.rotation.x = 0.25;
        const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.24, 5, 10), hairMat);
        tail.position.set(0, -0.05, -0.22);
        tail.rotation.x = 0.45;
        headGroup.add(band, tail);
      } else if (style === 'bun') {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), hairMat);
        bun.position.set(0, 0.14, -0.165);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.062, 0.014, 6, 12),
          new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.3, metalness: 0.7 }),
        );
        ring.position.set(0, 0.125, -0.145);
        ring.rotation.x = -0.5;
        headGroup.add(bun, ring);
      }
    } else {
      // Natural swept crown volume tucked tightly onto top of skull (never sticks out like a visor)
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), hairMat);
      crown.scale.set(0.98, 0.48, 0.92);
      crown.position.set(0, 0.14, 0.008);
      headGroup.add(crown);
    }
  }

  torsoPivot.add(headGroup);

  return {
    group,
    bodyGroup,
    waistPivot,
    torsoPivot,
    headGroup,
    leftLeg: legL.hip,
    rightLeg: legR.hip,
    leftKnee: legL.knee,
    rightKnee: legR.knee,
    leftArm: armL.shoulder,
    rightArm: armR.shoulder,
    leftElbow: armL.elbow,
    rightElbow: armR.elbow,
    torsoMat,
    shadowMesh,
    shadowMat,
    muzzleFlash,
    weaponRecoil,
  };
}

interface HeroTexCache {
  face: THREE.CanvasTexture;
  ribTrim: THREE.CanvasTexture;
  lsPatch: THREE.CanvasTexture;
  woolBlack: THREE.CanvasTexture;
  whiteTee: THREE.CanvasTexture;
  darkDenim: THREE.CanvasTexture;
  denimBack: THREE.CanvasTexture;
  sneakerSide: THREE.CanvasTexture;
  sneakerTop: THREE.CanvasTexture;
}

let _heroTexCache: HeroTexCache | null = null;

function getHeroTextures(): HeroTexCache {
  if (_heroTexCache) return _heroTexCache;

  const mk = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return { c, ctx: c.getContext('2d')! };
  };

  // 1. Clean handsome young male hero face (smooth skin shading, NO harsh cheek circles)
  const faceCv = mk(256, 256);
  {
    const { ctx } = faceCv;
    ctx.fillStyle = '#cf9a78';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle soft forehead/nose-bridge highlight
    const glow = ctx.createRadialGradient(128, 122, 16, 128, 128, 118);
    glow.addColorStop(0, 'rgba(246, 204, 174, 0.30)');
    glow.addColorStop(0.58, 'rgba(210, 156, 124, 0.04)');
    glow.addColorStop(1, 'rgba(92, 54, 34, 0.28)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);

    // Very soft side-jaw shading (never discrete circles!)
    const sideL = ctx.createLinearGradient(0, 0, 96, 0);
    sideL.addColorStop(0, 'rgba(66, 38, 24, 0.22)');
    sideL.addColorStop(1, 'rgba(66, 38, 24, 0)');
    ctx.fillStyle = sideL;
    ctx.fillRect(0, 100, 96, 156);
    const sideR = ctx.createLinearGradient(256, 0, 160, 0);
    sideR.addColorStop(0, 'rgba(66, 38, 24, 0.22)');
    sideR.addColorStop(1, 'rgba(66, 38, 24, 0)');
    ctx.fillStyle = sideR;
    ctx.fillRect(160, 100, 96, 156);

    // Natural eyebrows (sit cleanly above sunglasses)
    ctx.strokeStyle = '#1d1410';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(98, 113);
    ctx.quadraticCurveTo(110, 108, 121, 112);
    ctx.moveTo(135, 112);
    ctx.quadraticCurveTo(146, 108, 158, 113);
    ctx.stroke();

    // Subtle nose base shadow
    ctx.fillStyle = 'rgba(78, 44, 28, 0.34)';
    ctx.beginPath();
    ctx.ellipse(122, 148, 3.8, 2, 0.15, 0, Math.PI * 2);
    ctx.ellipse(134, 148, 3.8, 2, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Natural sculpted lips
    ctx.fillStyle = '#9f6150';
    ctx.beginPath();
    ctx.moveTo(115, 167);
    ctx.quadraticCurveTo(128, 163, 141, 167);
    ctx.quadraticCurveTo(128, 171, 115, 167);
    ctx.fill();
    ctx.strokeStyle = '#6f3e31';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(115, 167);
    ctx.quadraticCurveTo(128, 168.5, 141, 167);
    ctx.stroke();
    ctx.fillStyle = 'rgba(196, 130, 110, 0.72)';
    ctx.beginPath();
    ctx.ellipse(128, 171, 8.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Very soft chin stubble gradient
    const jawGrad = ctx.createRadialGradient(128, 194, 8, 128, 192, 52);
    jawGrad.addColorStop(0, 'rgba(32, 22, 16, 0.12)');
    jawGrad.addColorStop(1, 'rgba(32, 22, 16, 0)');
    ctx.fillStyle = jawGrad;
    ctx.fillRect(72, 168, 112, 60);
  }

  // 2. Crisp high-contrast black-and-white two-stripe ribbed varsity knit trim (collar, waist, cuffs)
  const ribCv = mk(256, 128);
  {
    const { ctx } = ribCv;
    ctx.fillStyle = '#0e0f13';
    ctx.fillRect(0, 0, 256, 128);
    // Two bold off-white varsity stripes clearly readable at gameplay distance
    ctx.fillStyle = '#eff1f5';
    ctx.fillRect(0, 22, 256, 24);
    ctx.fillRect(0, 72, 256, 24);
    // Fine vertical knit ribbing lines
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, 0, 2, 128);
    }
  }

  // 3. Collegiate interlocking "LS" monogram patch (transparent background)
  const lsCv = mk(256, 256);
  {
    const { ctx } = lsCv;
    ctx.clearRect(0, 0, 256, 256);

    ctx.font = '900 150px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 10;
    ctx.strokeText('L', 96, 102);
    ctx.fillStyle = '#f4f6f9';
    ctx.fillText('L', 96, 102);
    ctx.strokeStyle = 'rgba(20,22,28,0.26)';
    ctx.lineWidth = 3;
    ctx.strokeText('L', 96, 102);

    ctx.font = '900 156px Georgia, "Times New Roman", serif';
    ctx.strokeStyle = '#111216';
    ctx.lineWidth = 16;
    ctx.strokeText('S', 160, 160);
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 8;
    ctx.strokeText('S', 160, 160);
    ctx.fillStyle = '#f4f6f9';
    ctx.fillText('S', 160, 160);
    ctx.strokeStyle = 'rgba(20,22,28,0.26)';
    ctx.lineWidth = 3;
    ctx.strokeText('S', 160, 160);
  }

  // 4. Matte black wool varsity jacket texture
  const woolCv = mk(256, 256);
  {
    const { ctx } = woolCv;
    ctx.fillStyle = '#121317';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.2)';
      ctx.fillRect(0, y, 256, 1.5);
    }
    const sh = ctx.createLinearGradient(0, 0, 256, 256);
    sh.addColorStop(0, 'rgba(255,255,255,0.04)');
    sh.addColorStop(0.5, 'rgba(0,0,0,0.06)');
    sh.addColorStop(1, 'rgba(255,255,255,0.03)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 256);
    ctx.moveTo(192, 0);
    ctx.lineTo(192, 256);
    ctx.stroke();
  }

  // 5. White crew-neck T-shirt cotton texture with soft vertical folds
  const teeCv = mk(256, 256);
  {
    const { ctx } = teeCv;
    ctx.fillStyle = '#eceef2';
    ctx.fillRect(0, 0, 256, 256);
    const fold = ctx.createLinearGradient(0, 0, 256, 0);
    fold.addColorStop(0, 'rgba(120,126,138,0.24)');
    fold.addColorStop(0.24, 'rgba(255,255,255,0.16)');
    fold.addColorStop(0.45, 'rgba(130,136,148,0.14)');
    fold.addColorStop(0.68, 'rgba(255,255,255,0.18)');
    fold.addColorStop(0.86, 'rgba(120,126,138,0.2)');
    fold.addColorStop(1, 'rgba(110,116,128,0.26)');
    ctx.fillStyle = fold;
    ctx.fillRect(0, 0, 256, 256);
  }

  // 6. Baggy charcoal-black denim twill texture
  const denimCv = mk(256, 256);
  {
    const { ctx } = denimCv;
    ctx.fillStyle = '#17191e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let i = -256; i < 512; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    const wash = ctx.createRadialGradient(128, 128, 14, 128, 128, 120);
    wash.addColorStop(0, 'rgba(72, 76, 86, 0.18)');
    wash.addColorStop(1, 'rgba(0,0,0,0.24)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(0, 212, 256, 8);
  }

  // 7. Back denim pockets & belt loop detail
  const denimBackCv = mk(256, 128);
  {
    const { ctx } = denimBackCv;
    ctx.fillStyle = '#16181d';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.quadraticCurveTo(128, 36, 256, 22);
    ctx.stroke();
    for (const px of [38, 144]) {
      ctx.fillStyle = '#121418';
      ctx.strokeStyle = 'rgba(130,136,148,0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, 44);
      ctx.lineTo(px + 72, 44);
      ctx.lineTo(px + 70, 90);
      ctx.lineTo(px + 36, 104);
      ctx.lineTo(px + 2, 90);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 128);
    ctx.stroke();
  }

  // 8. White low-top sneaker side profile with dark charcoal swoosh curve
  const shoeSideCv = mk(256, 128);
  {
    const { ctx } = shoeSideCv;
    ctx.fillStyle = '#ecedf1';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#f6f7f9';
    ctx.fillRect(0, 88, 256, 40);
    ctx.fillStyle = 'rgba(110,114,124,0.35)';
    ctx.fillRect(0, 86, 256, 3);
    ctx.strokeStyle = 'rgba(130,134,146,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(32, 86);
    ctx.lineTo(58, 36);
    ctx.lineTo(132, 36);
    ctx.stroke();
    ctx.fillStyle = '#25272d';
    ctx.beginPath();
    ctx.moveTo(192, 42);
    ctx.quadraticCurveTo(130, 86, 86, 76);
    ctx.quadraticCurveTo(68, 70, 88, 52);
    ctx.quadraticCurveTo(96, 62, 118, 60);
    ctx.quadraticCurveTo(154, 56, 192, 42);
    ctx.closePath();
    ctx.fill();
  }

  // 9. White sneaker top vamp with laces
  const shoeTopCv = mk(128, 256);
  {
    const { ctx } = shoeTopCv;
    ctx.fillStyle = '#eeeff2';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = 'rgba(140,145,155,0.28)';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        ctx.beginPath();
        ctx.arc(38 + c * 13, 184 + r * 12, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let y = 78; y <= 152; y += 16) {
      ctx.fillStyle = 'rgba(90,94,104,0.34)';
      ctx.fillRect(34, y + 4, 60, 5);
      ctx.fillStyle = '#f8f9fb';
      ctx.fillRect(34, y, 60, 5);
    }
  }

  const mkTex = (c: HTMLCanvasElement, repeatX = 1, repeatY = 1) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 4;
    return t;
  };

  _heroTexCache = {
    face: mkTex(faceCv.c),
    ribTrim: mkTex(ribCv.c, 4, 1),
    lsPatch: mkTex(lsCv.c),
    woolBlack: mkTex(woolCv.c),
    whiteTee: mkTex(teeCv.c),
    darkDenim: mkTex(denimCv.c),
    denimBack: mkTex(denimBackCv.c),
    sneakerSide: mkTex(shoeSideCv.c),
    sneakerTop: mkTex(shoeTopCv.c),
  };
  return _heroTexCache;
}

/**
 * Builds the reference-matched protagonist with smooth rounded anatomy, cohesive curly hair,
 * sleek flush sunglasses, rounded open LS varsity bomber jacket with bold striped collar/cuffs/hem,
 * white crew-neck tee, baggy dark charcoal-black jeans, and white low-top sneakers with side swoosh.
 */
export function buildHeroCharacterMesh(textures: ProceduralTexturePack): CharacterVisual {
  const ht = getHeroTextures();
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const waistPivot = new THREE.Group();
  waistPivot.position.set(0, 0.92, 0);
  bodyGroup.add(waistPivot);

  const torsoPivot = new THREE.Group();
  waistPivot.add(torsoPivot);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const shadowMesh = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  group.add(shadowMesh);

  // Materials
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xcf9a78, roughness: 0.62, metalness: 0.0 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: ht.face,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.02,
  });
  const torsoMat = new THREE.MeshStandardMaterial({
    map: ht.woolBlack,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    map: ht.ribTrim,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const cuffRibTex = ht.ribTrim.clone();
  cuffRibTex.needsUpdate = true;
  cuffRibTex.repeat.set(2, 1);
  const cuffRibMat = new THREE.MeshStandardMaterial({
    map: cuffRibTex,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });
  const whiteTeeMat = new THREE.MeshStandardMaterial({
    map: ht.whiteTee,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.0,
  });
  const denimMat = new THREE.MeshStandardMaterial({
    map: ht.darkDenim,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02,
  });
  const denimBackMat = new THREE.MeshStandardMaterial({
    map: ht.denimBack,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02,
  });
  const snapMat = new THREE.MeshStandardMaterial({ color: 0xdde2ec, roughness: 0.18, metalness: 0.94 });
  const weltTrimMat = new THREE.MeshStandardMaterial({ color: 0xd8dbe2, roughness: 0.72, metalness: 0.04 });
  const lsPatchMat = new THREE.MeshStandardMaterial({
    map: ht.lsPatch,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.75,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const sneakerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xecedf1, roughness: 0.44, metalness: 0.04 });
  const sneakerSoleMat = new THREE.MeshStandardMaterial({ color: 0xf6f7f9, roughness: 0.62, metalness: 0.02 });
  const sneakerSideMat = new THREE.MeshStandardMaterial({ map: ht.sneakerSide, roughness: 0.45, metalness: 0.04 });
  const sneakerTopMat = new THREE.MeshStandardMaterial({ map: ht.sneakerTop, roughness: 0.56, metalness: 0.02 });
  const sunglassFrameMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.22, metalness: 0.35 });
  const sunglassLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x070a0f,
    roughness: 0.06,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  // --- SMOOTH ROUNDED DENIM PELVIS (no sharp box corners!) ---
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.228, 0.2, 18), denimMat);
  pelvis.scale.set(1.12, 1.0, 0.66);
  pelvis.position.set(0, -0.025, 0);
  pelvis.castShadow = true;
  waistPivot.add(pelvis);

  // Subtle curved back-pocket panel flush against back of jeans
  const backPockets = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.17, 14, 1, true, Math.PI * 0.74, Math.PI * 0.52),
    denimBackMat,
  );
  backPockets.scale.set(1.12, 1.0, 0.67);
  backPockets.position.set(0, -0.035, 0);
  waistPivot.add(backPockets);

  // --- BAGGY DARK CHARCOAL-BLACK JEANS & WHITE LOW-TOP SNEAKERS ---
  const buildHeroLeg = (xPos: number) => {
    const hip = new THREE.Group();
    hip.position.set(xPos, -0.04, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.126, 0.42, 14), denimMat);
    thigh.scale.set(1.02, 1, 1.08);
    thigh.position.y = -0.2;
    thigh.castShadow = true;

    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.124, 12, 8), denimMat);
    kneeCap.scale.set(1.02, 0.92, 1.08);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.132, 0.36, 14), denimMat);
    shin.scale.set(1.02, 1, 1.08);
    shin.position.y = -0.19;
    shin.castShadow = true;

    const cuffStack = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.03, 8, 14), denimMat);
    cuffStack.rotation.x = Math.PI / 2;
    cuffStack.scale.set(1.0, 1.1, 1.12);
    cuffStack.position.set(0, -0.34, 0.01);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.435, 0.065);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.052, 0.325), sneakerSoleMat);
    sole.position.set(0, -0.025, 0.01);
    sole.castShadow = true;

    const upperMats = [
      sneakerSideMat,
      sneakerSideMat,
      sneakerTopMat,
      sneakerSoleMat,
      sneakerWhiteMat,
      sneakerWhiteMat,
    ];
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.094, 0.28), upperMats);
    upper.position.set(0, 0.044, -0.004);
    upper.castShadow = true;

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), sneakerWhiteMat);
    toeCap.scale.set(0.98, 0.56, 1.05);
    toeCap.position.set(0, 0.032, 0.118);

    const toeSole = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.086, 0.052, 12), sneakerSoleMat);
    toeSole.position.set(0, -0.025, 0.128);

    const heelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.08, 0.108, 10), sneakerWhiteMat);
    heelCap.position.set(0, 0.044, -0.108);

    shoeGroup.add(sole, upper, toeCap, toeSole, heelCap);
    knee.add(kneeCap, shin, cuffStack, shoeGroup);
    hip.add(thigh, knee);
    waistPivot.add(hip);
    return { hip, knee };
  };

  const legL = buildHeroLeg(-0.14);
  const legR = buildHeroLeg(0.14);

  // --- WHITE CREW-NECK INNER T-SHIRT (clean cylinder recessed inside open bomber!) ---
  const innerTee = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.212, 0.50, 18), whiteTeeMat);
  innerTee.scale.set(1.02, 1.0, 0.66);
  innerTee.position.set(0, 0.295, 0.012);
  torsoPivot.add(innerTee);

  // Smooth rounded inner upper tee chest meeting neck cleanly (NO big white bulb!)
  const teeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 6, 18), whiteTeeMat);
  teeCollar.rotation.x = Math.PI / 2 - 0.08;
  teeCollar.position.set(0, 0.542, 0.014);
  torsoPivot.add(teeCollar);

  // --- SMOOTH SCULPTED OPEN BLACK VARSITY BOMBER JACKET ---
  // Continuous curved wool shell wrapping sides, back, and rounded front edges with open front channel!
  const jacketShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.268, 0.258, 0.44, 28, 1, true, Math.PI * 0.12, Math.PI * 1.76),
    torsoMat,
  );
  jacketShell.scale.set(1.05, 1.0, 0.72);
  jacketShell.position.set(0, 0.34, 0);
  jacketShell.castShadow = true;
  torsoPivot.add(jacketShell);

  // Solid rounded thickness rim for the open front lapels (follows curve seamlessly — NO boxy slabs!)
  const leftEdgeGeo = new THREE.CapsuleGeometry(0.036, 0.37, 6, 10);
  const edgeViewerL = new THREE.Mesh(leftEdgeGeo, torsoMat);
  edgeViewerL.position.set(-0.098, 0.34, 0.168);
  const edgeViewerR = new THREE.Mesh(leftEdgeGeo, torsoMat);
  edgeViewerR.position.set(0.098, 0.34, 0.168);
  torsoPivot.add(edgeViewerL, edgeViewerR);

  // Smooth rounded shoulder slope cap bridging left/right/back seamlessly
  const shoulderCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.264, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
    torsoMat,
  );
  shoulderCap.scale.set(1.08, 0.36, 0.73);
  shoulderCap.position.set(0, 0.515, -0.005);
  shoulderCap.castShadow = true;
  torsoPivot.add(shoulderCap);

  // Bold black-and-white two-stripe ribbed varsity waistband hem wrapping cleanly OVER the jeans!
  const hemBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.272, 0.26, 0.098, 28, 1, true, Math.PI * 0.10, Math.PI * 1.80),
    ribMat,
  );
  hemBand.scale.set(1.06, 1.0, 0.73);
  hemBand.position.set(0, 0.098, 0);
  torsoPivot.add(hemBand);

  // Crisp striped ribbed collar hugging sides & back of neck (open cleanly onto white tee in front!)
  const collarArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.138, 0.072, 20, 1, true, Math.PI * 0.20, Math.PI * 1.60),
    ribMat,
  );
  collarArc.scale.set(1.02, 1.0, 0.94);
  collarArc.position.set(0, 0.578, -0.006);
  torsoPivot.add(collarArc);

  // Silver metallic snap buttons neatly embedded down both open front curved edges
  const snapGeo = new THREE.SphereGeometry(0.011, 8, 6);
  for (const sy of [0.115, 0.21, 0.305, 0.4, 0.49]) {
    const snapL = new THREE.Mesh(snapGeo, snapMat);
    snapL.position.set(-0.096, sy, 0.198);
    const snapR = new THREE.Mesh(snapGeo, snapMat);
    snapR.position.set(0.096, sy, 0.198);
    torsoPivot.add(snapL, snapR);
  }

  // Angled white-piped front welt pockets hugging the curved front panels
  const weltGeo = new THREE.BoxGeometry(0.015, 0.11, 0.016);
  const weltL = new THREE.Mesh(weltGeo, weltTrimMat);
  weltL.position.set(-0.188, 0.23, 0.155);
  weltL.rotation.set(0, -0.58, -0.34);
  const weltR = new THREE.Mesh(weltGeo, weltTrimMat);
  weltR.position.set(0.188, 0.23, 0.155);
  weltR.rotation.set(0, 0.58, 0.34);
  torsoPivot.add(weltL, weltR);

  // Crisp interlocking white "LS" monogram patch curved onto character's left chest (viewer's RIGHT!)
  const lsPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.116, 0.116), lsPatchMat);
  lsPatch.position.set(0.168, 0.412, 0.166);
  lsPatch.rotation.y = 0.56;
  torsoPivot.add(lsPatch);

  // Slender natural neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.19, 12), skinMat);
  neck.position.set(0, 0.635, 0);
  torsoPivot.add(neck);

  // --- SLEEK ARTICULATED BOMBER SLEEVES (NO bulbous pauldron shoulders!) ---
  const buildHeroArm = (xPos: number) => {
    const side = xPos < 0 ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.position.set(xPos, 0.495, -0.004);

    // Smooth shoulder cap matching exact upper sleeve radius (seamless cloth flow!)
    const sCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), torsoMat);
    const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.082, 0.25, 14), torsoMat);
    upperSleeve.position.y = -0.125;
    upperSleeve.castShadow = true;

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.245, 0);

    const eCap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), torsoMat);
    const lowerSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.205, 14), torsoMat);
    lowerSleeve.position.y = -0.102;
    lowerSleeve.castShadow = true;

    // Bold two-stripe varsity ribbed wrist cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.067, 0.06, 0.064, 14), cuffRibMat);
    cuff.position.y = -0.22;

    // Relaxed sculpted hand
    const handGroup = new THREE.Group();
    handGroup.position.y = -0.278;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.084, 0.04), skinMat);
    palm.position.set(0, -0.008, 0.005);
    const knuckles = new THREE.Mesh(new THREE.SphereGeometry(0.033, 8, 6), skinMat);
    knuckles.scale.set(0.95, 0.9, 0.65);
    knuckles.position.set(0, -0.05, 0.01);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.03, 4, 6), skinMat);
    thumb.position.set(-side * 0.032, -0.014, 0.02);
    thumb.rotation.set(0.3, 0, side * 0.45);
    handGroup.add(palm, knuckles, thumb);

    elbow.add(eCap, lowerSleeve, cuff, handGroup);
    shoulder.add(sCap, upperSleeve, elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  };

  const armL = buildHeroArm(-0.292);
  const armR = buildHeroArm(0.292);

  // --- HEAD, CLEAN FACE, SLEEK FLUSH SUNGLASSES & COHESIVE WAVY CURLY HAIR ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.818, 0.008);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.184, 20, 16), faceMat);
  head.scale.set(0.89, 1.08, 0.95);
  head.rotation.y = -Math.PI / 2;
  head.castShadow = true;
  headGroup.add(head);

  // Sleek narrow sculpted nose bridge (flush on face, NOT a clown ball!)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.062, 0.038), skinMat);
  nose.rotation.x = -0.22;
  nose.position.set(0, -0.015, 0.168);
  headGroup.add(nose);

  const earGeo = new THREE.SphereGeometry(0.04, 8, 6);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.5, 1.0, 0.78);
  earL.position.set(-0.162, -0.005, -0.01);
  const earR = earL.clone();
  earR.position.x = 0.162;
  headGroup.add(earL, earR);

  // Sleek glossy black rectangular sunglasses sitting FLUSH across eyes/bridge
  const shades = new THREE.Group();
  shades.position.set(0, 0.024, 0.156);
  const lensGeo = new THREE.BoxGeometry(0.092, 0.044, 0.012);
  const frameGeo = new THREE.BoxGeometry(0.102, 0.052, 0.014);

  const fL = new THREE.Mesh(frameGeo, sunglassFrameMat);
  fL.position.set(-0.06, 0, -0.004);
  fL.rotation.y = -0.22;
  const lensL = new THREE.Mesh(lensGeo, sunglassLensMat);
  lensL.position.set(-0.06, 0, 0.003);
  lensL.rotation.y = -0.22;

  const fR = new THREE.Mesh(frameGeo, sunglassFrameMat);
  fR.position.set(0.06, 0, -0.004);
  fR.rotation.y = 0.22;
  const lensR = new THREE.Mesh(lensGeo, sunglassLensMat);
  lensR.position.set(0.06, 0, 0.003);
  lensR.rotation.y = 0.22;

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.014), sunglassFrameMat);
  bridge.position.set(0, 0.012, 0.008);

  const templeGeo = new THREE.BoxGeometry(0.01, 0.013, 0.165);
  const tL = new THREE.Mesh(templeGeo, sunglassFrameMat);
  tL.position.set(-0.145, 0.012, -0.072);
  tL.rotation.y = -0.14;
  const tR = new THREE.Mesh(templeGeo, sunglassFrameMat);
  tR.position.set(0.145, 0.012, -0.072);
  tR.rotation.y = 0.14;

  shades.add(fL, lensL, fR, lensR, bridge, tL, tR);
  headGroup.add(shades);

  // Cohesive thick dark curly hair (full rounded base shell + tightly nestled overlapping soft waves)
  const hairBaseMat = new THREE.MeshStandardMaterial({ color: 0x16100d, roughness: 0.94, metalness: 0.02 });
  const hairCurlMatA = new THREE.MeshStandardMaterial({ color: 0x1e1511, roughness: 0.92, metalness: 0.02 });
  const hairCurlMatB = new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.9, metalness: 0.02 });

  // Slightly fuller rounded crown base so no bubbles look detached
  const hairDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.198, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.60),
    hairBaseMat,
  );
  hairDome.scale.set(0.95, 1.02, 1.01);
  hairDome.rotation.x = -0.46;
  hairDome.position.set(0, 0.048, -0.028);
  hairDome.castShadow = true;
  headGroup.add(hairDome);

  // Smaller softer low-poly puffs nestled tight into the base dome for realistic wavy texture
  const curlGeo = new THREE.SphereGeometry(0.052, 8, 7);
  const curls: Array<[number, number, number, number, number, number]> = [
    // Crown (slightly flattened wide waves)
    [0.0, 0.205, -0.005, 1.18, 0.72, 1.12],
    [-0.072, 0.192, 0.02, 1.08, 0.72, 1.06],
    [0.072, 0.195, 0.018, 1.1, 0.72, 1.06],
    [-0.042, 0.198, -0.068, 1.12, 0.74, 1.08],
    [0.048, 0.196, -0.065, 1.1, 0.74, 1.08],
    [0.0, 0.18, -0.118, 1.14, 0.78, 1.05],
    // Soft wavy fringe dipping gently above sunglasses
    [-0.095, 0.138, 0.095, 1.05, 0.74, 0.96],
    [-0.04, 0.146, 0.128, 1.1, 0.72, 0.94],
    [0.02, 0.15, 0.132, 1.12, 0.74, 0.94],
    [0.078, 0.144, 0.11, 1.08, 0.74, 0.94],
    [0.122, 0.116, 0.068, 0.92, 0.76, 0.95],
    [-0.124, 0.116, 0.068, 0.92, 0.76, 0.95],
    // Side temples & rounded back curls (tucked flush!)
    [-0.155, 0.088, -0.005, 0.85, 0.82, 0.98],
    [-0.152, 0.042, -0.062, 0.84, 0.82, 0.95],
    [-0.135, 0.128, -0.052, 0.98, 0.8, 1.02],
    [0.155, 0.088, -0.005, 0.85, 0.82, 0.98],
    [0.152, 0.042, -0.062, 0.84, 0.82, 0.95],
    [0.135, 0.128, -0.052, 0.98, 0.8, 1.02],
    // Full rounded back silhouette & nape curls (IMG_2101)
    [-0.105, 0.136, -0.118, 1.02, 0.82, 0.96],
    [0.105, 0.136, -0.118, 1.02, 0.82, 0.96],
    [-0.058, 0.115, -0.158, 1.04, 0.84, 0.92],
    [0.058, 0.115, -0.158, 1.04, 0.84, 0.92],
    [0.0, 0.12, -0.17, 1.08, 0.85, 0.94],
    [-0.112, 0.055, -0.132, 0.96, 0.82, 0.92],
    [0.112, 0.055, -0.132, 0.96, 0.82, 0.92],
    [-0.058, 0.044, -0.162, 1.0, 0.84, 0.9],
    [0.058, 0.044, -0.162, 1.0, 0.84, 0.9],
    [0.0, 0.042, -0.172, 1.05, 0.84, 0.92],
    // Lower nape curls hugging collar
    [-0.082, -0.012, -0.132, 0.84, 0.78, 0.86],
    [-0.028, -0.02, -0.148, 0.88, 0.76, 0.88],
    [0.03, -0.02, -0.148, 0.88, 0.76, 0.88],
    [0.082, -0.012, -0.132, 0.84, 0.78, 0.86],
  ];
  curls.forEach(([cx, cy, cz, sx, sy, sz], i) => {
    const m = i % 3 === 0 ? hairBaseMat : i % 3 === 1 ? hairCurlMatA : hairCurlMatB;
    const puff = new THREE.Mesh(curlGeo, m);
    puff.position.set(cx, cy, cz);
    puff.scale.set(sx, sy, sz);
    puff.rotation.set(i * 0.5, i * 0.9, i * 0.3);
    puff.castShadow = true;
    headGroup.add(puff);
  });

  torsoPivot.add(headGroup);

  return {
    group,
    bodyGroup,
    waistPivot,
    torsoPivot,
    headGroup,
    leftLeg: legL.hip,
    rightLeg: legR.hip,
    leftKnee: legL.knee,
    rightKnee: legR.knee,
    leftArm: armL.shoulder,
    rightArm: armR.shoulder,
    leftElbow: armL.elbow,
    rightElbow: armR.elbow,
    torsoMat,
    shadowMesh,
    shadowMat,
  };
}

/**
 * Applies full articulated ragdoll orientation, waist COM height, spine bending,
 * floppy limb angles (including natural knee/elbow flex), and ground-projected shadow scaling.
 */
export function applyRagdollPose(visual: CharacterVisual, ragdoll: RagdollState): void {
  visual.group.position.set(ragdoll.x, 0, ragdoll.z);
  visual.group.rotation.set(0, ragdoll.yaw, 0);

  visual.bodyGroup.position.set(0, 0, 0);
  visual.waistPivot.position.set(0, ragdoll.y, 0);
  visual.waistPivot.rotation.set(ragdoll.pitch, 0, ragdoll.roll);

  const j = ragdoll.joints;
  visual.torsoPivot.rotation.set(j.torsoPitch, 0, j.torsoRoll);
  visual.headGroup.rotation.set(j.headPitch, 0, j.headRoll);
  visual.leftArm.rotation.set(j.leftArmPitch, 0, j.leftArmRoll);
  visual.rightArm.rotation.set(j.rightArmPitch, 0, j.rightArmRoll);
  visual.leftLeg.rotation.set(j.leftLegPitch, 0, j.leftLegRoll);
  visual.rightLeg.rotation.set(j.rightLegPitch, 0, j.rightLegRoll);

  if (visual.leftElbow) visual.leftElbow.rotation.set(-0.28 - Math.abs(j.leftArmPitch) * 0.22, 0, 0);
  if (visual.rightElbow) visual.rightElbow.rotation.set(-0.28 - Math.abs(j.rightArmPitch) * 0.22, 0, 0);
  if (visual.leftKnee) visual.leftKnee.rotation.set(0.18 + Math.max(0, -j.leftLegPitch) * 0.38, 0, 0);
  if (visual.rightKnee) visual.rightKnee.rotation.set(0.18 + Math.max(0, -j.rightLegPitch) * 0.38, 0, 0);

  // Project contact shadow flat on asphalt beneath the flying/sprawled body
  const alt = Math.max(0, ragdoll.y - 0.25);
  const spread = 1.0 + Math.min(0.65, alt * 0.2);
  const flatStretch = Math.abs(Math.sin(ragdoll.pitch)) * 0.72;
  visual.shadowMesh.scale.set(spread, spread + flatStretch, 1);
  visual.shadowMat.opacity = Math.max(0.14, 0.48 - alt * 0.11);
}

/**
 * Restores a character mesh cleanly back to upright standing posture.
 */
export function resetCharacterPose(visual: CharacterVisual): void {
  visual.group.rotation.set(0, 0, 0);
  visual.bodyGroup.position.set(0, 0, 0);
  visual.waistPivot.position.set(0, 0.92, 0);
  visual.waistPivot.rotation.set(0, 0, 0);
  visual.torsoPivot.rotation.set(0, 0, 0);
  visual.headGroup.rotation.set(0, 0, 0);
  visual.leftArm.rotation.set(0, 0, 0);
  visual.rightArm.rotation.set(0, 0, 0);
  visual.leftLeg.rotation.set(0, 0, 0);
  visual.rightLeg.rotation.set(0, 0, 0);
  if (visual.leftElbow) visual.leftElbow.rotation.set(0, 0, 0);
  if (visual.rightElbow) visual.rightElbow.rotation.set(0, 0, 0);
  if (visual.leftKnee) visual.leftKnee.rotation.set(0, 0, 0);
  if (visual.rightKnee) visual.rightKnee.rotation.set(0, 0, 0);
  visual.shadowMesh.scale.set(1, 1, 1);
  visual.shadowMat.opacity = 0.48;
}

/**
 * Builds the massive expanded 352x352m GTA 3-era island city with golden-hour sunset sky dome,
 * suspension bridge silhouette, multi-tier Art-Deco buildings, water towers, clustered autumn trees,
 * arched gooseneck streetlamps, park benches, and coastal lighthouse.
 */
export function buildCityEnvironment(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
): CityEnvHandles {
  const cityGroup = new THREE.Group();

  // 0. Dynamic FBM Cloud & Star Sky Dome (Sunset / Dawn / Night / Rain)
  const { mesh: skyMesh, controller: skyController } = createSkyDome();
  cityGroup.add(skyMesh);

  // 1. Vast ocean plane extending seamlessly to horizon fog
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.water,
    color: 0x274d69,
    roughness: 0.18,
    metalness: 0.55,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800), waterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -2.2;
  cityGroup.add(ocean);

  // 2. Living City Props (catenary suspension bridge, traffic lights, ships, birds, fountain spray, neon signs)
  const livingProps = buildLivingWorldProps(cityGroup);

  // 3. Concrete island seawall plinth
  const seawallMat = new THREE.MeshStandardMaterial({ color: 0x4e5259, roughness: 0.88, metalness: 0.05 });
  const islandBase = new THREE.Mesh(
    new THREE.BoxGeometry(ISLAND_HALF * 2, 2.6, ISLAND_HALF * 2),
    seawallMat,
  );
  islandBase.position.y = -1.32;
  cityGroup.add(islandBase);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x7b8086, roughness: 0.72 });
  const rimThick = 0.85;
  const rimHeight = 0.82;
  const rims: Array<[number, number, number, number]> = [
    [0, -ISLAND_HALF + rimThick / 2, ISLAND_HALF * 2, rimThick],
    [0, ISLAND_HALF - rimThick / 2, ISLAND_HALF * 2, rimThick],
    [-ISLAND_HALF + rimThick / 2, 0, rimThick, ISLAND_HALF * 2],
    [ISLAND_HALF - rimThick / 2, 0, rimThick, ISLAND_HALF * 2],
  ];
  for (const [rx, rz, rw, rd] of rims) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(rw, rimHeight, rd), railMat);
    rim.position.set(rx, rimHeight / 2, rz);
    cityGroup.add(rim);
  }

  // 4. Sidewalk concrete surface (y = 0.0)
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    bumpMap: textures.bumpSidewalk,
    bumpScale: 0.06,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
  });
  const sidewalkPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(ISLAND_HALF * 2, ISLAND_HALF * 2),
    sidewalkMat,
  );
  sidewalkPlane.rotation.x = -Math.PI / 2;
  sidewalkPlane.position.y = 0.0;
  sidewalkPlane.receiveShadow = true;
  cityGroup.add(sidewalkPlane);

  // 5. Asphalt 5x5 road network (y = 0.025..0.035)
  const roadMatZ = new THREE.MeshStandardMaterial({
    map: textures.asphaltRoad,
    bumpMap: textures.bumpAsphalt,
    bumpScale: 0.045,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadMatX = roadMatZ.clone();
  const roadLength = ISLAND_HALF * 2 - 2;
  const roadWidth = ROAD_HALF_WIDTH * 2;

  for (const rc of ROAD_CENTERS) {
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadLength), roadMatZ);
    ns.rotation.x = -Math.PI / 2;
    ns.position.set(rc, 0.025, 0);
    ns.receiveShadow = true;
    cityGroup.add(ns);

    const ew = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadLength), roadMatX);
    ew.rotation.x = -Math.PI / 2;
    ew.rotation.z = Math.PI / 2;
    ew.position.set(0, 0.03, rc);
    ew.receiveShadow = true;
    cityGroup.add(ew);
  }

  const plainRoadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltPlain,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.12,
  });
  const crosswalkMat = new THREE.MeshBasicMaterial({
    map: textures.crosswalk,
    transparent: true,
    depthWrite: false,
  });
  const cwGeo = new THREE.PlaneGeometry(roadWidth * 0.9, 3.2);
  for (const rx of ROAD_CENTERS) {
    for (const rz of ROAD_CENTERS) {
      const sq = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth + 0.2, roadWidth + 0.2), plainRoadMat);
      sq.rotation.x = -Math.PI / 2;
      sq.position.set(rx, 0.04, rz);
      sq.receiveShadow = true;
      cityGroup.add(sq);

      const offsets: Array<[number, number, number]> = [
        [0, -roadWidth / 2 - 1.6, 0],
        [0, roadWidth / 2 + 1.6, 0],
        [-roadWidth / 2 - 1.6, 0, Math.PI / 2],
        [roadWidth / 2 + 1.6, 0, Math.PI / 2],
      ];
      for (const [ox, oz, ry] of offsets) {
        const cw = new THREE.Mesh(cwGeo, crosswalkMat);
        cw.rotation.x = -Math.PI / 2;
        cw.rotation.z = ry;
        cw.position.set(rx + ox, 0.055, rz + oz);
        cityGroup.add(cw);
      }
    }
  }

  // 6. Central Park lush lawn, curved stone plaza & pond
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    color: 0xffffff,
    roughness: 0.94,
  });
  const parkGrass = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), grassMat);
  parkGrass.rotation.x = -Math.PI / 2;
  parkGrass.position.set(30, 0.05, -30);
  parkGrass.receiveShadow = true;
  cityGroup.add(parkGrass);

  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(9.5, 24),
    new THREE.MeshStandardMaterial({ color: 0x8a8780, roughness: 0.8 }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(30, 0.068, -30);
  cityGroup.add(plaza);

  const pathMat = new THREE.MeshStandardMaterial({ color: 0x7c7a72, roughness: 0.85 });
  const pPath1 = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 44), pathMat);
  pPath1.rotation.x = -Math.PI / 2;
  pPath1.position.set(30, 0.065, -30);
  const pPath2 = new THREE.Mesh(new THREE.PlaneGeometry(44, 4.0), pathMat);
  pPath2.rotation.x = -Math.PI / 2;
  pPath2.position.set(30, 0.066, -30);
  cityGroup.add(pPath1, pPath2);

  // 7. Sculpted Buildings (stepped Art-Deco crowns, water towers, silos, beacons, window-only emissive night glow)
  const matGlass = new THREE.MeshStandardMaterial({
    map: textures.facadeGlass,
    emissiveMap: textures.facadeGlassEmissive,
    emissive: 0xffd28a,
    emissiveIntensity: 0.28,
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.58,
  });
  const matBrick = new THREE.MeshStandardMaterial({
    map: textures.facadeBrick,
    bumpMap: textures.bumpBrick,
    bumpScale: 0.09,
    emissiveMap: textures.facadeBrickEmissive,
    emissive: 0xffbe6e,
    emissiveIntensity: 0.24,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.04,
  });
  const matConcrete = new THREE.MeshStandardMaterial({
    map: textures.facadeConcrete,
    bumpMap: textures.bumpConcrete,
    bumpScale: 0.075,
    emissiveMap: textures.facadeConcreteEmissive,
    emissive: 0xffcc7e,
    emissiveIntensity: 0.22,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.08,
  });
  const matIndustrial = new THREE.MeshStandardMaterial({
    map: textures.facadeIndustrial,
    bumpMap: textures.bumpIndustrial,
    bumpScale: 0.11,
    emissiveMap: textures.facadeIndustrialEmissive,
    emissive: 0xffb357,
    emissiveIntensity: 0.2,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.38,
  });
  const matDiner = new THREE.MeshStandardMaterial({
    map: textures.facadeDiner,
    emissiveMap: textures.facadeDinerEmissive,
    emissive: 0xffce70,
    emissiveIntensity: 0.42,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.12,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x353941, roughness: 0.88, metalness: 0.12 });
  const corniceMat = new THREE.MeshStandardMaterial({ color: 0x84878d, roughness: 0.74, metalness: 0.15 });

  let beaconLightMesh!: THREE.Mesh;

  for (const b of WORLD_BUILDINGS) {
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;

    if (b.kind === 'lighthouse') {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(2.8, 4.2, b.height, 16),
        new THREE.MeshStandardMaterial({ color: 0xdcd7ca, roughness: 0.78 }),
      );
      base.position.set(cx, b.height / 2, cz);
      base.castShadow = true;
      cityGroup.add(base);

      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(3.25, 3.6, 6.2, 16),
        new THREE.MeshStandardMaterial({ color: 0xb43c2c, roughness: 0.7 }),
      );
      stripe.position.set(cx, b.height * 0.45, cz);
      cityGroup.add(stripe);

      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.1, 1.2, 16), TRIM_MAT);
      gallery.position.set(cx, b.height + 0.5, cz);
      cityGroup.add(gallery);

      const dome = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 16), TRIM_MAT);
      dome.position.set(cx, b.height + 4.4, cz);
      cityGroup.add(dome);

      beaconLightMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.7, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe48a }),
      );
      beaconLightMesh.position.set(cx, b.height + 1.9, cz);
      cityGroup.add(beaconLightMesh);
      continue;
    }

    if (b.kind === 'silo') {
      const siloMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.42, metalness: 0.58 });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.48, b.height, 18), siloMat);
      cyl.position.set(cx, b.height / 2, cz);
      cyl.castShadow = true;
      cityGroup.add(cyl);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.48, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), siloMat);
      dome.scale.set(1, 0.35, 1);
      dome.position.set(cx, b.height, cz);
      cityGroup.add(dome);
      continue;
    }

    if (b.kind === 'monument') {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.95, 20), corniceMat);
      basin.position.set(cx, 0.47, cz);
      cityGroup.add(basin);
      const pool = new THREE.Mesh(
        new THREE.CylinderGeometry(3.3, 3.3, 0.78, 20),
        new THREE.MeshStandardMaterial({ color: 0x2b688a, roughness: 0.12, metalness: 0.5 }),
      );
      pool.position.set(cx, 0.55, cz);
      cityGroup.add(pool);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.65, 0.7, 16), corniceMat);
      bowl.position.set(cx, 2.0, cz);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 4.2, 12), corniceMat);
      spire.position.set(cx, 2.3, cz);
      cityGroup.add(bowl, spire);
      continue;
    }

    if (b.kind === 'container') {
      const cMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.55, metalness: 0.48 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), cMat);
      mesh.position.set(cx, b.height / 2, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      cityGroup.add(mesh);
      continue;
    }

    let sideMat = matConcrete;
    if (b.style === 'glass') sideMat = matGlass;
    else if (b.style === 'brick') sideMat = matBrick;
    else if (b.style === 'industrial') sideMat = matIndustrial;
    else if (b.style === 'diner') sideMat = matDiner;

    const mats = [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat];

    if (b.height >= 26) {
      // Multi-tier stepped Art-Deco skyscraper silhouette!
      const tier1H = b.height * 0.68;
      const tier2H = b.height * 0.32;
      const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(w, tier1H, d), mats);
      baseMesh.position.set(cx, tier1H / 2, cz);
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      cityGroup.add(baseMesh);

      const midCornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.7, d + 0.7), corniceMat);
      midCornice.position.set(cx, tier1H + 0.2, cz);
      cityGroup.add(midCornice);

      const topMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, tier2H, d * 0.72), mats);
      topMesh.position.set(cx, tier1H + tier2H / 2, cz);
      topMesh.castShadow = true;
      cityGroup.add(topMesh);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.16, w * 0.24, 3.2, 8), corniceMat);
      crown.position.set(cx, b.height + 1.5, cz);
      cityGroup.add(crown);

      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 9, 6), TRIM_MAT);
      antenna.position.set(cx, b.height + 7.2, cz);
      cityGroup.add(antenna);

      const redBeacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
      );
      redBeacon.position.set(cx, b.height + 11.8, cz);
      cityGroup.add(redBeacon);
    } else {
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(w, b.height, d), mats);
      bMesh.position.set(cx, b.height / 2, cz);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      cityGroup.add(bMesh);

      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.65, d + 0.55), corniceMat);
      parapet.position.set(cx, b.height + 0.25, cz);
      cityGroup.add(parapet);

      // Classic rooftop cylindrical water tower on brick apartments
      if (b.style === 'brick' && b.height >= 12) {
        const legBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 2.2, 6), TRIM_MAT);
        legBase.position.set(cx + w * 0.2, b.height + 1.1, cz - d * 0.2);
        const tank = new THREE.Mesh(
          new THREE.CylinderGeometry(1.35, 1.35, 2.4, 12),
          new THREE.MeshStandardMaterial({ color: 0x6e4b36, roughness: 0.9 }),
        );
        tank.position.set(cx + w * 0.2, b.height + 3.2, cz - d * 0.2);
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(1.55, 1.3, 12),
          new THREE.MeshStandardMaterial({ color: 0x3b3836, roughness: 0.85 }),
        );
        roof.position.set(cx + w * 0.2, b.height + 5.05, cz - d * 0.2);
        cityGroup.add(legBase, tank, roof);
      }

      if (b.style === 'diner') {
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(8.2, 1.7, 0.5),
          new THREE.MeshBasicMaterial({ color: 0xf5bd4b }),
        );
        sign.position.set(cx, b.height + 1.2, cz - d / 2 + 0.55);
        cityGroup.add(sign);
      }
    }
  }

  // 8. Repair / Respray Bays
  for (const bay of REPAIR_BAYS) {
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(bay.radius - 0.6, bay.radius, 28),
      new THREE.MeshBasicMaterial({ color: 0x5bb46c, side: THREE.DoubleSide }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(bay.x, 0.08, bay.z);
    cityGroup.add(pad);

    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(bay.radius - 0.6, 28),
      new THREE.MeshBasicMaterial({ color: 0x5bb46c, transparent: true, opacity: 0.16, depthWrite: false }),
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(bay.x, 0.075, bay.z);
    cityGroup.add(inner);

    const archMat = new THREE.MeshStandardMaterial({ color: 0xd9a637, roughness: 0.45, metalness: 0.48 });
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.8, 10), archMat);
    pL.position.set(bay.x - 4.4, 2.4, bay.z);
    const pR = pL.clone();
    pR.position.x = bay.x + 4.4;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.65, 0.65), archMat);
    beam.position.set(bay.x, 4.7, bay.z);
    cityGroup.add(pL, pR, beam);
  }

  // 9. Arched gooseneck streetlamps with warm glowing lanterns & soft asphalt pools
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 6.2, 8);
  const armGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6);
  armGeo.rotateZ(Math.PI / 2 - 0.25);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.42, metalness: 0.78 });
  const bulbGeo = new THREE.SphereGeometry(0.3, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const poolGeo = new THREE.PlaneGeometry(8.5, 8.5);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    color: 0xffc96b,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, WORLD_LAMPS.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, WORLD_LAMPS.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, WORLD_LAMPS.length);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, WORLD_LAMPS.length);
  const dummy = new THREE.Object3D();

  WORLD_LAMPS.forEach((l, i) => {
    dummy.position.set(l.x, 3.1, l.z);
    dummy.rotation.set(0, l.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    const ax = l.x + Math.cos(l.rotY) * 0.65;
    const az = l.z - Math.sin(l.rotY) * 0.65;
    dummy.position.set(ax, 6.32, az);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);

    const bx = l.x + Math.cos(l.rotY) * 1.28;
    const bz = l.z - Math.sin(l.rotY) * 1.28;
    dummy.position.set(bx, 6.45, bz);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);

    dummy.position.set(bx, 0.085, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pools.setMatrixAt(i, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  pools.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  arms.computeBoundingSphere();
  bulbs.computeBoundingSphere();
  pools.computeBoundingSphere();
  cityGroup.add(poles, arms, bulbs, pools);

  // 10. Lush rounded multi-puff autumn trees (NO flat low-poly balls!)
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 3.2, 10);
  const trunkMat = new THREE.MeshStandardMaterial({ map: textures.barkTexture, color: 0xffffff, roughness: 0.92 });
  const puffGeo = new THREE.SphereGeometry(1.55, 12, 10);
  const puffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.0 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, WORLD_TREES.length);
  const puffs = new THREE.InstancedMesh(puffGeo, puffMat, WORLD_TREES.length * 4);
  const tintColors = [0x4c703c, 0x627a39, 0x9b7231, 0xa8552e];
  const cObj = new THREE.Color();

  const puffOffsets: Array<[number, number, number, number]> = [
    [0, 4.1, 0, 1.15],
    [-0.95, 3.55, 0.5, 0.85],
    [0.9, 3.6, -0.45, 0.82],
    [0.15, 3.65, 0.85, 0.76],
  ];

  WORLD_TREES.forEach((t, i) => {
    dummy.position.set(t.x, 1.6 * t.scale, t.z);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const baseColor = tintColors[t.tintIdx % tintColors.length];
    puffOffsets.forEach(([ox, oy, oz, ps], j) => {
      dummy.position.set(t.x + ox * t.scale, oy * t.scale, t.z + oz * t.scale);
      dummy.scale.set(t.scale * ps, t.scale * ps * 0.88, t.scale * ps);
      dummy.updateMatrix();
      const idx = i * 4 + j;
      puffs.setMatrixAt(idx, dummy.matrix);
      cObj.setHex(baseColor).offsetHSL(0, 0, (j - 1) * 0.03);
      puffs.setColorAt(idx, cObj);
    });
  });
  trunks.instanceMatrix.needsUpdate = true;
  puffs.instanceMatrix.needsUpdate = true;
  if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  puffs.computeBoundingSphere();
  cityGroup.add(trunks, puffs);

  // 11. Park benches & colorful flower beds around Central Park plaza
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.86 });
  for (const b of WORLD_BENCHES) {
    const bg = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.55), woodMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.1), woodMat);
    back.position.set(0, 0.78, -0.22);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.5), TRIM_MAT);
    l1.position.set(-0.8, 0.24, 0);
    const l2 = l1.clone();
    l2.position.x = 0.8;
    bg.add(seat, back, l1, l2);
    bg.position.set(b.x, 0, b.z);
    bg.rotation.y = b.rotY;
    cityGroup.add(bg);
  }

  const flowerPalette = [0xd9534f, 0xf2b84b, 0x9b59b6, 0x5bb46c];
  const bedGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.22, 10);
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x453528, roughness: 0.92 });
  const bloomGeo = new THREE.SphereGeometry(0.28, 7, 6);
  const flowerSpots: Array<[number, number]> = [
    [22, -22], [38, -22], [22, -38], [38, -38],
  ];
  flowerSpots.forEach(([fx, fz], i) => {
    const planter = new THREE.Mesh(bedGeo, bedMat);
    planter.position.set(fx, 0.11, fz);
    cityGroup.add(planter);
    const bMat = new THREE.MeshStandardMaterial({ color: flowerPalette[i % flowerPalette.length], roughness: 0.75 });
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2;
      const bloom = new THREE.Mesh(bloomGeo, bMat);
      bloom.position.set(fx + Math.cos(a) * 0.62, 0.34, fz + Math.sin(a) * 0.62);
      cityGroup.add(bloom);
    }
  });

  if (!beaconLightMesh) {
    beaconLightMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffdf7a }),
    );
  }

  scene.add(cityGroup);
  return {
    beaconLightMesh,
    skyController,
    livingProps,
    oceanMat: waterMat,
    roadMats: [roadMatZ, roadMatX, plainRoadMat],
    lampPoolMat: poolMat,
    facadeMats: [matGlass, matBrick, matConcrete, matIndustrial, matDiner],
  };
}
