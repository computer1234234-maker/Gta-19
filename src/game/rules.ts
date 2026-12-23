import { ISLAND_HALF, type AabbCollider } from './worldData';

export interface Vec2 {
  x: number;
  z: number;
}

export interface CircleResolution {
  x: number;
  z: number;
  collided: boolean;
  normalX: number;
  normalZ: number;
  penetration: number;
}

/**
 * Normalizes an angle in radians to the range [-PI, PI].
 */
export function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Resolves a moving circle (player or vehicle) against an array of AABB colliders
 * and clamps the entity inside the seawall island bounds.
 */
export function resolveCircleVsWorld(
  x: number,
  z: number,
  radius: number,
  colliders: AabbCollider[],
  islandHalf = ISLAND_HALF - 1.4,
): CircleResolution {
  let rx = x;
  let rz = z;
  let collided = false;
  let normalX = 0;
  let normalZ = 0;
  let penetration = 0;

  // Clamp to island seawalls
  const limit = islandHalf - radius;
  if (rx < -limit) {
    const p = -limit - rx;
    rx = -limit;
    collided = true;
    normalX = 1;
    normalZ = 0;
    penetration = Math.max(penetration, p);
  } else if (rx > limit) {
    const p = rx - limit;
    rx = limit;
    collided = true;
    normalX = -1;
    normalZ = 0;
    penetration = Math.max(penetration, p);
  }
  if (rz < -limit) {
    const p = -limit - rz;
    rz = -limit;
    collided = true;
    normalX = 0;
    normalZ = 1;
    penetration = Math.max(penetration, p);
  } else if (rz > limit) {
    const p = rz - limit;
    rz = limit;
    collided = true;
    normalX = 0;
    normalZ = -1;
    penetration = Math.max(penetration, p);
  }

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        const nx = dx / dist;
        const nz = dz / dist;
        rx += nx * push;
        rz += nz * push;
        if (push > penetration) {
          penetration = push;
          normalX = nx;
          normalZ = nz;
        }
      } else {
        // Inside AABB: push out along shallowest axis
        const left = rx - b.minX;
        const right = b.maxX - rx;
        const top = rz - b.minZ;
        const bottom = b.maxZ - rz;
        const m = Math.min(left, right, top, bottom);
        if (m === left) {
          rx = b.minX - radius;
          normalX = -1;
          normalZ = 0;
        } else if (m === right) {
          rx = b.maxX + radius;
          normalX = 1;
          normalZ = 0;
        } else if (m === top) {
          rz = b.minZ - radius;
          normalX = 0;
          normalZ = -1;
        } else {
          rz = b.maxZ + radius;
          normalX = 0;
          normalZ = 1;
        }
        penetration = Math.max(penetration, m + radius);
      }
    }
  }

  return { x: rx, z: rz, collided, normalX, normalZ, penetration };
}

export interface VehicleKinematicsInput {
  speed: number;
  rotY: number;
  throttle: number; // -1..1
  steer: number; // -1..1 (positive = left)
  handbrake: boolean;
  boost: boolean;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  dt: number;
}

export interface VehicleKinematicsOutput {
  speed: number;
  rotY: number;
  dx: number;
  dz: number;
  drifting: boolean;
}

/**
 * Pure arcade GTA 3-era vehicle steering and velocity step.
 * Forward heading corresponds to (+sin(rotY), +cos(rotY)) so rotY = 0 faces +Z,
 * and rotY = PI faces -Z.
 */
