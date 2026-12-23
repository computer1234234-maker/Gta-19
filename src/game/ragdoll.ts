export interface JointAngles {
  headPitch: number;
  headRoll: number;
  headPitchVel: number;
  headRollVel: number;

  torsoPitch: number;
  torsoRoll: number;
  torsoPitchVel: number;
  torsoRollVel: number;

  leftArmPitch: number;
  leftArmRoll: number;
  leftArmPitchVel: number;
  leftArmRollVel: number;

  rightArmPitch: number;
  rightArmRoll: number;
  rightArmPitchVel: number;
  rightArmRollVel: number;

  leftLegPitch: number;
  leftLegRoll: number;
  leftLegPitchVel: number;
  leftLegRollVel: number;

  rightLegPitch: number;
  rightLegRoll: number;
  rightLegPitchVel: number;
  rightLegRollVel: number;
}

export interface RagdollState {
  active: boolean;
  settled: boolean;
  x: number;
  y: number; // world center-of-mass / hip height (standing ~0.92, lying flat ~0.23)
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitch: number; // tumbling around local X (0 = upright, PI/2 = face-down, -PI/2 = on-back)
  yaw: number;
  roll: number;
  angVx: number;
  angVy: number;
  angVz: number;
  joints: JointAngles;
  // Target relaxed pose offsets when slumped on asphalt (unique per ragdoll)
  restPitchSign: 1 | -1;
  restRoll: number;
  restArmSpreadL: number;
  restArmSpreadR: number;
  restArmPitchL: number;
  restArmPitchR: number;
  restLegSpreadL: number;
  restLegSpreadR: number;
  restLegPitchL: number;
  restLegPitchR: number;
  restHeadRoll: number;
  airTime: number;
  bounces: number;
}

