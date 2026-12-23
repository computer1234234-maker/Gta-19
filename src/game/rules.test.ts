import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamageWithArmor,
  chooseIntersectionTurn,
  classifyImpactZone,
  computeCompassBearing,
  computeDamagedHandling,
  computeGearFromSpeed,
  computeJoystickVector,
  computePoliceBurstConfig,
  computePoliceStrafeSign,
  computeTrafficCruiseSpeed,
  computeVehicleImpact,
  computeVehicleMass,
  computeWallDeflection,
  computeWantedStars,
  formatDistanceMeters,
  formatTimer,
  hasLineOfSightToTarget,
  nextCameraMode,
  resolveCircleVsWorld,
  shouldWitnessPanic,
  stepVehicleKinematics,
  wrapAngle,
} from './rules';
import {
  INITIAL_VEHICLES,
  ISLAND_HALF,
  PLAYER_SPAWN,
  REPAIR_BAYS,
  ROAD_CENTERS,
  WORLD_BUILDINGS,
  isOnRoad,
} from './worldData';
import { nextAtmospherePreset } from './atmosphere';

test('wrapAngle normalizes angles into [-PI, PI]', () => {
  assert.ok(Math.abs(wrapAngle(Math.PI * 2)) < 1e-6);
  assert.ok(Math.abs(wrapAngle(Math.PI * 2.5) - Math.PI * 0.5) < 1e-6);
  assert.ok(Math.abs(wrapAngle(-Math.PI * 2.5) + Math.PI * 0.5) < 1e-6);
});

test('player spawns on open road with no building collision', () => {
  assert.equal(isOnRoad(PLAYER_SPAWN.x, PLAYER_SPAWN.z), true);
  const res = resolveCircleVsWorld(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 0.6, WORLD_BUILDINGS);
  assert.equal(res.collided, false);
});

test('enlarged city grid keeps repair bays, vehicles, and lighthouse clear and within bounds', () => {
  assert.ok(ISLAND_HALF >= 290);
  assert.equal(ROAD_CENTERS.length, 9);
  for (const bay of REPAIR_BAYS) {
    const res = resolveCircleVsWorld(bay.x, bay.z, 1.5, WORLD_BUILDINGS);
    assert.equal(res.collided, false, `repair bay ${bay.id} overlaps building`);
  }
  for (const v of INITIAL_VEHICLES) {
    const res = resolveCircleVsWorld(v.x, v.z, 1.1, WORLD_BUILDINGS);
    assert.equal(res.collided, false, `vehicle ${v.kind} at (${v.x},${v.z}) overlaps building`);
  }
  const lh = WORLD_BUILDINGS.find((b) => b.id === 's-lighthouse');
  assert.ok(lh && lh.minX > 240 && lh.minZ > 240);
});

test('resolveCircleVsWorld pushes entity out of building AABB and clamps to island', () => {
  const box = [
    {
      id: 'test-box',
      minX: -5,
      maxX: 5,
      minZ: -5,
      maxZ: 5,
      height: 10,
      kind: 'building' as const,
      style: 'concrete' as const,
      color: 0xffffff,
    },
  ];
  const inside = resolveCircleVsWorld(4.2, 0, 1.0, box, 50);
  assert.equal(inside.collided, true);
  assert.ok(inside.x >= 5.99);

  const outside = resolveCircleVsWorld(60, 0, 1.0, box, 50);
  assert.equal(outside.collided, true);
  assert.equal(outside.x, 49);
});

test('stepVehicleKinematics accelerates forward and steers with speed', () => {
  const out = stepVehicleKinematics({
    speed: 0,
    rotY: 0,
    throttle: 1,
    steer: 1,
    handbrake: false,
    boost: false,
    maxSpeed: 28,
    accel: 20,
    turnRate: 2.5,
    dt: 0.05,
  });
  assert.ok(out.speed > 0.9);
  assert.ok(out.dz > 0);
  assert.ok(out.rotY > 0);

  const brake = stepVehicleKinematics({
    speed: 15,
    rotY: 0,
    throttle: 0,
    steer: 1,
    handbrake: true,
    boost: false,
    maxSpeed: 28,
    accel: 20,
    turnRate: 2.5,
    dt: 0.05,
  });
  assert.ok(brake.speed < 15);
  assert.equal(brake.drifting, true);
});

test('computeWantedStars escalates correctly across thresholds', () => {
  assert.equal(computeWantedStars(0), 0);
  assert.equal(computeWantedStars(12), 1);
  assert.equal(computeWantedStars(45), 2);
  assert.equal(computeWantedStars(90), 3);
  assert.equal(computeWantedStars(150), 4);
});