export function stepVehicleKinematics(input: VehicleKinematicsInput): VehicleKinematicsOutput {
  const dt = Math.min(Math.max(input.dt, 0), 0.05);
  let speed = input.speed;
  const maxSpd = input.boost ? input.maxSpeed * 1.24 : input.maxSpeed;
  const revSpd = -input.maxSpeed * 0.42;

  if (input.handbrake) {
    const decel = 18 * dt;
    if (Math.abs(speed) <= decel) speed = 0;
    else speed -= Math.sign(speed) * decel;
  } else if (input.throttle > 0.01) {
    const effAccel = input.boost ? input.accel * 1.45 : input.accel;
    speed += input.throttle * effAccel * dt;
  } else if (input.throttle < -0.01) {
    const brakeRate = speed > 0 ? input.accel * 1.85 : input.accel * 0.9;
    speed += input.throttle * brakeRate * dt;
  } else {
    // Natural rolling drag
    const drag = Math.exp(-1.55 * dt);
    speed *= drag;
    if (Math.abs(speed) < 0.08) speed = 0;
  }

  speed = Math.max(revSpd, Math.min(maxSpd, speed));

  const speedFactor = Math.min(1, Math.abs(speed) / 5.5);
  const reverseSign = speed >= -0.05 ? 1 : -1;
  const driftMultiplier = input.handbrake && Math.abs(speed) > 6 ? 1.42 : 1.0;
  const rotY = wrapAngle(
    input.rotY + input.steer * input.turnRate * speedFactor * driftMultiplier * reverseSign * dt,
  );

  const dx = Math.sin(rotY) * speed * dt;
  const dz = Math.cos(rotY) * speed * dt;
  const drifting = input.handbrake && Math.abs(speed) > 6 && Math.abs(input.steer) > 0.2;

  return { speed, rotY, dx, dz, drifting };
}

/**
 * Escalates wanted level (0..4) based on offense heat points.
 */
export function computeWantedStars(heat: number): number {
  if (heat >= 140) return 4;
  if (heat >= 85) return 3;
  if (heat >= 40) return 2;
  if (heat >= 12) return 1;
  return 0;
}

/**
 * Applies damage to armor first, then health. Returns updated values and defeat flag.
 */
export function applyDamageWithArmor(
  hp: number,
  armor: number,
  damage: number,
): { hp: number; armor: number; defeated: boolean } {
  const dmg = Math.max(0, damage);
  const absorbed = Math.min(armor, dmg * 0.7);
  const nextArmor = Math.max(0, armor - absorbed);
  const remaining = dmg - absorbed;
  const nextHp = Math.max(0, hp - remaining);
  return { hp: nextHp, armor: nextArmor, defeated: nextHp <= 0 };
}

/**
 * Formats seconds into MM:SS for HUD mission timers.
 */
export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

/**
 * Computes flat Euclidean distance between two XZ points.
 */
export function distXZ(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  return Math.sqrt(dx * dx + dz * dz);
}

export type CameraMode = 'chase' | 'cinematic' | 'overhead';

export const CAMERA_MODE_LABELS: Record<CameraMode, string> = {
  chase: 'Погоня',
  cinematic: 'Близко',
  overhead: 'GTA III Сверху',
};

/**
 * Cycles through the 3 driving/on-foot camera presets.
 */
export function nextCameraMode(mode: CameraMode): CameraMode {
  if (mode === 'chase') return 'cinematic';
  if (mode === 'cinematic') return 'overhead';
  return 'chase';
}

/**
 * Computes an arcade transmission gear string (R, N, 1..5) from current vehicle speed.
 */
export function computeGearFromSpeed(speed: number, maxSpeed: number): string {
  if (speed < -0.6) return 'R';
  if (Math.abs(speed) < 0.6) return 'N';
  const ratio = Math.min(1.2, Math.abs(speed) / Math.max(1, maxSpeed));
  if (ratio < 0.2) return '1';
  if (ratio < 0.4) return '2';
  if (ratio < 0.62) return '3';
  if (ratio < 0.84) return '4';
  return '5';
}

/**
 * Formats distance in meters cleanly for HUD objective pills (e.g. "142 м" or "1.2 км").
 */
export function formatDistanceMeters(meters: number): string {
  const m = Math.max(0, Math.round(meters));
  if (m >= 1000) return `${(m / 1000).toFixed(1)} км`;
  return `${m} м`;
}