export interface RagdollStepResult {
  bouncedGround: boolean;
  bounceSpeed: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Deterministic hash-like pseudo-random in [0, 1) for varied yet reproducible limb poses.
 */
function seededRand(seed: number, salt: number): number {
  const s = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Initializes an articulated ragdoll state from a vehicle or melee impact.
 * Center-of-mass starts at hip height (y = 0.92) so the body flips naturally around the waist.
 */
export function createRagdollFromHit(params: {
  x: number;
  y?: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  impactSpeed: number;
  fromCar: boolean;
  seed?: number;
}): RagdollState {
  const seed = params.seed ?? (params.x * 13.7 + params.z * 7.3 + params.impactSpeed * 3.1);
  const r = (salt: number) => seededRand(seed, salt);
  const spd = Math.max(1, params.impactSpeed);
  const intensity = clamp(spd / 16, 0.35, 1.8);

  // Determine whether victim flips backward over hood (-PI/2) or forward (+PI/2)
  const restPitchSign: 1 | -1 = r(1) > 0.32 ? -1 : 1;

  // High-speed car strikes whip the spine back & fling limbs explosively
  const angVx = params.fromCar
    ? restPitchSign * (6.2 + intensity * 4.5 + r(2) * 3.2)
    : -4.2 - r(2) * 2.5;
  const angVy = (r(3) - 0.5) * (params.fromCar ? 7.5 * intensity : 3.2);
  const angVz = (r(4) - 0.5) * (params.fromCar ? 6.8 * intensity : 3.5);

  const whip = params.fromCar ? 10.5 * intensity : 6.0;

  const joints: JointAngles = {
    headPitch: 0,
    headRoll: 0,
    headPitchVel: -restPitchSign * whip * (0.7 + r(5) * 0.5),
    headRollVel: (r(6) - 0.5) * whip * 1.1,

    torsoPitch: 0,
    torsoRoll: 0,
    torsoPitchVel: restPitchSign * whip * 0.55,
    torsoRollVel: (r(7) - 0.5) * whip * 0.65,

    leftArmPitch: -0.3,
    leftArmRoll: -0.25,
    leftArmPitchVel: -(whip * (0.85 + r(8) * 0.9)),
    leftArmRollVel: -(whip * (0.65 + r(9) * 0.6)),

    rightArmPitch: -0.3,
    rightArmRoll: 0.25,
    rightArmPitchVel: -(whip * (0.75 + r(10) * 0.95)),
    rightArmRollVel: whip * (0.65 + r(11) * 0.6),

    leftLegPitch: 0.15,
    leftLegRoll: -0.05,
    leftLegPitchVel: (r(12) > 0.5 ? 1 : -1) * whip * (0.7 + r(13) * 0.7),
    leftLegRollVel: -(r(14) * whip * 0.45),

    rightLegPitch: -0.15,
    rightLegRoll: 0.05,
    rightLegPitchVel: (r(15) > 0.5 ? -1 : 1) * whip * (0.7 + r(16) * 0.7),
    rightLegRollVel: r(17) * whip * 0.45,
  };

  return {
    active: true,
    settled: false,
    x: params.x,
    y: (params.y ?? 0) + 0.92,
    z: params.z,
    vx: params.vx,
    vy: params.vy,
    vz: params.vz,
    pitch: 0,
    yaw: params.yaw,
    roll: 0,
    angVx,
    angVy,
    angVz,
    joints,
    restPitchSign,
    restRoll: (r(18) - 0.5) * 0.42,
    restArmSpreadL: -(0.65 + r(19) * 1.15),
    restArmSpreadR: 0.65 + r(20) * 1.15,
    restArmPitchL: -0.25 - r(21) * 2.1,
    restArmPitchR: -0.25 - r(22) * 2.1,
    restLegSpreadL: -(0.16 + r(23) * 0.52),
    restLegSpreadR: 0.16 + r(24) * 0.52,
    restLegPitchL: (r(25) - 0.45) * 0.55,
    restLegPitchR: (r(26) - 0.45) * 0.55,
    restHeadRoll: (r(27) - 0.5) * 0.95,
    airTime: 0,
    bounces: 0,
  };
}

/**
 * Computes minimum center-of-mass Y height so an articulated body resting upright
 * touches y=0 and lying flat rests cleanly at y=0.23 without sinking underground.
 */
export function computeRagdollGroundClearance(pitch: number, roll: number): number {
  const uprightFactor = Math.abs(Math.cos(pitch) * Math.cos(roll));
  return 0.23 + uprightFactor * 0.69;
}

/**
 * Applies a sudden secondary impulse (e.g. ground bounce, wall slap, or second car hit)
 * that whips all joints realistically via inertia.
 */
export function applyRagdollImpulse(
  state: RagdollState,
  dvx: number,
  dvy: number,
  dvz: number,
): void {
  const mag = Math.hypot(dvx, dvy, dvz);
  if (mag < 0.05) return;
  state.settled = false;
  state.active = true;
  state.vx += dvx;
  state.vy += dvy;
  state.vz += dvz;

  const k = clamp(mag * 0.65, 0.5, 9.0);
  const j = state.joints;
  j.headPitchVel += (dvz * 0.4 - dvy * 0.3) * 0.6;
  j.headRollVel += dvx * 0.35;
  j.torsoPitchVel += dvy * 0.22;
  j.torsoRollVel += dvx * 0.2;
  j.leftArmPitchVel -= k * 0.9;
  j.rightArmPitchVel -= k * 0.75;
  j.leftArmRollVel -= k * 0.55;
  j.rightArmRollVel += k * 0.55;
  j.leftLegPitchVel += k * 0.65;
  j.rightLegPitchVel -= k * 0.65;

  state.angVx += clamp((dvz * 0.16 - dvy * 0.12), -6, 6);
  state.angVz += clamp(-dvx * 0.14, -5, 5);
}

function stepJointPair(
  angle: number,
  vel: number,
  target: number,
  stiffness: number,
  damping: number,
  minAng: number,
  maxAng: number,
  dt: number,
): [number, number] {
  const acc = (target - angle) * stiffness - vel * damping;
  let nextVel = vel + acc * dt;
  let nextAngle = angle + nextVel * dt;
  if (nextAngle < minAng) {
    nextAngle = minAng;
    nextVel = nextVel < 0 ? -nextVel * 0.32 : nextVel;
  } else if (nextAngle > maxAng) {
    nextAngle = maxAng;
    nextVel = nextVel > 0 ? -nextVel * 0.32 : nextVel;
  }
  return [nextAngle, nextVel];
}

/**
 * Advances articulated ragdoll physics one clamped simulation step.
 */
export function stepRagdoll(state: RagdollState, rawDt: number): RagdollStepResult {
  if (!state.active || state.settled) {
    return { bouncedGround: false, bounceSpeed: 0 };
  }

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const prevVx = state.vx;
  const prevVy = state.vy;
  const prevVz = state.vz;

  // Gravity & light air drag
  state.vy -= 22.0 * dt;
  const airDrag = Math.exp(-0.28 * dt);
  state.vx *= airDrag;
  state.vz *= airDrag;

  // Integrate COM
  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  // Integrate whole-body tumbling spin
  state.pitch += state.angVx * dt;
  state.yaw += state.angVy * dt;
  state.roll += state.angVz * dt;

  const groundY = computeRagdollGroundClearance(state.pitch, state.roll);
  let bouncedGround = false;
  let bounceSpeed = 0;

  const isOnGround = state.y <= groundY + 0.03 && Math.abs(state.vy) <= 2.4;

  if (state.y <= groundY) {
    state.y = groundY;
    if (state.vy < -2.3) {
      bouncedGround = true;
      bounceSpeed = -state.vy;
      state.bounces += 1;
      state.vy = -state.vy * 0.34;
      state.vx *= 0.68;
      state.vz *= 0.68;
      state.angVx *= 0.56;
      state.angVy *= 0.6;
      state.angVz *= 0.56;

      // Ground slap sends a sharp ripple into limbs
      const whip = clamp(bounceSpeed * 0.85, 2.0, 9.5);
      const j = state.joints;
      j.headPitchVel += whip * (state.restPitchSign > 0 ? -0.9 : 0.9);
      j.leftArmPitchVel -= whip * 0.8;
      j.rightArmPitchVel -= whip * 0.7;
      j.leftLegPitchVel += whip * 0.55;
      j.rightLegPitchVel -= whip * 0.55;
      j.torsoPitchVel += whip * 0.45 * state.restPitchSign;
    } else {
      state.vy = 0;
      const groundFriction = Math.exp(-6.2 * dt);
      state.vx *= groundFriction;
      state.vz *= groundFriction;
      state.angVx *= Math.exp(-7.5 * dt);
      state.angVy *= Math.exp(-7.0 * dt);
      state.angVz *= Math.exp(-7.5 * dt);

      // Gently settle body flat onto nearest horizontal face (face-down or on-back)
      const nearestHalfTurns = Math.round(state.pitch / Math.PI);
      const targetPitch =
        nearestHalfTurns === 0
          ? state.restPitchSign * (Math.PI / 2)
          : Math.sign(nearestHalfTurns) * (Math.PI / 2) +
            Math.floor((Math.abs(nearestHalfTurns) - 1) / 2) * Math.sign(nearestHalfTurns) * Math.PI;
      // Keep simple nearest ±PI/2 offset modulo 2*PI so body never spins wildly on ground
      const normPitch = ((state.pitch + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      const desiredPitch = normPitch >= 0 ? Math.PI / 2 : -Math.PI / 2;
      state.pitch = damp(normPitch, desiredPitch, 9.0, dt);
      state.roll = damp(state.roll, state.restRoll, 8.0, dt);
    }
  } else {
    state.airTime += dt;
  }

  // Compute limb inertia coupling from linear acceleration + centrifugal spin
  const accX = (state.vx - prevVx) / Math.max(0.001, dt);
  const accY = (state.vy - prevVy) / Math.max(0.001, dt);
  const accZ = (state.vz - prevVz) / Math.max(0.001, dt);
  const j = state.joints;

  if (!isOnGround) {
    // Limbs flail freely in mid-air from spin & gravity
    const cent = clamp(Math.abs(state.angVx) * 0.45, 0, 5.5);
    j.leftArmRollVel -= cent * dt;
    j.rightArmRollVel += cent * dt;
    j.leftArmPitchVel += clamp(-accY * 0.08, -12, 12) * dt;
    j.rightArmPitchVel += clamp(-accY * 0.08, -12, 12) * dt;
    j.headPitchVel += clamp((accZ * 0.04 + state.angVx * 1.1), -12, 12) * dt;
    j.torsoRollVel += clamp(accX * 0.03, -8, 8) * dt;
  }

  // Joint springs: very loose in mid-air (floppy ragdoll), soft relaxed sprawl on ground
  const stiff = isOnGround ? 14.0 : 1.8;
  const dampK = isOnGround ? 6.4 : 2.1;

  [j.headPitch, j.headPitchVel] = stepJointPair(
    j.headPitch, j.headPitchVel, isOnGround ? -0.18 * state.restPitchSign : 0, stiff * 0.9, dampK, -0.95, 0.95, dt,
  );
  [j.headRoll, j.headRollVel] = stepJointPair(
    j.headRoll, j.headRollVel, isOnGround ? state.restHeadRoll : 0, stiff * 0.85, dampK, -0.95, 0.95, dt,
  );

  [j.torsoPitch, j.torsoPitchVel] = stepJointPair(
    j.torsoPitch, j.torsoPitchVel, isOnGround ? 0.08 * state.restPitchSign : 0, stiff, dampK * 1.15, -0.7, 0.78, dt,
  );
  [j.torsoRoll, j.torsoRollVel] = stepJointPair(
    j.torsoRoll, j.torsoRollVel, isOnGround ? state.restRoll * 0.6 : 0, stiff, dampK * 1.15, -0.58, 0.58, dt,
  );

  [j.leftArmPitch, j.leftArmPitchVel] = stepJointPair(
    j.leftArmPitch, j.leftArmPitchVel, isOnGround ? state.restArmPitchL : -1.2, stiff * 0.75, dampK * 0.85, -2.85, 1.25, dt,
  );
  [j.leftArmRoll, j.leftArmRollVel] = stepJointPair(
    j.leftArmRoll, j.leftArmRollVel, isOnGround ? state.restArmSpreadL : -0.9, stiff * 0.75, dampK * 0.85, -2.35, 0.35, dt,
  );

  [j.rightArmPitch, j.rightArmPitchVel] = stepJointPair(
    j.rightArmPitch, j.rightArmPitchVel, isOnGround ? state.restArmPitchR : -1.2, stiff * 0.75, dampK * 0.85, -2.85, 1.25, dt,
  );
  [j.rightArmRoll, j.rightArmRollVel] = stepJointPair(
    j.rightArmRoll, j.rightArmRollVel, isOnGround ? state.restArmSpreadR : 0.9, stiff * 0.75, dampK * 0.85, -0.35, 2.35, dt,
  );

  [j.leftLegPitch, j.leftLegPitchVel] = stepJointPair(
    j.leftLegPitch, j.leftLegPitchVel, isOnGround ? state.restLegPitchL : 0.2, stiff * 0.85, dampK * 0.95, -1.75, 1.35, dt,
  );
  [j.leftLegRoll, j.leftLegRollVel] = stepJointPair(
    j.leftLegRoll, j.leftLegRollVel, isOnGround ? state.restLegSpreadL : -0.25, stiff * 0.85, dampK * 0.95, -1.05, 0.25, dt,
  );

  [j.rightLegPitch, j.rightLegPitchVel] = stepJointPair(
    j.rightLegPitch, j.rightLegPitchVel, isOnGround ? state.restLegPitchR : -0.2, stiff * 0.85, dampK * 0.95, -1.75, 1.35, dt,
  );
  [j.rightLegRoll, j.rightLegRollVel] = stepJointPair(
    j.rightLegRoll, j.rightLegRollVel, isOnGround ? state.restLegSpreadR : 0.25, stiff * 0.85, dampK * 0.95, -0.25, 1.05, dt,
  );

  // Check resting threshold
  const linSpd = Math.hypot(state.vx, state.vz);
  const angSpd = Math.hypot(state.angVx, state.angVy, state.angVz);
  const limbSpd =
    Math.abs(j.leftArmPitchVel) +
    Math.abs(j.rightArmPitchVel) +
    Math.abs(j.leftLegPitchVel) +
    Math.abs(j.rightLegPitchVel);

  if (isOnGround && linSpd < 0.22 && angSpd < 0.35 && limbSpd < 0.6) {
    state.vx = 0;
    state.vz = 0;
    state.angVx = 0;
    state.angVy = 0;
    state.angVz = 0;
    state.settled = true;
  }

  return { bouncedGround, bounceSpeed };
}
