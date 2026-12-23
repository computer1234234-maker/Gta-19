import type { VehicleKind } from '../shared/catalog';

export const ISLAND_HALF = 296;
export const ROAD_HALF_WIDTH = 7.5;
export const ROAD_CENTERS = [-240, -180, -120, -60, 0, 60, 120, 180, 240] as const;

export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind: 'building' | 'warehouse' | 'diner' | 'lighthouse' | 'container' | 'monument' | 'silo';
  style: 'glass' | 'brick' | 'concrete' | 'industrial' | 'diner' | 'beacon';
  color: number;
  label?: string;
}

export interface LampSpec {
  x: number;
  z: number;
  rotY: number;
}

export interface TreeSpec {
  x: number;
  z: number;
  scale: number;
  tintIdx: number;
}

export interface BenchSpec {
  x: number;
  z: number;
  rotY: number;
}

export interface VehicleSpawnSpec {
  kind: VehicleKind;
  x: number;
  z: number;
  rotY: number;
  isTraffic?: boolean;
  patrolAxis?: 'x' | 'z';
  patrolRoad?: number;
  patrolDir?: 1 | -1;
}

export interface PickupSpec {
  id: string;
  kind: 'health' | 'armor' | 'cash' | 'repair';
  x: number;
  z: number;
  amount: number;
}

export interface RepairBaySpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

function boxFromCenter(
  id: string,
  cx: number,
  cz: number,
  w: number,
  d: number,
  height: number,
  kind: AabbCollider['kind'],
  style: AabbCollider['style'],
  color: number,
  label?: string,
): AabbCollider {
  return {
    id,
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    height,
    kind,
    style,
    color,
    label,
  };
}

