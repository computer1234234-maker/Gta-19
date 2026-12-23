import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Flame,
  Hand,
  LogOut,
  Megaphone,
  Zap,
} from 'lucide-react';
import { computeJoystickVector } from '../game/rules';

export interface MobileControlsProps {
  inVehicle: boolean;
  canInteract: boolean;
  vehicleBurning: boolean;
  nitro: number;
  onMove: (moveRight: number, moveFwd: number) => void;
  onDrive: (steer: number, throttle: number) => void;
  onSprint: (held: boolean) => void;
  onBoost: (held: boolean) => void;
  onHandbrake: (held: boolean) => void;
  onJump: () => void;
  onPunch: () => void;
  onHorn: () => void;
  onInteract: () => void;
}

const JOYSTICK_RADIUS = 44;

function VirtualJoystick({
  onMove,
}: {
  onMove: (moveRight: number, moveFwd: number) => void;
}) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const resetStick = useCallback(() => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  }, [onMove]);

  useEffect(() => {
    return () => {
      onMove(0, 0);
    };
  }, [onMove]);

  const applyClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const dx = clientX - centerRef.current.x;
      const dy = clientY - centerRef.current.y;
      const vec = computeJoystickVector(dx, dy, JOYSTICK_RADIUS, 0.14);
      setKnob({ x: vec.clampedDx, y: vec.clampedDy, active: vec.active });
      onMove(vec.x, vec.y);
    },
    [onMove],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.stopPropagation();
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerIdRef.current = e.pointerId;
    centerRef.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture support
    }
    applyClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    applyClientPoint(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    resetStick();
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Джойстик движения"
      data-testid="mobile-joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className="touch-control pointer-events-auto relative w-[124px] h-[124px] rounded-full bg-[#0c1016]/60 border-2 border-[#f2eee4]/28 flex items-center justify-center shadow-[0_6px_22px_rgba(0,0,0,0.45)]"
    >
      {/* Subtle crosshairs / directional cues */}
      <div className="absolute inset-2 rounded-full border border-[#f2eee4]/10 pointer-events-none" />
      <ArrowUp className="absolute top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 text-[#f2eee4]/35 pointer-events-none" />
      <ArrowDown className="absolute bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 text-[#f2eee4]/35 pointer-events-none" />
      <ChevronLeft className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#f2eee4]/35 pointer-events-none" />
      <ChevronRight className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#f2eee4]/35 pointer-events-none" />

      {/* Thumb nub */}
      <div
        className={`w-12 h-12 rounded-full border-2 transition-colors pointer-events-none ${
          knob.active
            ? 'bg-[#e5a93c]/85 border-[#f2eee4] shadow-[0_0_16px_rgba(229,169,60,0.55)]'
            : 'bg-[#1c232d]/88 border-[#e5a93c]/75'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
}

interface HoldButtonProps {
  label: string;
  ariaLabel: string;
  testId?: string;
  className?: string;
  activeClassName?: string;
  onHoldChange: (held: boolean) => void;
  children: React.ReactNode;
}

function HoldButton({
  label,
  ariaLabel,
  testId,
  className = '',
  activeClassName = 'border-[#e5a93c] bg-[#e5a93c]/30 text-[#e5a93c]',
  onHoldChange,
  children,
}: HoldButtonProps) {
  const [held, setHeld] = useState(false);
  const pointerIdRef = useRef<number | null>(null);
  const onHoldChangeRef = useRef(onHoldChange);
  onHoldChangeRef.current = onHoldChange;

  useEffect(() => {
    return () => {
      onHoldChangeRef.current(false);
    };
  }, []);

  const release = useCallback(
    (e?: React.PointerEvent<HTMLButtonElement>) => {
      if (e && pointerIdRef.current !== null && e.pointerId !== pointerIdRef.current) return;
      if (pointerIdRef.current === null) return;
      pointerIdRef.current = null;
      setHeld(false);
      onHoldChangeRef.current(false);
    },
    [],
  );

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={ariaLabel}
      aria-pressed={held}
      data-testid={testId}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer errors
        }
        setHeld(true);
        onHoldChange(true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={() => release()}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-control pointer-events-auto flex flex-col items-center justify-center border transition-colors cursor-pointer ${
        held ? activeClassName : 'bg-[#0f1319]/78 border-[#f2eee4]/24 text-[#f2eee4]'
      } ${className}`}
    >
      <span className="pointer-events-none flex flex-col items-center justify-center">
        {children}
        <span className="font-display text-[10px] tracking-wider uppercase leading-none mt-0.5">
          {label}
        </span>
      </span>
    </button>
  );
}