test('applyDamageWithArmor absorbs 70% into armor first and detects defeat', () => {
  const hit1 = applyDamageWithArmor(100, 50, 20);
  assert.equal(hit1.armor, 36);
  assert.equal(hit1.hp, 94);
  assert.equal(hit1.defeated, false);

  const lethal = applyDamageWithArmor(15, 0, 25);
  assert.equal(lethal.hp, 0);
  assert.equal(lethal.defeated, true);
});

test('formatTimer renders MM:SS reliably', () => {
  assert.equal(formatTimer(0), '0:00');
  assert.equal(formatTimer(65), '1:05');
  assert.equal(formatTimer(125.9), '2:05');
});

test('computeGearFromSpeed maps reverse, neutral, and forward gears', () => {
  assert.equal(computeGearFromSpeed(-4, 30), 'R');
  assert.equal(computeGearFromSpeed(0, 30), 'N');
  assert.equal(computeGearFromSpeed(3, 30), '1');
  assert.equal(computeGearFromSpeed(9, 30), '2');
  assert.equal(computeGearFromSpeed(15, 30), '3');
  assert.equal(computeGearFromSpeed(22, 30), '4');
  assert.equal(computeGearFromSpeed(30, 30), '5');
});

test('formatDistanceMeters and computeCompassBearing format navigation cleanly', () => {
  assert.equal(formatDistanceMeters(142.4), '142 м');
  assert.equal(formatDistanceMeters(1250), '1.3 км');
  assert.ok(Math.abs(computeCompassBearing(0, 0, 0, -10)) < 1e-6);
  assert.ok(Math.abs(computeCompassBearing(0, 0, 10, 0) - Math.PI / 2) < 1e-6);
});

test('nextCameraMode and nextAtmospherePreset cycle cleanly', () => {
  assert.equal(nextCameraMode('chase'), 'cinematic');
  assert.equal(nextCameraMode('cinematic'), 'overhead');
  assert.equal(nextCameraMode('overhead'), 'chase');

  assert.equal(nextAtmospherePreset('sunset'), 'dawn');
  assert.equal(nextAtmospherePreset('dawn'), 'night');
  assert.equal(nextAtmospherePreset('night'), 'rain');
  assert.equal(nextAtmospherePreset('rain'), 'sunset');
});

test('computeVehicleImpact transfers heavier momentum and higher damage to lighter cars', () => {
  const truckMass = computeVehicleMass('truck');
  const coupeMass = computeVehicleMass('coupe');
  assert.ok(truckMass > coupeMass * 2);

  // Heavy truck (A) slams stationary coupe (B) along +Z
  const hit = computeVehicleImpact(0, 22, truckMass, 0, 0, coupeMass, 0, 1);
  assert.ok(hit.relNormalSpeed > 20);
  assert.ok(hit.dvBz > Math.abs(hit.dvAz) * 2.5);
  assert.ok(hit.damageB > hit.damageA * 2.5);

  // Separating cars produce zero impact
  const sep = computeVehicleImpact(0, -10, truckMass, 0, 10, coupeMass, 0, 1);
  assert.equal(sep.damageA, 0);
  assert.equal(sep.damageB, 0);
});

test('computeWallDeflection separates head-on slams from glancing wall scrapes', () => {
  // Glancing scrape along wall running along Z (normal +X)
  const scrape = computeWallDeflection(-3, 20, 1, 0);
  assert.ok(scrape.impactNormalSpeed < 4);
  assert.ok(scrape.scrapeSpeed > 18);
  assert.ok(scrape.vz > 15);

  // Head-on slam into wall (normal -Z)
  const headOn = computeWallDeflection(0, 25, 0, -1);
  assert.ok(headOn.impactNormalSpeed > 24);
  assert.ok(headOn.vz < 0);
});

test('classifyImpactZone and computeDamagedHandling match car local orientation and damage tiers', () => {
  assert.equal(classifyImpactZone(0, 0, 1), 'front');
  assert.equal(classifyImpactZone(0, 0, -1), 'rear');
  assert.equal(classifyImpactZone(0, 1, 0), 'right');
  assert.equal(classifyImpactZone(0, -1, 0), 'left');

  const healthy = computeDamagedHandling(0.9, 30, 20);
  assert.equal(healthy.maxSpeed, 30);
  assert.equal(healthy.sputtering, false);

  const smoking = computeDamagedHandling(0.35, 30, 20);
  assert.ok(smoking.maxSpeed < 30 && smoking.maxSpeed > 20);
  assert.ok(smoking.pullSteer > 0);

  const burning = computeDamagedHandling(0.12, 30, 20);
  assert.equal(burning.sputtering, true);
  assert.ok(burning.maxSpeed < smoking.maxSpeed);

  const wrecked = computeDamagedHandling(0, 30, 20);
  assert.equal(wrecked.maxSpeed, 0);
});