export const WORLD_BUILDINGS: AabbCollider[] = [
  // ================= INNER QUADRANT NW: Деловой центр (Downtown, -53..-7, -53..-7) =================
  boxFromCenter('dt-tower-1', -21, -21, 16, 16, 42, 'building', 'glass', 0x4b5f78, 'Бизнес-центр'),
  boxFromCenter('dt-tower-2', -42, -22, 16, 17, 30, 'building', 'concrete', 0x676b73),
  boxFromCenter('dt-tower-3', -22, -42, 17, 15, 36, 'building', 'glass', 0x3f546d),
  boxFromCenter('dt-tower-4', -43, -43, 14, 14, 24, 'building', 'brick', 0x7a594b),

  // ================= OUTER NW: Финансовый квартал (-112..-68, -112..-68) =================
  boxFromCenter('fin-t1', -82, -82, 18, 18, 52, 'building', 'glass', 0x3c526e, 'Башня Севера'),
  boxFromCenter('fin-t2', -103, -84, 14, 16, 34, 'building', 'concrete', 0x636972),
  boxFromCenter('fin-t3', -82, -104, 18, 13, 28, 'building', 'glass', 0x4c617a),
  boxFromCenter('fin-t4', -104, -104, 13, 13, 21, 'building', 'brick', 0x735246),
  // Between x:-53..-7, z:-112..-68
  boxFromCenter('n-dt-1', -21, -82, 16, 16, 32, 'building', 'concrete', 0x5c626b),
  boxFromCenter('n-dt-2', -42, -82, 16, 15, 44, 'building', 'glass', 0x384d66),
  boxFromCenter('n-dt-3', -31, -103, 24, 14, 26, 'building', 'brick', 0x6f4d41),
  // Between x:-112..-68, z:-53..-7
  boxFromCenter('w-dt-1', -82, -21, 16, 16, 27, 'building', 'glass', 0x43576f),
  boxFromCenter('w-dt-2', -103, -21, 14, 16, 19, 'building', 'brick', 0x7a5649),
  boxFromCenter('w-dt-3', -82, -42, 16, 15, 31, 'building', 'concrete', 0x64686f),
  boxFromCenter('w-dt-4', -103, -43, 14, 14, 22, 'building', 'concrete', 0x595e66),

  // ================= INNER QUADRANT NE: Центральный парк (7..53, -53..-7) =================
  boxFromCenter('park-monument', 30, -30, 7.0, 7.0, 4.2, 'monument', 'concrete', 0x90959c),

  // ================= OUTER NE: Университет и Парк-Плаза =================
  boxFromCenter('ne-b1', 21, -82, 18, 14, 18, 'building', 'brick', 0x7d5345),
  boxFromCenter('ne-b2', 42, -82, 14, 15, 22, 'building', 'concrete', 0x696c73),
  boxFromCenter('ne-b3', 31, -104, 22, 13, 16, 'building', 'concrete', 0x727478),
  boxFromCenter('ne-b4', 82, -82, 16, 16, 24, 'building', 'glass', 0x49617a),
  boxFromCenter('ne-b5', 103, -84, 14, 16, 16, 'building', 'brick', 0x7c5448),
  boxFromCenter('ne-b6', 84, -104, 16, 14, 19, 'building', 'concrete', 0x65676b),
  boxFromCenter('ne-b7', 82, -22, 16, 16, 19, 'building', 'brick', 0x785346),
  boxFromCenter('ne-b8', 103, -22, 14, 15, 14, 'building', 'concrete', 0x6d6c66),
  boxFromCenter('ne-b9', 82, -43, 16, 14, 25, 'building', 'glass', 0x465b73),

  // ================= INNER QUADRANT SW: Промзона и Доки (-53..-7, 7..53) =================
  boxFromCenter('ind-wh-1', -21, 20, 17, 15, 11.5, 'warehouse', 'industrial', 0x6a5c50, 'Склад №4'),
  boxFromCenter('ind-wh-2', -42, 22, 14, 18, 13.5, 'warehouse', 'brick', 0x754b3e),
  boxFromCenter('ind-cont-1', -43, 44, 10, 4.2, 3.4, 'container', 'industrial', 0xa64632),
  boxFromCenter('ind-cont-2', -18, 36, 9, 4.2, 3.4, 'container', 'industrial', 0x2f5f78),

  // ================= OUTER SW: Большой порт, склады и резервуары =================
  boxFromCenter('sw-wh-1', -82, 22, 18, 16, 12.5, 'warehouse', 'industrial', 0x5c534a),
  boxFromCenter('sw-wh-2', -104, 22, 14, 18, 10.5, 'warehouse', 'industrial', 0x665246),
  boxFromCenter('sw-silo-1', -82, 42, 10, 10, 14, 'silo', 'industrial', 0x9fa3a8),
  boxFromCenter('sw-silo-2', -100, 42, 10, 10, 12.5, 'silo', 'industrial', 0x8e9399),
  boxFromCenter('sw-wh-3', -22, 82, 18, 16, 11.5, 'warehouse', 'brick', 0x70493c),
  boxFromCenter('sw-wh-4', -43, 82, 14, 16, 13, 'warehouse', 'industrial', 0x585e64),
  boxFromCenter('sw-cont-1', -32, 103, 12, 4.5, 3.5, 'container', 'industrial', 0x2e644b),
  boxFromCenter('sw-cont-2', -18, 103, 12, 4.5, 3.5, 'container', 'industrial', 0xb3782a),
  boxFromCenter('sw-dock-1', -84, 82, 18, 16, 10, 'warehouse', 'industrial', 0x4f565d),
  boxFromCenter('sw-dock-2', -104, 84, 13, 15, 11, 'warehouse', 'brick', 0x6c4a3e),
  boxFromCenter('sw-dock-3', -82, 104, 16, 12, 9.5, 'container', 'industrial', 0x8f3f30),

  // ================= INNER QUADRANT SE: Старый квартал и Закусочная (7..53, 7..53) =================
  boxFromCenter('oq-apt-1', 21, 20, 15, 14, 15.5, 'building', 'brick', 0x7e5344),
  boxFromCenter('oq-apt-2', 42, 20, 14, 15, 18, 'building', 'concrete', 0x6c6860),
  boxFromCenter('oq-diner', 20, 42, 14, 12, 7.8, 'diner', 'diner', 0x625045, 'ЗАКУСОЧНАЯ 24'),
  boxFromCenter('oq-apt-3', 44, 42, 12, 14, 13.5, 'building', 'brick', 0x704c41),

  // ================= OUTER SE: Жилой массив и Восточная набережная =================
  boxFromCenter('se-b1', 21, 82, 16, 14, 17, 'building', 'brick', 0x7a5143),
  boxFromCenter('se-b2', 43, 82, 14, 16, 14, 'building', 'concrete', 0x676a70),
  boxFromCenter('se-b3', 31, 103, 20, 13, 19, 'building', 'brick', 0x6d4a3f),
  boxFromCenter('se-b4', 82, 22, 16, 15, 16, 'building', 'concrete', 0x696760),
  boxFromCenter('se-b5', 103, 22, 14, 16, 13, 'building', 'brick', 0x7a5446),
  boxFromCenter('se-b6', 82, 43, 15, 14, 12, 'warehouse', 'industrial', 0x525d66),
  boxFromCenter('se-b7', 103, 44, 13, 14, 15, 'building', 'concrete', 0x61656b),
  boxFromCenter('se-b8', 84, 103, 14, 14, 11, 'warehouse', 'brick', 0x6e4f42),

  // ================= FAR COASTAL RING (132..164) =================
  boxFromCenter('c-n1', -82, -144, 18, 14, 24, 'building', 'glass', 0x43566e),
  boxFromCenter('c-n2', -36, -144, 18, 14, 28, 'building', 'concrete', 0x5f656e),
  boxFromCenter('c-n3', 32, -144, 20, 14, 20, 'building', 'brick', 0x755245),
  boxFromCenter('c-n4', 88, -144, 18, 14, 18, 'building', 'concrete', 0x646a72),

  boxFromCenter('c-w1', -144, -84, 14, 18, 22, 'building', 'concrete', 0x5e646c),
  boxFromCenter('c-w2', -144, -30, 14, 20, 18, 'building', 'brick', 0x735246),
  boxFromCenter('c-w3', -144, 34, 14, 20, 12, 'warehouse', 'industrial', 0x58534c),
  boxFromCenter('c-w4', -144, 88, 14, 18, 11, 'warehouse', 'industrial', 0x634b3e),

  boxFromCenter('c-e1', 144, -84, 14, 18, 17, 'building', 'brick', 0x745448),
  boxFromCenter('c-e2', 144, -30, 14, 20, 15, 'building', 'concrete', 0x696c72),
  boxFromCenter('c-e3', 144, 34, 14, 20, 14, 'building', 'brick', 0x704e42),

  boxFromCenter('c-s1', -84, 144, 18, 14, 11, 'warehouse', 'industrial', 0x5b5249),
  boxFromCenter('c-s2', -32, 144, 20, 14, 12, 'warehouse', 'brick', 0x6f4a3d),
  boxFromCenter('c-s3', 32, 144, 20, 14, 14, 'building', 'concrete', 0x64676c),

  // ================= OUTER METROPOLIS RING (generated cleanly inside 9x9 avenue grid) =================
  ...(() => {
    const extra: AabbCollider[] = [];
    const blockCenters = [-210, -150, -90, -30, 30, 90, 150, 210];
    const hash = (a: number, b: number, s: number) => {
      const x = Math.sin(a * 12.9898 + b * 78.233 + s * 37.719) * 43758.5453;
      return x - Math.floor(x);
    };

    for (const bx of blockCenters) {
      for (const bz of blockCenters) {
        const isInner = Math.abs(bx) <= 100 && Math.abs(bz) <= 100;
        const alreadyPlaced150 =
          (Math.abs(bx) === 150 && Math.abs(bz) <= 90) ||
          (Math.abs(bz) === 150 && Math.abs(bx) <= 90);
        if (isInner || alreadyPlaced150) continue;

        // Leave open lot for outer Repair Bays
        if (bx === -210 && bz === 150) continue;
        if (bx === 210 && bz === 150) continue;

        const r1 = hash(bx, bz, 1);
        const r2 = hash(bx, bz, 2);

        if (bx < 0 && bz < 0) {
          // NW: High-rise Financial & Tech District
          extra.push(
            boxFromCenter(`ex-${bx}-${bz}-1`, bx - 10, bz - 10, 16, 16, 36 + r1 * 28, 'building', r1 > 0.3 ? 'glass' : 'concrete', r1 > 0.5 ? 0x3b526e : 0x5d646d),
            boxFromCenter(`ex-${bx}-${bz}-2`, bx + 10, bz + 10, 15, 16, 26 + r2 * 22, 'building', r2 > 0.45 ? 'concrete' : 'glass', 0x4b5f78),
          );
        } else if (bx > 0 && bz < 0) {
          // NE: University Campus & Park-Plaza
          if (bx === 150 && bz === -150) {
            extra.push(boxFromCenter(`ex-${bx}-${bz}-mon`, bx, bz, 8, 8, 5, 'monument', 'concrete', 0x8f949a));
          } else {
            extra.push(
              boxFromCenter(`ex-${bx}-${bz}-1`, bx - 9, bz - 9, 16, 14, 16 + r1 * 14, 'building', r1 > 0.4 ? 'brick' : 'concrete', r1 > 0.4 ? 0x7b5345 : 0x6a6e75),
              boxFromCenter(`ex-${bx}-${bz}-2`, bx + 10, bz + 9, 14, 15, 14 + r2 * 12, 'building', r2 > 0.5 ? 'glass' : 'brick', 0x566475),
            );
          }
        } else if (bx < 0 && bz > 0) {
          // SW: Expanded Industrial Port & Cargo Terminal
          extra.push(
            boxFromCenter(`ex-${bx}-${bz}-1`, bx - 9, bz - 8, 18, 16, 10 + r1 * 6, 'warehouse', 'industrial', r1 > 0.5 ? 0x58534a : 0x4f565d),
            r2 > 0.6
              ? boxFromCenter(`ex-${bx}-${bz}-2`, bx + 10, bz + 10, 10, 10, 13 + r2 * 5, 'silo', 'industrial', 0x969ba1)
              : boxFromCenter(`ex-${bx}-${bz}-2`, bx + 9, bz + 10, 13, 5.2, 3.8, 'container', 'industrial', r2 > 0.3 ? 0xa64632 : 0x2f5f78),
          );
        } else {
          // SE: East Coast Residential & Waterfront Apartments
          extra.push(
            boxFromCenter(`ex-${bx}-${bz}-1`, bx - 9, bz - 9, 16, 15, 14 + r1 * 12, 'building', r1 > 0.45 ? 'brick' : 'concrete', r1 > 0.45 ? 0x765042 : 0x676a70),
            boxFromCenter(`ex-${bx}-${bz}-2`, bx + 10, bz + 10, 15, 14, 11 + r2 * 10, 'building', r2 > 0.5 ? 'concrete' : 'brick', 0x6b5c52),
          );
        }
      }
    }

    // Far outer coastal strip (|coord| = 266)
    for (const p of [-210, -150, -90, -30, 30, 90, 150, 210]) {
      const rn = hash(p, 266, 3);
      extra.push(
        boxFromCenter(`fc-n-${p}`, p, -268, 22, 14, p < 0 ? 22 + rn * 18 : 16 + rn * 12, 'building', p < 0 ? 'glass' : 'concrete', p < 0 ? 0x41566e : 0x646a72),
        boxFromCenter(`fc-s-${p}`, p, 268, 22, 14, 10 + rn * 8, p < 0 ? 'warehouse' : 'building', p < 0 ? 'industrial' : 'brick', p < 0 ? 0x57524b : 0x6f4e41),
        boxFromCenter(`fc-w-${p}`, -268, p, 14, 22, p < 0 ? 18 + rn * 16 : 11 + rn * 6, p < 0 ? 'building' : 'warehouse', p < 0 ? 'concrete' : 'industrial', p < 0 ? 0x5b616a : 0x5e534a),
        boxFromCenter(`fc-e-${p}`, 268, p, 14, 22, 13 + rn * 10, 'building', rn > 0.45 ? 'brick' : 'concrete', rn > 0.45 ? 0x735246 : 0x696c72),
      );
    }

    return extra;
  })(),

  // Iconic Lighthouse on Southeast Point (visible across harbor)
  boxFromCenter('s-lighthouse', 272, 272, 8, 8, 30, 'lighthouse', 'beacon', 0xd8d3c5, 'МАЯК'),
];

