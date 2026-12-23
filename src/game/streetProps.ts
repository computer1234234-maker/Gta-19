import * as THREE from 'three';
import { ISLAND_HALF, ROAD_CENTERS, ROAD_HALF_WIDTH } from './worldData';

export interface TrafficLightGroup {
  nsRed: THREE.MeshBasicMaterial;
  nsAmber: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  ewAmber: THREE.MeshBasicMaterial;
  ewGreen: THREE.MeshBasicMaterial;
}

export interface AnimatedWorldProps {
  trafficLights: TrafficLightGroup;
  ships: Array<{ mesh: THREE.Group; baseX: number; baseZ: number; speed: number; dir: 1 | -1; phase: number }>;
  birds: Array<{ mesh: THREE.Group; centerX: number; centerZ: number; radius: number; y: number; speed: number; phase: number; wingL: THREE.Mesh; wingR: THREE.Mesh }>;
  fountainDrops: THREE.InstancedMesh;
  fountainBase: THREE.Vector3;
  bridgeBeacons: THREE.MeshBasicMaterial;
  windowSignMeshes: THREE.MeshBasicMaterial[];
  update: (elapsedSec: number, dt: number) => void;
}

const _dummy = new THREE.Object3D();

/**
 * Adds GTA 3-era living city infrastructure:
 * - Full suspension bridge with curved catenary cables, vertical suspenders, concrete piers, and glowing red beacons
 * - Cycling traffic lights at major boulevard intersections
 * - Waterfront bollards, fire hydrants, and concrete curbs
 * - Animated cargo ships / ferryboats gliding past the harbor
 * - Soaring seagull flock over Central Park and the coast
 * - Animated sparkling fountain water spray in Central Park
 * - Subtle illuminated neon storefront signage accents
 */