/**
 * Computes clockwise compass bearing angle (radians, 0 = North/-Z) from (fromX,fromZ) to (toX,toZ).
 */
export function computeCompassBearing(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(toX - fromX, -(toZ - fromZ));
}

export type ImpactZone = 'front' | 'rear' | 'left' | 'right';

const VEHICLE_MASS_MAP: Record<string, number> = {
  coupe: 1.1,
  muscle: 1.32,
  taxi: 1.35,
  sedan: 1.4,
  police: 1.5,
  suv: 2.05,
  ambulance: 2.35,
  van: 2.25,
  limo: 2.45,
  truck: 3.6,
  bus: 4.5,
};

/**
 * Returns relative physical mass for vehicle-vs-vehicle momentum & damage transfer.
 */
export function computeVehicleMass(kind: string): number {
  return VEHICLE_MASS_MAP[kind] ?? 1.4;
}

/**
 * Computes calm lane cruising speed (m/s) per vehicle kind for realistic varied traffic flow.
 */
export function computeTrafficCruiseSpeed(kind: string, variation = 0): number {
  const baseMap: Record<string, number> = {
    coupe: 12.2,
    muscle: 11.8,
    police: 10.6,
    taxi: 9.8,
    sedan: 9.0,
    suv: 8.8,
    ambulance: 10.2,
    limo: 7.8,
    van: 7.6,
    truck: 6.4,
    bus: 6.0,
  };
  const base = baseMap[kind] ?? 8.5;
  return Math.max(4.5, base + variation);
}

/**
 * Returns a deterministic/seeded right-hand lane turn direction at a road intersection.
 * Keeps traffic circulating naturally inside the island boundaries.
 */
export function chooseIntersectionTurn(
  axis: 'x' | 'z',
  roadCoord: number,
  dir: 1 | -1,
  posAlongAxis: number,
  islandHalf: number,
  roll: number,
): { axis: 'x' | 'z'; roadCoord: number; dir: 1 | -1 } {
  const nearEdge = posAlongAxis * dir > islandHalf - 62;
  if (roll < 0.56 && !nearEdge) {
    return { axis, roadCoord: posAlongAxis, dir };
  }
  const turnSign: 1 | -1 = roll < 0.78 ? 1 : -1;
  const newAxis: 'x' | 'z' = axis === 'z' ? 'x' : 'z';
  let newDir: 1 | -1 = turnSign;
  // Avoid turning immediately out toward the ocean edge
  if (roadCoord * newDir > islandHalf - 62) {
    newDir = (newDir * -1) as 1 | -1;
  }
  return { axis: newAxis, roadCoord: posAlongAxis, dir: newDir };
}

/**
 * Determines whether a nearby pedestrian witnesses violence and should panic & flee.
 */
export function shouldWitnessPanic(
  witnessX: number,
  witnessZ: number,
  eventX: number,
  eventZ: number,
  radius = 30,
  isOfficer = false,
): boolean {
  if (isOfficer) return false;
  return Math.hypot(witnessX - eventX, witnessZ - eventZ) <= radius;
}

/**
 * Checks 2D line-of-sight between two XZ points against building AABBs using slab intersection.
 * Ensures tactical police never fire blindly through solid walls.
 */
export function hasLineOfSightToTarget(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  buildings: AabbCollider[],
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const distSq = dx * dx + dz * dz;
  if (distSq < 1e-4) return true;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.height < 1.8) continue;

    let tMin = 0;
    let tMax = 1;

    if (Math.abs(dx) < 1e-8) {
      if (ax < b.minX || ax > b.maxX) continue;
    } else {
      const invX = 1 / dx;
      let t1 = (b.minX - ax) * invX;
      let t2 = (b.maxX - ax) * invX;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    if (Math.abs(dz) < 1e-8) {
      if (az < b.minZ || az > b.maxZ) continue;
    } else {
      const invZ = 1 / dz;
      let t1 = (b.minZ - az) * invZ;
      let t2 = (b.maxZ - az) * invZ;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    if (tMin <= tMax && tMax >= 0.02 && tMin <= 0.98) {
      return false;
    }
  }
  return true;
}