export const REPAIR_BAYS: RepairBaySpec[] = [
  { id: 'bay-docks', name: 'Гараж Промзоны', x: -30, z: 44, radius: 5.8 },
  { id: 'bay-east', name: 'Восточный Сервис', x: 72, z: -16, radius: 5.8 },
  { id: 'bay-north', name: 'Северный Бокс', x: -70, z: -102, radius: 5.8 },
  { id: 'bay-port-west', name: 'Портовый Сервис', x: -210, z: 150, radius: 6.2 },
  { id: 'bay-east-coast', name: 'Восточный Гараж', x: 210, z: 150, radius: 6.2 },
];

export const WORLD_LAMPS: LampSpec[] = (() => {
  const lamps: LampSpec[] = [];
  for (const r of ROAD_CENTERS) {
    for (const pos of [-258, -210, -150, -90, -34, 34, 90, 150, 210, 258]) {
      lamps.push({ x: r - 8.8, z: pos, rotY: 0 });
      lamps.push({ x: r + 8.8, z: pos, rotY: Math.PI });
    }
  }
  return lamps;
})();

export const WORLD_TREES: TreeSpec[] = [
  // Central Park rich autumn grove
  { x: 14, z: -14, scale: 1.25, tintIdx: 0 },
  { x: 24, z: -13, scale: 1.05, tintIdx: 2 },
  { x: 38, z: -13, scale: 1.3, tintIdx: 1 },
  { x: 47, z: -15, scale: 1.15, tintIdx: 3 },
  { x: 13, z: -26, scale: 1.18, tintIdx: 0 },
  { x: 14, z: -40, scale: 1.22, tintIdx: 2 },
  { x: 23, z: -47, scale: 1.0, tintIdx: 1 },
  { x: 37, z: -47, scale: 1.2, tintIdx: 3 },
  { x: 47, z: -45, scale: 1.25, tintIdx: 0 },
  { x: 47, z: -28, scale: 1.12, tintIdx: 2 },
  { x: 21, z: -21, scale: 0.95, tintIdx: 3 },
  { x: 39, z: -39, scale: 1.08, tintIdx: 1 },
  { x: 20, z: -38, scale: 1.1, tintIdx: 0 },
  { x: 38, z: -22, scale: 1.15, tintIdx: 2 },
  // Boulevard & District greenery
  { x: -10, z: -9, scale: 0.95, tintIdx: 1 },
  { x: 13, z: 12.5, scale: 1.0, tintIdx: 0 },
  { x: -9, z: 51, scale: 0.9, tintIdx: 2 },
  { x: 51, z: 10, scale: 0.98, tintIdx: 3 },
  { x: -51, z: -51, scale: 1.05, tintIdx: 0 },
  { x: 51, z: 51, scale: 1.0, tintIdx: 2 },
  { x: 70, z: -9, scale: 1.1, tintIdx: 1 },
  { x: -70, z: 9, scale: 1.0, tintIdx: 3 },
  { x: -70, z: -70, scale: 1.15, tintIdx: 0 },
  { x: 70, z: -70, scale: 1.12, tintIdx: 2 },
  { x: 112, z: -10, scale: 1.05, tintIdx: 1 },
  { x: 112, z: 10, scale: 1.1, tintIdx: 3 },
  { x: -112, z: -10, scale: 1.0, tintIdx: 0 },
  { x: 10, z: -112, scale: 1.15, tintIdx: 2 },
  { x: 10, z: 112, scale: 1.1, tintIdx: 1 },
  { x: -10, z: 112, scale: 1.0, tintIdx: 3 },
  { x: 132, z: 132, scale: 1.25, tintIdx: 2 },
  { x: 140, z: 110, scale: 1.1, tintIdx: 0 },
  { x: 110, z: 138, scale: 1.15, tintIdx: 3 },
  { x: 132, z: -132, scale: 1.18, tintIdx: 1 },
  { x: -132, z: -132, scale: 1.12, tintIdx: 2 },
  { x: -132, z: 132, scale: 1.05, tintIdx: 0 },
  // Outer avenues & Northeast Plaza grove
  { x: 162, z: -140, scale: 1.25, tintIdx: 0 },
  { x: 138, z: -162, scale: 1.2, tintIdx: 2 },
  { x: 162, z: -162, scale: 1.18, tintIdx: 1 },
  { x: 138, z: -138, scale: 1.15, tintIdx: 3 },
  { x: 190, z: -190, scale: 1.2, tintIdx: 2 },
  { x: -190, z: -190, scale: 1.15, tintIdx: 0 },
  { x: 190, z: 190, scale: 1.18, tintIdx: 1 },
  { x: -190, z: 190, scale: 1.1, tintIdx: 3 },
  { x: 256, z: -256, scale: 1.22, tintIdx: 1 },
  { x: -256, z: -256, scale: 1.18, tintIdx: 2 },
  { x: -256, z: 256, scale: 1.1, tintIdx: 0 },
  { x: 256, z: 250, scale: 1.25, tintIdx: 3 },
  { x: 10, z: -228, scale: 1.15, tintIdx: 0 },
  { x: -10, z: 228, scale: 1.12, tintIdx: 2 },
  { x: 228, z: 10, scale: 1.1, tintIdx: 1 },
  { x: -228, z: -10, scale: 1.08, tintIdx: 3 },
];