export function buildLivingWorldProps(parent: THREE.Group): AnimatedWorldProps {
  const metalDark = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.42, metalness: 0.78 });
  const bridgeSteel = new THREE.MeshStandardMaterial({ color: 0x4b515c, roughness: 0.56, metalness: 0.52 });
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x676b72, roughness: 0.85, metalness: 0.08 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x2e333c, roughness: 0.38, metalness: 0.72 });
  const bridgeBeacons = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const windowSignMeshes: THREE.MeshBasicMaterial[] = [];

  // 1. Epic Suspension Bridge with catenary cables, vertical hangers, piers & beacons
  const bridgeZ = -(ISLAND_HALF + 66);
  const deckY = 17;
  const spanHalf = ISLAND_HALF + 64;
  const towerXs = [-145, 145];

  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanHalf * 2 + 40, 3.2, 18), bridgeSteel);
  deck.position.set(0, deckY, bridgeZ);
  parent.add(deck);

  // Glowing highway bridge edge lights
  const deckLightGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const deckLightMat = new THREE.MeshBasicMaterial({ color: 0xffdf99 });
  const deckLights = new THREE.InstancedMesh(deckLightGeo, deckLightMat, 64);
  for (let i = 0; i < 32; i++) {
    const x = -spanHalf + 18 + i * ((spanHalf * 2 - 36) / 31);
    _dummy.position.set(x, deckY + 2.1, bridgeZ - 8.2);
    _dummy.scale.set(1, 1, 1);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    deckLights.setMatrixAt(i * 2, _dummy.matrix);
    _dummy.position.set(x, deckY + 2.1, bridgeZ + 8.2);
    _dummy.updateMatrix();
    deckLights.setMatrixAt(i * 2 + 1, _dummy.matrix);
  }
  deckLights.instanceMatrix.needsUpdate = true;
  deckLights.computeBoundingSphere();
  parent.add(deckLights);

  for (const tx of towerXs) {
    // Harbor concrete pier base
    const pier = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 28), pierMat);
    pier.position.set(tx, -2, bridgeZ);
    parent.add(pier);

    // Steel H-tower frame
    for (const tzOff of [-7.5, 7.5]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(5.8, 76, 5.8), bridgeSteel);
      leg.position.set(tx, 34, bridgeZ + tzOff);
      parent.add(leg);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 6), bridgeBeacons);
      beacon.position.set(tx, 73.2, bridgeZ + tzOff);
      parent.add(beacon);
    }
    for (const cy of [34, 52, 68]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 17), bridgeSteel);
      cross.position.set(tx, cy, bridgeZ);
      parent.add(cross);
    }
  }

  // Curved catenary suspension cables & vertical suspenders on both sides
  const hangerGeo = new THREE.CylinderGeometry(0.14, 0.14, 1, 5);
  const hangerMatrices: THREE.Matrix4[] = [];
  for (const tzOff of [-7.5, 7.5]) {
    const zPos = bridgeZ + tzOff;
    const ptsCenter: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const x = THREE.MathUtils.lerp(-145, 145, t);
      const sag = Math.pow(Math.abs(t * 2 - 1), 2);
      const y = 24 + sag * 46;
      ptsCenter.push(new THREE.Vector3(x, y, zPos));
      if (i > 0 && i < 20 && i % 2 === 0) {
        const hLen = y - (deckY + 1.5);
        _dummy.position.set(x, deckY + 1.5 + hLen / 2, zPos);
        _dummy.scale.set(1, hLen, 1);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        hangerMatrices.push(_dummy.matrix.clone());
      }
    }
    const curveMain = new THREE.CatmullRomCurve3(ptsCenter);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(curveMain, 24, 0.62, 6, false), cableMat));

    // Side backstay cables sloping to harbor edge
    for (const side of [-1, 1]) {
      const stay = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 145, 70, zPos),
        new THREE.Vector3(side * 250, 42, zPos),
        new THREE.Vector3(side * spanHalf, 18, zPos),
      ]);
      parent.add(new THREE.Mesh(new THREE.TubeGeometry(stay, 10, 0.56, 6, false), cableMat));
    }
  }
  const hangers = new THREE.InstancedMesh(hangerGeo, cableMat, hangerMatrices.length);
  hangerMatrices.forEach((m, i) => hangers.setMatrixAt(i, m));
  hangers.instanceMatrix.needsUpdate = true;
  hangers.computeBoundingSphere();
  parent.add(hangers);

  // 2. Cycling Traffic Lights at key intersections
  const tlGroup: TrafficLightGroup = {
    nsRed: new THREE.MeshBasicMaterial({ color: 0x3b1515 }),
    nsAmber: new THREE.MeshBasicMaterial({ color: 0x3d3012 }),
    nsGreen: new THREE.MeshBasicMaterial({ color: 0x22e568 }),
    ewRed: new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    ewAmber: new THREE.MeshBasicMaterial({ color: 0x3d3012 }),
    ewGreen: new THREE.MeshBasicMaterial({ color: 0x153b22 }),
  };

  const tlIntersections: Array<[number, number]> = [
    [0, 0],
    [0, -60],
    [0, 60],
    [-60, 0],
    [60, 0],
    [-60, -60],
    [60, -60],
    [-60, 60],
    [60, 60],
    [0, -180],
    [0, 180],
    [-180, 0],
    [180, 0],
    [-120, -120],
    [120, -120],
    [-120, 120],
    [120, 120],
  ];
  const tlPoleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.8, 7);
  const tlArmGeo = new THREE.BoxGeometry(5.6, 0.18, 0.18);
  const tlBoxGeo = new THREE.BoxGeometry(0.46, 1.32, 0.36);
  const tlLensGeo = new THREE.SphereGeometry(0.14, 8, 6);

  for (const [ix, iz] of tlIntersections) {
    // Two diagonal signal gantries per intersection
    const corners: Array<[number, number, number, boolean]> = [
      [ix + ROAD_HALF_WIDTH + 1.0, iz + ROAD_HALF_WIDTH + 1.0, 0, true],
      [ix - ROAD_HALF_WIDTH - 1.0, iz - ROAD_HALF_WIDTH - 1.0, Math.PI, true],
      [ix + ROAD_HALF_WIDTH + 1.0, iz - ROAD_HALF_WIDTH - 1.0, Math.PI / 2, false],
    ];
    for (const [cx, cz, ry, isNS] of corners) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(tlPoleGeo, metalDark);
      pole.position.y = 2.9;
      const arm = new THREE.Mesh(tlArmGeo, metalDark);
      arm.position.set(-2.6, 5.65, 0);
      const housing = new THREE.Mesh(tlBoxGeo, metalDark);
      housing.position.set(-3.8, 5.15, 0);

      const rMat = isNS ? tlGroup.nsRed : tlGroup.ewRed;
      const aMat = isNS ? tlGroup.nsAmber : tlGroup.ewAmber;
      const gMat = isNS ? tlGroup.nsGreen : tlGroup.ewGreen;
      const red = new THREE.Mesh(tlLensGeo, rMat);
      red.position.set(-3.8, 5.55, 0.19);
      const amber = new THREE.Mesh(tlLensGeo, aMat);
      amber.position.set(-3.8, 5.15, 0.19);
      const green = new THREE.Mesh(tlLensGeo, gMat);
      green.position.set(-3.8, 4.75, 0.19);

      // Opposite side duplicate lenses so visible from both ways
      const redB = red.clone();
      redB.position.z = -0.19;
      const ambB = amber.clone();
      ambB.position.z = -0.19;
      const grnB = green.clone();
      grnB.position.z = -0.19;

      g.add(pole, arm, housing, red, amber, green, redB, ambB, grnB);
      g.position.set(cx, 0, cz);
      g.rotation.y = ry;
      parent.add(g);
    }
  }

  // 3. Waterfront seawall bollards + street fire hydrants (InstancedMesh)
  const bollardGeo = new THREE.CylinderGeometry(0.24, 0.3, 1.05, 8);
  const bollardPositions: Array<[number, number]> = [];
  for (let p = -ISLAND_HALF + 12; p <= ISLAND_HALF - 12; p += 22) {
    bollardPositions.push([p, -ISLAND_HALF + 1.8]);
    bollardPositions.push([p, ISLAND_HALF - 1.8]);
    bollardPositions.push([-ISLAND_HALF + 1.8, p]);
    bollardPositions.push([ISLAND_HALF - 1.8, p]);
  }
  const bollards = new THREE.InstancedMesh(bollardGeo, metalDark, bollardPositions.length);
  bollardPositions.forEach(([bx, bz], i) => {
    _dummy.position.set(bx, 0.52, bz);
    _dummy.scale.set(1, 1, 1);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    bollards.setMatrixAt(i, _dummy.matrix);
  });
  bollards.instanceMatrix.needsUpdate = true;
  bollards.computeBoundingSphere();
  parent.add(bollards);

  // Classic red fire hydrants on avenue corners
  const hydrantGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.78, 8);
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xc23228, roughness: 0.38, metalness: 0.45 });
  const hydrantPositions: Array<[number, number]> = [];
  for (const rx of ROAD_CENTERS) {
    for (const rz of ROAD_CENTERS) {
      if (Math.abs(rx) <= 60 && Math.abs(rz) <= 60) {
        hydrantPositions.push([rx + 9.2, rz + 12.2]);
        hydrantPositions.push([rx - 9.2, rz - 12.2]);
      }
    }
  }
  const hydrants = new THREE.InstancedMesh(hydrantGeo, hydrantMat, hydrantPositions.length);
  hydrantPositions.forEach(([hx, hz], i) => {
    _dummy.position.set(hx, 0.39, hz);
    _dummy.scale.set(1, 1, 1);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    hydrants.setMatrixAt(i, _dummy.matrix);
  });
  hydrants.instanceMatrix.needsUpdate = true;
  hydrants.computeBoundingSphere();
  parent.add(hydrants);

  // 4. Rooftop / boulevard glowing neon signs for GTA III personality
  const signConfigs: Array<{ x: number; y: number; z: number; w: number; h: number; ry: number; color: number; text: string }> = [
    { x: -13.1, y: 12, z: -21, w: 9.5, h: 2.2, ry: Math.PI / 2, color: 0x38bdf8, text: 'СЕКТОР БАНК' },
    { x: 13.6, y: 9.5, z: 20, w: 8.6, h: 1.9, ry: -Math.PI / 2, color: 0xf5bd4b, text: 'ОТЕЛЬ ЛИБЕРТИ' },
    { x: -21, y: 12.8, z: 12.5, w: 8.4, h: 1.9, ry: Math.PI, color: 0xff6b57, text: 'ГАРАЖ 24/7' },
    { x: 20, y: 8.9, z: 35.8, w: 8.2, h: 1.8, ry: Math.PI, color: 0x5bb46c, text: 'ЗАКУСОЧНАЯ' },
  ];
  for (const s of signConfigs) {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 64;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#0e141f';
    ctx.fillRect(0, 0, 256, 64);
    const hexStr = `#${s.color.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = hexStr;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = hexStr;
    ctx.font = 'bold 26px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.text, 128, 34);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.MeshBasicMaterial({ map: tex });
    windowSignMeshes.push(sm);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, 0.35), [
      metalDark,
      metalDark,
      metalDark,
      metalDark,
      sm,
      sm,
    ]);
    panel.position.set(s.x, s.y, s.z);
    panel.rotation.y = s.ry;
    parent.add(panel);
  }

  // 5. Harbor cargo ships & ferry cruising outside the island seawalls
  const ships: AnimatedWorldProps['ships'] = [];
  const hullMat1 = new THREE.MeshStandardMaterial({ color: 0x7c2d23, roughness: 0.72, metalness: 0.28 });
  const hullMat2 = new THREE.MeshStandardMaterial({ color: 0x263e54, roughness: 0.68, metalness: 0.32 });
  const superMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.58 });
  const cargoColors = [0xd48e2e, 0x2e6478, 0x3b6e49, 0xa83b2c];

  const shipSpecs: Array<{ x: number; z: number; speed: number; dir: 1 | -1; alt: boolean }> = [
    { x: -160, z: -(ISLAND_HALF + 38), speed: 6.5, dir: 1, alt: false },
    { x: 180, z: ISLAND_HALF + 46, speed: 5.2, dir: -1, alt: true },
  ];
  shipSpecs.forEach((sp, idx) => {
    const sg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(36, 5.2, 11), sp.alt ? hullMat2 : hullMat1);
    hull.position.y = 0.8;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(7.8, 12, 4), sp.alt ? hullMat2 : hullMat1);
    bow.rotation.z = -Math.PI / 2;
    bow.rotation.x = Math.PI / 4;
    bow.scale.set(1, 0.48, 1.0);
    bow.position.set(22, 1.0, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(7, 8.5, 9), superMat);
    bridge.position.set(-10, 7.2, 0);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 4.2, 10), hullMat1);
    funnel.position.set(-11, 13.0, 0);
    const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 6), deckLightMat);
    navLight.position.set(-10, 15.2, 0);
    sg.add(hull, bow, bridge, funnel, navLight);

    for (let c = 0; c < 3; c++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 3.6, 4.2),
        new THREE.MeshStandardMaterial({ color: cargoColors[(c + idx) % cargoColors.length], roughness: 0.55 }),
      );
      box.position.set(2 + c * 6.5 - 6, 5.2, c % 2 === 0 ? -2.3 : 2.3);
      sg.add(box);
    }
    sg.position.set(sp.x, -1.0, sp.z);
    sg.rotation.y = sp.dir > 0 ? 0 : Math.PI;
    parent.add(sg);
    ships.push({ mesh: sg, baseX: sp.x, baseZ: sp.z, speed: sp.speed, dir: sp.dir, phase: idx * 2.1 });
  });

  // 6. Soaring seagulls over Central Park & waterfront
  const birds: AnimatedWorldProps['birds'] = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xf0ece2, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(1.35, 0.42);
  for (let i = 0; i < 12; i++) {
    const bg = new THREE.Group();
    const wingL = new THREE.Mesh(wingGeo, birdMat);
    wingL.rotation.x = -Math.PI / 2;
    wingL.position.x = -0.68;
    const wingR = wingL.clone();
    wingR.position.x = 0.68;
    bg.add(wingL, wingR);
    const isPark = i < 6;
    const centerX = isPark ? 30 : (i % 2 === 0 ? ISLAND_HALF - 40 : -(ISLAND_HALF - 42));
    const centerZ = isPark ? -30 : (i % 3 === 0 ? -(ISLAND_HALF - 50) : ISLAND_HALF - 50);
    const radius = isPark ? 16 + (i % 3) * 8 : 30 + (i % 4) * 12;
    const y = isPark ? 18 + (i % 4) * 3 : 24 + (i % 5) * 4;
    parent.add(bg);
    birds.push({
      mesh: bg,
      centerX,
      centerZ,
      radius,
      y,
      speed: 0.35 + (i % 3) * 0.12,
      phase: i * 0.85,
      wingL,
      wingR,
    });
  }

  // 7. Animated Central Park fountain water spray
  const fountainBase = new THREE.Vector3(30, 2.35, -30);
  const dropGeo = new THREE.SphereGeometry(0.16, 6, 5);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xbce6ff, transparent: true, opacity: 0.78 });
  const fountainCount = 24;
  const fountainDrops = new THREE.InstancedMesh(dropGeo, dropMat, fountainCount);
  fountainDrops.frustumCulled = false;
  parent.add(fountainDrops);

  // Per-frame animated updater (zero allocations)
  const update = (elapsedSec: number, dt: number) => {
    // Traffic light cycle: 12s NS green -> 2.5s NS amber -> 12s EW green -> 2.5s EW amber
    const cycle = elapsedSec % 29;
    const nsG = cycle < 12;
    const nsA = cycle >= 12 && cycle < 14.5;
    const ewG = cycle >= 14.5 && cycle < 26.5;
    const ewA = cycle >= 26.5;

    tlGroup.nsGreen.color.setHex(nsG ? 0x22e568 : 0x153b22);
    tlGroup.nsAmber.color.setHex(nsA ? 0xffb830 : 0x3d3012);
    tlGroup.nsRed.color.setHex(!nsG && !nsA ? 0xff3b30 : 0x3b1515);

    tlGroup.ewGreen.color.setHex(ewG ? 0x22e568 : 0x153b22);
    tlGroup.ewAmber.color.setHex(ewA ? 0xffb830 : 0x3d3012);
    tlGroup.ewRed.color.setHex(!ewG && !ewA ? 0xff3b30 : 0x3b1515);

    // Bridge aviation beacon pulse
    const bOn = Math.sin(elapsedSec * 2.8) > -0.15;
    bridgeBeacons.color.setHex(bOn ? 0xff3b30 : 0x451212);

    // Harbor cargo ships drifting along the bay
    for (const s of ships) {
      s.mesh.position.x += s.dir * s.speed * dt;
      s.mesh.position.y = -1.0 + Math.sin(elapsedSec * 1.1 + s.phase) * 0.25;
      s.mesh.rotation.z = Math.sin(elapsedSec * 0.8 + s.phase) * 0.015;
      if (s.mesh.position.x > 290) s.mesh.position.x = -290;
      if (s.mesh.position.x < -290) s.mesh.position.x = 290;
    }

    // Soaring seagulls
    for (const b of birds) {
      const ang = elapsedSec * b.speed + b.phase;
      const nx = b.centerX + Math.cos(ang) * b.radius;
      const nz = b.centerZ + Math.sin(ang) * b.radius;
      b.mesh.position.set(nx, b.y + Math.sin(elapsedSec * 1.5 + b.phase) * 1.2, nz);
      b.mesh.rotation.y = -ang;
      const flap = Math.sin(elapsedSec * 7.5 + b.phase * 3) * 0.45;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // Fountain water jet arc particles
    for (let i = 0; i < fountainCount; i++) {
      const phase = ((elapsedSec * 0.85 + i / fountainCount) % 1);
      const ang = (i * 2.39996) % (Math.PI * 2);
      const r = phase * 2.65;
      const y = fountainBase.y + 2.5 * phase - 3.6 * phase * phase;
      _dummy.position.set(
        fountainBase.x + Math.cos(ang) * r,
        Math.max(0.65, y),
        fountainBase.z + Math.sin(ang) * r,
      );
      const sc = Math.sin(phase * Math.PI) * 1.15;
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      fountainDrops.setMatrixAt(i, _dummy.matrix);
    }
    fountainDrops.instanceMatrix.needsUpdate = true;
  };

  return {
    trafficLights: tlGroup,
    ships,
    birds,
    fountainDrops,
    fountainBase,
    bridgeBeacons,
    windowSignMeshes,
    update,
  };
}
