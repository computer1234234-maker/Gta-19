export interface LocomotionPose {
  bodyBobY: number;
  waistYaw: number;
  waistRoll: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  leftLegPitch: number;
  leftKneePitch: number;
  rightLegPitch: number;
  rightKneePitch: number;
  leftArmPitch: number;
  leftArmRoll: number;
  leftElbowPitch: number;
  rightArmPitch: number;
  rightArmRoll: number;
  rightElbowPitch: number;
}

export interface LocomotionInput {
  /** Gait cycle angle in radians (advances continuously while moving). */
  phase: number;
  /** Ambient elapsed time in seconds for idle breathing & subtle weight shift. */
  timeSec: number;
  /** Normalized horizontal movement intensity: 0 = idle, 1 = full move speed. */
  moveWeight: number;
  /** Blend factor from walk (0) to sprint/run (1). */
  sprintWeight: number;
  /** Blend factor for airborne jump/fall pose: 0 = grounded, 1 = airborne. */
  airWeight: number;
  /** Current vertical velocity (m/s), used to differentiate rising vs falling jump pose. */
  verticalVel: number;
  /** Optional subtle steering/strafe input (-1..1) for head look-ahead. */
  turnInput?: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(v: number): number {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}

/**
 * Pure biomechanics helper returning full-body idle pose.
 */
export function computeIdlePose(timeSec: number): LocomotionPose {
  const breath = Math.sin(timeSec * 2.15);
  const sway = Math.sin(timeSec * 0.92);
  const look = Math.sin(timeSec * 0.58 + 0.4);

  return {
    bodyBobY: breath * 0.008,
    waistYaw: sway * 0.025,
    waistRoll: sway * 0.018,
    torsoPitch: 0.025 + breath * 0.016,
    torsoYaw: -sway * 0.03,
    torsoRoll: -sway * 0.014,
    headPitch: -breath * 0.012,
    headYaw: look * 0.09,
    leftLegPitch: -0.02,
    leftKneePitch: 0.05 + Math.max(0, sway) * 0.025,
    rightLegPitch: 0.02,
    rightKneePitch: 0.05 + Math.max(0, -sway) * 0.025,
    leftArmPitch: 0.04 + breath * 0.015,
    leftArmRoll: -0.075 - breath * 0.01,
    leftElbowPitch: -0.18 - breath * 0.02,
    rightArmPitch: -0.03 + breath * 0.015,
    rightArmRoll: 0.075 + breath * 0.01,
    rightElbowPitch: -0.2 - breath * 0.02,
  };
}

/**
 * Pure biomechanics helper for grounded walking & sprinting cycles.
 * Sign conventions match Three.js character rig facing +Z:
 *  - thigh/arm pitch < 0 swings FORWARD (+Z)
 *  - knee pitch >= 0 bends calf BACKWARD (-Z)
 *  - elbow pitch <= 0 bends forearm FORWARD (+Z)
 *  - torsoPitch > 0 leans chest FORWARD (+Z)
 */
export function computeStridePose(phase: number, sprintWeight: number): LocomotionPose {
  const st = smoothstep(sprintWeight);

  // Left & right cycle offsets (180 degrees out of phase)
  const sL = Math.sin(phase);
  const cL = Math.cos(phase);
  const sR = -sL;
  const cR = -cL;

  // Thigh forward/back swing amplitude (walk vs sprint)
  const legAmp = lerp(0.54, 0.96, st);
  const leftLegPitch = -sL * legAmp - lerp(0.02, 0.09, st);
  const rightLegPitch = -sR * legAmp - lerp(0.02, 0.09, st);

  // Asymmetric knee flexion: peak lift during forward swing recovery (cos > 0),
  // subtle shock absorption right after front contact (sin > 0.65).
  const kneeRecoveryL = Math.pow(Math.max(0, cL), 0.85);
  const kneeRecoveryR = Math.pow(Math.max(0, cR), 0.85);
  const kneeContactL = Math.pow(Math.max(0, sL - 0.35) / 0.65, 1.6);
  const kneeContactR = Math.pow(Math.max(0, sR - 0.35) / 0.65, 1.6);

  const kneeSwingAmp = lerp(0.66, 1.32, st);
  const kneeContactAmp = lerp(0.16, 0.28, st);
  const kneeBase = lerp(0.04, 0.14, st);

  const leftKneePitch = Math.max(
    0,
    kneeBase + kneeRecoveryL * kneeSwingAmp + kneeContactL * kneeContactAmp,
  );
  const rightKneePitch = Math.max(
    0,
    kneeBase + kneeRecoveryR * kneeSwingAmp + kneeContactR * kneeContactAmp,
  );

  // Counter-swinging arms (opposite phase to legs)
  const armAmp = lerp(0.46, 0.92, st);
  const armBias = lerp(0.03, -0.08, st);
  const leftArmPitch = sL * armAmp + armBias;
  const rightArmPitch = sR * armAmp + armBias;

  // Athletic elbow bend: relaxed swing in walk, tight ~80-95 deg pump in sprint
  const elbowBase = lerp(-0.26, -1.24, st);
  const elbowPump = lerp(-0.42, -0.44, st);
  const leftElbowPitch = Math.min(0, elbowBase + Math.max(0, -sL) * elbowPump);
  const rightElbowPitch = Math.min(0, elbowBase + Math.max(0, -sR) * elbowPump);

  // Slight outward shoulder clearance so hands never clip baggy jeans/jacket
  const armOut = lerp(0.085, 0.135, st);
  const leftArmRoll = -armOut - Math.abs(cL) * lerp(0.015, 0.03, st);
  const rightArmRoll = armOut + Math.abs(cR) * lerp(0.015, 0.03, st);

  // Pelvis double-frequency vertical bounce (highest during passing/flight, lowest on landing)
  const bobAmp = lerp(0.036, 0.082, st);
  const bobBias = lerp(-0.008, -0.018, st);
  const bodyBobY = bobBias + Math.cos(phase * 2 - lerp(0.18, 0.42, st)) * bobAmp;

  // Counter-rotating hip & chest twist + subtle lateral hip drop
  const waistYaw = sL * lerp(0.085, 0.155, st);
  const torsoYaw = -sL * lerp(0.11, 0.21, st);
  const waistRoll = cL * lerp(0.025, 0.042, st);
  const torsoRoll = -cL * lerp(0.028, 0.052, st);

  // Forward athletic torso lean + stabilized head counter-pitch
  const torsoPitch = lerp(0.055, 0.24, st) + Math.cos(phase * 2) * lerp(0.012, 0.032, st);
  const headPitch = -lerp(0.035, 0.18, st) + Math.sin(phase * 2) * lerp(0.01, 0.025, st);

  return {
    bodyBobY,
    waistYaw,
    waistRoll,
    torsoPitch,
    torsoYaw,
    torsoRoll,
    headPitch,
    headYaw: 0,
    leftLegPitch,
    leftKneePitch,
    rightLegPitch,
    rightKneePitch,
    leftArmPitch,
    leftArmRoll,
    leftElbowPitch,
    rightArmPitch,
    rightArmRoll,
    rightElbowPitch,
  };
}

/**
 * Dynamic mid-air pose separating upward takeoff from downward landing preparation.
 */
export function computeAirPose(verticalVel: number): LocomotionPose {
  const rising = smoothstep((verticalVel + 2) / 9);
  const fall = 1 - rising;

  return {
    bodyBobY: 0,
    waistYaw: 0.06,
    waistRoll: 0,
    torsoPitch: lerp(0.08, 0.18, rising),
    torsoYaw: -0.06,
    torsoRoll: 0,
    headPitch: -0.08,
    headYaw: 0,
    leftLegPitch: lerp(-0.32, -0.78, rising),
    leftKneePitch: lerp(0.42, 1.05, rising),
    rightLegPitch: lerp(0.18, 0.42, rising),
    rightKneePitch: lerp(0.26, 0.62, rising),
    leftArmPitch: lerp(-0.85, -0.45, rising),
    leftArmRoll: -lerp(0.32, 0.46, fall),
    leftElbowPitch: lerp(-0.75, -0.48, fall),
    rightArmPitch: lerp(-0.62, 0.35, rising),
    rightArmRoll: lerp(0.32, 0.46, fall),
    rightElbowPitch: lerp(-0.82, -0.52, fall),
  };
}

function blendPoses(a: LocomotionPose, b: LocomotionPose, t: number): LocomotionPose {
  const k = clamp01(t);
  return {
    bodyBobY: lerp(a.bodyBobY, b.bodyBobY, k),
    waistYaw: lerp(a.waistYaw, b.waistYaw, k),
    waistRoll: lerp(a.waistRoll, b.waistRoll, k),
    torsoPitch: lerp(a.torsoPitch, b.torsoPitch, k),
    torsoYaw: lerp(a.torsoYaw, b.torsoYaw, k),
    torsoRoll: lerp(a.torsoRoll, b.torsoRoll, k),
    headPitch: lerp(a.headPitch, b.headPitch, k),
    headYaw: lerp(a.headYaw, b.headYaw, k),
    leftLegPitch: lerp(a.leftLegPitch, b.leftLegPitch, k),
    leftKneePitch: lerp(a.leftKneePitch, b.leftKneePitch, k),
    rightLegPitch: lerp(a.rightLegPitch, b.rightLegPitch, k),
    rightKneePitch: lerp(a.rightKneePitch, b.rightKneePitch, k),
    leftArmPitch: lerp(a.leftArmPitch, b.leftArmPitch, k),
    leftArmRoll: lerp(a.leftArmRoll, b.leftArmRoll, k),
    leftElbowPitch: lerp(a.leftElbowPitch, b.leftElbowPitch, k),
    rightArmPitch: lerp(a.rightArmPitch, b.rightArmPitch, k),
    rightArmRoll: lerp(a.rightArmRoll, b.rightArmRoll, k),
    rightElbowPitch: lerp(a.rightElbowPitch, b.rightElbowPitch, k),
  };
}

/**
 * Computes final blended full-body locomotion pose from idle, walk, sprint, and airborne states.
 */
export function computeLocomotionPose(input: LocomotionInput): LocomotionPose {
  const idle = computeIdlePose(input.timeSec);
  const stride = computeStridePose(input.phase, input.sprintWeight);
  const grounded = blendPoses(idle, stride, smoothstep(input.moveWeight));

  const out =
    input.airWeight > 0.001
      ? blendPoses(grounded, computeAirPose(input.verticalVel), smoothstep(input.airWeight))
      : grounded;

  if (input.turnInput) {
    out.headYaw += -Math.max(-1, Math.min(1, input.turnInput)) * 0.22 * clamp01(input.moveWeight);
    out.torsoRoll += Math.max(-1, Math.min(1, input.turnInput)) * 0.06 * clamp01(input.moveWeight);
  }

  return out;
}
