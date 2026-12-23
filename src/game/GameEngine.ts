import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  VEHICLE_ARCHETYPES,
  type VehicleArchetype,
  type VehicleKind,
} from '../shared/catalog';
import {
  INITIAL_PICKUPS,
  INITIAL_VEHICLES,
  ISLAND_HALF,
  PLAYER_SPAWN,
  REPAIR_BAYS,
  ROAD_CENTERS,
  ROAD_HALF_WIDTH,
  WORLD_BUILDINGS,
} from './worldData';
import {
  applyDamageWithArmor,
  CAMERA_MODE_LABELS,
  chooseIntersectionTurn,
  classifyImpactZone,
  computeCompassBearing,
  computeDamagedHandling,
  computeGearFromSpeed,
  computePoliceBurstConfig,
  computePoliceStrafeSign,
  computeTrafficCruiseSpeed,
  computeVehicleImpact,
  computeVehicleMass,
  computeWallDeflection,
  computeWantedStars,
  distXZ,
  formatDistanceMeters,
  hasLineOfSightToTarget,
  nextCameraMode,
  resolveCircleVsWorld,
  shouldWitnessPanic,
  stepVehicleKinematics,
  wrapAngle,
  type CameraMode,
  type ImpactZone,
} from './rules';
import {
  createProceduralTextures,
  nextTexturePack,
  TEXTURE_PACK_LABELS,
  type ProceduralTexturePack,
  type TexturePackId,
} from './textures';
import {
  applyRagdollPose,
  applyVehicleDeformation,
  buildCharacterMesh,
  buildCityEnvironment,
  buildHeroCharacterMesh,
  buildVehicleMesh,
  restoreVehicleVisual,
  type CharacterVisual,
  type CityEnvHandles,
  type VehicleVisual,
} from './models';
import { computeLocomotionPose, type LocomotionPose } from './animation';
import {
  applyRagdollImpulse,
  createRagdollFromHit,
  stepRagdoll,
  type RagdollState,
} from './ragdoll';
import {
  ATMOSPHERE_PRESETS,
  nextAtmospherePreset,
  type AtmospherePresetId,
} from './atmosphere';
import { GameAudio } from './audio';

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';
export type EndOutcome = 'defeat' | null;

export interface HudSnapshot {
  mode: GameMode;
  outcome: EndOutcome;
  hp: number;
  maxHp: number;
  armor: number;
  cash: number;
  bestCash: number;
  wantedStars: number;
  stolenCount: number;
  speedKmh: number;
  vehicleName: string | null;
  vehicleHp: number;
  vehicleMaxHp: number;
  vehicleBurning: boolean;
  gear: string;
  nitro: number;
  interactPrompt: string | null;
  objectiveDistanceText: string | null;
  objectiveBearingRad: number;
  districtName: string;
  waypointLabel: string | null;
  atmosphereId: AtmospherePresetId;
  atmosphereLabel: string;
  cameraMode: CameraMode;
  cameraModeLabel: string;
  radioName: string;
  radioActive: boolean;
  texturePackId: TexturePackId;
  texturePackLabel: string;
  muted: boolean;
  bannerText: string | null;
  bannerTone: 'amber' | 'green' | 'red' | null;
}

interface VehicleEntity {
  id: string;
  archetype: VehicleArchetype;
  visual: VehicleVisual;
  x: number;
  z: number;
  rotY: number;
  speed: number;
  vx: number;
  vz: number;
  angVel: number;
  hp: number;
  radius: number;
  mass: number;
  isTraffic: boolean;
  patrolAxis: 'x' | 'z';
  patrolRoad: number;
  patrolDir: 1 | -1;
  aiRole: 'patrol' | 'chase' | 'flank';
  stolenOnce: boolean;
  hitFlash: number;
  wheelSpin: number;
  hitCooldown: number;
  stunTimer: number;
  chassisPitch: number;
  chassisRoll: number;
  frontSteerAngle: number;
  isBoosting: boolean;
  frontDmg: number;
  rearDmg: number;
  leftDmg: number;
  rightDmg: number;
  frontBumperOff: boolean;
  rearBumperOff: boolean;
  leftMirrorOff: boolean;
  rightMirrorOff: boolean;
  spoilerOff: boolean;
  windshieldState: 0 | 1 | 2;
  headlightBrokenL: boolean;
  headlightBrokenR: boolean;
  damagedWheelIdx: number;
  fireCountdown: number;
  burnWarningShown: boolean;
  wrecked: boolean;
  hopY: number;
  hopVy: number;
  turnCooldown: number;
  baseSpeed: number;
  officerSpawned: boolean;
}

interface DebrisSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  halfH: number;
  life: number;
}

interface PedestrianEntity {
  visual: CharacterVisual;
  x: number;
  z: number;
  rotY: number;
  speed: number;
  walkPhase: number;
  axis: 'x' | 'z';
  sideCoord: number;
  minBound: number;
  maxBound: number;
  dir: 1 | -1;
  hp: number;
  isGuard: boolean;
  koTimer: number;
  telegraphTimer: number;
  attackCooldown: number;
  hitFlash: number;
  y: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinZ: number;
  ragdoll: boolean;
  ragdollState: RagdollState | null;
  ragdollRehitCooldown: number;
  panicTimer: number;
  panicFromX: number;
  panicFromZ: number;
  isPolice: boolean;
  isSwat: boolean;
  weaponKind: 'none' | 'pistol' | 'rifle';
  shootCooldown: number;
  aimTimer: number;
  magAmmo: number;
  reloadTimer: number;
  burstLeft: number;
  burstPauseTimer: number;
  flankSign: 1 | -1;
  muzzleFlashTimer: number;
  recoilKick: number;
  dodgeCooldown: number;
  warningShown: boolean;
  seed: number;
}

interface BulletEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
  isRifle: boolean;
}

interface PickupEntity {
  id: string;
  kind: 'health' | 'armor' | 'cash' | 'repair';
  x: number;
  z: number;
  amount: number;
  mesh: THREE.Group;
  respawnTimer: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  colorHex: number;
}

const STORAGE_KEY = 'sector3_save_v1';
const PARTICLE_COUNT = 128;
const DEBRIS_COUNT = 28;
const RAIN_COUNT = 300;
const SKID_COUNT = 160;