export const WORLD_BENCHES: BenchSpec[] = [
  { x: 24, z: -26, rotY: 0 },
  { x: 36, z: -26, rotY: 0 },
  { x: 24, z: -34, rotY: Math.PI },
  { x: 36, z: -34, rotY: Math.PI },
  { x: 26, z: -16, rotY: Math.PI / 2 },
  { x: 34, z: -44, rotY: -Math.PI / 2 },
];

export const INITIAL_VEHICLES: VehicleSpawnSpec[] = [
  // Hero parked coupe right beside player spawn facing North down Main Boulevard
  { kind: 'coupe', x: 3.8, z: 12, rotY: Math.PI },
  // Iconic new vehicle models visible near spawn & key avenues
  { kind: 'muscle', x: -4.6, z: 22, rotY: Math.PI },
  { kind: 'suv', x: 5.2, z: -12, rotY: 0 },
  { kind: 'limo', x: -5.2, z: -34, rotY: Math.PI },
  { kind: 'ambulance', x: 46, z: -4, rotY: -Math.PI / 2 },
  { kind: 'bus', x: -46, z: 6, rotY: Math.PI / 2 },
  // Parked vehicles across districts
  { kind: 'taxi', x: 24, z: 10, rotY: Math.PI / 2 },
  { kind: 'van', x: -30, z: 32, rotY: 0.25 },
  { kind: 'truck', x: -66, z: 42, rotY: 0 },
  { kind: 'coupe', x: -10, z: -30, rotY: Math.PI },
  { kind: 'sedan', x: 64, z: -22, rotY: 0 },
  { kind: 'coupe', x: 86, z: -94, rotY: Math.PI / 2 },
  { kind: 'truck', x: -120, z: 86, rotY: 0 },
  { kind: 'van', x: 120, z: 72, rotY: Math.PI },
  { kind: 'sedan', x: -96, z: -120, rotY: -Math.PI / 2 },
  { kind: 'suv', x: -84, z: -60, rotY: Math.PI / 2 },
  { kind: 'muscle', x: 96, z: 60, rotY: -Math.PI / 2 },
  { kind: 'ambulance', x: -120, z: -92, rotY: 0 },
  { kind: 'limo', x: 120, z: -84, rotY: Math.PI },

  // Moving city traffic vehicles across the enlarged 9x9 grid
  { kind: 'sedan', x: 3.4, z: -28, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 0, patrolDir: -1 },
  { kind: 'taxi', x: -3.4, z: 40, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: 0, patrolDir: 1 },
  { kind: 'muscle', x: -3.4, z: -82, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: 0, patrolDir: 1 },
  { kind: 'suv', x: 3.4, z: 86, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 0, patrolDir: -1 },
  { kind: 'sedan', x: -32, z: -3.4, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 0, patrolDir: 1 },
  { kind: 'taxi', x: 32, z: 3.4, rotY: -Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 0, patrolDir: -1 },
  { kind: 'bus', x: -88, z: -3.4, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 0, patrolDir: 1 },
  { kind: 'van', x: 20, z: -63.4, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: -60, patrolDir: 1 },
  { kind: 'ambulance', x: -84, z: -63.4, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: -60, patrolDir: 1 },
  { kind: 'sedan', x: -18, z: 63.4, rotY: -Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 60, patrolDir: -1 },
  { kind: 'limo', x: 84, z: 63.4, rotY: -Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 60, patrolDir: -1 },
  { kind: 'suv', x: -56.6, z: 74, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: -60, patrolDir: 1 },
  { kind: 'muscle', x: 63.4, z: -78, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 60, patrolDir: -1 },
  { kind: 'coupe', x: -116.6, z: -40, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: -120, patrolDir: 1 },
  { kind: 'taxi', x: 123.4, z: 30, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 120, patrolDir: -1 },
  { kind: 'truck', x: -45, z: 116.6, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 120, patrolDir: 1 },
  { kind: 'bus', x: 86, z: 116.6, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 120, patrolDir: 1 },
  { kind: 'sedan', x: 55, z: -123.4, rotY: -Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: -120, patrolDir: -1 },
  { kind: 'suv', x: -116.6, z: 48, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: -120, patrolDir: 1 },
  { kind: 'muscle', x: 123.4, z: -36, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 120, patrolDir: -1 },

  // Patrol police cruisers
  { kind: 'police', x: -60, z: -18, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: -60, patrolDir: 1 },
  { kind: 'police', x: 60, z: 16, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 60, patrolDir: -1 },
  { kind: 'police', x: 0, z: -120, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: -120, patrolDir: 1 },
  { kind: 'police', x: 120, z: 100, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 120, patrolDir: -1 },
  { kind: 'police', x: -180, z: 40, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: -180, patrolDir: 1 },
  { kind: 'police', x: 180, z: -40, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 180, patrolDir: -1 },

  // Outer ring parked & cruising vehicles
  { kind: 'coupe', x: -180, z: -145, rotY: 0 },
  { kind: 'taxi', x: 180, z: 125, rotY: Math.PI },
  { kind: 'truck', x: -240, z: 160, rotY: 0 },
  { kind: 'van', x: 240, z: -90, rotY: Math.PI },
  { kind: 'sedan', x: 145, z: -240, rotY: -Math.PI / 2 },
  { kind: 'coupe', x: -140, z: 240, rotY: Math.PI / 2 },
  { kind: 'bus', x: -180, z: 120, rotY: Math.PI / 2 },
  { kind: 'limo', x: 180, z: -180, rotY: 0 },
  { kind: 'sedan', x: -176.6, z: -20, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: -180, patrolDir: 1 },
  { kind: 'taxi', x: 183.4, z: 20, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 180, patrolDir: -1 },
  { kind: 'van', x: -40, z: -183.4, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: -180, patrolDir: 1 },
  { kind: 'truck', x: 40, z: 183.4, rotY: -Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 180, patrolDir: -1 },
  { kind: 'ambulance', x: -120, z: 183.4, rotY: -Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: 180, patrolDir: -1 },
  { kind: 'suv', x: 110, z: -183.4, rotY: Math.PI / 2, isTraffic: true, patrolAxis: 'x', patrolRoad: -180, patrolDir: 1 },
  { kind: 'coupe', x: -236.6, z: 60, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: -240, patrolDir: 1 },
  { kind: 'sedan', x: 243.4, z: -60, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 240, patrolDir: -1 },
  { kind: 'bus', x: -240, z: -60, rotY: 0, isTraffic: true, patrolAxis: 'z', patrolRoad: -240, patrolDir: 1 },
  { kind: 'muscle', x: 243.4, z: 80, rotY: Math.PI, isTraffic: true, patrolAxis: 'z', patrolRoad: 240, patrolDir: -1 },
];