export interface PoliceBurstConfig {
  burstSize: number;
  shotInterval: number;
  burstPause: number;
  magSize: number;
  reloadSec: number;
  bulletSpeed: number;
  spread: number;
  damage: number;
}

/**
 * Returns realistic weapon burst/reload tuning for patrol officers (pistol)
 * and SWAT units (carbine rifle) scaled by wanted level.
 */
export function computePoliceBurstConfig(wantedStars: number, isSwat: boolean): PoliceBurstConfig {
  const stars = Math.max(1, Math.min(4, wantedStars));
  if (isSwat) {
    return {
      burstSize: stars >= 4 ? 4 : 3,
      shotInterval: 0.13,
      burstPause: stars >= 4 ? 0.65 : 0.85,
      magSize: 24,
      reloadSec: 1.65,
      bulletSpeed: 64,
      spread: 0.58,
      damage: 8,
    };
  }
  return {
    burstSize: stars >= 2 ? 3 : 2,
    shotInterval: 0.24,
    burstPause: Math.max(0.75, 1.35 - stars * 0.14),
    magSize: 12,
    reloadSec: 1.5,
    bulletSpeed: 54,
    spread: stars >= 2 ? 0.78 : 1.05,
    damage: 6,
  };
}

/**
 * Deterministic smooth lateral strafing sign (-1 or +1) so officers weave tactically.
 */
export function computePoliceStrafeSign(seed: number, timeSec: number): 1 | -1 {
  return Math.sin(timeSec * 0.95 + seed * 3.17) >= 0 ? 1 : -1;
}

/**
 * Projects a 2D velocity vector against an outward surface normal (nx, nz),
 * returning tangential wall-slide deflection plus perpendicular impact speed for damage.
 */
export function computeWallDeflection(
  vx: number,
  vz: number,
  nx: number,
  nz: number,
  restitution = 0.28,
): {
  vx: number;
  vz: number;
  impactNormalSpeed: number;
  scrapeSpeed: number;
} {
  const vn = vx * nx + vz * nz;
  if (vn >= 0) {
    return {
      vx,
      vz,
      impactNormalSpeed: 0,
      scrapeSpeed: Math.hypot(vx, vz),
    };
  }
  const impactNormalSpeed = -vn;
  const tx = vx - vn * nx;
  const tz = vz - vn * nz;
  const scrapeSpeed = Math.hypot(tx, tz);

  // Slide smoothly along wall tangent with light friction + gentle normal bounce
  const nextVx = tx * 0.86 + nx * impactNormalSpeed * restitution;
  const nextVz = tz * 0.86 + nz * impactNormalSpeed * restitution;
  return {
    vx: nextVx,
    vz: nextVz,
    impactNormalSpeed,
    scrapeSpeed,
  };
}

/**
 * Computes momentum impulse and mass-weighted damage for a collision between two vehicles
 * along collision normal (nx, nz) pointing from A toward B.
 */
export function computeVehicleImpact(
  vxA: number,
  vzA: number,
  massA: number,
  vxB: number,
  vzB: number,
  massB: number,
  nx: number,
  nz: number,
): {
  relNormalSpeed: number;
  dvAx: number;
  dvAz: number;
  dvBx: number;
  dvBz: number;
  damageA: number;
  damageB: number;
} {
  const relVn = (vxA - vxB) * nx + (vzA - vzB) * nz;
  if (relVn <= 0.01) {
    return {
      relNormalSpeed: 0,
      dvAx: 0,
      dvAz: 0,
      dvBx: 0,
      dvBz: 0,
      damageA: 0,
      damageB: 0,
    };
  }

  const mA = Math.max(0.5, massA);
  const mB = Math.max(0.5, massB);
  const restitution = 0.42;
  const j = ((1 + restitution) * relVn) / (1 / mA + 1 / mB);

  const dvAx = -(j / mA) * nx;
  const dvAz = -(j / mA) * nz;
  const dvBx = (j / mB) * nx;
  const dvBz = (j / mB) * nz;

  const overThreshold = Math.max(0, relVn - 4.2);
  const damageA = overThreshold * 2.15 * Math.min(2.2, mB / mA);
  const damageB = overThreshold * 2.15 * Math.min(2.2, mA / mB);

  return {
    relNormalSpeed: relVn,
    dvAx,
    dvAz,
    dvBx,
    dvBz,
    damageA,
    damageB,
  };
}