// Module-scope scratch math helpers (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export class GameEngine {
  private container: HTMLDivElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private onHud: (snap: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private audio: GameAudio;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private hudAccum = 0;
  private minimapAccum = 0;

  private mode: GameMode = 'title';
  private outcome: EndOutcome = null;
  private scannerOpen = false;
  private phoneOpen = false;

  // Player state
  private playerVisual!: CharacterVisual;
  private px = PLAYER_SPAWN.x;
  private py = 0;
  private pvy = 0;
  private pz = PLAYER_SPAWN.z;
  private pRotY = PLAYER_SPAWN.rotY;
  private pWalkPhase = 0;
  private pMoveWeight = 0;
  private pSprintWeight = 0;
  private pAirWeight = 0;
  private pHp = 100;
  private pArmor = 35;
  private pGrounded = true;
  private pCoyoteTimer = 0;
  private pJumpBuffer = 0;
  private pPunchTimer = 0;
  private pPunchPhase: 'idle' | 'windup' | 'active' | 'recover' = 'idle';
  private pPunchHitDone = false;
  private pScaleY = 1;
  private pScaleXZ = 1;
  private currentVehicle: VehicleEntity | null = null;

  // Camera & feel
  private camYaw = PLAYER_SPAWN.rotY;
  private camPitch = 0.18;
  private camZoomDist = 4.6;
  private cameraMode: CameraMode = 'chase';
  private camOrbitOffset = 0;
  private camOrbitIdleTimer = 0;
  private draggingOrbit = false;
  private orbitPointerId: number | null = null;
  private orbitMovedPx = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private nitro = 100;
  private wasBoosting = false;
  private lastSteer = 0;
  private lastThrottle = 0;
  private lastDrifting = false;
  private trauma = 0;
  private hitstopTimer = 0;
  private bannerText: string | null = null;
  private bannerTone: 'amber' | 'green' | 'red' | null = null;
  private bannerTimer = 0;

  // Atmosphere state
  private atmosphereId: AtmospherePresetId = 'sunset';
  private curSkyTop = new THREE.Color(ATMOSPHERE_PRESETS.sunset.skyTop);
  private curSkyMid = new THREE.Color(ATMOSPHERE_PRESETS.sunset.skyMid);
  private curSkyHorizon = new THREE.Color(ATMOSPHERE_PRESETS.sunset.skyHorizon);
  private curSunDir = new THREE.Vector3(...ATMOSPHERE_PRESETS.sunset.sunDir).normalize();
  private curFogColor = new THREE.Color(ATMOSPHERE_PRESETS.sunset.fogColor);
  private curSunColor = new THREE.Color(ATMOSPHERE_PRESETS.sunset.sunColor);
  private curHemiSky = new THREE.Color(ATMOSPHERE_PRESETS.sunset.hemiSky);
  private curHemiGround = new THREE.Color(ATMOSPHERE_PRESETS.sunset.hemiGround);
  private curRimColor = new THREE.Color(ATMOSPHERE_PRESETS.sunset.rimColor);
  private curOceanColor = new THREE.Color(ATMOSPHERE_PRESETS.sunset.oceanColor);
  private env!: CityEnvHandles;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  // Economy & progression
  private cash = 500;
  private bestCash = 500;
  private stolenCount = 0;
  private heat = 0;
  private wantedStars = 0;

  // Custom GPS waypoint marker
  private waypoint: { x: number; z: number; label: string } | null = null;
  private waypointGroup!: THREE.Group;
  private beaconLightMesh!: THREE.Mesh;

  // Entities & pools
  private vehicles: VehicleEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private bullets: BulletEntity[] = [];
  private pickups: PickupEntity[] = [];
  private particles: ParticleSlot[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private particleCursor = 0;
  private debris: DebrisSlot[] = [];
  private debrisCursor = 0;
  private rainMesh!: THREE.InstancedMesh;
  private rainDrops: Array<{ x: number; y: number; z: number; spd: number }> = [];
  private skidMesh!: THREE.InstancedMesh;
  private skidCursor = 0;
  private skidAccum = 0;
  private sunLight!: THREE.DirectionalLight;

  // Input state
  private keysHeld = new Set<string>();
  private keysJustPressed = new Set<string>();
  private mousePunchQueued = false;
  private touchMoveRight = 0;
  private touchMoveFwd = 0;
  private touchSteer = 0;
  private touchThrottle = 0;
  private touchSprint = false;
  private touchBoost = false;
  private touchHandbrake = false;
  private resizeObserver: ResizeObserver | null = null;
  private camInitDone = false;
  private resprayColors = [0xd98a2b, 0x3b6e8c, 0x4f7552, 0x9b3e31, 0x6b5f7a, 0xc7c3b8];

  constructor(container: HTMLDivElement, onHud: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHud = onHud;
    this.loadProgress();

    this.audio = new GameAudio();

    // Software WebGL probe
    this.isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.container.appendChild(this.renderer.domElement);

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);

    this.scene = new THREE.Scene();
    const skyColor = 0xa98d7e;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(skyColor, 0.0028);

    // Far plane must exceed sky dome radius (520) so the sunset sky never clips
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.3, 1450);

    // Zero-dependency procedural studio reflections for car clearcoat & glass
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Rich golden-hour sunset lighting rig with balanced front/face fill
    const sunset = ATMOSPHERE_PRESETS.sunset;
    this.hemiLight = new THREE.HemisphereLight(sunset.hemiSky, sunset.hemiGround, sunset.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(sunset.sunColor, sunset.sunIntensity);
    this.sunLight.position.set(...sunset.sunPos);
    this.sunLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 220;
      const d = 72;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(sunset.rimColor, sunset.rimIntensity);
    this.rimLight.position.set(-60, 42, -75);
    this.scene.add(this.rimLight);

    // Build textures & static city
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.env = buildCityEnvironment(this.scene, this.textures);
    this.beaconLightMesh = this.env.beaconLightMesh;

    // Build pooled particle, debris, rain & tire skid mark buffers
    this.initParticlePool();
    this.initDebrisPool();
    this.initRainPool();
    this.initSkidPool();

    // Build GPS waypoint marker
    this.initMarkers();

    // Build dynamic actors
    this.buildPlayer();
    this.spawnVehicles();
    this.spawnPedestrians();
    this.spawnPickups();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindEvents();

    // Auto-start support for ?autostart=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startGame(false, false);
    } else {
      document.body.dataset.state = 'title';
    }

    this.emitHud();
    this.lastTimeMs = performance.now();
    this.tick();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null) {
    this.minimapCanvas = canvas;
    if (canvas) this.drawMinimap();
  }

  public setScannerOpen(open: boolean) {
    this.scannerOpen = open;
    if (open) {
      this.keysHeld.clear();
      this.keysJustPressed.clear();
      this.resetTouchInput();
    }
  }

  public toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public cycleAtmosphere() {
    this.atmosphereId = nextAtmospherePreset(this.atmosphereId);
    const preset = ATMOSPHERE_PRESETS[this.atmosphereId];
    this.showBanner(`ПОГОДА: ${preset.label.toUpperCase()}`, 'amber', 2.0);
    this.emitHud();
  }

  public cycleCameraMode() {
    this.cameraMode = nextCameraMode(this.cameraMode);
    this.showBanner(`КАМЕРА: ${CAMERA_MODE_LABELS[this.cameraMode].toUpperCase()}`, 'amber', 1.8);
    this.emitHud();
  }

  public cycleRadio() {
    const station = this.audio.cycleRadio();
    this.showBanner(`РАДИО: ${station.toUpperCase()}`, 'amber', 2.2);
    this.emitHud();
  }

  public cycleTexturePack() {
    const next = nextTexturePack(this.textures.getPack());
    this.textures.setPack(next);
    this.showBanner(`ТЕКСТУР-ПАК: ${TEXTURE_PACK_LABELS[next].toUpperCase()}`, 'amber', 2.2);
    this.emitHud();
  }

  public startGame(playIntroVoice = true, unlockAudio = true) {
    if (unlockAudio) {
      this.audio.unlock();
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.mousePunchQueued = false;
    this.resetTouchInput();

    if (this.mode === 'gameover') {
      this.resetWorldEntities();
    }

    this.mode = 'playing';
    this.outcome = null;
    document.body.dataset.state = 'playing';
    this.camInitDone = false;

    if (playIntroVoice) {
      this.showBanner('СЕКТОР III · СВОБОДНАЯ ИГРА', 'amber', 2.8);
    }
    this.emitHud();
  }

  public pauseGame() {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    document.body.dataset.state = 'paused';
    this.audio.stopContinuous();
    this.keysHeld.clear();
    this.resetTouchInput();
    this.emitHud();
  }

  public resumeGame() {
    if (this.mode !== 'paused') return;
    this.audio.unlock();
    this.mode = 'playing';
    document.body.dataset.state = 'playing';
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.resetTouchInput();
    this.lastTimeMs = performance.now();
    this.emitHud();
  }

  public restartGame() {
    this.audio.unlock();
    this.resetWorldEntities();
    this.mode = 'playing';
    this.outcome = null;
    document.body.dataset.state = 'playing';
    this.camInitDone = false;
    this.showBanner('НОВАЯ ПОПЫТКА', 'amber', 2.4);
    this.emitHud();
  }

  public returnToTitle() {
    this.resetWorldEntities();
    this.mode = 'title';
    this.outcome = null;
    document.body.dataset.state = 'title';
    this.audio.stopContinuous();
    this.emitHud();
  }

  public setWaypoint(x: number, z: number, label: string) {
    this.waypoint = { x, z, label };
    this.waypointGroup.visible = true;
    this.waypointGroup.position.set(x, 0.1, z);
    this.showBanner(`МЕТКА: ${label.toUpperCase()}`, 'amber', 2.6);
    this.emitHud();
  }

  public clearWaypoint() {
    this.waypoint = null;
    this.waypointGroup.visible = false;
    this.emitHud();
  }

  public setPhoneOpen(open: boolean) {
    this.phoneOpen = open;
    if (open) {
      this.audio.playPhoneClick();
      this.draggingOrbit = false;
      this.orbitPointerId = null;
      this.mousePunchQueued = false;
    }
  }

  public spawnVehicleNearPlayer(kind: VehicleKind) {
    this.audio.unlock();
    this.audio.playPhoneClick();
    const archetype = VEHICLE_ARCHETYPES[kind];
    if (!archetype) return;

    const fwdX = Math.sin(this.pRotY);
    const fwdZ = Math.cos(this.pRotY);
    const sideX = Math.cos(this.pRotY);
    const sideZ = -Math.sin(this.pRotY);
    let sx = this.px + fwdX * 7.0 + sideX * 2.2;
    let sz = this.pz + fwdZ * 7.0 + sideZ * 2.2;
    const col = resolveCircleVsWorld(sx, sz, Math.max(archetype.width, archetype.length) * 0.45, WORLD_BUILDINGS);
    if (col.collided) {
      sx = col.x;
      sz = col.z;
    }
    sx = THREE.MathUtils.clamp(sx, -ISLAND_HALF + 8, ISLAND_HALF - 8);
    sz = THREE.MathUtils.clamp(sz, -ISLAND_HALF + 8, ISLAND_HALF - 8);

    const visual = buildVehicleMesh(archetype, this.textures.contactShadow);
    const spawnRot = wrapAngle(this.pRotY + Math.PI / 2);
    visual.group.position.set(sx, 0, sz);
    visual.group.rotation.y = spawnRot;
    this.scene.add(visual.group);

    this.vehicles.push({
      id: `veh-phone-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      archetype,
      visual,
      x: sx,
      z: sz,
      rotY: spawnRot,
      speed: 0,
      vx: 0,
      vz: 0,
      angVel: 0,
      hp: archetype.maxHp,
      radius: Math.max(archetype.width, archetype.length) * 0.41,
      mass: computeVehicleMass(kind),
      isTraffic: false,
      patrolAxis: 'z',
      patrolRoad: 0,
      patrolDir: 1,
      aiRole: kind === 'police' ? 'chase' : 'patrol',
      stolenOnce: false,
      hitFlash: 0,
      wheelSpin: 0,
      hitCooldown: 0,
      stunTimer: 0,
      chassisPitch: 0,
      chassisRoll: 0,
      frontSteerAngle: 0,
      isBoosting: false,
      frontDmg: 0,
      rearDmg: 0,
      leftDmg: 0,
      rightDmg: 0,
      frontBumperOff: false,
      rearBumperOff: false,
      leftMirrorOff: false,
      rightMirrorOff: false,
      spoilerOff: false,
      windshieldState: 0,
      headlightBrokenL: false,
      headlightBrokenR: false,
      damagedWheelIdx: -1,
      fireCountdown: -1,
      burnWarningShown: false,
      wrecked: false,
      hopY: 0,
      hopVy: 0,
      turnCooldown: 0,
      baseSpeed: computeTrafficCruiseSpeed(kind),
      officerSpawned: false,
    });
    this.emitParticles(sx, 0.8, sz, 14, 0xf2b84b, 4.5, 0.45, 0.9);
    this.showBanner(`ДОСТАВЛЕНО: ${archetype.name.toUpperCase()}`, 'green', 2.2);
    this.emitHud();
  }

  public callMechanicRepair() {
    this.audio.unlock();
    this.audio.playPhoneClick();
    if (this.currentVehicle) {
      const v = this.currentVehicle;
      v.hp = v.archetype.maxHp;
      v.frontDmg = 0;
      v.rearDmg = 0;
      v.leftDmg = 0;
      v.rightDmg = 0;
      v.frontBumperOff = false;
      v.rearBumperOff = false;
      v.leftMirrorOff = false;
      v.rightMirrorOff = false;
      v.spoilerOff = false;
      v.windshieldState = 0;
      v.headlightBrokenL = false;
      v.headlightBrokenR = false;
      v.damagedWheelIdx = -1;
      v.fireCountdown = -1;
      v.burnWarningShown = false;
      v.wrecked = false;
      restoreVehicleVisual(v.visual);
      this.emitParticles(v.x, 1.0, v.z, 16, 0x76c982, 4.5, 0.5, 0.95);
    }
    this.heat = 0;
    this.wantedStars = 0;
    this.audio.playPickup();
    this.showBanner('СЕРВИС: РЕМОНТ И ЧИСТЫЙ РОЗЫСК', 'green', 2.4);
    this.emitHud();
  }

  public triggerPhoneHeal() {
    this.audio.unlock();
    this.audio.playPhoneClick();
    this.pHp = 100;
    this.pArmor = 100;
    this.audio.playPickup();
    this.emitParticles(this.px, this.py + 1.0, this.pz, 14, 0x4d9ad4, 4.0, 0.45, 0.85);
    this.showBanner('ЗДОРОВЬЕ И БРОНЯ: 100%', 'green', 2.2);
    this.emitHud();
  }

  public triggerInteractFromUI() {
    if (this.mode === 'playing') {
      this.audio.unlock();
      this.keysJustPressed.add('KeyE');
    }
  }

  public resetTouchInput() {
    this.touchMoveRight = 0;
    this.touchMoveFwd = 0;
    this.touchSteer = 0;
    this.touchThrottle = 0;
    this.touchSprint = false;
    this.touchBoost = false;
    this.touchHandbrake = false;
  }

  public setTouchMove(moveRight: number, moveFwd: number) {
    this.touchMoveRight = Math.max(-1, Math.min(1, moveRight));
    this.touchMoveFwd = Math.max(-1, Math.min(1, moveFwd));
  }

  public setTouchDrive(steer: number, throttle: number) {
    this.touchSteer = Math.max(-1, Math.min(1, steer));
    this.touchThrottle = Math.max(-1, Math.min(1, throttle));
  }

  public setTouchSprint(held: boolean) {
    this.touchSprint = held;
  }

  public setTouchBoost(held: boolean) {
    this.touchBoost = held;
  }

  public setTouchHandbrake(held: boolean) {
    this.touchHandbrake = held;
  }

  public triggerTouchJump() {
    if (this.mode === 'playing' && !this.currentVehicle) {
      this.audio.unlock();
      this.keysJustPressed.add('Space');
    }
  }

  public triggerTouchPunch() {
    if (this.mode === 'playing' && !this.currentVehicle) {
      this.audio.unlock();
      this.mousePunchQueued = true;
    }
  }

  public triggerTouchHorn() {
    if (this.mode === 'playing' && this.currentVehicle) {
      this.audio.unlock();
      this.keysJustPressed.add('KeyH');
    }
  }

  private loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        bestCash?: number;
        stolenCount?: number;
      };
      if (typeof parsed.bestCash === 'number' && parsed.bestCash > 500) this.bestCash = parsed.bestCash;
      if (typeof parsed.stolenCount === 'number') this.stolenCount = parsed.stolenCount;
    } catch {
      // Ignore storage access errors
    }
  }

  private saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          bestCash: this.bestCash,
          stolenCount: this.stolenCount,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  private initParticlePool() {
    const geo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, PARTICLE_COUNT);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        colorHex: 0xffffff,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _tmpColor.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private emitParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed: number,
    lifeSec: number,
    scale = 1,
  ) {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.6;
      slot.y = y + Math.random() * 0.35;
      slot.z = z + (Math.random() - 0.5) * 0.6;
      const a = Math.random() * Math.PI * 2;
      const r = speed * (0.4 + Math.random() * 0.7);
      slot.vx = Math.cos(a) * r;
      slot.vy = speed * (0.35 + Math.random() * 0.65);
      slot.vz = Math.sin(a) * r;
      slot.life = lifeSec * (0.7 + Math.random() * 0.5);
      slot.maxLife = slot.life;
      slot.scale = scale * (0.7 + Math.random() * 0.5);
      slot.colorHex = colorHex;
    }
  }

  private initDebrisPool() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.55, metalness: 0.5 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.debris.push({
        mesh,
        mat,
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinY: 0,
        spinZ: 0,
        halfH: 0.1,
        life: 0,
      });
    }
  }

  private clearDebris() {
    for (const d of this.debris) {
      d.active = false;
      d.mesh.visible = false;
    }
  }

  private spawnCarDebris(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    sx: number,
    sy: number,
    sz: number,
    vx: number,
    vy: number,
    vz: number,
  ) {
    const d = this.debris[this.debrisCursor];
    this.debrisCursor = (this.debrisCursor + 1) % DEBRIS_COUNT;
    d.active = true;
    d.x = x;
    d.y = y;
    d.z = z;
    d.vx = vx;
    d.vy = vy;
    d.vz = vz;
    d.spinX = (Math.random() - 0.5) * 14;
    d.spinY = (Math.random() - 0.5) * 14;
    d.spinZ = (Math.random() - 0.5) * 14;
    d.halfH = Math.max(0.05, sy * 0.5);
    d.life = 8.5;
    d.mat.color.setHex(colorHex);
    d.mesh.scale.set(sx, sy, sz);
    d.mesh.position.set(x, y, z);
    d.mesh.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
    d.mesh.visible = true;
  }

  private updateDebris(dt: number) {
    for (const d of this.debris) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vy -= 22 * dt;
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      d.y += d.vy * dt;
      d.mesh.rotation.x += d.spinX * dt;
      d.mesh.rotation.y += d.spinY * dt;
      d.mesh.rotation.z += d.spinZ * dt;

      if (d.y <= d.halfH) {
        d.y = d.halfH;
        if (Math.abs(d.vy) > 2.2) {
          d.vy = -d.vy * 0.36;
          d.vx *= 0.62;
          d.vz *= 0.62;
          d.spinX *= 0.55;
          d.spinY *= 0.55;
          d.spinZ *= 0.55;
        } else {
          d.vy = 0;
          d.vx *= Math.exp(-5.5 * dt);
          d.vz *= Math.exp(-5.5 * dt);
          d.spinX *= Math.exp(-6 * dt);
          d.spinY *= Math.exp(-6 * dt);
          d.spinZ *= Math.exp(-6 * dt);
          d.mesh.rotation.x = THREE.MathUtils.damp(d.mesh.rotation.x, 0, 8, dt);
          d.mesh.rotation.z = THREE.MathUtils.damp(d.mesh.rotation.z, 0, 8, dt);
        }
      }
      d.mesh.position.set(d.x, d.y, d.z);
    }
  }

  private initRainPool() {
    const geo = new THREE.BoxGeometry(0.035, 1.35, 0.035);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xcbe2f6,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(geo, mat, RAIN_COUNT);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 68,
        y: Math.random() * 28,
        z: (Math.random() - 0.5) * 68,
        spd: 22 + Math.random() * 10,
      });
    }
    this.scene.add(this.rainMesh);
  }

  private updateRain(dt: number, active: boolean) {
    this.rainMesh.visible = active;
    if (!active) return;

    for (let i = 0; i < RAIN_COUNT; i++) {
      const r = this.rainDrops[i];
      r.y -= r.spd * dt;
      r.x += 2.4 * dt;
      if (r.y < 0.2) {
        r.y = 22 + Math.random() * 8;
        r.x = this.px + (Math.random() - 0.5) * 68;
        r.z = this.pz + (Math.random() - 0.5) * 68;
      } else if (Math.abs(r.x - this.px) > 38) {
        r.x = this.px + (Math.random() - 0.5) * 68;
      } else if (Math.abs(r.z - this.pz) > 38) {
        r.z = this.pz + (Math.random() - 0.5) * 68;
      }
      _dummy.position.set(r.x, r.y, r.z);
      _dummy.rotation.set(0, 0, -0.09);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
  }

  private initSkidPool() {
    const geo = new THREE.PlaneGeometry(0.32, 0.78);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0b0c10,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(geo, mat, SKID_COUNT);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.clearSkidMarks();
    this.scene.add(this.skidMesh);
  }

  private clearSkidMarks() {
    for (let i = 0; i < SKID_COUNT; i++) {
      _dummy.position.set(0, -50, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidCursor = 0;
  }

  private dropSkidMark(x: number, z: number, rotY: number) {
    _dummy.position.set(x, 0.045, z);
    _dummy.rotation.set(0, rotY, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidCursor, _dummy.matrix);
    this.skidCursor = (this.skidCursor + 1) % SKID_COUNT;
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  private updateAtmosphere(dt: number) {
    const preset = ATMOSPHERE_PRESETS[this.atmosphereId];
    const alpha = 1 - Math.exp(-5.0 * dt);

    this.curSkyTop.lerp(_tmpColor.setHex(preset.skyTop), alpha);
    this.curSkyMid.lerp(_tmpColor.setHex(preset.skyMid), alpha);
    this.curSkyHorizon.lerp(_tmpColor.setHex(preset.skyHorizon), alpha);
    _v1.set(preset.sunDir[0], preset.sunDir[1], preset.sunDir[2]).normalize();
    this.curSunDir.lerp(_v1, alpha).normalize();

    this.env.skyController.uniforms.topColor.value.copy(this.curSkyTop);
    this.env.skyController.uniforms.midColor.value.copy(this.curSkyMid);
    this.env.skyController.uniforms.horizonColor.value.copy(this.curSkyHorizon);
    this.env.skyController.uniforms.sunDir.value.copy(this.curSunDir);
    this.env.skyController.uniforms.time.value = this.elapsedSec;

    this.curFogColor.lerp(_tmpColor.setHex(preset.fogColor), alpha);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.curFogColor);
      this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, preset.fogDensity, alpha);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.curFogColor);
    }

    this.curSunColor.lerp(_tmpColor.setHex(preset.sunColor), alpha);
    this.sunLight.color.copy(this.curSunColor);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, preset.sunIntensity, alpha);

    this.curHemiSky.lerp(_tmpColor.setHex(preset.hemiSky), alpha);
    this.curHemiGround.lerp(_tmpColor.setHex(preset.hemiGround), alpha);
    this.hemiLight.color.copy(this.curHemiSky);
    this.hemiLight.groundColor.copy(this.curHemiGround);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, preset.hemiIntensity, alpha);

    this.curRimColor.lerp(_tmpColor.setHex(preset.rimColor), alpha);
    this.rimLight.color.copy(this.curRimColor);
    this.rimLight.intensity = THREE.MathUtils.lerp(this.rimLight.intensity, preset.rimIntensity, alpha);

    this.curOceanColor.lerp(_tmpColor.setHex(preset.oceanColor), alpha);
    this.env.oceanMat.color.copy(this.curOceanColor);

    this.env.lampPoolMat.opacity = THREE.MathUtils.lerp(this.env.lampPoolMat.opacity, preset.lampPoolOpacity, alpha);
    for (const rMat of this.env.roadMats) {
      rMat.roughness = THREE.MathUtils.lerp(rMat.roughness, preset.asphaltRoughness, alpha);
    }
    for (const fMat of this.env.facadeMats) {
      fMat.emissiveIntensity = THREE.MathUtils.lerp(fMat.emissiveIntensity, preset.windowGlowBoost, alpha);
    }
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(this.renderer.toneMappingExposure, preset.exposure, alpha);

    for (const v of this.vehicles) {
      const brokenCount = (v.headlightBrokenL ? 1 : 0) + (v.headlightBrokenR ? 1 : 0);
      const beamScale = v.wrecked ? 0 : brokenCount === 2 ? 0 : brokenCount === 1 ? 0.45 : 1;
      v.visual.headlightConeMat.opacity = THREE.MathUtils.lerp(
        v.visual.headlightConeMat.opacity,
        preset.headlightOpacity * beamScale,
        alpha,
      );
    }
  }

  private initMarkers() {
    // Scanner waypoint marker (distinct cool steel-cyan)
    this.waypointGroup = new THREE.Group();
    const wpRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.75, 4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    wpRing.rotation.x = -Math.PI / 2;
    wpRing.position.y = 0.16;
    const wpBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 32, 6, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    wpBeam.position.y = 16;
    this.waypointGroup.add(wpRing, wpBeam);
    this.waypointGroup.visible = false;
    this.scene.add(this.waypointGroup);
  }

  private applyCharacterLocomotion(visual: CharacterVisual, pose: LocomotionPose) {
    visual.waistPivot.position.y = 0.92 + pose.bodyBobY;
    visual.waistPivot.rotation.set(0, pose.waistYaw, pose.waistRoll);
    visual.torsoPivot.rotation.set(pose.torsoPitch, pose.torsoYaw, pose.torsoRoll);
    visual.headGroup.rotation.set(pose.headPitch, pose.headYaw, 0);

    visual.leftLeg.rotation.set(pose.leftLegPitch, 0, 0);
    visual.rightLeg.rotation.set(pose.rightLegPitch, 0, 0);
    if (visual.leftKnee) visual.leftKnee.rotation.set(pose.leftKneePitch, 0, 0);
    if (visual.rightKnee) visual.rightKnee.rotation.set(pose.rightKneePitch, 0, 0);

    visual.leftArm.rotation.set(pose.leftArmPitch, 0, pose.leftArmRoll);
    visual.rightArm.rotation.set(pose.rightArmPitch, 0, pose.rightArmRoll);
    if (visual.leftElbow) visual.leftElbow.rotation.set(pose.leftElbowPitch, 0, 0);
    if (visual.rightElbow) visual.rightElbow.rotation.set(pose.rightElbowPitch, 0, 0);
  }

  private buildPlayer() {
    this.playerVisual = buildHeroCharacterMesh(this.textures);
    this.playerVisual.group.position.set(this.px, 0, this.pz);
    this.playerVisual.group.rotation.y = this.pRotY;
    this.applyCharacterLocomotion(
      this.playerVisual,
      computeLocomotionPose({
        phase: 0,
        timeSec: 0,
        moveWeight: 0,
        sprintWeight: 0,
        airWeight: 0,
        verticalVel: 0,
      }),
    );
    this.scene.add(this.playerVisual.group);
  }

  private spawnVehicles() {
    for (const v of this.vehicles) {
      this.scene.remove(v.visual.group);
    }
    this.vehicles = [];

    INITIAL_VEHICLES.forEach((spec, idx) => {
      const archetype = VEHICLE_ARCHETYPES[spec.kind];
      const visual = buildVehicleMesh(archetype, this.textures.contactShadow);
      visual.group.position.set(spec.x, 0, spec.z);
      visual.group.rotation.y = spec.rotY;
      this.scene.add(visual.group);

      const entity: VehicleEntity = {
        id: `veh-${idx}-${spec.kind}`,
        archetype,
        visual,
        x: spec.x,
        z: spec.z,
        rotY: spec.rotY,
        speed: spec.isTraffic ? 8.5 : 0,
        vx: 0,
        vz: 0,
        angVel: 0,
        hp: archetype.maxHp,
        radius: Math.max(archetype.width, archetype.length) * 0.41,
        mass: computeVehicleMass(spec.kind),
        isTraffic: Boolean(spec.isTraffic),
        patrolAxis: spec.patrolAxis || 'z',
        patrolRoad: spec.patrolRoad ?? 0,
        patrolDir: spec.patrolDir ?? 1,
        aiRole: spec.kind === 'police' ? (idx % 2 === 0 ? 'chase' : 'flank') : 'patrol',
        stolenOnce: false,
        hitFlash: 0,
        wheelSpin: 0,
        hitCooldown: 0,
        stunTimer: 0,
        chassisPitch: 0,
        chassisRoll: 0,
        frontSteerAngle: 0,
        isBoosting: false,
        frontDmg: 0,
        rearDmg: 0,
        leftDmg: 0,
        rightDmg: 0,
        frontBumperOff: false,
        rearBumperOff: false,
        leftMirrorOff: false,
        rightMirrorOff: false,
        spoilerOff: false,
        windshieldState: 0,
        headlightBrokenL: false,
        headlightBrokenR: false,
        damagedWheelIdx: -1,
        fireCountdown: -1,
        burnWarningShown: false,
        wrecked: false,
        hopY: 0,
        hopVy: 0,
        turnCooldown: idx % 3,
        baseSpeed: computeTrafficCruiseSpeed(spec.kind, ((idx % 5) - 2) * 0.55),
        officerSpawned: false,
      };
      this.vehicles.push(entity);
    });
  }

  private spawnPedestrians() {
    for (const p of this.pedestrians) {
      this.scene.remove(p.visual.group);
    }
    this.pedestrians = [];

    const maleSpecs: Array<{
      variant: number;
      pants: number;
      skin: number;
      outfit: number;
      hair: number;
    }> = [
      { variant: 0, pants: 0x262b33, skin: 0xe8be9c, outfit: 0x3b4d5e, hair: 0x261d17 },
      { variant: 1, pants: 0x332d29, skin: 0xd8a682, outfit: 0x5c3c2e, hair: 0x1c1816 },
      { variant: 2, pants: 0x22262e, skin: 0xf0c8ab, outfit: 0x3d4447, hair: 0x4d3726 },
      { variant: 3, pants: 0x202938, skin: 0xba8460, outfit: 0x2b3e36, hair: 0x151210 },
      { variant: 4, pants: 0x2d2927, skin: 0xe2b18d, outfit: 0x6b3131, hair: 0x35251a },
    ];
    const femaleSpecs: Array<{
      variant: number;
      pants: number;
      skin: number;
      outfit: number;
      hair: number;
      hairStyle: 'long' | 'bob' | 'ponytail' | 'bun';
      skirt: boolean;
      hasHandbag: boolean;
    }> = [
      { variant: 0, pants: 0x2d2a3d, skin: 0xf2cfbc, outfit: 0xb84c66, hair: 0x3d2415, hairStyle: 'long', skirt: true, hasHandbag: true },
      { variant: 1, pants: 0x233349, skin: 0xecd0bc, outfit: 0xe6e0d6, hair: 0xb68a4d, hairStyle: 'bob', skirt: false, hasHandbag: true },
      { variant: 2, pants: 0x1c1f26, skin: 0xe5b99b, outfit: 0x366f80, hair: 0x1a1412, hairStyle: 'ponytail', skirt: false, hasHandbag: false },
      { variant: 3, pants: 0x452635, skin: 0xf5d7c4, outfit: 0x76456c, hair: 0x6e351e, hairStyle: 'bun', skirt: true, hasHandbag: true },
      { variant: 1, pants: 0x262930, skin: 0xc48b66, outfit: 0xc98f3a, hair: 0x181312, hairStyle: 'bob', skirt: true, hasHandbag: true },
      { variant: 0, pants: 0x303b48, skin: 0xebbfa0, outfit: 0x477358, hair: 0x9b6d38, hairStyle: 'long', skirt: false, hasHandbag: true },
    ];

    // Wide sidewalk routes clear of streetlamps (rc ± 8.8) and building fronts (rc ± 13)
    const routes: Array<{
      axis: 'x' | 'z';
      sideCoord: number;
      start: number;
      dir: 1 | -1;
      minBound: number;
      maxBound: number;
    }> = [
      // Close to spawn so player immediately sees diverse men & women walking
      { axis: 'z', sideCoord: -10.2, start: 6, dir: -1, minBound: -52, maxBound: 52 },
      { axis: 'z', sideCoord: 10.2, start: 4, dir: -1, minBound: -52, maxBound: 52 },
      { axis: 'z', sideCoord: -10.2, start: -8, dir: 1, minBound: -52, maxBound: 52 },
      { axis: 'z', sideCoord: 10.2, start: -14, dir: 1, minBound: -52, maxBound: 52 },
      { axis: 'x', sideCoord: 10.2, start: -6, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: -10.2, start: 12, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: -10.2, start: -38, dir: 1, minBound: -112, maxBound: -12 },
      { axis: 'z', sideCoord: 10.2, start: 34, dir: -1, minBound: -12, maxBound: 112 },
      { axis: 'x', sideCoord: 10.2, start: -24, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: -10.2, start: 34, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: 49.8, start: -22, dir: 1, minBound: -112, maxBound: 50 },
      { axis: 'z', sideCoord: -49.8, start: 22, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: -49.8, start: -26, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: 49.8, start: 18, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: 70.2, start: -70, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: -70.2, start: 54, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: -70.2, start: -78, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: 70.2, start: 68, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: -109.8, start: -20, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: 109.8, start: 40, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: -109.8, start: -15, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: 109.8, start: 28, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: -10.2, start: 26, dir: -1, minBound: -56, maxBound: 56 },
      { axis: 'z', sideCoord: 10.2, start: -30, dir: 1, minBound: -56, maxBound: 56 },
      { axis: 'x', sideCoord: 10.2, start: -46, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: -10.2, start: -48, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: 49.8, start: 18, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'z', sideCoord: -49.8, start: -28, dir: 1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: -49.8, start: 44, dir: -1, minBound: -112, maxBound: 112 },
      { axis: 'x', sideCoord: 49.8, start: -38, dir: 1, minBound: -112, maxBound: 112 },
      // Outer metropolis avenue sidewalks
      { axis: 'z', sideCoord: -169.8, start: -90, dir: 1, minBound: -230, maxBound: 230 },
      { axis: 'z', sideCoord: 169.8, start: 90, dir: -1, minBound: -230, maxBound: 230 },
      { axis: 'x', sideCoord: -169.8, start: -140, dir: 1, minBound: -230, maxBound: 230 },
      { axis: 'x', sideCoord: 169.8, start: 140, dir: -1, minBound: -230, maxBound: 230 },
      { axis: 'z', sideCoord: -229.8, start: -40, dir: 1, minBound: -230, maxBound: 230 },
      { axis: 'z', sideCoord: 229.8, start: 40, dir: -1, minBound: -230, maxBound: 230 },
      { axis: 'x', sideCoord: -229.8, start: -80, dir: 1, minBound: -230, maxBound: 230 },
      { axis: 'x', sideCoord: 229.8, start: 80, dir: -1, minBound: -230, maxBound: 230 },
    ];

    routes.forEach((r, i) => {
      const isFemale = i % 2 === 1;
      const visual = isFemale
        ? (() => {
            const fs = femaleSpecs[Math.floor(i / 2) % femaleSpecs.length];
            return buildCharacterMesh(fs.variant, fs.pants, fs.skin, this.textures, false, {
              gender: 'female',
              outfitColor: fs.outfit,
              hairColor: fs.hair,
              hairStyle: fs.hairStyle,
              skirt: fs.skirt,
              hasHandbag: fs.hasHandbag,
            });
          })()
        : (() => {
            const ms = maleSpecs[Math.floor(i / 2) % maleSpecs.length];
            // Omit outfitColor so tailored jacketTextures (weave, lapels, zipper, pockets) shine through
            return buildCharacterMesh(ms.variant, ms.pants, ms.skin, this.textures, false, {
              gender: 'male',
              hairColor: ms.hair,
            });
          })();
      const x = r.axis === 'x' ? r.start : r.sideCoord;
      const z = r.axis === 'z' ? r.start : r.sideCoord;
      visual.group.position.set(x, 0, z);
      this.scene.add(visual.group);

      this.pedestrians.push({
        visual,
        x,
        z,
        rotY: r.axis === 'z' ? (r.dir > 0 ? 0 : Math.PI) : (r.dir > 0 ? Math.PI / 2 : -Math.PI / 2),
        speed: isFemale ? 2.15 + (i % 3) * 0.35 : 2.3 + (i % 3) * 0.42,
        walkPhase: i * 1.3,
        axis: r.axis,
        sideCoord: r.sideCoord,
        minBound: r.minBound,
        maxBound: r.maxBound,
        dir: r.dir,
        hp: 40,
        isGuard: false,
        koTimer: 0,
        telegraphTimer: 0,
        attackCooldown: 0,
        hitFlash: 0,
        y: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinZ: 0,
        ragdoll: false,
        ragdollState: null,
        ragdollRehitCooldown: 0,
        panicTimer: 0,
        panicFromX: 0,
        panicFromZ: 0,
        isPolice: false,
        isSwat: false,
        weaponKind: 'none',
        shootCooldown: 0,
        aimTimer: 0,
        magAmmo: 0,
        reloadTimer: 0,
        burstLeft: 0,
        burstPauseTimer: 0,
        flankSign: i % 2 === 0 ? 1 : -1,
        muzzleFlashTimer: 0,
        recoilKick: 0,
        dodgeCooldown: 0,
        warningShown: false,
        seed: i + 1,
      });
    });
  }

  private spawnPickups() {
    for (const p of this.pickups) {
      this.scene.remove(p.mesh);
    }
    this.pickups = [];

    for (const spec of INITIAL_PICKUPS) {
      const group = new THREE.Group();
      const color =
        spec.kind === 'health'
          ? 0x5bb46c
          : spec.kind === 'armor'
            ? 0x4d9ad4
            : spec.kind === 'repair'
              ? 0xe5a93c
              : 0xf4cf64;

      const geo =
        spec.kind === 'cash'
          ? new THREE.BoxGeometry(0.9, 0.35, 0.55)
          : spec.kind === 'repair'
            ? new THREE.TorusGeometry(0.55, 0.14, 8, 16)
            : new THREE.OctahedronGeometry(0.52, 0);

      const core = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.55,
          roughness: 0.3,
          metalness: 0.35,
        }),
      );
      core.position.y = 1.05;
      group.add(core);
      group.position.set(spec.x, 0, spec.z);
      this.scene.add(group);

      this.pickups.push({ ...spec, mesh: group, respawnTimer: 0 });
    }
  }

  private resetWorldEntities() {
    this.px = PLAYER_SPAWN.x;
    this.py = 0;
    this.pvy = 0;
    this.pz = PLAYER_SPAWN.z;
    this.pRotY = PLAYER_SPAWN.rotY;
    this.camYaw = PLAYER_SPAWN.rotY;
    this.camPitch = 0.18;
    this.camZoomDist = 4.6;
    this.camOrbitIdleTimer = 0;
    this.pMoveWeight = 0;
    this.pSprintWeight = 0;
    this.pAirWeight = 0;
    this.pHp = 100;
    this.pArmor = 35;
    this.currentVehicle = null;
    this.playerVisual.group.visible = true;
    this.playerVisual.group.position.set(this.px, 0, this.pz);
    this.playerVisual.group.rotation.y = this.pRotY;
    this.heat = 0;
    this.wantedStars = 0;
    this.cash = 500;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.nitro = 100;
    this.wasBoosting = false;
    this.camOrbitOffset = 0;
    this.clearSkidMarks();
    this.clearDebris();
    this.clearBullets();
    this.spawnVehicles();
    this.spawnPedestrians();
    this.spawnPickups();
  }

  private bindEvents() {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.code === 'KeyM' && !isInput) {
        this.toggleMute();
        return;
      }

      if (this.scannerOpen) return;

      if (!isInput) {
        if (e.code === 'KeyV') {
          this.cycleAtmosphere();
          return;
        }
        if (e.code === 'KeyC') {
          this.cycleCameraMode();
          return;
        }
        if (e.code === 'KeyR') {
          this.cycleRadio();
          return;
        }
        if (e.code === 'KeyT') {
          this.cycleTexturePack();
          return;
        }
      }

      if (this.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        this.startGame(true);
        return;
      }

      if (e.code === 'Escape' && !isInput && !this.phoneOpen) {
        if (this.mode === 'playing') {
          e.preventDefault();
          this.pauseGame();
        } else if (this.mode === 'paused') {
          e.preventDefault();
          this.resumeGame();
        }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      if (!this.keysHeld.has(e.code)) {
        this.keysJustPressed.add(e.code);
      }
      this.keysHeld.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keysHeld.delete(e.code);
    };

    const onBlur = () => {
      this.keysHeld.clear();
      this.keysJustPressed.clear();
      this.mousePunchQueued = false;
      this.resetTouchInput();
      this.draggingOrbit = false;
      this.orbitPointerId = null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (this.mode !== 'playing' || this.scannerOpen || this.phoneOpen) return;
      if (e.target === this.renderer.domElement && (e.pointerType !== 'mouse' || e.button === 0 || e.button === 2)) {
        if (this.orbitPointerId !== null) return;
        this.audio.unlock();
        this.draggingOrbit = true;
        this.orbitPointerId = e.pointerId;
        this.orbitMovedPx = 0;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.draggingOrbit || e.pointerId !== this.orbitPointerId || this.mode !== 'playing' || this.scannerOpen || this.phoneOpen) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.orbitMovedPx += Math.hypot(dx, dy);
      if (this.orbitMovedPx > 2) {
        const yawSens = 0.006;
        const pitchSens = 0.0048;
        if (this.currentVehicle) {
          this.camOrbitOffset = wrapAngle(this.camOrbitOffset - dx * yawSens);
          this.camOrbitIdleTimer = 2.0;
          this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * pitchSens, 0.04, 0.72);
        } else {
          // On foot: directly steer camera yaw & pitch — never drifts back or fights the player!
          this.camYaw = wrapAngle(this.camYaw - dx * yawSens);
          this.camOrbitOffset = 0;
          this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * pitchSens, -0.05, 0.76);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== this.orbitPointerId) return;
      if (
        this.draggingOrbit &&
        e.pointerType === 'mouse' &&
        e.button === 0 &&
        this.orbitMovedPx <= 6 &&
        !this.currentVehicle &&
        this.mode === 'playing' &&
        !this.scannerOpen
      ) {
        this.mousePunchQueued = true;
      }
      this.draggingOrbit = false;
      this.orbitPointerId = null;
    };

    const onWheel = (e: WheelEvent) => {
      if (this.mode !== 'playing' || this.scannerOpen) return;
      this.camZoomDist = THREE.MathUtils.clamp(this.camZoomDist + e.deltaY * 0.003, 2.8, 9.2);
    };

    const onContextMenu = (e: MouseEvent) => {
      if (e.target === this.renderer.domElement) e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    this.renderer.domElement.addEventListener('pointerdown', onPointerDown);
    this.renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    this.resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this.resizeObserver.observe(this.container);

    // Save cleanup reference
    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
      this.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      this.renderer.domElement.removeEventListener('wheel', onWheel);
      this.renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      this.resizeObserver?.disconnect();
    };
  }

  private cleanupListeners: () => void = () => {};

  private showBanner(text: string, tone: 'amber' | 'green' | 'red', dur = 2.6) {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerTimer = dur;
    this.emitHud();
  }

  private getCurrentDistrict(x: number, z: number): string {
    if (Math.abs(x) > 240 || Math.abs(z) > 240) return 'Прибрежный бульвар';
    if (x < -120 && z < -120) return 'Северный Манхэттен';
    if (x >= 120 && z < -120) return 'Университетский округ';
    if (x < -120 && z >= 120) return 'Западный грузовой порт';
    if (x >= 120 && z >= 120) return 'Южный берег';
    if (Math.abs(x) > 120 || Math.abs(z) > 120) return 'Внешнее кольцо';
    if (x < -55 && z < -55) return 'Финансовый квартал';
    if (x < 0 && z < 0) return 'Деловой центр';
    if (x >= 55 && z < -55) return 'Парк-Плаза';
    if (x >= 0 && z < 0) return 'Центральный парк';
    if (x < -55 && z >= 55) return 'Большой порт';
    if (x < 0 && z >= 0) return 'Промзона и доки';
    if (x >= 55 && z >= 55) return 'Восточная набережная';
    return 'Старый квартал';
  }

  private findNearestStealableVehicle(): VehicleEntity | null {
    if (this.currentVehicle) return null;
    let best: VehicleEntity | null = null;
    let bestDist = 4.6;
    for (const v of this.vehicles) {
      if (v.wrecked || v.hp <= 0) continue;
      const d = distXZ(this.px, this.pz, v.x, v.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0.001, (nowMs - this.lastTimeMs) / 1000);
    this.lastTimeMs = nowMs;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedSec += dt;

    // Subtle banner timer
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.bannerTone = null;
      }
    }

    // Trauma decay
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    }

    // Living city animations (bridge beacons, traffic lights, harbor ships, seagulls, fountain)
    const beaconPulse = 0.8 + Math.sin(this.elapsedSec * 3.0) * 0.4;
    this.beaconLightMesh.scale.setScalar(beaconPulse);
    this.env.livingProps.update(this.elapsedSec, dt);
    this.textures.water.offset.x += dt * 0.015;
    this.textures.water.offset.y += dt * 0.008;
    this.updateAtmosphere(Math.min(rawDt, 0.25));
    this.updateRain(dt, ATMOSPHERE_PRESETS[this.atmosphereId].isRaining);

    if (this.mode === 'title') {
      // Animate ambient traffic smoothly on title screen
      this.stepTraffic(dt, true);
      this.stepPedestrians(dt, true);
      this.updateCameraTitle();
      this.updateParticles(dt);
      this.updateDebris(dt);
    } else if (this.mode === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepGameplay(dt);
      }
      this.updateParticles(dt);
      this.updateDebris(dt);
      this.updateCameraGameplay(dt);
    } else {
      // Paused or Game Over: freeze gameplay simulation, keep camera gentle
      this.audio.stopContinuous();
    }

    this.keysJustPressed.clear();
    this.mousePunchQueued = false;

    // Keep shadow frustum anchored near player
    if (!this.isSoftwareGl) {
      this.sunLight.position.set(this.px + 52, 72, this.pz + 40);
      this.sunLight.target.position.set(this.px, 0, this.pz);
      this.sunLight.target.updateMatrixWorld();
    }

    this.renderer.render(this.scene, this.camera);

    // Throttled React HUD & minimap update (~10Hz)
    this.hudAccum += dt;
    this.minimapAccum += dt;
    if (this.minimapAccum >= 0.08) {
      this.minimapAccum = 0;
      this.drawMinimap();
    }
    if (this.hudAccum >= 0.1) {
      this.hudAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepGameplay(dt: number) {
    // 1. Enter / Exit / Steal Vehicle (edge-triggered E or F)
    const interactPressed = this.keysJustPressed.has('KeyE') || this.keysJustPressed.has('KeyF');
    if (interactPressed) {
      if (this.currentVehicle) {
        this.exitVehicle();
      } else {
        const nearest = this.findNearestStealableVehicle();
        if (nearest) {
          this.stealVehicle(nearest);
        }
      }
    }

    // 2. Horn in vehicle
    if (this.currentVehicle && this.keysJustPressed.has('KeyH')) {
      this.audio.playHorn();
    }

    // 3. Player or Vehicle control
    if (this.currentVehicle) {
      const driven = this.currentVehicle;
      this.stepDrivenVehicle(driven, dt);
      // stepDrivenVehicle can eject the player if the vehicle explodes or wrecks
      if (this.currentVehicle === driven) {
        this.px = driven.x;
        this.pz = driven.z;
        this.pRotY = driven.rotY;
        this.py = 0;
      }
    } else {
      this.stepPlayerOnFoot(dt);
    }

    // 4. Other traffic & police AI
    this.stepTraffic(dt, false);

    // 5. Vehicle-vs-Vehicle collisions
    this.resolveVehicleCollisions(dt);

    // 6. Pedestrians & armed police bullets
    this.stepPedestrians(dt, false);
    this.stepBullets(dt);

    // 7. Pickups & repair bays
    this.stepPickupsAndBays(dt);

    // 8. Custom GPS waypoint animation & arrival
    this.stepWaypoint(dt);

    // 9. Heat passive cooldown when police far away
    if (this.heat > 0) {
      let nearestCop = 999;
      for (const v of this.vehicles) {
        if (v.archetype.kind === 'police' && v !== this.currentVehicle) {
          nearestCop = Math.min(nearestCop, distXZ(this.px, this.pz, v.x, v.z));
        }
      }
      if (nearestCop > 32) {
        this.heat = Math.max(0, this.heat - dt * 2.2);
      }
      this.wantedStars = computeWantedStars(this.heat);
    }

    // 10. Audio loops
    const spdRatio = this.currentVehicle
      ? Math.abs(this.currentVehicle.speed) / this.currentVehicle.archetype.maxSpeed
      : 0;
    const siren = this.wantedStars > 0 ? 0.45 + this.wantedStars * 0.14 : 0;
    const pitchMap: Record<VehicleKind, number> = {
      coupe: 1.24,
      muscle: 1.05,
      police: 1.1,
      ambulance: 0.9,
      taxi: 0.96,
      sedan: 0.96,
      suv: 0.84,
      limo: 0.82,
      van: 0.78,
      truck: 0.62,
      bus: 0.56,
    };
    const pitchMult = this.currentVehicle ? (pitchMap[this.currentVehicle.archetype.kind] ?? 1.0) : 1.0;
    this.audio.updateLoops(
      Boolean(this.currentVehicle),
      spdRatio,
      siren,
      this.elapsedSec,
      Boolean(this.currentVehicle && this.lastDrifting),
      ATMOSPHERE_PRESETS[this.atmosphereId].isRaining,
      pitchMult,
    );

    // 11. Defeat check
    if (this.pHp <= 0) {
      this.triggerGameOver('defeat');
    }
  }

  private stealVehicle(v: VehicleEntity) {
    this.currentVehicle = v;
    this.resetTouchInput();
    v.isTraffic = false;
    this.playerVisual.group.visible = false;
    this.audio.playDoorSlam();
    this.trauma = Math.min(1, this.trauma + 0.18);

    if (!v.stolenOnce) {
      v.stolenOnce = true;
      this.stolenCount += 1;
      this.saveProgress();

      // Stealing a police cruiser immediately triggers wanted heat
      if (v.archetype.kind === 'police') {
        this.heat = Math.max(this.heat + 48, 52);
        this.wantedStars = computeWantedStars(this.heat);
      } else {
        // Small heat bump if stolen near a cop
        for (const other of this.vehicles) {
          if (other.archetype.kind === 'police' && other !== v) {
            if (distXZ(v.x, v.z, other.x, other.z) < 42) {
              this.heat += 22;
              this.wantedStars = computeWantedStars(this.heat);
              break;
            }
          }
        }
      }

      this.showBanner(`УГНАН: ${v.archetype.name.toUpperCase()}`, 'amber', 2.4);
    }
    this.emitHud();
  }

  private exitVehicle() {
    const v = this.currentVehicle;
    if (!v) return;
    this.currentVehicle = null;
    this.resetTouchInput();

    // Exit to the left side of the car, clamped out of buildings
    const sideX = v.x - Math.cos(v.rotY) * (v.archetype.width * 0.5 + 0.95);
    const sideZ = v.z + Math.sin(v.rotY) * (v.archetype.width * 0.5 + 0.95);
    const safe = resolveCircleVsWorld(sideX, sideZ, 0.55, WORLD_BUILDINGS);

    this.px = safe.x;
    this.pz = safe.z;
    this.py = 0;
    this.pRotY = v.rotY;
    this.camYaw = wrapAngle(v.rotY + this.camOrbitOffset);
    this.camOrbitOffset = 0;
    this.camOrbitIdleTimer = 0;
    this.playerVisual.group.visible = true;
    this.playerVisual.group.position.set(this.px, 0, this.pz);
    this.playerVisual.group.rotation.y = this.pRotY;
    v.speed *= 0.45;
    this.audio.playDoorSlam();
    this.emitHud();
  }

  private stepPlayerOnFoot(dt: number) {
    let moveFwd = this.touchMoveFwd;
    let moveRight = this.touchMoveRight;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveFwd += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveFwd -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveRight += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveRight -= 1;
    moveFwd = Math.max(-1, Math.min(1, moveFwd));
    moveRight = Math.max(-1, Math.min(1, moveRight));

    const sprinting = this.touchSprint || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
    const moveLen = Math.hypot(moveFwd, moveRight);
    const speedRatio = Math.min(1, moveLen);
    const walkSpeed = (sprinting ? 9.6 : 6.2) * (moveLen > 0.01 ? speedRatio : 1);

    if (moveLen > 0.01) {
      // Standard basis matching forward=(sin(camYaw), cos(camYaw)) so rotY=PI faces -Z (North)
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      // Right-hand side vector perpendicular to forward on XZ screen view
      const rightX = -fwdZ;
      const rightZ = fwdX;

      const wx = (fwdX * moveFwd + rightX * moveRight) / moveLen;
      const wz = (fwdZ * moveFwd + rightZ * moveRight) / moveLen;

      this.px += wx * walkSpeed * dt;
      this.pz += wz * walkSpeed * dt;

      const targetYaw = Math.atan2(wx, wz);
      const diff = wrapAngle(targetYaw - this.pRotY);
      this.pRotY = wrapAngle(this.pRotY + diff * (1 - Math.exp(-13 * dt)));
      this.pWalkPhase += walkSpeed * dt * 1.45;
    }

    // Jump with coyote time & input buffer
    if (this.keysJustPressed.has('Space')) {
      this.pJumpBuffer = 0.12;
    } else if (this.pJumpBuffer > 0) {
      this.pJumpBuffer -= dt;
    }

    if (this.pGrounded) {
      this.pCoyoteTimer = 0.1;
    } else if (this.pCoyoteTimer > 0) {
      this.pCoyoteTimer -= dt;
    }

    if (this.pJumpBuffer > 0 && this.pCoyoteTimer > 0) {
      this.pvy = 7.4;
      this.pGrounded = false;
      this.pCoyoteTimer = 0;
      this.pJumpBuffer = 0;
      this.pScaleY = 1.18;
      this.pScaleXZ = 0.85;
    }

    if (!this.pGrounded) {
      this.pvy -= 21 * dt;
      this.py += this.pvy * dt;
      if (this.py <= 0) {
        this.py = 0;
        this.pvy = 0;
        this.pGrounded = true;
        this.pScaleY = 0.8;
        this.pScaleXZ = 1.18;
        this.emitParticles(this.px, 0.1, this.pz, 4, 0x8b8e94, 1.8, 0.25, 0.7);
      }
    }

    // Squash-and-stretch recovery
    this.pScaleY = THREE.MathUtils.damp(this.pScaleY, 1, 14, dt);
    this.pScaleXZ = THREE.MathUtils.damp(this.pScaleXZ, 1, 14, dt);

    // Melee punch with windup -> active -> recovery
    if ((this.mousePunchQueued || this.keysJustPressed.has('ControlLeft')) && this.pPunchPhase === 'idle') {
      this.pPunchPhase = 'windup';
      this.pPunchTimer = 0.09;
      this.pPunchHitDone = false;
      this.audio.playPunch();
    }
    if (this.pPunchPhase !== 'idle') {
      this.pPunchTimer -= dt;
      if (this.pPunchPhase === 'windup' && this.pPunchTimer <= 0) {
        this.pPunchPhase = 'active';
        this.pPunchTimer = 0.14;
      } else if (this.pPunchPhase === 'active') {
        if (!this.pPunchHitDone) {
          this.checkMeleeHit();
          this.pPunchHitDone = true;
        }
        if (this.pPunchTimer <= 0) {
          this.pPunchPhase = 'recover';
          this.pPunchTimer = 0.16;
        }
      } else if (this.pPunchPhase === 'recover' && this.pPunchTimer <= 0) {
        this.pPunchPhase = 'idle';
      }
    }

    // Resolve world building collisions
    const col = resolveCircleVsWorld(this.px, this.pz, 0.55, WORLD_BUILDINGS);
    this.px = col.x;
    this.pz = col.z;

    // Gentle push against parked cars
    for (const v of this.vehicles) {
      const d = distXZ(this.px, this.pz, v.x, v.z);
      const minD = v.radius + 0.52;
      if (d < minD && d > 0.001) {
        const nx = (this.px - v.x) / d;
        const nz = (this.pz - v.z) / d;
        this.px += nx * (minD - d);
        this.pz += nz * (minD - d);
      }
    }

    // Update character mesh with smooth articulated idle / walk / sprint / jump biomechanics
    this.playerVisual.group.position.set(this.px, this.py, this.pz);
    this.playerVisual.group.rotation.y = this.pRotY;

    const moving = moveLen > 0.01;
    const targetMoveW = moving ? Math.min(1, moveLen) : 0;
    const targetSprintW = moving && sprinting ? 1 : 0;
    const targetAirW = this.pGrounded ? 0 : 1;
    this.pMoveWeight = THREE.MathUtils.damp(this.pMoveWeight, targetMoveW, 12, dt);
    this.pSprintWeight = THREE.MathUtils.damp(this.pSprintWeight, targetSprintW, 9, dt);
    this.pAirWeight = THREE.MathUtils.damp(this.pAirWeight, targetAirW, 14, dt);

    // Subtle squash-and-stretch only for takeoff/landing pops (not overwriting breathing/bob)
    this.playerVisual.bodyGroup.scale.set(this.pScaleXZ, this.pScaleY, this.pScaleXZ);
    this.playerVisual.bodyGroup.rotation.set(0, 0, 0);

    const pose = computeLocomotionPose({
      phase: this.pWalkPhase,
      timeSec: this.elapsedSec,
      moveWeight: this.pMoveWeight,
      sprintWeight: this.pSprintWeight,
      airWeight: this.pAirWeight,
      verticalVel: this.pvy,
      turnInput: moving ? moveRight : 0,
    });
    this.applyCharacterLocomotion(this.playerVisual, pose);

    // Layer melee punch cleanly over the articulated arm/elbow/torso pose
    if (this.pPunchPhase === 'windup') {
      this.playerVisual.rightArm.rotation.set(-0.55, 0, 0.24);
      if (this.playerVisual.rightElbow) this.playerVisual.rightElbow.rotation.set(-1.35, 0, 0);
      this.playerVisual.torsoPivot.rotation.y -= 0.28;
    } else if (this.pPunchPhase === 'active') {
      this.playerVisual.rightArm.rotation.set(-1.68, 0, 0.06);
      if (this.playerVisual.rightElbow) this.playerVisual.rightElbow.rotation.set(-0.18, 0, 0);
      this.playerVisual.torsoPivot.rotation.y += 0.34;
    } else if (this.pPunchPhase === 'recover') {
      this.playerVisual.rightArm.rotation.x = THREE.MathUtils.damp(this.playerVisual.rightArm.rotation.x, pose.rightArmPitch, 14, dt);
      if (this.playerVisual.rightElbow) {
        this.playerVisual.rightElbow.rotation.x = THREE.MathUtils.damp(this.playerVisual.rightElbow.rotation.x, pose.rightElbowPitch, 14, dt);
      }
    }
    this.lastDrifting = false;
  }

  private checkMeleeHit() {
    const reachX = this.px + Math.sin(this.pRotY) * 1.4;
    const reachZ = this.pz + Math.cos(this.pRotY) * 1.4;
    for (const p of this.pedestrians) {
      if (p.koTimer > 0) continue;
      if (distXZ(reachX, reachZ, p.x, p.z) < 1.6) {
        p.hp -= 28;
        p.hitFlash = 0.09;
        this.hitstopTimer = 0.045;
        this.trauma = Math.min(1, this.trauma + 0.28);
        this.emitParticles(p.x, 1.1, p.z, 10, 0xf2b84b, 4.2, 0.35, 0.8);
        if (p.hp <= 0) {
          this.knockdownPedestrian(
            p,
            Math.sin(this.pRotY) * 4.5,
            3.2,
            Math.cos(this.pRotY) * 4.5,
            false,
          );
        }
        break;
      }
    }
  }

  private knockdownPedestrian(
    p: PedestrianEntity,
    vx: number,
    vy: number,
    vz: number,
    fromCar: boolean,
  ) {
    if (p.koTimer > 0) return;
    p.hp = 0;
    p.koTimer = 0.001;
    p.ragdoll = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    const impactSpeed = Math.hypot(vx, vz);
    p.ragdollState = createRagdollFromHit({
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.rotY,
      vx,
      vy,
      vz,
      impactSpeed: Math.max(4, impactSpeed),
      fromCar,
    });
    p.ragdollRehitCooldown = 0.35;
    applyRagdollPose(p.visual, p.ragdollState);
    p.hitFlash = 0.14;
    p.visual.torsoMat.emissive.setHex(0xd93829);
    p.visual.torsoMat.emissiveIntensity = 0.65;

    // Witness Panic & Flee: nearby pedestrians witness the attack and sprint away in fear
    let panickedCount = 0;
    for (const witness of this.pedestrians) {
      if (witness === p || witness.koTimer > 0) continue;
      if (
        shouldWitnessPanic(
          witness.x,
          witness.z,
          p.x,
          p.z,
          32,
          witness.isPolice || witness.isGuard,
        )
      ) {
        witness.panicTimer = 10 + Math.random() * 4;
        witness.panicFromX = this.px;
        witness.panicFromZ = this.pz;
        panickedCount++;
      }
    }

    const reward = p.isPolice || p.isGuard ? 450 : fromCar ? 75 : 100;
    this.cash += reward;
    this.bestCash = Math.max(this.bestCash, this.cash);
    this.heat += p.isPolice || p.isGuard ? 32 : fromCar ? 22 : 20;
    this.wantedStars = computeWantedStars(this.heat);

    this.hitstopTimer = fromCar ? 0.04 : 0.045;
    this.trauma = Math.min(1, this.trauma + (fromCar ? 0.42 : 0.28));
    this.audio.playCrash(fromCar ? 0.72 : 0.5);
    this.emitParticles(p.x, p.y + 0.9, p.z, fromCar ? 18 : 10, 0xd6362c, fromCar ? 6.5 : 4.2, 0.5, 0.9);
    this.emitParticles(p.x, p.y + 0.9, p.z, 8, 0xf2b84b, 4.8, 0.4, 0.7);

    if (fromCar) {
      this.showBanner(`НАЕЗД · +$${reward}`, 'red', 1.9);
    } else if (panickedCount > 0) {
      this.showBanner('СВИДЕТЕЛИ УБЕГАЮТ В ПАНИКЕ!', 'amber', 1.8);
    }
    this.emitHud();
  }

  private stepDrivenVehicle(v: VehicleEntity, dt: number) {
    if (v.wrecked) {
      this.exitVehicle();
      return;
    }

    let throttle = this.touchThrottle;
    let steer = this.touchSteer;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) throttle += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) throttle -= 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) steer += 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) steer -= 1;
    throttle = Math.max(-1, Math.min(1, throttle));
    steer = Math.max(-1, Math.min(1, steer));
    const handbrake = this.touchHandbrake || this.keysHeld.has('Space');
    const wantsBoost =
      (this.touchBoost || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) &&
      (throttle > 0.1 || this.touchBoost);
    if (this.touchBoost && throttle <= 0.1) {
      throttle = 1;
    }
    const boost = wantsBoost && this.nitro > 1;
    if (boost) {
      this.nitro = Math.max(0, this.nitro - dt * 36);
      if (!this.wasBoosting) {
        this.audio.playBoostWhoosh();
      }
    } else {
      this.nitro = Math.min(100, this.nitro + dt * (handbrake ? 16 : 9));
    }
    this.wasBoosting = boost;
    v.isBoosting = boost;
    this.lastSteer = steer;
    this.lastThrottle = throttle;

    // Progressive mechanical degradation & alignment pull on damaged cars
    const handling = computeDamagedHandling(
      v.hp / v.archetype.maxHp,
      v.archetype.maxSpeed,
      v.archetype.accel,
    );
    const pullDir = v.damagedWheelIdx >= 0 ? (v.damagedWheelIdx % 2 === 0 ? 1 : -1) : 0;
    const effectiveSteer = THREE.MathUtils.clamp(steer + pullDir * handling.pullSteer, -1, 1);
    const stutterMult = handling.sputtering && Math.sin(this.elapsedSec * 19) > 0.55 ? 0.35 : 1.0;

    const kin = stepVehicleKinematics({
      speed: v.speed,
      rotY: v.rotY,
      throttle: throttle * stutterMult,
      steer: effectiveSteer,
      handbrake,
      boost,
      maxSpeed: handling.maxSpeed,
      accel: handling.accel,
      turnRate: v.archetype.turnRate,
      dt,
    });

    v.speed = kin.speed;
    v.rotY = wrapAngle(kin.rotY + v.angVel * dt);
    v.x += kin.dx + v.vx * dt;
    v.z += kin.dz + v.vz * dt;
    v.vx *= Math.exp(-4.8 * dt);
    v.vz *= Math.exp(-4.8 * dt);
    v.angVel *= Math.exp(-5.2 * dt);
    this.lastDrifting = kin.drifting;

    // Suspension pitch/roll & front wheel steering feedback
    const targetPitch = -throttle * 0.045 + (handbrake && Math.abs(v.speed) > 4 ? 0.065 : 0) - (boost ? 0.035 : 0);
    const targetRoll = -steer * Math.min(1, Math.abs(v.speed) / 14) * (kin.drifting ? 0.12 : 0.065);
    v.chassisPitch = THREE.MathUtils.damp(v.chassisPitch, targetPitch, 9, dt);
    v.chassisRoll = THREE.MathUtils.damp(v.chassisRoll, targetRoll, 9, dt);
    v.frontSteerAngle = THREE.MathUtils.damp(v.frontSteerAngle, steer * 0.42, 12, dt);

    // Drift tire smoke & persistent dark asphalt skid marks
    if (kin.drifting) {
      this.emitParticles(
        v.x - Math.sin(v.rotY) * 1.4,
        0.2,
        v.z - Math.cos(v.rotY) * 1.4,
        2,
        0xadb2b8,
        1.6,
        0.45,
        1.1,
      );
      this.skidAccum += dt;
      if (this.skidAccum >= 0.035) {
        this.skidAccum = 0;
        const rearX = v.x - Math.sin(v.rotY) * (v.archetype.length * 0.31);
        const rearZ = v.z - Math.cos(v.rotY) * (v.archetype.length * 0.31);
        const sideX = Math.cos(v.rotY) * (v.archetype.width * 0.38);
        const sideZ = -Math.sin(v.rotY) * (v.archetype.width * 0.38);
        this.dropSkidMark(rearX + sideX, rearZ + sideZ, v.rotY);
        this.dropSkidMark(rearX - sideX, rearZ - sideZ, v.rotY);
      }
    }

    // Brake light feedback
    v.visual.brakeMat.color.setHex(throttle < -0.1 || handbrake ? 0xff2b24 : 0x8f1f1a);

    // Police siren lightbar & ground pools when driving a stolen cruiser
    if (v.visual.sirenRed && v.visual.sirenBlue) {
      const flash = Math.floor(this.elapsedSec * 7.5) % 2 === 0;
      const active = this.wantedStars > 0 || boost;
      v.visual.sirenRed.color.setHex(active && flash ? 0xff2b2b : 0x451818);
      v.visual.sirenBlue.color.setHex(active && !flash ? 0x2b7bff : 0x182745);
      if (v.visual.sirenRedPool) v.visual.sirenRedPool.opacity = active && flash ? 0.34 : 0;
      if (v.visual.sirenBluePool) v.visual.sirenBluePool.opacity = active && !flash ? 0.34 : 0;
    }

    // Building & seawall collision response with true glancing slide vs head-on slam damage
    const res = resolveCircleVsWorld(v.x, v.z, v.radius, WORLD_BUILDINGS);
    if (res.collided) {
      v.x = res.x;
      v.z = res.z;
      const totalVx = Math.sin(v.rotY) * v.speed + v.vx;
      const totalVz = Math.cos(v.rotY) * v.speed + v.vz;
      const defl = computeWallDeflection(totalVx, totalVz, res.normalX, res.normalZ, 0.28);

      const fwdX = Math.sin(v.rotY);
      const fwdZ = Math.cos(v.rotY);
      v.speed = defl.vx * fwdX + defl.vz * fwdZ;
      v.vx = defl.vx - v.speed * fwdX;
      v.vz = defl.vz - v.speed * fwdZ;

      const hitX = v.x - res.normalX * v.radius;
      const hitZ = v.z - res.normalZ * v.radius;

      if (defl.impactNormalSpeed > 4.2 && v.hitCooldown <= 0) {
        v.hitCooldown = 0.18;
        const zone = classifyImpactZone(v.rotY, -res.normalX, -res.normalZ);
        const dmg = (defl.impactNormalSpeed - 3.2) * 3.4;
        this.trauma = Math.min(1, this.trauma + Math.min(0.85, defl.impactNormalSpeed / 22));
        this.hitstopTimer = Math.min(0.055, defl.impactNormalSpeed * 0.002);
        this.audio.playCrash(Math.min(1, defl.impactNormalSpeed / 20), dmg > 18);
        this.emitParticles(hitX, 0.85, hitZ, 16, 0xffd27a, 6.8, 0.44, 0.9);
        this.applyVehicleDamage(v, dmg, zone, hitX, hitZ);
      } else if (defl.scrapeSpeed > 7 && Math.random() < dt * 18) {
        // Side scrape sparks & light paint scuffing
        const zone = classifyImpactZone(v.rotY, -res.normalX, -res.normalZ);
        this.emitParticles(hitX, 0.65, hitZ, 2, 0xffb84d, 4.5, 0.24, 0.5);
        this.applyVehicleDamage(v, dt * 8.5, zone, hitX, hitZ);
      }
    }

    // Only gently re-center car orbit camera after user stops moving the camera for 2s
    if (!this.draggingOrbit) {
      if (this.camOrbitIdleTimer > 0) {
        this.camOrbitIdleTimer -= dt;
      } else if (Math.abs(v.speed) > 3.0) {
        this.camOrbitOffset = THREE.MathUtils.damp(this.camOrbitOffset, 0, 2.2, dt);
      }
    }

    this.syncVehicleVisual(v, dt);
    this.camYaw = v.rotY;
    void this.lastSteer;
    void this.lastThrottle;
  }

  private stepTraffic(dt: number, titleOnly: boolean) {
    for (const v of this.vehicles) {
      if (v === this.currentVehicle) continue;

      v.isBoosting = false;
      v.chassisPitch = THREE.MathUtils.damp(v.chassisPitch, 0, 6, dt);
      v.chassisRoll = THREE.MathUtils.damp(v.chassisRoll, 0, 6, dt);
      v.frontSteerAngle = THREE.MathUtils.damp(v.frontSteerAngle, 0, 8, dt);

      if (v.stunTimer > 0) v.stunTimer -= dt;

      // Siren flasher + ground pool glow on active non-wrecked police cruisers
      if (v.visual.sirenRed && v.visual.sirenBlue) {
        const flash = Math.floor(this.elapsedSec * 7.5) % 2 === 0;
        const active = !v.wrecked && (this.wantedStars > 0 || v.isTraffic);
        v.visual.sirenRed.color.setHex(active && flash ? 0xff2b2b : 0x451818);
        v.visual.sirenBlue.color.setHex(active && !flash ? 0x2b7bff : 0x182745);
        if (v.visual.sirenRedPool) v.visual.sirenRedPool.opacity = active && flash ? 0.34 : 0;
        if (v.visual.sirenBluePool) v.visual.sirenBluePool.opacity = active && !flash ? 0.34 : 0;
      }

      if (v.wrecked || v.stunTimer > 0) {
        // Wrecked or recently rammed car slides/spins physically under momentum & drag
        v.speed *= Math.exp(-3.4 * dt);
        v.vx *= Math.exp(-3.2 * dt);
        v.vz *= Math.exp(-3.2 * dt);
        v.angVel *= Math.exp(-3.8 * dt);
        v.rotY = wrapAngle(v.rotY + v.angVel * dt);
        v.x += (Math.sin(v.rotY) * v.speed + v.vx) * dt;
        v.z += (Math.cos(v.rotY) * v.speed + v.vz) * dt;
        const col = resolveCircleVsWorld(v.x, v.z, v.radius, WORLD_BUILDINGS);
        if (col.collided) {
          v.x = col.x;
          v.z = col.z;
          const totalVx = Math.sin(v.rotY) * v.speed + v.vx;
          const totalVz = Math.cos(v.rotY) * v.speed + v.vz;
          const defl = computeWallDeflection(totalVx, totalVz, col.normalX, col.normalZ, 0.25);
          v.speed = defl.vx * Math.sin(v.rotY) + defl.vz * Math.cos(v.rotY);
          v.vx = defl.vx - v.speed * Math.sin(v.rotY);
          v.vz = defl.vz - v.speed * Math.cos(v.rotY);
          if (!v.wrecked && defl.impactNormalSpeed > 6 && v.hitCooldown <= 0) {
            v.hitCooldown = 0.25;
            const hitX = v.x - col.normalX * v.radius;
            const hitZ = v.z - col.normalZ * v.radius;
            this.applyVehicleDamage(
              v,
              (defl.impactNormalSpeed - 4) * 2.1,
              classifyImpactZone(v.rotY, -col.normalX, -col.normalZ),
              hitX,
              hitZ,
            );
          }
        }
      } else if (v.archetype.kind === 'police' && !titleOnly && this.wantedStars > 0) {
        const distToPlayer = distXZ(this.px, this.pz, v.x, v.z);
        const playerSpeed = this.currentVehicle ? Math.abs(this.currentVehicle.speed) : 0;
        // Once police cruiser catches up to player, brake and deploy an armed officer on foot!
        if (!v.officerSpawned && distToPlayer < 17 && (playerSpeed < 7.5 || distToPlayer < 11.5)) {
          v.officerSpawned = true;
          v.speed *= 0.25;
          this.spawnPoliceOfficerFromCar(v);
        } else if (v.officerSpawned && distToPlayer < 26) {
          // Hold cruiser stopped near the shootout
          v.speed *= Math.exp(-5.0 * dt);
        } else {
          // Distinct police policies: Chaser vs Flanker/Interceptor
          let tx = this.px;
          let tz = this.pz;
          if (v.aiRole === 'flank' && this.wantedStars >= 2) {
            tx += Math.sin(this.pRotY) * 14;
            tz += Math.cos(this.pRotY) * 14;
          }
          const desiredAngle = Math.atan2(tx - v.x, tz - v.z);
          const angleDiff = wrapAngle(desiredAngle - v.rotY);
          const steer = THREE.MathUtils.clamp(angleDiff * 2.2, -1, 1);
          const targetSpeed = 14 + this.wantedStars * 3.2;

          const handling = computeDamagedHandling(v.hp / v.archetype.maxHp, Math.min(27, targetSpeed), 13);
          const kin = stepVehicleKinematics({
            speed: v.speed,
            rotY: v.rotY,
            throttle: v.speed < targetSpeed ? 1 : 0.2,
            steer,
            handbrake: false,
            boost: false,
            maxSpeed: handling.maxSpeed,
            accel: handling.accel,
            turnRate: 2.35,
            dt,
          });
          v.speed = kin.speed;
          v.rotY = wrapAngle(kin.rotY + v.angVel * dt);
          v.x += kin.dx + v.vx * dt;
          v.z += kin.dz + v.vz * dt;
          v.vx *= Math.exp(-4.5 * dt);
          v.vz *= Math.exp(-4.5 * dt);
          v.angVel *= Math.exp(-5.0 * dt);
          const col = resolveCircleVsWorld(v.x, v.z, v.radius, WORLD_BUILDINGS);
          if (col.collided) {
            v.x = col.x;
            v.z = col.z;
            v.rotY = wrapAngle(v.rotY + Math.PI * 0.45);
            if (Math.abs(v.speed) > 8 && v.hitCooldown <= 0) {
              v.hitCooldown = 0.3;
              this.applyVehicleDamage(v, Math.abs(v.speed) * 1.4, 'front', v.x, v.z);
            }
            v.speed *= 0.4;
          }
        }
      } else if (v.isTraffic) {
        // Upgraded road traffic AI: right-hand lane keeping, forward obstacle braking & intersection turns
        if (v.turnCooldown > 0) v.turnCooldown -= dt;
        const handling = computeDamagedHandling(v.hp / v.archetype.maxHp, v.baseSpeed || 9.0, 8);
        let desiredSpd = handling.maxSpeed;

        const fwdX = Math.sin(v.rotY);
        const fwdZ = Math.cos(v.rotY);
        // Check forward cone for other vehicles so traffic brakes smoothly instead of ramming
        for (const other of this.vehicles) {
          if (other === v) continue;
          const dx = other.x - v.x;
          const dz = other.z - v.z;
          const d = Math.hypot(dx, dz);
          const clearance = v.radius + other.radius + 7.5;
          if (d < clearance && d > 0.1) {
            const ahead = dx * fwdX + dz * fwdZ;
            const lat = Math.abs(-dx * fwdZ + dz * fwdX);
            if (ahead > 0 && lat < v.archetype.width * 1.15) {
              if (ahead < v.radius + other.radius + 2.8) {
                desiredSpd = 0;
              } else {
                desiredSpd = Math.min(desiredSpd, handling.maxSpeed * 0.28);
              }
              break;
            }
          }
        }
        // Yield politely to standing player crossing the lane when not wanted
        if (!titleOnly && this.wantedStars === 0 && !this.currentVehicle) {
          const dxp = this.px - v.x;
          const dzp = this.pz - v.z;
          const aheadP = dxp * fwdX + dzp * fwdZ;
          const latP = Math.abs(-dxp * fwdZ + dzp * fwdX);
          if (aheadP > 0 && aheadP < v.radius + 5.8 && latP < v.archetype.width * 0.95) {
            desiredSpd = 0;
          }
        }

        v.speed = THREE.MathUtils.damp(v.speed, desiredSpd, desiredSpd < v.speed ? 6.5 : 2.8, dt);

        if (v.patrolAxis === 'z') {
          v.z += v.patrolDir * v.speed * dt;
          v.x = THREE.MathUtils.damp(v.x, v.patrolRoad + (v.patrolDir > 0 ? -3.4 : 3.4), 4.2, dt);
          const targetRot = v.patrolDir > 0 ? 0 : Math.PI;
          v.rotY = wrapAngle(v.rotY + wrapAngle(targetRot - v.rotY) * Math.min(1, dt * 6.5));

          if (v.turnCooldown <= 0 && Math.abs(v.speed) > 1.5) {
            for (const rc of ROAD_CENTERS) {
              if (Math.abs(v.z - rc) < 1.35) {
                const choice = chooseIntersectionTurn('z', v.patrolRoad, v.patrolDir, rc, ISLAND_HALF, Math.random());
                if (choice.axis !== v.patrolAxis) {
                  v.patrolAxis = choice.axis;
                  v.patrolRoad = choice.roadCoord;
                  v.patrolDir = choice.dir;
                  v.turnCooldown = 4.2;
                } else {
                  v.turnCooldown = 2.4;
                }
                break;
              }
            }
          }
          if (v.z > ISLAND_HALF - 12) v.patrolDir = -1;
          else if (v.z < -ISLAND_HALF + 12) v.patrolDir = 1;
        } else {
          v.x += v.patrolDir * v.speed * dt;
          v.z = THREE.MathUtils.damp(v.z, v.patrolRoad + (v.patrolDir > 0 ? -3.4 : 3.4), 4.2, dt);
          const targetRot = v.patrolDir > 0 ? Math.PI / 2 : -Math.PI / 2;
          v.rotY = wrapAngle(v.rotY + wrapAngle(targetRot - v.rotY) * Math.min(1, dt * 6.5));

          if (v.turnCooldown <= 0 && Math.abs(v.speed) > 1.5) {
            for (const rc of ROAD_CENTERS) {
              if (Math.abs(v.x - rc) < 1.35) {
                const choice = chooseIntersectionTurn('x', v.patrolRoad, v.patrolDir, rc, ISLAND_HALF, Math.random());
                if (choice.axis !== v.patrolAxis) {
                  v.patrolAxis = choice.axis;
                  v.patrolRoad = choice.roadCoord;
                  v.patrolDir = choice.dir;
                  v.turnCooldown = 4.2;
                } else {
                  v.turnCooldown = 2.4;
                }
                break;
              }
            }
          }
          if (v.x > ISLAND_HALF - 12) v.patrolDir = -1;
          else if (v.x < -ISLAND_HALF + 12) v.patrolDir = 1;
        }
      } else {
        // Parked car coasts under knockback impulse
        v.speed *= Math.exp(-3.5 * dt);
        v.vx *= Math.exp(-4.0 * dt);
        v.vz *= Math.exp(-4.0 * dt);
        v.angVel *= Math.exp(-4.5 * dt);
        v.rotY = wrapAngle(v.rotY + v.angVel * dt);
        if (Math.abs(v.speed) > 0.05 || Math.hypot(v.vx, v.vz) > 0.05) {
          v.x += (Math.sin(v.rotY) * v.speed + v.vx) * dt;
          v.z += (Math.cos(v.rotY) * v.speed + v.vz) * dt;
          const col = resolveCircleVsWorld(v.x, v.z, v.radius, WORLD_BUILDINGS);
          if (col.collided) {
            v.x = col.x;
            v.z = col.z;
            v.speed *= -0.25;
            v.vx *= -0.25;
            v.vz *= -0.25;
          }
        }
      }

      if (v.hitCooldown > 0) v.hitCooldown -= dt;
      this.syncVehicleVisual(v, dt);
    }
  }

  private syncVehicleVisual(v: VehicleEntity, dt: number) {
    if (!v.wrecked) {
      v.wheelSpin += v.speed * dt * 2.1;
      for (const w of v.visual.wheels) {
        w.rotation.x = v.wheelSpin;
      }
      for (const piv of v.visual.frontWheelPivots) {
        piv.rotation.y = v.frontSteerAngle;
      }
    }

    // Explosion upward hop physics
    if (v.hopY > 0 || v.hopVy !== 0) {
      v.hopVy -= 22 * dt;
      v.hopY += v.hopVy * dt;
      if (v.hopY <= 0) {
        v.hopY = 0;
        v.hopVy = 0;
      }
    }

    const sagRoll = v.wrecked ? -0.09 : v.damagedWheelIdx >= 0 ? (v.damagedWheelIdx % 2 === 0 ? -0.055 : 0.055) : 0;
    v.visual.chassisGroup.rotation.x = v.chassisPitch + (v.wrecked ? 0.04 : 0);
    v.visual.chassisGroup.rotation.z = v.chassisRoll + sagRoll;
    v.visual.driverHead.visible = !v.wrecked && (v === this.currentVehicle || v.isTraffic);

    // Blue nitro flame cones at exhaust tips
    const flicker = 0.8 + Math.random() * 0.45;
    for (const fl of v.visual.nitroFlames) {
      fl.visible = !v.wrecked && v.isBoosting;
      if (fl.visible) {
        fl.scale.set(1, flicker, 1);
      }
    }

    v.visual.group.position.set(v.x, v.hopY, v.z);
    v.visual.group.rotation.y = v.rotY;

    // Engine fire countdown -> explosion
    const hoodX = v.x + Math.sin(v.rotY) * (v.archetype.length * 0.34);
    const hoodZ = v.z + Math.cos(v.rotY) * (v.archetype.length * 0.34);
    if (!v.wrecked && v.fireCountdown > 0) {
      v.fireCountdown -= dt;
      if (this.currentVehicle === v && !v.burnWarningShown) {
        v.burnWarningShown = true;
        this.showBanner('ДВИГАТЕЛЬ ГОРИТ! ВЫПРЫГИВАЙ [E]', 'red', 2.4);
      }
      if (Math.random() < dt * 24) {
        this.emitParticles(hoodX, 1.05, hoodZ, 2, Math.random() < 0.5 ? 0xff6b1a : 0xffcc33, 3.4, 0.45, 1.35);
        this.emitParticles(hoodX, 1.35, hoodZ, 1, 0x1c1e22, 2.3, 0.9, 1.45);
      }
      if (v.fireCountdown <= 0) {
        this.explodeVehicle(v);
      }
    } else if (v.wrecked) {
      // Lingering dark smoke on charred wreck
      if (Math.random() < dt * 8) {
        this.emitParticles(hoodX, 0.95, hoodZ, 1, 0x202226, 1.6, 1.0, 1.55);
      }
    } else if (v.hp < v.archetype.maxHp * 0.68 && Math.random() < dt * 13) {
      // Light grey radiator steam -> thick black engine smoke
      const dark = v.hp < v.archetype.maxHp * 0.4;
      this.emitParticles(hoodX, 1.1, hoodZ, 1, dark ? 0x26292e : 0x9aa0a8, 1.5, 0.68, dark ? 1.25 : 0.95);
    }
  }

  private applyVehicleDamage(
    v: VehicleEntity,
    rawDmg: number,
    zone: ImpactZone,
    hitX: number,
    hitZ: number,
  ) {
    if (v.wrecked || rawDmg <= 0.1) return;
    v.hp = Math.max(0, v.hp - rawDmg);
    const dmgFrac = Math.min(0.75, rawDmg / Math.max(36, v.archetype.maxHp * 0.68));

    if (zone === 'front') v.frontDmg = Math.min(1, v.frontDmg + dmgFrac * 1.4);
    else if (zone === 'rear') v.rearDmg = Math.min(1, v.rearDmg + dmgFrac * 1.4);
    else if (zone === 'left') v.leftDmg = Math.min(1, v.leftDmg + dmgFrac * 1.5);
    else v.rightDmg = Math.min(1, v.rightDmg + dmgFrac * 1.5);

    const outX = Math.sin(v.rotY) * (zone === 'front' ? 1 : zone === 'rear' ? -1 : 0);
    const outZ = Math.cos(v.rotY) * (zone === 'front' ? 1 : zone === 'rear' ? -1 : 0);

    // Pop off breakable parts when zone thresholds are crossed
    if (v.frontDmg > 0.25 && (!v.headlightBrokenL || !v.headlightBrokenR)) {
      if (Math.random() < 0.6 || v.frontDmg > 0.42) v.headlightBrokenL = true;
      if (Math.random() < 0.6 || v.frontDmg > 0.48) v.headlightBrokenR = true;
      this.emitParticles(hitX, 0.72, hitZ, 6, 0xcbe8ff, 4.8, 0.35, 0.45);
    }
    if (v.frontDmg > 0.42 && v.windshieldState === 0) {
      v.windshieldState = 1;
      this.emitParticles(v.x, 1.35, v.z, 8, 0xd4e8f7, 4.2, 0.4, 0.45);
    }
    if (v.frontDmg > 0.56 && !v.frontBumperOff) {
      v.frontBumperOff = true;
      this.spawnCarDebris(
        hitX,
        0.65,
        hitZ,
        0xb8c0c8,
        v.archetype.width * 0.45,
        0.16,
        0.18,
        outX * 5 + (Math.random() - 0.5) * 4,
        4.6,
        outZ * 5 + (Math.random() - 0.5) * 4,
      );
    }
    if (v.frontDmg > 0.86 && v.windshieldState < 2) {
      v.windshieldState = 2;
      this.emitParticles(v.x, 1.4, v.z, 12, 0xe2f1fc, 5.4, 0.45, 0.5);
    }

    if (v.rearDmg > 0.42 && !v.spoilerOff && v.archetype.kind === 'coupe') {
      v.spoilerOff = true;
      this.spawnCarDebris(
        hitX,
        1.15,
        hitZ,
        v.archetype.accentColor,
        v.archetype.width * 0.8,
        0.1,
        0.26,
        (Math.random() - 0.5) * 5,
        6.2,
        (Math.random() - 0.5) * 5,
      );
    }
    if (v.rearDmg > 0.54 && !v.rearBumperOff) {
      v.rearBumperOff = true;
      this.spawnCarDebris(
        hitX,
        0.45,
        hitZ,
        0x22262d,
        v.archetype.width * 0.78,
        0.14,
        0.2,
        outX * 4 + (Math.random() - 0.5) * 4,
        4.2,
        outZ * 4 + (Math.random() - 0.5) * 4,
      );
    }

    if (v.leftDmg > 0.34 && !v.leftMirrorOff) {
      v.leftMirrorOff = true;
      this.spawnCarDebris(
        hitX,
        1.05,
        hitZ,
        v.visual.origColor,
        0.22,
        0.14,
        0.18,
        (Math.random() - 0.5) * 6,
        4.8,
        (Math.random() - 0.5) * 6,
      );
    }
    if (v.rightDmg > 0.34 && !v.rightMirrorOff) {
      v.rightMirrorOff = true;
      this.spawnCarDebris(
        hitX,
        1.05,
        hitZ,
        v.visual.origColor,
        0.22,
        0.14,
        0.18,
        (Math.random() - 0.5) * 6,
        4.8,
        (Math.random() - 0.5) * 6,
      );
    }

    // Heavy damage cants an axle/wheel on the damaged side
    if (v.hp < v.archetype.maxHp * 0.38 && v.damagedWheelIdx === -1) {
      v.damagedWheelIdx =
        zone === 'front' ? 0 : zone === 'rear' ? 2 : zone === 'left' ? 0 : 1;
    }

    // Catch fire below 18% HP (or explode immediately on massive lethal slam)
    if (v.hp <= 0) {
      this.explodeVehicle(v);
      return;
    } else if (v.hp <= v.archetype.maxHp * 0.18 && v.fireCountdown < 0) {
      v.fireCountdown = 2.6;
    }

    applyVehicleDeformation(v.visual, {
      frontDmg: v.frontDmg,
      rearDmg: v.rearDmg,
      leftDmg: v.leftDmg,
      rightDmg: v.rightDmg,
      frontBumperOff: v.frontBumperOff,
      rearBumperOff: v.rearBumperOff,
      leftMirrorOff: v.leftMirrorOff,
      rightMirrorOff: v.rightMirrorOff,
      spoilerOff: v.spoilerOff,
      windshieldState: v.windshieldState,
      headlightBrokenL: v.headlightBrokenL,
      headlightBrokenR: v.headlightBrokenR,
      damagedWheelIdx: v.damagedWheelIdx,
      wrecked: v.wrecked,
      hpRatio: v.hp / v.archetype.maxHp,
    });
  }

  private explodeVehicle(v: VehicleEntity) {
    if (v.wrecked) return;
    v.wrecked = true;
    v.hp = 0;
    v.fireCountdown = -1;
    v.isTraffic = false;
    v.isBoosting = false;
    v.hopVy = 6.2;
    v.angVel += (Math.random() - 0.5) * 4.8;

    applyVehicleDeformation(v.visual, {
      frontDmg: 1,
      rearDmg: 1,
      leftDmg: Math.max(0.6, v.leftDmg),
      rightDmg: Math.max(0.6, v.rightDmg),
      frontBumperOff: true,
      rearBumperOff: true,
      leftMirrorOff: true,
      rightMirrorOff: true,
      spoilerOff: true,
      windshieldState: 2,
      headlightBrokenL: true,
      headlightBrokenR: true,
      damagedWheelIdx: v.damagedWheelIdx >= 0 ? v.damagedWheelIdx : 0,
      wrecked: true,
      hpRatio: 0,
    });

    this.audio.playExplosion();
    this.trauma = 1.0;
    this.hitstopTimer = 0.065;

    // Fireball, embers & billowing smoke cloud
    this.emitParticles(v.x, 1.2, v.z, 18, 0xff6b1a, 9.5, 0.72, 1.9);
    this.emitParticles(v.x, 1.4, v.z, 14, 0xffd23f, 8.2, 0.55, 1.6);
    this.emitParticles(v.x, 1.5, v.z, 14, 0x1d1f24, 6.2, 1.25, 2.1);

    // Launch charred metallic car parts & flying wheel outward
    const parts: Array<[number, number, number, number]> = [
      [0x1b1d21, 0.9, 0.14, 0.75], // hood panel
      [0x15171b, 0.28, 0.72, 0.72], // blown tire
      [v.visual.origColor, 0.55, 0.42, 0.14], // door sheet
      [0x22262d, 0.85, 0.16, 0.22], // frame bar
    ];
    parts.forEach(([col, sx, sy, sz], i) => {
      const a = (i / parts.length) * Math.PI * 2 + Math.random() * 0.7;
      const spd = 6.5 + Math.random() * 6.5;
      this.spawnCarDebris(
        v.x + Math.cos(a) * 0.8,
        1.1,
        v.z + Math.sin(a) * 0.8,
        col,
        sx,
        sy,
        sz,
        Math.cos(a) * spd,
        7.5 + Math.random() * 4.5,
        Math.sin(a) * spd,
      );
    });

    // Force-eject & damage player if still inside burning car
    if (this.currentVehicle === v) {
      this.exitVehicle();
      this.applyPlayerDamage(32);
      this.showBanner('МАШИНА ВЗОРВАЛАСЬ!', 'red', 3.0);
    } else {
      const distPlayer = distXZ(this.px, this.pz, v.x, v.z);
      if (distPlayer < 9.5) {
        this.applyPlayerDamage(Math.round(36 * (1 - distPlayer / 9.5)));
      }
      this.showBanner('ВЗРЫВ АВТОМОБИЛЯ!', 'red', 2.4);
    }

    // Blast nearby pedestrians & chain-damage nearby vehicles
    for (const p of this.pedestrians) {
      if (p.koTimer > 0) continue;
      const dp = distXZ(v.x, v.z, p.x, p.z);
      if (dp < 9.5 && dp > 0.05) {
        const k = 1 - dp / 9.5;
        const bx = ((p.x - v.x) / dp) * (8 + 8 * k);
        const bz = ((p.z - v.z) / dp) * (8 + 8 * k);
        this.knockdownPedestrian(p, bx, 6 + 4 * k, bz, true);
      }
    }
    for (const other of this.vehicles) {
      if (other === v || other.wrecked) continue;
      const dv = distXZ(v.x, v.z, other.x, other.z);
      if (dv < 9.0 && dv > 0.05) {
        const k = 1 - dv / 9.0;
        const nx = (other.x - v.x) / dv;
        const nz = (other.z - v.z) / dv;
        other.vx += nx * 12 * k;
        other.vz += nz * 12 * k;
        other.stunTimer = Math.max(other.stunTimer, 1.4);
        this.applyVehicleDamage(
          other,
          48 * k,
          classifyImpactZone(other.rotY, -nx, -nz),
          other.x - nx * other.radius,
          other.z - nz * other.radius,
        );
      }
    }

    this.heat += 22;
    this.wantedStars = computeWantedStars(this.heat);
    this.emitHud();
  }

  private resolveVehicleCollisions(dt: number) {
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        const minD = a.radius + b.radius;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minD * minD && distSq > 1e-5) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const push = (minD - dist) * 0.5;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;

          const vxA = Math.sin(a.rotY) * a.speed + a.vx;
          const vzA = Math.cos(a.rotY) * a.speed + a.vz;
          const vxB = Math.sin(b.rotY) * b.speed + b.vx;
          const vzB = Math.cos(b.rotY) * b.speed + b.vz;

          const impact = computeVehicleImpact(vxA, vzA, a.mass, vxB, vzB, b.mass, nx, nz);
          if (impact.relNormalSpeed > 3.2 && (a.hitCooldown <= 0 || b.hitCooldown <= 0)) {
            a.hitCooldown = 0.25;
            b.hitCooldown = 0.25;

            // Transfer momentum impulses cleanly into heading speed + lateral slide + yaw spin
            const fwdAx = Math.sin(a.rotY);
            const fwdAz = Math.cos(a.rotY);
            const newVxA = vxA + impact.dvAx;
            const newVzA = vzA + impact.dvAz;
            a.speed = newVxA * fwdAx + newVzA * fwdAz;
            a.vx = newVxA - a.speed * fwdAx;
            a.vz = newVzA - a.speed * fwdAz;

            const fwdBx = Math.sin(b.rotY);
            const fwdBz = Math.cos(b.rotY);
            const newVxB = vxB + impact.dvBx;
            const newVzB = vzB + impact.dvBz;
            b.speed = newVxB * fwdBx + newVzB * fwdBz;
            b.vx = newVxB - b.speed * fwdBx;
            b.vz = newVzB - b.speed * fwdBz;

            // Off-axis spin torque
            const crossA = fwdAx * nz - fwdAz * nx;
            const crossB = fwdBx * -nz - fwdBz * -nx;
            a.angVel += crossA * Math.min(3.5, impact.relNormalSpeed * 0.14) * (b.mass / a.mass);
            b.angVel += crossB * Math.min(3.5, impact.relNormalSpeed * 0.14) * (a.mass / b.mass);

            if (impact.relNormalSpeed > 8) {
              if (a !== this.currentVehicle && !a.wrecked) a.stunTimer = Math.max(a.stunTimer, 1.4);
              if (b !== this.currentVehicle && !b.wrecked) b.stunTimer = Math.max(b.stunTimer, 1.4);
            }

            const hitX = (a.x + b.x) / 2;
            const hitZ = (a.z + b.z) / 2;
            const involvesPlayer = a === this.currentVehicle || b === this.currentVehicle;

            if (involvesPlayer || impact.relNormalSpeed > 8) {
              this.audio.playCrash(Math.min(1, impact.relNormalSpeed / 24), impact.relNormalSpeed > 13);
              this.emitParticles(hitX, 0.9, hitZ, involvesPlayer ? 14 : 8, 0xffce6b, 6.0, 0.38, 0.85);
            }
            if (involvesPlayer) {
              this.trauma = Math.min(1, this.trauma + Math.min(0.75, impact.relNormalSpeed / 28));
              this.hitstopTimer = Math.min(0.055, impact.relNormalSpeed * 0.0022);
              if (a.archetype.kind === 'police' || b.archetype.kind === 'police') {
                this.heat += 24;
                this.wantedStars = computeWantedStars(this.heat);
                this.applyPlayerDamage(5);
              }
            }

            // Apply directional deformation & damage to both vehicles
            this.applyVehicleDamage(a, impact.damageA, classifyImpactZone(a.rotY, nx, nz), hitX, hitZ);
            this.applyVehicleDamage(b, impact.damageB, classifyImpactZone(b.rotY, -nx, -nz), hitX, hitZ);
          }
        }
      }

      // Moving police car bumps player on foot
      if (!this.currentVehicle && !a.wrecked && a.archetype.kind === 'police' && this.wantedStars > 0 && a.hitCooldown <= 0) {
        if (distXZ(this.px, this.pz, a.x, a.z) < a.radius + 0.7 && Math.abs(a.speed) > 4) {
          a.hitCooldown = 1.0;
          this.applyPlayerDamage(14);
          this.trauma = Math.min(1, this.trauma + 0.55);
        }
      }

      // Any moving vehicle runs over standing pedestrians & bumps ragdolls cleanly
      const isDriver = a === this.currentVehicle;
      const absSpd = Math.abs(a.speed);
      if (
        !a.wrecked &&
        ((isDriver && absSpd > 2.2) ||
          (a.archetype.kind === 'police' && absSpd > 8.5) ||
          (!a.isTraffic && absSpd > 5.0))
      ) {
        const hitRadius = a.radius + 0.78;
        const dirSign = a.speed >= 0 ? 1 : -1;
        const fwdX = Math.sin(a.rotY) * dirSign;
        const fwdZ = Math.cos(a.rotY) * dirSign;
        for (const p of this.pedestrians) {
          const d = distXZ(a.x, a.z, p.x, p.z);
          if (d >= hitRadius) continue;

          if (p.koTimer > 0) {
            // Re-hit an airborne/slumped ragdoll for secondary GTA-style bounce!
            if (p.ragdollState && p.ragdollRehitCooldown <= 0 && p.ragdollState.y < 1.3 && absSpd > 4.2) {
              const sideSign = ((p.x - a.x) * fwdZ - (p.z - a.z) * fwdX) >= 0 ? 1 : -1;
              const latX = fwdZ * sideSign * (1.8 + absSpd * 0.22);
              const latZ = -fwdX * sideSign * (1.8 + absSpd * 0.22);
              applyRagdollImpulse(
                p.ragdollState,
                fwdX * absSpd * 0.85 + latX,
                Math.min(7.5, 2.8 + absSpd * 0.28),
                fwdZ * absSpd * 0.85 + latZ,
              );
              p.ragdoll = true;
              p.ragdollRehitCooldown = 0.45;
              this.emitParticles(p.x, Math.max(0.2, p.ragdollState.y), p.z, 6, 0x9b9ea3, 2.8, 0.3, 0.65);
              if (isDriver) {
                this.audio.playCrash(0.35);
              }
            }
            continue;
          }

          const impactSpd = absSpd;
          const sideSign = ((p.x - a.x) * fwdZ - (p.z - a.z) * fwdX) >= 0 ? 1 : -1;
          const latX = fwdZ * sideSign * (2.6 + impactSpd * 0.28);
          const latZ = -fwdX * sideSign * (2.6 + impactSpd * 0.28);
          const launchVx = fwdX * impactSpd * 1.15 + latX;
          const launchVz = fwdZ * impactSpd * 1.15 + latZ;
          const launchVy = Math.min(11.5, 4.0 + impactSpd * 0.42);
          this.knockdownPedestrian(p, launchVx, launchVy, launchVz, isDriver);
          a.speed *= 0.91;

          // High-speed pedestrian strike adds slight front hood/glass scuff
          if (isDriver && impactSpd > 14) {
            this.applyVehicleDamage(a, (impactSpd - 11) * 0.45, 'front', p.x, p.z);
          }
        }
      }
    }
    void dt;
  }

  private stepPedestrians(dt: number, titleOnly: boolean) {
    for (const p of this.pedestrians) {
      if (p.ragdollRehitCooldown > 0) {
        p.ragdollRehitCooldown = Math.max(0, p.ragdollRehitCooldown - dt);
      }
      if (p.koTimer > 0) {
        if (p.visual.muzzleFlash) p.visual.muzzleFlash.visible = false;
        p.koTimer += dt;
        if (p.ragdollState && !p.ragdollState.settled) {
          const stepRes = stepRagdoll(p.ragdollState, dt);
          if (stepRes.bouncedGround && stepRes.bounceSpeed > 2.8) {
            this.emitParticles(p.ragdollState.x, 0.16, p.ragdollState.z, 5, 0x9b9ea3, 2.4, 0.3, 0.65);
            if (stepRes.bounceSpeed > 5.0) {
              this.audio.playCrash(Math.min(0.45, stepRes.bounceSpeed * 0.04));
            }
          }

          const col = resolveCircleVsWorld(p.ragdollState.x, p.ragdollState.z, 0.46, WORLD_BUILDINGS);
          if (col.collided) {
            p.ragdollState.x = col.x;
            p.ragdollState.z = col.z;
            const vn = p.ragdollState.vx * col.normalX + p.ragdollState.vz * col.normalZ;
            if (vn < -1.0) {
              // Reflect off building wall with secondary spine/limb whip
              applyRagdollImpulse(
                p.ragdollState,
                -1.35 * vn * col.normalX,
                0.8,
                -1.35 * vn * col.normalZ,
              );
              this.emitParticles(
                p.ragdollState.x,
                Math.max(0.25, p.ragdollState.y),
                p.ragdollState.z,
                6,
                0xb0b3b8,
                2.5,
                0.28,
                0.6,
              );
              if (-vn > 4.0) {
                this.audio.playCrash(Math.min(0.5, -vn * 0.05));
              }
            }
          }

          p.x = p.ragdollState.x;
          p.y = p.ragdollState.y;
          p.z = p.ragdollState.z;
          p.vx = p.ragdollState.vx;
          p.vy = p.ragdollState.vy;
          p.vz = p.ragdollState.vz;
          p.ragdoll = !p.ragdollState.settled;
          applyRagdollPose(p.visual, p.ragdollState);
        }
        if (p.hitFlash > 0) {
          p.hitFlash -= dt;
          if (p.hitFlash <= 0) {
            p.visual.torsoMat.emissiveIntensity = 0;
          }
        }
        if (p.koTimer > 9.0) {
          p.visual.group.visible = false;
        }
        continue;
      }

      if (p.hitFlash > 0) {
        p.hitFlash -= dt;
        p.visual.torsoMat.emissive.setHex(p.hitFlash > 0 ? 0xffffff : 0x000000);
        p.visual.torsoMat.emissiveIntensity = p.hitFlash > 0 ? 0.6 : 0;
      }

      let isMoving = true;
      let sprintWeight = 0;

      let isPoliceAiming = false;
      let isPoliceReloading = false;

      if (p.isPolice && !titleOnly) {
        const d = distXZ(this.px, this.pz, p.x, p.z);
        const toAngle = Math.atan2(this.px - p.x, this.pz - p.z);
        // Smooth torso/weapon tracking toward suspect
        const diff = wrapAngle(toAngle - p.rotY);
        p.rotY = wrapAngle(p.rotY + diff * Math.min(1, dt * 10.5));

        if (p.shootCooldown > 0) p.shootCooldown -= dt;
        if (p.burstPauseTimer > 0) p.burstPauseTimer -= dt;
        if (p.dodgeCooldown > 0) p.dodgeCooldown -= dt;
        if (p.muzzleFlashTimer > 0) {
          p.muzzleFlashTimer -= dt;
          if (p.visual.muzzleFlash) {
            p.visual.muzzleFlash.visible = p.muzzleFlashTimer > 0;
            if (p.muzzleFlashTimer > 0) {
              const s = 0.78 + Math.random() * 0.55;
              p.visual.muzzleFlash.scale.set(s, s, 0.85 + Math.random() * 0.5);
            }
          }
        }
        if (p.recoilKick > 0) {
          p.recoilKick = Math.max(0, p.recoilKick - dt * 5.8);
        }

        const hasLos = hasLineOfSightToTarget(p.x, p.z, this.px, this.pz, WORLD_BUILDINGS);
        const cfg = computePoliceBurstConfig(this.wantedStars, p.isSwat);

        // Tactical reflex: leap sideways if a fast car charges straight at the officer!
        let dodgingCar = false;
        if (p.dodgeCooldown <= 0 && this.currentVehicle && Math.abs(this.currentVehicle.speed) > 6.5) {
          const cv = this.currentVehicle;
          const dc = distXZ(cv.x, cv.z, p.x, p.z);
          if (dc < 13) {
            const cFwdX = Math.sin(cv.rotY) * Math.sign(cv.speed);
            const cFwdZ = Math.cos(cv.rotY) * Math.sign(cv.speed);
            const toOx = (p.x - cv.x) / Math.max(0.1, dc);
            const toOz = (p.z - cv.z) / Math.max(0.1, dc);
            if (cFwdX * toOx + cFwdZ * toOz > 0.78) {
              const dodgeDir = p.flankSign;
              const sideX = -cFwdZ * dodgeDir;
              const sideZ = cFwdX * dodgeDir;
              const col = resolveCircleVsWorld(p.x + sideX * 2.1, p.z + sideZ * 2.1, 0.45, WORLD_BUILDINGS);
              p.x = col.x;
              p.z = col.z;
              p.dodgeCooldown = 1.6;
              dodgingCar = true;
              this.emitParticles(p.x, 0.14, p.z, 4, 0xc2c6ce, 2.2, 0.28, 0.4);
            }
          }
        }

        if (!p.warningShown && d < 26 && this.wantedStars === 1) {
          p.warningShown = true;
          this.showBanner('ПОЛИЦИЯ: «ОСТАНОВИТЕСЬ! ОРУЖИЕ НА ПОЛ!»', 'amber', 2.4);
        }

        if (p.reloadTimer > 0) {
          // Tactical reload crouch + lateral step
          p.reloadTimer -= dt;
          isPoliceReloading = true;
          isMoving = false;
          if (p.reloadTimer <= 0) {
            p.magAmmo = cfg.magSize;
            p.burstLeft = 0;
            p.burstPauseTimer = 0.25;
          }
        } else if (!dodgingCar) {
          const idealRange = p.isSwat ? 21 : 14.5;
          const strafeSign = computePoliceStrafeSign(p.seed, this.elapsedSec);

          if (!hasLos || d > idealRange + 7) {
            // Advance / flank around buildings to regain clear line of sight
            const flankAngle = hasLos ? toAngle + p.flankSign * 0.24 : toAngle + p.flankSign * 0.92;
            const runSpd = p.isSwat ? 5.85 : 5.45;
            const nx = p.x + Math.sin(flankAngle) * runSpd * dt;
            const nz = p.z + Math.cos(flankAngle) * runSpd * dt;
            const col = resolveCircleVsWorld(nx, nz, 0.45, WORLD_BUILDINGS);
            p.x = col.x;
            p.z = col.z;
            p.rotY = flankAngle;
            p.walkPhase += runSpd * dt * 1.9;
            sprintWeight = 0.85;
            p.aimTimer = 0;
          } else {
            // Clear line of sight! Hold firing range, weave tactically, and fire controlled bursts
            isPoliceAiming = true;
            const strafeSpd = d < 7.5 ? 2.4 : 1.75;
            const perpAngle = toAngle + (Math.PI / 2) * strafeSign;
            let mvX = Math.sin(perpAngle) * strafeSpd * dt;
            let mvZ = Math.cos(perpAngle) * strafeSpd * dt;
            if (d < 6.5) {
              // Backpedal slightly so officer maintains safe reaction space
              mvX -= Math.sin(toAngle) * 2.2 * dt;
              mvZ -= Math.cos(toAngle) * 2.2 * dt;
            }
            const col = resolveCircleVsWorld(p.x + mvX, p.z + mvZ, 0.45, WORLD_BUILDINGS);
            p.x = col.x;
            p.z = col.z;
            p.walkPhase += strafeSpd * dt * 1.45;
            isMoving = true;
            sprintWeight = 0.12;

            if (p.burstLeft > 0) {
              if (p.shootCooldown <= 0) {
                if (p.magAmmo <= 0) {
                  p.reloadTimer = cfg.reloadSec;
                  p.burstLeft = 0;
                  this.audio.playReload();
                  this.showBanner(p.isSwat ? 'СПЕЦНАЗ: «ПЕРЕЗАРЯЖАЮСЬ!»' : 'ПОЛИЦИЯ: «ПЕРЕЗАРЯДКА!»', 'amber', 1.4);
                } else {
                  this.firePoliceBullet(p, cfg);
                  p.magAmmo -= 1;
                  p.burstLeft -= 1;
                  p.shootCooldown = cfg.shotInterval;
                  if (p.burstLeft === 0) {
                    p.burstPauseTimer = cfg.burstPause + Math.random() * 0.32;
                  }
                }
              }
            } else if (p.burstPauseTimer <= 0 && Math.abs(diff) < 0.42) {
              if (p.magAmmo <= 0) {
                p.reloadTimer = cfg.reloadSec;
                this.audio.playReload();
              } else if (p.aimTimer > 0) {
                p.aimTimer -= dt;
                if (p.aimTimer <= 0) {
                  p.burstLeft = Math.min(cfg.burstSize, p.magAmmo);
                  p.shootCooldown = 0;
                }
              } else {
                p.aimTimer = p.isSwat ? 0.2 : 0.28;
              }
            }
          }
        }
      } else if (p.isGuard && !titleOnly) {
        const d = distXZ(this.px, this.pz, p.x, p.z);
        if (d < 22) {
          const toAngle = Math.atan2(this.px - p.x, this.pz - p.z);
          p.rotY = toAngle;
          if (p.attackCooldown > 0) p.attackCooldown -= dt;

          if (p.telegraphTimer > 0) {
            p.telegraphTimer -= dt;
            isMoving = false;
            p.visual.torsoMat.emissive.setHex(0xef4444);
            p.visual.torsoMat.emissiveIntensity = 0.7;
            if (p.telegraphTimer <= 0) {
              p.visual.torsoMat.emissiveIntensity = 0;
              if (d < 3.4) {
                this.applyPlayerDamage(16);
                this.trauma = Math.min(1, this.trauma + 0.45);
                this.audio.playPunch();
              }
              p.attackCooldown = 1.4;
            }
          } else if (d > 2.3) {
            p.x += Math.sin(toAngle) * p.speed * dt;
            p.z += Math.cos(toAngle) * p.speed * dt;
            p.walkPhase += p.speed * dt * 1.65;
            sprintWeight = 0.45;
          } else if (p.attackCooldown <= 0) {
            p.telegraphTimer = 0.52;
          }
        }
      } else if (p.panicTimer > 0) {
        // Witness panic & flee! Sprint away from attacker with full running animation
        p.panicTimer -= dt;
        const fleeAngle = Math.atan2(p.x - p.panicFromX, p.z - p.panicFromZ);
        p.rotY = fleeAngle;
        const fleeSpd = 6.2;
        const nx = p.x + Math.sin(fleeAngle) * fleeSpd * dt;
        const nz = p.z + Math.cos(fleeAngle) * fleeSpd * dt;
        const col = resolveCircleVsWorld(nx, nz, 0.45, WORLD_BUILDINGS);
        p.x = THREE.MathUtils.clamp(col.x, -ISLAND_HALF + 6, ISLAND_HALF - 6);
        p.z = THREE.MathUtils.clamp(col.z, -ISLAND_HALF + 6, ISLAND_HALF - 6);
        p.walkPhase += fleeSpd * dt * 1.95;
        sprintWeight = 0.96;
        if (Math.random() < dt * 2.2) {
          this.emitParticles(p.x, 0.14, p.z, 1, 0xb8bcc4, 1.2, 0.25, 0.42);
        }
      } else {
        // Calm sidewalk pedestrian walk cycle across enlarged 9x9 avenues
        if (p.axis === 'z') {
          p.z += p.dir * p.speed * dt;
          p.rotY = p.dir > 0 ? 0 : Math.PI;
          if (p.z > p.maxBound) p.dir = -1;
          if (p.z < p.minBound) p.dir = 1;
        } else {
          p.x += p.dir * p.speed * dt;
          p.rotY = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          if (p.x > p.maxBound) p.dir = -1;
          if (p.x < p.minBound) p.dir = 1;
        }
        p.walkPhase += p.speed * dt * 1.68;
      }

      const npcPose = computeLocomotionPose({
        phase: p.walkPhase,
        timeSec: this.elapsedSec,
        moveWeight: isMoving ? 1 : 0.08,
        sprintWeight,
        airWeight: 0,
        verticalVel: 0,
      });
      this.applyCharacterLocomotion(p.visual, npcPose);
      if (p.telegraphTimer > 0) {
        p.visual.rightArm.rotation.set(-2.3, 0, 0.18);
        if (p.visual.rightElbow) p.visual.rightElbow.rotation.set(-0.35, 0, 0);
      } else if (p.isPolice && isPoliceReloading) {
        // Crouched reload posture: drop slightly, tilt head down, bring left hand to weapon magazine
        p.visual.waistPivot.position.y = 0.72;
        p.visual.torsoPivot.rotation.x = 0.24;
        p.visual.rightArm.rotation.set(-1.15, -0.18, 0.08);
        if (p.visual.rightElbow) p.visual.rightElbow.rotation.set(-0.62, 0, 0);
        p.visual.leftArm.rotation.set(-1.25, 0.38, -0.15);
        if (p.visual.leftElbow) p.visual.leftElbow.rotation.set(-0.52, 0, 0);
      } else if (p.isPolice && isPoliceAiming) {
        // Realistic two-handed Weaver aiming stance with smooth recoil kick!
        const kick = p.recoilKick;
        p.visual.waistPivot.position.y = 0.88;
        p.visual.torsoPivot.rotation.x = 0.06;
        p.visual.torsoPivot.rotation.y = -0.14;
        p.visual.rightArm.rotation.set(-Math.PI / 2 + 0.08 - kick * 0.28, 0.08, 0.04);
        if (p.visual.rightElbow) p.visual.rightElbow.rotation.set(-0.08 - kick * 0.15, 0, 0);
        p.visual.leftArm.rotation.set(-Math.PI / 2 + 0.16 - kick * 0.18, -0.44, -0.12);
        if (p.visual.leftElbow) p.visual.leftElbow.rotation.set(p.isSwat ? -0.42 : -0.26, 0, 0);
        if (p.visual.weaponRecoil) {
          p.visual.weaponRecoil.position.z = 0.04 - kick * 0.075;
        }
      } else if (p.panicTimer > 0) {
        // Slightly raised arms in fear while sprinting
        p.visual.leftArm.rotation.x -= 0.45;
        p.visual.rightArm.rotation.x -= 0.45;
      } else {
        p.visual.waistPivot.position.y = 0.92;
        p.visual.torsoPivot.rotation.x = 0;
        p.visual.torsoPivot.rotation.y = 0;
        if (p.visual.weaponRecoil) p.visual.weaponRecoil.position.z = 0.04;
      }
      p.visual.group.position.set(p.x, 0, p.z);
      p.visual.group.rotation.y = p.rotY;
    }
  }

  private spawnPoliceOfficerFromCar(car: VehicleEntity) {
    const activeOfficers = this.pedestrians.filter((p) => p.isPolice && p.koTimer === 0).length;
    if (activeOfficers >= 8) return;

    const isSwat = this.wantedStars >= 3;
    const cfg = computePoliceBurstConfig(this.wantedStars, isSwat);
    const sideX = Math.cos(car.rotY);
    const sideZ = -Math.sin(car.rotY);
    const countToSpawn = Math.min(2, 8 - activeOfficers);

    for (let i = 0; i < countToSpawn; i++) {
      const sideSign: 1 | -1 = i === 0 ? -1 : 1;
      const ox = THREE.MathUtils.clamp(car.x + sideX * sideSign * 2.35, -ISLAND_HALF + 6, ISLAND_HALF - 6);
      const oz = THREE.MathUtils.clamp(car.z + sideZ * sideSign * 2.35, -ISLAND_HALF + 6, ISLAND_HALF - 6);

      const visual = buildCharacterMesh(i, isSwat ? 0x15181e : 0x161d29, 0xe2b692, this.textures, !isSwat, {
        gender: 'male',
        hairColor: 0x171412,
        isSwat,
        weaponKind: isSwat ? 'rifle' : 'pistol',
      });
      visual.group.position.set(ox, 0, oz);
      this.scene.add(visual.group);

      this.pedestrians.push({
        visual,
        x: ox,
        z: oz,
        rotY: Math.atan2(this.px - ox, this.pz - oz),
        speed: isSwat ? 5.8 : 5.4,
        walkPhase: i * 1.4,
        axis: 'z',
        sideCoord: ox,
        minBound: -ISLAND_HALF,
        maxBound: ISLAND_HALF,
        dir: 1,
        hp: isSwat ? 105 : 68,
        isGuard: false,
        koTimer: 0,
        telegraphTimer: 0,
        attackCooldown: 0,
        hitFlash: 0,
        y: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinZ: 0,
        ragdoll: false,
        ragdollState: null,
        ragdollRehitCooldown: 0,
        panicTimer: 0,
        panicFromX: 0,
        panicFromZ: 0,
        isPolice: true,
        isSwat,
        weaponKind: isSwat ? 'rifle' : 'pistol',
        shootCooldown: 0.35 + i * 0.25,
        aimTimer: 0.22,
        magAmmo: cfg.magSize,
        reloadTimer: 0,
        burstLeft: 0,
        burstPauseTimer: 0.2,
        flankSign: sideSign,
        muzzleFlashTimer: 0,
        recoilKick: 0,
        dodgeCooldown: 0,
        warningShown: false,
        seed: this.pedestrians.length + i + 1,
      });
    }

    this.audio.playDoorSlam();
    this.showBanner(
      isSwat
        ? 'ВНИМАНИЕ: ВЫСАДИЛСЯ СПЕЦНАЗ!'
        : 'ПОЛИЦИЯ ВЫШЛА ИЗ МАШИНЫ! ОГОНЬ!',
      'red',
      2.2,
    );
  }

  private firePoliceBullet(officer: PedestrianEntity, cfg: ReturnType<typeof computePoliceBurstConfig>) {
    const fwdDist = officer.isSwat ? 1.05 : 0.78;
    const startX = officer.x + Math.sin(officer.rotY) * fwdDist;
    const startY = 1.37;
    const startZ = officer.z + Math.cos(officer.rotY) * fwdDist;
    const targetY = this.currentVehicle ? 0.96 : 1.24;
    const dx = this.px - startX + (Math.random() - 0.5) * cfg.spread;
    const dy = targetY - startY + (Math.random() - 0.5) * (cfg.spread * 0.22);
    const dz = this.pz - startZ + (Math.random() - 0.5) * cfg.spread;
    const len = Math.max(0.01, Math.hypot(dx, dy, dz));
    const spd = cfg.bulletSpeed;

    // Bright tracer streak scaled for rifle vs pistol
    const boltGeo = new THREE.BoxGeometry(officer.isSwat ? 0.065 : 0.055, officer.isSwat ? 0.065 : 0.055, officer.isSwat ? 1.15 : 0.78);
    const boltMat = new THREE.MeshBasicMaterial({ color: officer.isSwat ? 0xfff099 : 0xffd263 });
    const mesh = new THREE.Mesh(boltGeo, boltMat);
    mesh.position.set(startX, startY, startZ);
    mesh.lookAt(startX + dx, startY + dy, startZ + dz);
    this.scene.add(mesh);

    this.bullets.push({
      mesh,
      x: startX,
      y: startY,
      z: startZ,
      vx: (dx / len) * spd,
      vy: (dy / len) * spd,
      vz: (dz / len) * spd,
      life: 1.25,
      damage: cfg.damage,
      isRifle: officer.isSwat,
    });

    // Weapon muzzle flash + physical recoil kick + ejected brass shell casing particle!
    officer.muzzleFlashTimer = 0.065;
    officer.recoilKick = officer.isSwat ? 0.85 : 1.0;
    if (officer.visual.muzzleFlash) {
      officer.visual.muzzleFlash.visible = true;
    }

    const sideX = Math.cos(officer.rotY);
    const sideZ = -Math.sin(officer.rotY);
    this.emitParticles(
      officer.x + Math.sin(officer.rotY) * 0.45 + sideX * 0.24,
      1.36,
      officer.z + Math.cos(officer.rotY) * 0.45 + sideZ * 0.24,
      1,
      0xe6c15a,
      2.6,
      0.34,
      0.26,
    );
    this.emitParticles(startX, startY, startZ, officer.isSwat ? 6 : 4, 0xffc84a, 4.0, 0.14, 0.48);
    this.audio.playGunshot(officer.isSwat);
  }

  private stepBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);

      let remove = b.life <= 0 || b.y < 0.05;

      if (!remove) {
        const col = resolveCircleVsWorld(b.x, b.z, 0.12, WORLD_BUILDINGS);
        if (col.collided) {
          // Concrete wall dust & chip spark burst
          this.emitParticles(b.x, b.y, b.z, 5, 0xc9c4b8, 3.0, 0.28, 0.4);
          this.emitParticles(b.x, b.y, b.z, 3, 0xffd263, 4.2, 0.16, 0.28);
          remove = true;
        }
      }

      if (!remove) {
        const hitRadius = this.currentVehicle ? this.currentVehicle.radius + 0.35 : 0.72;
        if (distXZ(b.x, b.z, this.px, this.pz) < hitRadius) {
          if (this.currentVehicle) {
            this.applyVehicleDamage(this.currentVehicle, b.damage * 1.1, 'left', b.x, b.z);
            this.emitParticles(b.x, b.y, b.z, 6, 0xffe48a, 5.2, 0.22, 0.38);
          } else {
            this.applyPlayerDamage(b.damage);
            this.trauma = Math.min(1, this.trauma + (b.isRifle ? 0.24 : 0.17));
            this.emitParticles(b.x, b.y, b.z, 6, 0xd93829, 3.5, 0.28, 0.45);
          }
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.bullets.splice(i, 1);
      }
    }
  }

  private clearBullets() {
    for (const b of this.bullets) {
      this.scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.bullets = [];
  }

  private applyPlayerDamage(amount: number) {
    const res = applyDamageWithArmor(this.pHp, this.pArmor, amount);
    this.pHp = res.hp;
    this.pArmor = res.armor;
    if (res.defeated) {
      this.triggerGameOver('defeat');
    }
  }

  private stepPickupsAndBays(dt: number) {
    for (const pk of this.pickups) {
      if (pk.respawnTimer > 0) {
        pk.respawnTimer -= dt;
        if (pk.respawnTimer <= 0) pk.mesh.visible = true;
        continue;
      }
      pk.mesh.rotation.y += dt * 1.8;
      pk.mesh.position.y = Math.sin(this.elapsedSec * 2.5 + pk.x) * 0.14;

      if (distXZ(this.px, this.pz, pk.x, pk.z) < (this.currentVehicle ? 3.2 : 2.1)) {
        if (pk.kind === 'health' && this.pHp < 100) {
          this.pHp = Math.min(100, this.pHp + pk.amount);
        } else if (pk.kind === 'armor' && this.pArmor < 100) {
          this.pArmor = Math.min(100, this.pArmor + pk.amount);
        } else if (pk.kind === 'cash') {
          this.cash += pk.amount;
          this.bestCash = Math.max(this.bestCash, this.cash);
        } else if (pk.kind === 'repair') {
          this.triggerRespray();
        } else {
          continue;
        }
        this.audio.playPickup();
        pk.mesh.visible = false;
        pk.respawnTimer = 25;
        this.emitParticles(pk.x, 1.0, pk.z, 8, 0xf4cf64, 3.8, 0.35, 0.65);
        this.emitHud();
      }
    }

    // Repair bays heal vehicle & clear police wanted stars
    if (this.currentVehicle) {
      for (const bay of REPAIR_BAYS) {
        if (distXZ(this.currentVehicle.x, this.currentVehicle.z, bay.x, bay.z) < bay.radius) {
          if (this.currentVehicle.hp < this.currentVehicle.archetype.maxHp || this.wantedStars > 0) {
            this.triggerRespray();
          }
        }
      }
    }
  }

  private triggerRespray() {
    if (this.currentVehicle && !this.currentVehicle.wrecked) {
      const v = this.currentVehicle;
      v.hp = v.archetype.maxHp;
      v.frontDmg = 0;
      v.rearDmg = 0;
      v.leftDmg = 0;
      v.rightDmg = 0;
      v.frontBumperOff = false;
      v.rearBumperOff = false;
      v.leftMirrorOff = false;
      v.rightMirrorOff = false;
      v.spoilerOff = false;
      v.windshieldState = 0;
      v.headlightBrokenL = false;
      v.headlightBrokenR = false;
      v.damagedWheelIdx = -1;
      v.fireCountdown = -1;
      v.burnWarningShown = false;
      const newColor = this.resprayColors[Math.floor(Math.random() * this.resprayColors.length)];
      restoreVehicleVisual(v.visual, newColor);
    }
    this.pHp = 100;
    this.heat = 0;
    this.wantedStars = 0;
    this.audio.playPickup();
    this.showBanner('РЕМОНТ И ПЕРЕКРАСКА · РОЗЫСК СНЯТ', 'green', 2.8);
    this.emitHud();
  }

  private stepWaypoint(dt: number) {
    if (!this.waypoint) return;
    this.waypointGroup.rotation.y += dt * 2.0;
    if (distXZ(this.px, this.pz, this.waypoint.x, this.waypoint.z) < 6.0) {
      this.showBanner(`ПРИБЫТИЕ: ${this.waypoint.label.toUpperCase()}`, 'green', 2.4);
      this.clearWaypoint();
    }
  }

  private triggerGameOver(outcome: EndOutcome) {
    this.mode = 'gameover';
    this.outcome = outcome;
    document.body.dataset.state = 'gameover';
    this.audio.stopContinuous();
    if (outcome === 'defeat') {
      this.audio.playDefeatSting();
    }
    this.saveProgress();
    this.emitHud();
  }

  private updateParticles(dt: number) {
    let anyActive = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 7.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.scale * ratio);
      _dummy.rotation.set(ratio * 2, ratio * 3, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _tmpColor.setHex(p.colorHex));
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCameraTitle() {
    // Sweeping wide golden-hour view down Main Boulevard towards the suspension bridge & harbor
    const sway = Math.sin(this.elapsedSec * 0.18) * 5.2;
    this.camera.position.set(2.4 + sway, 10.2 + Math.cos(this.elapsedSec * 0.15) * 1.2, 30);
    this.camera.lookAt(-2, 8.2, -55);
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
  }

  private updateCameraGameplay(dt: number) {
    const inCar = Boolean(this.currentVehicle);
    const speedAbs = inCar ? Math.abs(this.currentVehicle!.speed) : 0;
    const baseYaw = this.currentVehicle ? this.currentVehicle.rotY : this.camYaw;
    const yaw = inCar ? wrapAngle(baseYaw + this.camOrbitOffset) : this.camYaw;

    if (this.cameraMode === 'overhead') {
      // Classic iconic GTA III top-down angled street view
      const lead = inCar ? Math.min(8, speedAbs * 0.32) : 0;
      _camPos.set(
        this.px - Math.sin(yaw) * 8,
        inCar ? 28 + Math.min(8, speedAbs * 0.25) : 22,
        this.pz - Math.cos(yaw) * 8 + 7,
      );
      _camTarget.set(
        this.px + Math.sin(yaw) * lead,
        0.8,
        this.pz + Math.cos(yaw) * lead,
      );
    } else if (this.cameraMode === 'cinematic') {
      const dist = inCar ? 6.2 + Math.min(1.4, speedAbs * 0.05) : Math.max(2.9, this.camZoomDist * 0.78);
      const targetY = this.py + (inCar ? 1.38 : 1.48);
      const pitch = THREE.MathUtils.clamp(this.camPitch, -0.05, 0.72);
      const horiz = Math.cos(pitch) * dist;
      _camPos.set(
        this.px - Math.sin(yaw) * horiz,
        Math.max(0.55, targetY + Math.sin(pitch) * dist),
        this.pz - Math.cos(yaw) * horiz,
      );
      // Always look straight at the player/car along the orbit yaw (never drifts off to the side!)
      _camTarget.set(this.px, targetY, this.pz);
    } else {
      const dist = inCar ? 8.8 + Math.min(3.0, speedAbs * 0.12) : this.camZoomDist;
      const targetY = this.py + (inCar ? 1.42 : 1.44);
      const pitch = THREE.MathUtils.clamp(this.camPitch, -0.04, 0.76);
      const horiz = Math.cos(pitch) * dist;
      _camPos.set(
        this.px - Math.sin(yaw) * horiz,
        Math.max(0.6, targetY + Math.sin(pitch) * dist),
        this.pz - Math.cos(yaw) * horiz,
      );
      // Slight forward look-ahead ONLY while driving straight ahead without manual orbiting
      const lead = inCar && Math.abs(this.camOrbitOffset) < 0.2 ? 1.4 : 0;
      _camTarget.set(
        this.px + Math.sin(yaw) * lead,
        targetY,
        this.pz + Math.cos(yaw) * lead,
      );
    }

    // Dynamic FOV speed & nitro boost punch
    const boostKick = this.currentVehicle?.isBoosting ? 7.5 : 0;
    const targetFov =
      this.cameraMode === 'overhead'
        ? 52
        : inCar
          ? 58 + Math.min(12, speedAbs * 0.36) + boostKick
          : 54;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    if (!this.camInitDone) {
      this.camera.position.copy(_camPos);
      this.camInitDone = true;
    } else {
      const k = this.draggingOrbit ? 22 : this.cameraMode === 'overhead' ? 6.0 : inCar ? 8.5 : 14.0;
      const alpha = 1 - Math.exp(-k * dt);
      this.camera.position.lerp(_camPos, alpha);
    }

    // Decaying trauma^2 camera shake
    if (this.trauma > 0.005) {
      const mag = this.trauma * this.trauma * 0.65;
      this.camera.position.x += (Math.random() - 0.5) * mag;
      this.camera.position.y += (Math.random() - 0.5) * mag;
    }

    _v1.copy(_camTarget);
    _v2.copy(this.camera.position);
    this.camera.lookAt(_v1);
    void _v2;
  }

  private drawMinimap() {
    const c = this.minimapCanvas;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const w = c.width;
    const h = c.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.44; // pixels per world meter for the enlarged 592x592m metropolis

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#14202b';
    ctx.fillRect(0, 0, w, h);

    const toX = (wx: number) => cx + (wx - this.px) * scale;
    const toY = (wz: number) => cy + (wz - this.pz) * scale;

    // Island land mass
    ctx.fillStyle = '#252930';
    ctx.fillRect(toX(-ISLAND_HALF), toY(-ISLAND_HALF), ISLAND_HALF * 2 * scale, ISLAND_HALF * 2 * scale);

    // Central park green patch (matches 44x44 parkGrass centered at 30, -30)
    ctx.fillStyle = '#365233';
    ctx.fillRect(toX(8), toY(-52), 44 * scale, 44 * scale);

    // Roads
    ctx.fillStyle = '#434954';
    for (const r of ROAD_CENTERS) {
      ctx.fillRect(toX(r - ROAD_HALF_WIDTH), toY(-ISLAND_HALF), ROAD_HALF_WIDTH * 2 * scale, ISLAND_HALF * 2 * scale);
      ctx.fillRect(toX(-ISLAND_HALF), toY(r - ROAD_HALF_WIDTH), ISLAND_HALF * 2 * scale, ROAD_HALF_WIDTH * 2 * scale);
    }

    // Buildings
    ctx.fillStyle = '#181c22';
    for (const b of WORLD_BUILDINGS) {
      ctx.fillRect(toX(b.minX), toY(b.minZ), (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    }

    // Repair bays (green squares)
    ctx.fillStyle = '#5bb46c';
    for (const bay of REPAIR_BAYS) {
      ctx.fillRect(toX(bay.x) - 3.5, toY(bay.z) - 3.5, 7, 7);
    }

    // Vehicles (pulsing red/blue police radar blips when wanted)
    const policeFlash = Math.floor(this.elapsedSec * 6) % 2 === 0;
    for (const v of this.vehicles) {
      if (v === this.currentVehicle) continue;
      if (v.archetype.kind === 'police') {
        if (this.wantedStars > 0) {
          ctx.fillStyle = policeFlash ? '#ef4444' : '#3b82f6';
          ctx.fillRect(toX(v.x) - 3, toY(v.z) - 3, 6, 6);
        } else {
          ctx.fillStyle = '#3b82f6';
          ctx.fillRect(toX(v.x) - 2, toY(v.z) - 2, 4, 4);
        }
      } else {
        ctx.fillStyle = 'rgba(220,218,210,0.68)';
        ctx.fillRect(toX(v.x) - 2, toY(v.z) - 2, 4, 4);
      }
    }

    // Custom scanner waypoint (cyan diamond)
    if (this.waypoint) {
      const wx = THREE.MathUtils.clamp(toX(this.waypoint.x), 8, w - 8);
      const wy = THREE.MathUtils.clamp(toY(this.waypoint.z), 8, h - 8);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(wx, wy - 6);
      ctx.lineTo(wx + 5, wy);
      ctx.lineTo(wx, wy + 6);
      ctx.lineTo(wx - 5, wy);
      ctx.closePath();
      ctx.fill();
    }



    // Subtle player FOV cone
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.pRotY + Math.PI);
    ctx.fillStyle = 'rgba(242, 238, 228, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 26, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    // Player arrow at center
    ctx.fillStyle = '#f2eee4';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.8, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Crisp North ("С") compass badge at top border
    ctx.fillStyle = 'rgba(12, 16, 22, 0.85)';
    ctx.fillRect(cx - 7, 2, 14, 12);
    ctx.fillStyle = '#e5a93c';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('С', cx, 8.5);
  }

  private emitHud() {
    const nearestCar = this.findNearestStealableVehicle();
    const activeTarget = this.waypoint
      ? { x: this.waypoint.x, z: this.waypoint.z }
      : null;
    const objDist = activeTarget ? distXZ(this.px, this.pz, activeTarget.x, activeTarget.z) : null;
    const objBearing = activeTarget ? computeCompassBearing(this.px, this.pz, activeTarget.x, activeTarget.z) : 0;

    this.onHud({
      mode: this.mode,
      outcome: this.outcome,
      hp: Math.round(this.pHp),
      maxHp: 100,
      armor: Math.round(this.pArmor),
      cash: Math.round(this.cash),
      bestCash: Math.round(this.bestCash),
      wantedStars: this.wantedStars,
      stolenCount: this.stolenCount,
      speedKmh: this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 4.2) : 0,
      vehicleName: this.currentVehicle ? this.currentVehicle.archetype.name : null,
      vehicleHp: this.currentVehicle ? Math.round(this.currentVehicle.hp) : 0,
      vehicleMaxHp: this.currentVehicle ? this.currentVehicle.archetype.maxHp : 100,
      vehicleBurning: Boolean(this.currentVehicle && this.currentVehicle.fireCountdown > 0),
      gear: this.currentVehicle
        ? computeGearFromSpeed(this.currentVehicle.speed, this.currentVehicle.archetype.maxSpeed)
        : 'N',
      nitro: Math.round(this.nitro),
      interactPrompt:
        this.currentVehicle && this.currentVehicle.fireCountdown > 0
          ? 'Выпрыгнуть из горящей машины!'
          : nearestCar
            ? `Угнать: ${nearestCar.archetype.name}`
            : null,
      objectiveDistanceText: objDist !== null ? formatDistanceMeters(objDist) : null,
      objectiveBearingRad: objBearing,
      districtName: this.getCurrentDistrict(this.px, this.pz),
      waypointLabel: this.waypoint?.label ?? null,
      atmosphereId: this.atmosphereId,
      atmosphereLabel: ATMOSPHERE_PRESETS[this.atmosphereId].label,
      cameraMode: this.cameraMode,
      cameraModeLabel: CAMERA_MODE_LABELS[this.cameraMode],
      radioName: this.audio.getRadioName(),
      radioActive: this.audio.getRadioIndex() > 0,
      texturePackId: this.textures.getPack(),
      texturePackLabel: TEXTURE_PACK_LABELS[this.textures.getPack()],
      muted: this.audio.isMuted(),
      bannerText: this.bannerText,
      bannerTone: this.bannerTone,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.cleanupListeners();
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