export function MobileControls({
  inVehicle,
  canInteract,
  vehicleBurning,
  nitro,
  onMove,
  onDrive,
  onSprint,
  onBoost,
  onHandbrake,
  onJump,
  onPunch,
  onHorn,
  onInteract,
}: MobileControlsProps) {
  const steerRef = useRef(0);
  const throttleRef = useRef(0);
  const gasHeldRef = useRef(false);
  const brakeHeldRef = useRef(false);
  const steerBoxRef = useRef<HTMLDivElement | null>(null);
  const steerPointerRef = useRef<number | null>(null);
  const [steerUi, setSteerUi] = useState(0);

  const emitDrive = useCallback(
    (nextSteer: number, nextThrottle: number) => {
      steerRef.current = nextSteer;
      throttleRef.current = nextThrottle;
      onDrive(nextSteer, nextThrottle);
    },
    [onDrive],
  );

  // Cleanly release steering/throttle if mode switches between foot & vehicle
  useEffect(() => {
    steerPointerRef.current = null;
    steerRef.current = 0;
    throttleRef.current = 0;
    gasHeldRef.current = false;
    brakeHeldRef.current = false;
    setSteerUi(0);
    onDrive(0, 0);
    onMove(0, 0);
    onSprint(false);
    onBoost(false);
    onHandbrake(false);
  }, [inVehicle, onDrive, onMove, onSprint, onBoost, onHandbrake]);

  const handleGasHold = useCallback(
    (held: boolean) => {
      gasHeldRef.current = held;
      const next = (gasHeldRef.current ? 1 : 0) - (brakeHeldRef.current ? 1 : 0);
      emitDrive(steerRef.current, next);
    },
    [emitDrive],
  );

  const handleBrakeHold = useCallback(
    (held: boolean) => {
      brakeHeldRef.current = held;
      const next = (gasHeldRef.current ? 1 : 0) - (brakeHeldRef.current ? 1 : 0);
      emitDrive(steerRef.current, next);
    },
    [emitDrive],
  );

  const updateSteerFromPointer = useCallback(
    (clientX: number) => {
      const rect = steerBoxRef.current?.getBoundingClientRect();
      if (!rect) return;
      const rel = (clientX - rect.left) / Math.max(1, rect.width);
      // Left half -> +1 (left), Right half -> -1 (right)
      const nextSteer = rel < 0.5 ? 1 : -1;
      setSteerUi(nextSteer);
      emitDrive(nextSteer, throttleRef.current);
    },
    [emitDrive],
  );

  const releaseSteer = useCallback(
    (e?: React.PointerEvent<HTMLDivElement>) => {
      if (e && steerPointerRef.current !== null && e.pointerId !== steerPointerRef.current) return;
      steerPointerRef.current = null;
      setSteerUi(0);
      emitDrive(0, throttleRef.current);
    },
    [emitDrive],
  );

  if (inVehicle) {
    return (
      <div
        className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between gap-2 mobile-hud-safe"
        data-testid="mobile-controls-driving"
      >
        {/* Bottom-Left: Wide GTA Mobile Steering Pads (supports thumb slide) */}
        <div
          ref={steerBoxRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (steerPointerRef.current !== null) return;
            steerPointerRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic capture failures
            }
            updateSteerFromPointer(e.clientX);
          }}
          onPointerMove={(e) => {
            if (e.pointerId !== steerPointerRef.current) return;
            e.stopPropagation();
            updateSteerFromPointer(e.clientX);
          }}
          onPointerUp={releaseSteer}
          onPointerCancel={releaseSteer}
          onLostPointerCapture={() => releaseSteer()}
          className="touch-control pointer-events-auto flex items-stretch gap-2"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Поворот влево"
            aria-pressed={steerUi > 0}
            data-testid="mobile-steer-left"
            className={`touch-control w-[66px] h-[68px] sm:w-[74px] sm:h-[74px] flex items-center justify-center border-2 transition-colors ${
              steerUi > 0
                ? 'bg-[#e5a93c]/35 border-[#e5a93c] text-[#e5a93c]'
                : 'bg-[#0f1319]/78 border-[#f2eee4]/28 text-[#f2eee4]'
            }`}
          >
            <ChevronLeft className="w-9 h-9" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Поворот вправо"
            aria-pressed={steerUi < 0}
            data-testid="mobile-steer-right"
            className={`touch-control w-[66px] h-[68px] sm:w-[74px] sm:h-[74px] flex items-center justify-center border-2 transition-colors ${
              steerUi < 0
                ? 'bg-[#e5a93c]/35 border-[#e5a93c] text-[#e5a93c]'
                : 'bg-[#0f1319]/78 border-[#f2eee4]/28 text-[#f2eee4]'
            }`}
          >
            <ChevronRight className="w-9 h-9" />
          </button>
        </div>

        {/* Bottom-Right: Vehicle Pedals & Actions */}
        <div className="flex flex-col items-end gap-2">
          {/* Upper utility row: Horn, Exit, Drift, Nitro */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Сигнал"
              data-testid="mobile-horn"
              onPointerDown={(e) => {
                e.stopPropagation();
                onHorn();
              }}
              className="touch-control pointer-events-auto w-11 h-11 bg-[#0f1319]/78 border border-[#f2eee4]/25 active:border-[#e5a93c] active:text-[#e5a93c] flex flex-col items-center justify-center text-[#f2eee4]"
            >
              <Megaphone className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={vehicleBurning ? 'Выпрыгнуть из машины' : 'Выйти из машины'}
              data-testid="mobile-exit"
              onPointerDown={(e) => {
                e.stopPropagation();
                onInteract();
              }}
              className={`touch-control pointer-events-auto h-11 px-2.5 border flex flex-col items-center justify-center ${
                vehicleBurning
                  ? 'bg-[#ef4444]/35 border-[#ef4444] text-[#fecaca]'
                  : 'bg-[#0f1319]/78 border-[#e5a93c]/55 text-[#e5a93c]'
              }`}
            >
              {vehicleBurning ? <Flame className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
              <span className="font-display text-[9px] tracking-wider uppercase leading-none mt-0.5">
                {vehicleBurning ? 'ПРЫГ' : 'ВЫХ'}
              </span>
            </button>

            <HoldButton
              label="Дрифт"
              ariaLabel="Ручной тормоз и дрифт"
              testId="mobile-drift"
              onHoldChange={onHandbrake}
              className="w-12 h-11"
              activeClassName="border-[#ef4444] bg-[#ef4444]/30 text-[#fca5a5]"
            >
              <Hand className="w-4 h-4" />
            </HoldButton>

            <HoldButton
              label="N2O"
              ariaLabel="Нитро ускорение"
              testId="mobile-nitro"
              onHoldChange={onBoost}
              className={`w-12 h-11 ${nitro > 1 ? 'border-[#38bdf8]/60 text-[#38bdf8]' : 'opacity-50'}`}
              activeClassName="border-[#38bdf8] bg-[#38bdf8]/35 text-[#e0f2fe]"
            >
              <Zap className="w-4 h-4" />
            </HoldButton>
          </div>

          {/* Primary pedals: Brake/Reverse + tall Gas */}
          <div className="flex items-end gap-2">
            <HoldButton
              label="Тормоз"
              ariaLabel="Тормоз и задний ход"
              testId="mobile-brake"
              onHoldChange={handleBrakeHold}
              className="w-[62px] h-[66px] sm:w-[68px] sm:h-[72px] border-2"
              activeClassName="border-[#ef4444] bg-[#ef4444]/35 text-[#fecaca]"
            >
              <ArrowDown className="w-6 h-6" />
            </HoldButton>

            <HoldButton
              label="Газ"
              ariaLabel="Газ"
              testId="mobile-gas"
              onHoldChange={handleGasHold}
              className="w-[70px] h-[90px] sm:w-[76px] sm:h-[96px] border-2 border-[#76c982]/65 text-[#9ee0a8]"
              activeClassName="border-[#76c982] bg-[#5bb46c]/40 text-white"
            >
              <ArrowUp className="w-7 h-7" />
            </HoldButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between gap-2 mobile-hud-safe"
      data-testid="mobile-controls-foot"
    >
      {/* Bottom-Left: Virtual Analog Movement Joystick */}
      <VirtualJoystick onMove={onMove} />

      {/* Bottom-Right: On-Foot Action Buttons */}
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <HoldButton
            label="Бег"
            ariaLabel="Бег"
            testId="mobile-sprint"
            onHoldChange={onSprint}
            className="w-13 h-12 rounded-full"
            activeClassName="border-[#38bdf8] bg-[#38bdf8]/35 text-[#e0f2fe]"
          >
            <Zap className="w-4 h-4" />
          </HoldButton>

          <button
            type="button"
            tabIndex={-1}
            aria-label={canInteract ? 'Угнать или сесть в машину' : 'Сесть в ближайшую машину'}
            data-testid="mobile-enter-car"
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className={`touch-control pointer-events-auto w-14 h-12 rounded-full border-2 flex flex-col items-center justify-center transition-colors ${
              canInteract
                ? 'bg-[#e5a93c] border-[#f2eee4] text-[#0e1116] shadow-[0_0_16px_rgba(229,169,60,0.55)]'
                : 'bg-[#0f1319]/78 border-[#f2eee4]/24 text-[#f2eee4]/80'
            }`}
          >
            <CarFront className="w-5 h-5" />
            <span className="font-display text-[9px] tracking-wider uppercase leading-none mt-0.5">
              Авто
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Прыжок"
            data-testid="mobile-jump"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="touch-control pointer-events-auto w-14 h-14 rounded-full bg-[#0f1319]/78 border-2 border-[#f2eee4]/28 active:border-[#e5a93c] active:bg-[#e5a93c]/25 flex flex-col items-center justify-center text-[#f2eee4]"
          >
            <ArrowUp className="w-5 h-5" />
            <span className="font-display text-[9px] tracking-wider uppercase leading-none mt-0.5">
              Прыж
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Удар"
            data-testid="mobile-punch"
            onPointerDown={(e) => {
              e.stopPropagation();
              onPunch();
            }}
            className="touch-control pointer-events-auto w-16 h-16 rounded-full bg-[#c95838]/85 border-2 border-[#f2eee4]/55 active:bg-[#e5a93c] active:text-[#0e1116] flex flex-col items-center justify-center text-[#f2eee4] shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
          >
            <span className="font-display text-xs font-bold tracking-wider uppercase">
              Удар
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
