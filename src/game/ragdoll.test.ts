import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRagdollImpulse,
  computeRagdollGroundClearance,
  createRagdollFromHit,
  stepRagdoll,
} from './ragdoll';

test('createRagdollFromHit spawns at hip COM height with energetic limb velocities', () => {
  const rd = createRagdollFromHit({
    x: 10,
    z: 20,
    yaw: 0,
    vx: 12,
    vy: 6.5,
    vz: 8,
    impactSpeed: 18,
    fromCar: true,
    seed: 42,
  });
  assert.equal(rd.active, true);
  assert.equal(rd.settled, false);
  assert.ok(Math.abs(rd.y - 0.92) < 1e-6);
  assert.ok(Math.abs(rd.angVx) > 5);
  assert.ok(Math.abs(rd.joints.leftArmPitchVel) > 5);
  assert.ok(Math.abs(rd.joints.rightArmPitchVel) > 5);
  assert.ok(Math.abs(rd.joints.headPitchVel) > 5);
});

test('stepRagdoll launches, tumbles, bounces off ground, and settles into a flat sprawled pose', () => {
  const rd = createRagdollFromHit({
    x: 0,
    z: 0,
    yaw: 0.4,
    vx: 14,
    vy: 7.0,
    vz: 0,
    impactSpeed: 15,
    fromCar: true,
    seed: 7,
  });

  let maxY = rd.y;
  let bounced = false;
  for (let i = 0; i < 240; i++) {
    const res = stepRagdoll(rd, 0.02);
    if (rd.y > maxY) maxY = rd.y;
    if (res.bouncedGround) bounced = true;
  }

  assert.ok(maxY > 1.5, 'ragdoll should fly upward after high-speed car impact');
  assert.equal(bounced, true, 'ragdoll should bounce at least once on asphalt');
  assert.ok(rd.x > 4, 'ragdoll should travel horizontally along hit vector');
  assert.ok(Math.abs(Math.abs(rd.pitch) - Math.PI / 2) < 0.25, 'ragdoll should settle flat on ground');
  assert.ok(rd.y >= 0.22 && rd.y <= 0.4, 'ragdoll COM should rest cleanly on road surface');

  // Arms must be splayed/flung rather than stiffly glued to hips
  const armSpread = Math.abs(rd.joints.leftArmRoll) + Math.abs(rd.joints.rightArmRoll);
  assert.ok(armSpread > 1.0, 'settled ragdoll arms should sprawl outward naturally');
});

test('computeRagdollGroundClearance transitions smoothly from upright to flat', () => {
  assert.ok(Math.abs(computeRagdollGroundClearance(0, 0) - 0.92) < 1e-6);
  assert.ok(Math.abs(computeRagdollGroundClearance(Math.PI / 2, 0) - 0.23) < 1e-6);
  assert.ok(Math.abs(computeRagdollGroundClearance(0, Math.PI / 2) - 0.23) < 1e-6);
});

test('applyRagdollImpulse wakes a settled ragdoll and whips limbs again', () => {
  const rd = createRagdollFromHit({
    x: 0,
    z: 0,
    yaw: 0,
    vx: 4,
    vy: 2,
    vz: 0,
    impactSpeed: 6,
    fromCar: false,
    seed: 12,
  });
  rd.settled = true;
  rd.vx = 0;
  rd.vy = 0;
  rd.vz = 0;

  applyRagdollImpulse(rd, 9, 4, -5);
  assert.equal(rd.settled, false);
  assert.ok(rd.vx > 8);
  assert.ok(rd.vy > 3);
  assert.ok(Math.abs(rd.joints.leftArmPitchVel) > 1);
});

test('joint angles stay strictly within anatomical limits even under extreme hits', () => {
  const rd = createRagdollFromHit({
    x: 0,
    z: 0,
    yaw: 0,
    vx: 45,
    vy: 14,
    vz: 45,
    impactSpeed: 40,
    fromCar: true,
    seed: 99,
  });

  for (let i = 0; i < 120; i++) {
    stepRagdoll(rd, 0.025);
    assert.ok(rd.joints.headPitch >= -0.951 && rd.joints.headPitch <= 0.951);
    assert.ok(rd.joints.leftArmPitch >= -2.851 && rd.joints.leftArmPitch <= 1.251);
    assert.ok(rd.joints.rightArmPitch >= -2.851 && rd.joints.rightArmPitch <= 1.251);
    assert.ok(rd.joints.leftLegPitch >= -1.751 && rd.joints.leftLegPitch <= 1.351);
    assert.ok(rd.joints.rightLegPitch >= -1.751 && rd.joints.rightLegPitch <= 1.351);
  }
});