export const INITIAL_PICKUPS: PickupSpec[] = [
  { id: 'pk-health-1', kind: 'health', x: 18, z: -20, amount: 40 },
  { id: 'pk-armor-1', kind: 'armor', x: -11, z: -14, amount: 50 },
  { id: 'pk-cash-1', kind: 'cash', x: 30, z: -19, amount: 300 },
  { id: 'pk-cash-2', kind: 'cash', x: -31, z: 18, amount: 350 },
  { id: 'pk-health-2', kind: 'health', x: 31, z: 42, amount: 40 },
  { id: 'pk-cash-3', kind: 'cash', x: 76, z: 76, amount: 500 },
  { id: 'pk-cash-4', kind: 'cash', x: -102, z: -72, amount: 650 },
  { id: 'pk-armor-2', kind: 'armor', x: 100, z: 68, amount: 60 },
  { id: 'pk-repair-1', kind: 'repair', x: -30, z: 44, amount: 100 },
  { id: 'pk-repair-2', kind: 'repair', x: 72, z: -16, amount: 100 },
  { id: 'pk-repair-3', kind: 'repair', x: -70, z: -102, amount: 100 },
  { id: 'pk-repair-4', kind: 'repair', x: -210, z: 150, amount: 100 },
  { id: 'pk-repair-5', kind: 'repair', x: 210, z: 150, amount: 100 },
  { id: 'pk-cash-5', kind: 'cash', x: -190, z: -190, amount: 800 },
  { id: 'pk-cash-6', kind: 'cash', x: 190, z: -190, amount: 800 },
  { id: 'pk-health-3', kind: 'health', x: 240, z: 120, amount: 50 },
  { id: 'pk-armor-3', kind: 'armor', x: -240, z: -120, amount: 60 },
];

export const PLAYER_SPAWN = { x: 0, z: 14, rotY: Math.PI }; // Facing -Z (north down Main Boulevard)

/**
 * Returns true if the world (x, z) point sits on an asphalt road surface.
 */
export function isOnRoad(x: number, z: number): boolean {
  for (const rc of ROAD_CENTERS) {
    if (Math.abs(x - rc) <= ROAD_HALF_WIDTH && Math.abs(z) <= ISLAND_HALF) return true;
    if (Math.abs(z - rc) <= ROAD_HALF_WIDTH && Math.abs(x) <= ISLAND_HALF) return true;
  }
  return false;
}