/**
 * Classifies an impact direction vector (pointing from vehicle center toward hit point)
 * into local vehicle zone ('front' | 'rear' | 'left' | 'right') matching Three.js +Z forward / +X right.
 */
export function classifyImpactZone(carRotY: number, hitDirX: number, hitDirZ: number): ImpactZone {
  const fwdX = Math.sin(carRotY);
  const fwdZ = Math.cos(carRotY);
  const rightX = Math.cos(carRotY);
  const rightZ = -Math.sin(carRotY);

  const fwdDot = hitDirX * fwdX + hitDirZ * fwdZ;
  const rightDot = hitDirX * rightX + hitDirZ * rightZ;

  if (Math.abs(fwdDot) >= Math.abs(rightDot) * 0.85) {
    return fwdDot >= 0 ? 'front' : 'rear';
  }
  return rightDot >= 0 ? 'right' : 'left';
}

/**
 * Computes progressive mechanical degradation from vehicle HP ratio (0..1).
 */
export function computeDamagedHandling(
  hpRatio: number,
  baseMaxSpeed: number,
  baseAccel: number,
): {
  maxSpeed: number;
  accel: number;
  pullSteer: number;
  sputtering: boolean;
} {
  if (hpRatio <= 0) {
    return { maxSpeed: 0, accel: 0, pullSteer: 0, sputtering: true };
  }
  if (hpRatio >= 0.55) {
    return { maxSpeed: baseMaxSpeed, accel: baseAccel, pullSteer: 0, sputtering: false };
  }
  if (hpRatio >= 0.22) {
    const t = (hpRatio - 0.22) / 0.33;
    return {
      maxSpeed: baseMaxSpeed * (0.76 + 0.24 * t),
      accel: baseAccel * (0.8 + 0.2 * t),
      pullSteer: 0.035,
      sputtering: false,
    };
  }
  return {
    maxSpeed: baseMaxSpeed * 0.58,
    accel: baseAccel * 0.62,
    pullSteer: 0.085,
    sputtering: true,
  };
}

export interface JoystickVector {
  x: number; // -1..1 (positive = right)
  y: number; // -1..1 (positive = forward / screen up)
  clampedDx: number;
  clampedDy: number;
  active: boolean;
}

/**
 * Converts a touch pointer offset (dx, dy in screen pixels) relative to a virtual
 * joystick center into a normalized analog vector with radial clamping and deadzone.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
): JoystickVector {
  const r = Math.max(1, maxRadius);
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-4) {
    return { x: 0, y: 0, clampedDx: 0, clampedDy: 0, active: false };
  }

  const clampedDist = Math.min(dist, r);
  const nx = dx / dist;
  const ny = dy / dist;
  const clampedDx = nx * clampedDist;
  const clampedDy = ny * clampedDist;

  const rawMag = clampedDist / r;
  if (rawMag <= deadzone) {
    return { x: 0, y: 0, clampedDx, clampedDy, active: false };
  }

  const scaledMag = Math.min(1, (rawMag - deadzone) / Math.max(0.01, 1 - deadzone));
  return {
    x: nx * scaledMag,
    y: -ny * scaledMag, // screen +Y is down, forward +Y is up
    clampedDx,
    clampedDy,
    active: true,
  };
}

