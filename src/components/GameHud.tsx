import { useEffect, useRef } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Search,
  X,
  Camera,
  Sun,
  Moon,
  CloudRain,
  Radio,
  Layers,
  Gamepad2,
  Phone,
} from 'lucide-react';
import type { HudSnapshot } from '../game/GameEngine';
import { MobileControls } from './MobileControls';

interface GameHudProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onBindMinimap: (canvas: HTMLCanvasElement | null) => void;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onCycleAtmosphere: () => void;
  onCycleRadio: () => void;
  onCycleTexturePack: () => void;
  onPause: () => void;
  onOpenScanner: () => void;
  phoneOpen: boolean;
  onTogglePhone: () => void;
  onClearWaypoint: () => void;
  onInteract: () => void;
  onTouchMove: (moveRight: number, moveFwd: number) => void;
  onTouchDrive: (steer: number, throttle: number) => void;
  onTouchSprint: (held: boolean) => void;
  onTouchBoost: (held: boolean) => void;
  onTouchHandbrake: (held: boolean) => void;
  onTouchJump: () => void;
  onTouchPunch: () => void;
  onTouchHorn: () => void;
}

function WantedStar({ active, small = false }: { active: boolean; small?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={small ? 'w-4 h-4' : 'w-5 h-5'} aria-hidden="true">
      <path
        d="M12 2.4l2.92 6.08 6.68.93-4.86 4.68 1.18 6.64L12 17.56l-5.92 3.17 1.18-6.64L2.4 9.41l6.68-.93L12 2.4z"
        fill={active ? '#e5a93c' : 'rgba(20, 24, 32, 0.72)'}
        stroke={active ? '#0c0f14' : 'rgba(242, 238, 228, 0.28)'}
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function GameHud({
  hud,
  showTouchControls,
  onToggleTouchControls,
  onBindMinimap,
  onToggleMute,
  onCycleCamera,
  onCycleAtmosphere,
  onCycleRadio,
  onCycleTexturePack,
  onPause,
  onOpenScanner,
  phoneOpen,
  onTogglePhone,
  onClearWaypoint,
  onInteract,
  onTouchMove,
  onTouchDrive,
  onTouchSprint,
  onTouchBoost,
  onTouchHandbrake,
  onTouchJump,
  onTouchPunch,
  onTouchHorn,
}: GameHudProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    onBindMinimap(minimapRef.current);
    return () => onBindMinimap(null);
  }, [onBindMinimap, showTouchControls]);

  const iconBtnClass = showTouchControls
    ? 'w-8 h-8 flex items-center justify-center hud-panel text-[#f2eee4] hover:border-[#e5a93c] hover:text-[#e5a93c] transition-colors cursor-pointer'
    : 'w-9 h-9 flex items-center justify-center hud-panel text-[#f2eee4] hover:border-[#e5a93c] hover:text-[#e5a93c] transition-colors cursor-pointer';

  const iconSize = showTouchControls ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div
      className={`fixed inset-0 z-10 pointer-events-none flex flex-col justify-between ${
        showTouchControls ? 'mobile-hud-safe' : 'p-4 md:p-5'
      }`}
    >
      {/* Top Row */}
      <div className="flex items-start justify-between gap-2 md:gap-4 w-full min-w-0">
        {/* Top-Left: On mobile touch mode, Minimap moves here so joystick stays unobstructed */}
        <div className={showTouchControls ? 'flex flex-col gap-1.5 flex-1 min-w-0' : 'max-w-sm'}>
          {showTouchControls && (
            <div className="flex items-start gap-2">
              <div className="flex flex-col gap-0.5 shrink-0">
                <div className="hud-panel p-0.5 w-[76px] h-[76px] sm:w-[92px] sm:h-[92px]">
                  <canvas
                    ref={minimapRef}
                    width={164}
                    height={164}
                    className="w-full h-full block"
                    aria-label="Миникарта города"
                  />
                </div>
                <span className="text-[9px] font-semibold tracking-wider text-[#f2eee4]/85 uppercase hud-text-stroke truncate max-w-[82px] sm:max-w-[96px]">
                  {hud.districtName}
                </span>
              </div>
            </div>
          )}

          {hud.waypointLabel && (
            <div className="inline-flex items-center gap-1.5 bg-[#111b24]/92 border border-[#38bdf8]/50 px-2.5 py-1 pointer-events-auto max-w-[220px]">
              <span className="text-[11px] font-semibold text-[#38bdf8] truncate">
                Метка: {hud.waypointLabel}
                {hud.objectiveDistanceText ? ` · ${hud.objectiveDistanceText}` : ''}
              </span>
              <button
                type="button"
                aria-label="Сбросить метку"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClearWaypoint();
                }}
                className="text-[#f2eee4]/70 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Top-Right: Utility Buttons + Cash/Health/Armor/Wanted */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div
            className={`pointer-events-auto ${
              showTouchControls
                ? 'grid grid-cols-4 gap-1 sm:flex sm:flex-nowrap sm:items-center sm:gap-1.5'
                : 'flex items-center gap-1.5'
            }`}
          >
            <button
              type="button"
              tabIndex={-1}
              aria-label={phoneOpen ? 'Закрыть телефон' : 'Открыть телефон'}
              aria-pressed={phoneOpen}
              title="Телефон [P]"
              data-testid="toggle-phone"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePhone();
              }}
              className={`${iconBtnClass} ${
                phoneOpen ? 'border-[#e5a93c] bg-[#e5a93c]/20 text-[#e5a93c]' : ''
              }`}
            >
              <Phone className={iconSize} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={showTouchControls ? 'Скрыть сенсорное управление' : 'Показать сенсорное управление'}
              aria-pressed={showTouchControls}
              title={showTouchControls ? 'Сенсорное управление: вкл' : 'Сенсорное управление: выкл'}
              data-testid="toggle-touch-controls"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchControls();
              }}
              className={`${iconBtnClass} ${
                showTouchControls ? 'border-[#e5a93c]/80 text-[#e5a93c]' : ''
              }`}
            >
              <Gamepad2 className={iconSize} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Камера: ${hud.cameraModeLabel}`}
              title={`Камера: ${hud.cameraModeLabel} [C]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className={iconBtnClass}
            >
              <Camera className={iconSize} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Погода: ${hud.atmosphereLabel}`}
              title={`Погода: ${hud.atmosphereLabel} [V]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleAtmosphere();
              }}
              className={iconBtnClass}
            >
              {hud.atmosphereId === 'night' ? (
                <Moon className={`${iconSize} text-[#93c5fd]`} />
              ) : hud.atmosphereId === 'rain' ? (
                <CloudRain className={`${iconSize} text-[#38bdf8]`} />
              ) : (
                <Sun className={`${iconSize} text-[#f5b961]`} />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Текстур-пак: ${hud.texturePackLabel}`}
              title={`Текстур-пак: ${hud.texturePackLabel} [T]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleTexturePack();
              }}
              className={`${iconBtnClass} ${
                hud.texturePackId === 'neon'
                  ? 'border-[#38e8ff]/70 text-[#38e8ff]'
                  : hud.texturePackId === 'hd'
                    ? 'border-[#e5a93c]/60 text-[#e5a93c]'
                    : ''
              }`}
            >
              <Layers className={iconSize} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Радио: ${hud.radioName}`}
              title={`Радио: ${hud.radioName} [R]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleRadio();
              }}
              className={`${iconBtnClass} ${
                hud.radioActive ? 'border-[#e5a93c]/70 text-[#e5a93c]' : ''
              }`}
            >
              <Radio className={iconSize} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Открыть сканер и поиск"
              title="Сканер [Tab]"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenScanner();
              }}
              className={iconBtnClass}
            >
              <Search className={iconSize} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Включить звук' : 'Выключить звук'}
              title="Звук [M]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className={iconBtnClass}
            >
              {hud.muted ? (
                <VolumeX className={`${iconSize} text-[#ef4444]`} />
              ) : (
                <Volume2 className={iconSize} />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Пауза"
              title="Пауза [Esc]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className={iconBtnClass}
            >
              <Pause className={iconSize} />
            </button>
          </div>

          {/* Cash readout */}
          <div
            data-testid="hud-cash"
            className={`font-mono font-bold text-[#76c982] tabular-nums leading-none hud-text-stroke ${
              showTouchControls ? 'text-xl sm:text-2xl' : 'text-2xl md:text-3xl'
            }`}
          >
            ${hud.cash.toLocaleString('ru-RU')}
          </div>

          {/* Health & Armor horizontal sockets */}
          <div className={`flex flex-col gap-1 ${showTouchControls ? 'w-28 sm:w-36' : 'w-40'}`}>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-[10px] tracking-wider text-[#f2eee4]/80 w-5 text-right hud-text-stroke">
                ОЗ
              </span>
              <div className="flex-1 h-2 bg-[#0c1016]/90 border border-[#f2eee4]/25 overflow-hidden">
                <div
                  className="h-full bg-[#5bb46c] transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.hp / hud.maxHp))})` }}
                />
              </div>
              <span className="font-mono text-[10px] tabular-nums text-[#f2eee4]/90 w-6 hud-text-stroke">
                {hud.hp}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-[10px] tracking-wider text-[#f2eee4]/80 w-5 text-right hud-text-stroke">
                БР
              </span>
              <div className="flex-1 h-1.5 bg-[#0c1016]/90 border border-[#f2eee4]/25 overflow-hidden">
                <div
                  className="h-full bg-[#4d9ad4] transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.armor / 100))})` }}
                />
              </div>
              <span className="font-mono text-[10px] tabular-nums text-[#f2eee4]/90 w-6 hud-text-stroke">
                {hud.armor}
              </span>
            </div>
          </div>

          {/* Wanted Level Stars */}
          <div className="flex items-center gap-0.5" aria-label={`Уровень розыска ${hud.wantedStars} из 4`}>
            {[1, 2, 3, 4].map((star) => (
              <WantedStar key={star} active={hud.wantedStars >= star} small={showTouchControls} />
            ))}
          </div>

          {/* Compact mobile Speedometer tucked under Wanted Stars when driving */}
          {showTouchControls && hud.vehicleName && (
            <div
              className={`hud-panel px-2.5 py-1.5 text-right min-w-[116px] ${
                hud.vehicleBurning ? 'border-[#ef4444]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] font-bold bg-[#e5a93c] text-[#0c1016] px-1 leading-tight">
                  {hud.gear}
                </span>
                <span className="font-display text-[10px] tracking-wider text-[#e5a93c] uppercase truncate max-w-[78px]">
                  {hud.vehicleName}
                </span>
              </div>
              <div className="flex items-baseline justify-end gap-1 mt-0.5">
                <span className="font-mono text-xl font-bold tabular-nums text-[#f2eee4] leading-none">
                  {hud.speedKmh}
                </span>
                <span className="font-body text-[9px] text-[#f2eee4]/65">км/ч</span>
              </div>
              <div className="mt-1 flex flex-col gap-0.5">
                <div className="flex items-center gap-1">
                  <span className="font-mono text-[8px] text-[#38bdf8] w-4 text-right">N2</span>
                  <div className="flex-1 h-1 bg-[#0c1016] border border-[#f2eee4]/20 overflow-hidden">
                    <div
                      className="h-full bg-[#38bdf8] transition-transform duration-100 origin-left"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.nitro / 100))})` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span
                    className={`font-mono text-[8px] w-4 text-right ${
                      hud.vehicleBurning ? 'text-[#ef4444] font-bold' : 'text-[#e5a93c]'
                    }`}
                  >
                    {hud.vehicleBurning ? 'ОГ' : 'HP'}
                  </span>
                  <div className="flex-1 h-1 bg-[#0c1016] border border-[#f2eee4]/20 overflow-hidden">
                    <div
                      className={`h-full transition-transform duration-150 origin-left ${
                        hud.vehicleHp < hud.vehicleMaxHp * 0.35 ? 'bg-[#ef4444]' : 'bg-[#e5a93c]'
                      }`}
                      style={{
                        transform: `scaleX(${Math.max(0, Math.min(1, hud.vehicleHp / hud.vehicleMaxHp))})`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Center Event Banner (transient) */}
      {hud.bannerText && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 pointer-events-none max-w-[90vw] ${
            showTouchControls ? 'top-[32%] sm:top-16' : 'top-16'
          }`}
        >
          <div
            className={`font-display tracking-wider px-4 py-1 hud-text-stroke uppercase text-center ${
              showTouchControls ? 'text-base sm:text-xl' : 'text-xl md:text-2xl'
            } ${
              hud.bannerTone === 'green'
                ? 'text-[#76c982]'
                : hud.bannerTone === 'red'
                  ? 'text-[#f87171]'
                  : 'text-[#e5a93c]'
            }`}
          >
            {hud.bannerText}
          </div>
        </div>
      )}

      {/* Touch Mode Interact Prompt positioned above joystick/pedals */}
      {showTouchControls && hud.interactPrompt && (
        <div className="fixed inset-x-0 bottom-[168px] sm:bottom-[142px] pointer-events-none flex flex-col items-center gap-1.5 px-4">
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto hud-panel px-3 py-1 border-[#e5a93c]/70 flex items-center gap-2 cursor-pointer"
          >
            <span className="font-body text-xs font-semibold text-[#f2eee4]">{hud.interactPrompt}</span>
          </button>
        </div>
      )}

      {/* Desktop Bottom Row */}
      {!showTouchControls && (
        <div className="flex items-end justify-between gap-4">
          {/* Bottom-Left: Corner Radar Minimap */}
          <div className="flex flex-col gap-1">
            <div className="hud-panel p-1 w-[156px] h-[156px] md:w-[172px] md:h-[172px]">
              <canvas
                ref={minimapRef}
                width={164}
                height={164}
                className="w-full h-full block"
                aria-label="Миникарта города"
              />
            </div>
            <div className="flex items-center justify-between gap-2 pl-0.5">
              <span className="text-[11px] font-semibold tracking-wider text-[#f2eee4]/85 uppercase hud-text-stroke">
                {hud.districtName}
              </span>
              {hud.radioActive && (
                <span className="text-[10px] font-mono text-[#e5a93c] hud-text-stroke truncate max-w-[92px]">
                  {hud.radioName}
                </span>
              )}
            </div>
          </div>

          {/* Bottom-Center: Car Steal Prompt */}
          <div className="flex flex-col items-center gap-2 max-w-lg flex-1 pb-1">
            {hud.interactPrompt && (
              <button
                type="button"
                onClick={onInteract}
                className="pointer-events-auto hud-panel px-4 py-2 border-[#e5a93c]/70 flex items-center gap-2.5 hover:border-[#e5a93c] cursor-pointer"
              >
                <span className="font-mono text-xs font-bold bg-[#e5a93c] text-[#0e1116] px-1.5 py-0.5">
                  E
                </span>
                <span className="font-body text-sm font-semibold text-[#f2eee4]">
                  {hud.interactPrompt}
                </span>
              </button>
            )}
          </div>

          {/* Bottom-Right: Speedometer when driving */}
          <div className="min-w-[140px] flex flex-col items-end">
            {hud.vehicleName ? (
              <div
                className={`hud-panel px-4 py-2.5 text-right min-w-[168px] ${
                  hud.vehicleBurning ? 'border-[#ef4444]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold bg-[#e5a93c] text-[#0c1016] px-1.5 py-0.5 leading-none">
                    {hud.gear}
                  </span>
                  <span className="font-display text-xs tracking-wider text-[#e5a93c] uppercase">
                    {hud.vehicleName}
                  </span>
                </div>
                <div className="flex items-baseline justify-end gap-1.5 mt-1">
                  <span className="font-mono text-3xl font-bold tabular-nums text-[#f2eee4] leading-none">
                    {hud.speedKmh}
                  </span>
                  <span className="font-body text-[11px] text-[#f2eee4]/65">км/ч</span>
                </div>
                <div className="mt-2 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] text-[#38bdf8] w-5 text-right">N2O</span>
                    <div className="flex-1 h-1.5 bg-[#0c1016] border border-[#f2eee4]/20 overflow-hidden">
                      <div
                        className="h-full bg-[#38bdf8] transition-transform duration-100 origin-left"
                        style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.nitro / 100))})` }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono text-[9px] w-5 text-right ${
                        hud.vehicleBurning ? 'text-[#ef4444] font-bold' : 'text-[#e5a93c]'
                      }`}
                    >
                      {hud.vehicleBurning ? 'ОГН' : 'HP'}
                    </span>
                    <div className="flex-1 h-1.5 bg-[#0c1016] border border-[#f2eee4]/20 overflow-hidden">
                      <div
                        className={`h-full transition-transform duration-150 origin-left ${
                          hud.vehicleHp < hud.vehicleMaxHp * 0.35 ? 'bg-[#ef4444]' : 'bg-[#e5a93c]'
                        }`}
                        style={{
                          transform: `scaleX(${Math.max(0, Math.min(1, hud.vehicleHp / hud.vehicleMaxHp))})`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-right text-[11px] text-[#f2eee4]/70 hud-text-stroke leading-relaxed">
                <div>Угнано: {hud.stolenCount}</div>
                <div className="text-[#e5a93c]/85">
                  {hud.atmosphereLabel} · {hud.cameraModeLabel}
                </div>
                <div className="text-[#38bdf8]/85">Пак: {hud.texturePackLabel} [T]</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Multi-touch Controls Overlay */}
      {showTouchControls && (
        <MobileControls
          inVehicle={Boolean(hud.vehicleName)}
          canInteract={Boolean(hud.interactPrompt)}
          vehicleBurning={hud.vehicleBurning}
          nitro={hud.nitro}
          onMove={onTouchMove}
          onDrive={onTouchDrive}
          onSprint={onTouchSprint}
          onBoost={onTouchBoost}
          onHandbrake={onTouchHandbrake}
          onJump={onTouchJump}
          onPunch={onTouchPunch}
          onHorn={onTouchHorn}
          onInteract={onInteract}
        />
      )}
    </div>
  );
}

