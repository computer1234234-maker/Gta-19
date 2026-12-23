import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeIdlePose,
  computeLocomotionPose,
  computeStridePose,
} from './animation';

test('idle pose produces subtle breathing bob and relaxed bent elbows', () => {
  const p0 = computeIdlePose(0);
  const p1 = computeIdlePose(Math.PI / (2 * 2.15));
  assert.ok(p1.bodyBobY > p0.bodyBobY, 'chest/body rises on inhale');
  assert.ok(p0.leftElbowPitch < -0.1 && p0.rightElbowPitch < -0.1, 'elbows relax forward slightly');
  assert.ok(p0.leftKneePitch >= 0 && p0.rightKneePitch >= 0, 'knees never hyperextend backward');
});

test('walk stride swings opposite legs/arms and bends knees only backward', () => {
  for (let i = 0; i < 16; i++) {
    const phase = (i / 16) * Math.PI * 2;
    const pose = computeStridePose(phase, 0);
    assert.ok(pose.leftKneePitch >= 0, `left knee >= 0 at phase ${phase}`);
    assert.ok(pose.rightKneePitch >= 0, `right knee >= 0 at phase ${phase}`);
    assert.ok(pose.leftElbowPitch <= 0, `left elbow <= 0 at phase ${phase}`);
    assert.ok(pose.rightElbowPitch <= 0, `right elbow <= 0 at phase ${phase}`);
  }

  // At phase = pi/2: left thigh swings forward (-), right thigh swings back (+),
  // left arm swings back (+), right arm swings forward (-).
  const mid = computeStridePose(Math.PI / 2, 0);
  assert.ok(mid.leftLegPitch < 0, 'left leg forward at pi/2');
  assert.ok(mid.rightLegPitch > 0, 'right leg backward at pi/2');
  assert.ok(mid.leftArmPitch > 0, 'left arm counters backward');
  assert.ok(mid.rightArmPitch < 0, 'right arm counters forward');
});

test('sprint increases forward torso lean, knee drive, bounce, and elbow pump vs walk', () => {
  const walkPeak = computeStridePose(0, 0);
  const sprintPeak = computeStridePose(0, 1);

  assert.ok(sprintPeak.torsoPitch > walkPeak.torsoPitch + 0.12, 'sprint leans noticeably forward');
  assert.ok(sprintPeak.headPitch < walkPeak.headPitch, 'head counter-pitches to stay looking ahead');
  assert.ok(sprintPeak.leftKneePitch > walkPeak.leftKneePitch + 0.35, 'sprint has higher knee drive');
  assert.ok(sprintPeak.leftElbowPitch < walkPeak.leftElbowPitch - 0.5, 'sprint keeps elbows cocked tighter');
  assert.ok(sprintPeak.bodyBobY > walkPeak.bodyBobY, 'sprint has stronger passing/flight bounce');
});

test('computeLocomotionPose smoothly blends idle, sprint, and airborne states', () => {
  const grounded = computeLocomotionPose({
    phase: Math.PI / 2,
    timeSec: 1,
    moveWeight: 1,
    sprintWeight: 1,
    airWeight: 0,
    verticalVel: 0,
  });
  const airborne = computeLocomotionPose({
    phase: Math.PI / 2,
    timeSec: 1,
    moveWeight: 1,
    sprintWeight: 1,
    airWeight: 1,
    verticalVel: 6,
  });

  assert.ok(grounded.torsoPitch > 0.18, 'grounded sprint leans forward');
  assert.ok(Math.abs(airborne.leftArmRoll) > Math.abs(grounded.leftArmRoll), 'air pose widens arms for balance');
  assert.ok(airborne.leftKneePitch > 0.8, 'rising jump tucks front knee');
});
