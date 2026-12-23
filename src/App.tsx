import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine, type HudSnapshot } from './game/GameEngine';
import type { CatalogItem } from './shared/catalog';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { ScannerModal } from './components/ScannerModal';
import { PhoneModal } from './components/PhoneModal';
import { GameOverModal, PauseModal } from './components/StatusModals';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  outcome: null,
  hp: 100,
  maxHp: 100,
  armor: 35,
  cash: 500,
  bestCash: 500,
  wantedStars: 0,
  stolenCount: 0,
  speedKmh: 0,
  vehicleName: null,
  vehicleHp: 0,
  vehicleMaxHp: 100,
  vehicleBurning: false,
  gear: 'N',
  nitro: 100,
  interactPrompt: null,
  objectiveDistanceText: null,
  objectiveBearingRad: 0,
  districtName: 'Промзона и доки',
  waypointLabel: null,
  atmosphereId: 'sunset',
  atmosphereLabel: 'Закат',
  cameraMode: 'chase',
  cameraModeLabel: 'Погоня',
  radioName: 'Выкл',
  radioActive: false,
  texturePackId: 'hd',
  texturePackLabel: 'HD Фото',
  muted: false,
  bannerText: null,
  bannerTone: null,
};

function detectTouchMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem('sector3_touch_controls');
    if (saved === '1') return true;
    if (saved === '0') return false;
  } catch {
    // Ignore storage errors
  }
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = navigator.maxTouchPoints > 0;
  return coarse || hasTouch || window.innerWidth <= 900;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => detectTouchMode());

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new GameEngine(el, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setScannerOpen(scannerOpen);
  }, [scannerOpen]);

  useEffect(() => {
    engineRef.current?.setPhoneOpen(phoneOpen);
  }, [phoneOpen]);

  // Global hotkeys: Tab = Scanner, P = Phone, Escape = Close overlays
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (e.code === 'Tab') {
        e.preventDefault();
        setPhoneOpen(false);
        setScannerOpen((prev) => !prev);
      } else if (e.code === 'KeyP' && !isInput && hud.mode === 'playing' && !scannerOpen) {
        e.preventDefault();
        setPhoneOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        if (scannerOpen) {
          e.preventDefault();
          setScannerOpen(false);
        } else if (phoneOpen) {
          e.preventDefault();
          setPhoneOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scannerOpen, phoneOpen, hud.mode]);

  const handleBindMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleSetWaypoint = useCallback((item: CatalogItem) => {
    engineRef.current?.setWaypoint(item.x, item.z, item.title);
    if (engineRef.current && hud.mode === 'title') {
      engineRef.current.startGame(false);
    }
  }, [hud.mode]);

  const handleToggleTouchControls = useCallback(() => {
    setShowTouchControls((prev) => {
      const next = !prev;
      if (!next) engineRef.current?.resetTouchInput();
      try {
        localStorage.setItem('sector3_touch_controls', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleTouchMove = useCallback((r: number, f: number) => engineRef.current?.setTouchMove(r, f), []);
  const handleTouchDrive = useCallback((s: number, t: number) => engineRef.current?.setTouchDrive(s, t), []);
  const handleTouchSprint = useCallback((held: boolean) => engineRef.current?.setTouchSprint(held), []);
  const handleTouchBoost = useCallback((held: boolean) => engineRef.current?.setTouchBoost(held), []);
  const handleTouchHandbrake = useCallback((held: boolean) => engineRef.current?.setTouchHandbrake(held), []);
  const handleTouchJump = useCallback(() => engineRef.current?.triggerTouchJump(), []);
  const handleTouchPunch = useCallback(() => engineRef.current?.triggerTouchPunch(), []);
  const handleTouchHorn = useCallback(() => engineRef.current?.triggerTouchHorn(), []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1116]">
      {/* Isolated WebGL canvas host */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {hud.mode === 'title' && !scannerOpen && (
        <TitleOverlay
          onStart={() => engineRef.current?.startGame(true)}
          onOpenScanner={() => setScannerOpen(true)}
        />
      )}

      {hud.mode === 'playing' && (
        <GameHud
          hud={hud}
          showTouchControls={showTouchControls && !scannerOpen}
          onToggleTouchControls={handleToggleTouchControls}
          onBindMinimap={handleBindMinimap}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onCycleAtmosphere={() => engineRef.current?.cycleAtmosphere()}
          onCycleRadio={() => engineRef.current?.cycleRadio()}
          onCycleTexturePack={() => engineRef.current?.cycleTexturePack()}
          onPause={() => engineRef.current?.pauseGame()}
          onOpenScanner={() => setScannerOpen(true)}
          phoneOpen={phoneOpen}
          onTogglePhone={() => setPhoneOpen((prev) => !prev)}
          onClearWaypoint={() => engineRef.current?.clearWaypoint()}
          onInteract={() => engineRef.current?.triggerInteractFromUI()}
          onTouchMove={handleTouchMove}
          onTouchDrive={handleTouchDrive}
          onTouchSprint={handleTouchSprint}
          onTouchBoost={handleTouchBoost}
          onTouchHandbrake={handleTouchHandbrake}
          onTouchJump={handleTouchJump}
          onTouchPunch={handleTouchPunch}
          onTouchHorn={handleTouchHorn}
        />
      )}

      {hud.mode === 'playing' && phoneOpen && !scannerOpen && (
        <PhoneModal
          hud={hud}
          onClose={() => setPhoneOpen(false)}
          onSpawnVehicle={(kind) => engineRef.current?.spawnVehicleNearPlayer(kind)}
          onRepairAndClear={() => engineRef.current?.callMechanicRepair()}
          onHealFull={() => engineRef.current?.triggerPhoneHeal()}
          onSetWaypoint={(x, z, label) => engineRef.current?.setWaypoint(x, z, label)}
          onCycleAtmosphere={() => engineRef.current?.cycleAtmosphere()}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onCycleRadio={() => engineRef.current?.cycleRadio()}
          onCycleTexturePack={() => engineRef.current?.cycleTexturePack()}
          onOpenScanner={() => {
            setPhoneOpen(false);
            setScannerOpen(true);
          }}
        />
      )}

      {hud.mode === 'paused' && !scannerOpen && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => engineRef.current?.restartGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {hud.mode === 'gameover' && !scannerOpen && (
        <GameOverModal
          hud={hud}
          onRestart={() => engineRef.current?.restartGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {scannerOpen && (
        <ScannerModal
          onClose={() => setScannerOpen(false)}
          onSetWaypoint={handleSetWaypoint}
        />
      )}
    </div>
  );
}