test('computeJoystickVector applies deadzone, clamps radius, and maps screen up to forward', () => {
  const idle = computeJoystickVector(0, 0, 50);
  assert.equal(idle.active, false);
  assert.equal(idle.x, 0);
  assert.equal(idle.y, 0);

  // Inside deadzone (5px / 50px = 0.10 < 0.14)
  const tiny = computeJoystickVector(5, 0, 50);
  assert.equal(tiny.active, false);
  assert.equal(tiny.x, 0);
  assert.equal(tiny.y, 0);

  // Straight up past radius -> clamped to -50px dy, y = +1 forward
  const up = computeJoystickVector(0, -80, 50);
  assert.equal(up.active, true);
  assert.ok(Math.abs(up.y - 1) < 1e-6);
  assert.ok(Math.abs(up.x) < 1e-6);
  assert.equal(up.clampedDy, -50);

  // Diagonal beyond radius -> normalized length <= 1
  const diag = computeJoystickVector(60, 60, 50);
  assert.equal(diag.active, true);
  assert.ok(diag.x > 0.65 && diag.x < 0.75);
  assert.ok(diag.y < -0.65 && diag.y > -0.75);
  assert.ok(Math.abs(Math.hypot(diag.clampedDx, diag.clampedDy) - 50) < 1e-4);
});

test('new vehicle archetypes have distinct masses and cruise speeds', () => {
  assert.ok(computeVehicleMass('bus') > computeVehicleMass('truck'));
  assert.ok(computeVehicleMass('limo') > computeVehicleMass('sedan'));
  assert.ok(computeVehicleMass('suv') > computeVehicleMass('muscle'));
  assert.ok(computeTrafficCruiseSpeed('muscle') > computeTrafficCruiseSpeed('bus'));
  assert.ok(computeTrafficCruiseSpeed('ambulance') > computeTrafficCruiseSpeed('van'));
  const kinds = new Set(INITIAL_VEHICLES.map((v) => v.kind));
  for (const required of ['suv', 'muscle', 'limo', 'ambulance', 'bus']) {
    assert.ok(kinds.has(required as never), `missing initial vehicle kind: ${required}`);
  }
});

test('chooseIntersectionTurn keeps traffic turning inside island bounds', () => {
  const straight = chooseIntersectionTurn('z', 0, 1, 60, 296, 0.2);
  assert.equal(straight.axis, 'z');
  assert.equal(straight.dir, 1);

  const turned = chooseIntersectionTurn('z', 0, 1, 60, 296, 0.9);
  assert.equal(turned.axis, 'x');
  assert.equal(turned.roadCoord, 60);

  const forcedTurn = chooseIntersectionTurn('z', 0, 1, 240, 296, 0.1);
  assert.equal(forcedTurn.axis, 'x');
});

test('shouldWitnessPanic triggers for nearby civilians only, not officers', () => {
  assert.equal(shouldWitnessPanic(10, 0, 0, 0, 30, false), true);
  assert.equal(shouldWitnessPanic(40, 0, 0, 0, 30, false), false);
  assert.equal(shouldWitnessPanic(5, 0, 0, 0, 30, true), false);
});

test('hasLineOfSightToTarget detects solid building walls between shooter and player', () => {
  const wall = [
    {
      id: 'wall-1',
      minX: -2,
      maxX: 2,
      minZ: 5,
      maxZ: 10,
      height: 12,
      kind: 'building' as const,
      style: 'concrete' as const,
      color: 0xffffff,
    },
  ];
  assert.equal(hasLineOfSightToTarget(0, 0, 0, 15, wall), false);
  assert.equal(hasLineOfSightToTarget(8, 0, 8, 15, wall), true);
  assert.equal(hasLineOfSightToTarget(0, 0, 0, 4, wall), true);
});

test('computePoliceBurstConfig scales patrol pistol vs SWAT carbine and wanted level', () => {
  const patrol1 = computePoliceBurstConfig(1, false);
  const patrol3 = computePoliceBurstConfig(3, false);
  const swat4 = computePoliceBurstConfig(4, true);

  assert.equal(patrol1.magSize, 12);
  assert.ok(patrol3.burstSize >= patrol1.burstSize);
  assert.equal(swat4.magSize, 24);
  assert.ok(swat4.bulletSpeed > patrol3.bulletSpeed);
  assert.ok(swat4.spread < patrol1.spread);
  assert.ok(swat4.damage > patrol1.damage);
});

test('computePoliceStrafeSign oscillates cleanly between -1 and 1', () => {
  const s1 = computePoliceStrafeSign(1, 0);
  const s2 = computePoliceStrafeSign(1, Math.PI * 1.1);
  assert.ok(s1 === 1 || s1 === -1);
  assert.ok(s2 === 1 || s2 === -1);
  assert.notEqual(s1, s2);
});
