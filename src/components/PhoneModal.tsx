import { useState } from 'react';
import {
  Car,
  Wrench,
  MapPin,
  HeartPulse,
  CloudRain,
  Camera,
  Radio,
  Layers,
  Search,
  X,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { VEHICLE_ARCHETYPES, type VehicleKind } from '../shared/catalog';
import type { HudSnapshot } from '../game/GameEngine';

interface PhoneModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onSpawnVehicle: (kind: VehicleKind) => void;
  onRepairAndClear: () => void;
  onHealFull: () => void;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onCycleAtmosphere: () => void;
  onCycleCamera: () => void;
  onCycleRadio: () => void;
  onCycleTexturePack: () => void;
  onOpenScanner: () => void;
}

type PhoneTab = 'cars' | 'service' | 'system' | 'dial';

const CALLABLE_VEHICLES: VehicleKind[] = [
  'coupe',
  'muscle',
  'suv',
  'limo',
  'ambulance',
  'bus',
  'police',
  'taxi',
  'truck',
];

const QUICK_PINS = [
  { label: 'Деловой центр', x: -30, z: -30 },
  { label: 'Центральный парк', x: 30, z: -30 },
  { label: 'Промзона и доки', x: -30, z: 30 },
  { label: 'Восточный гараж', x: 72, z: -16 },
  { label: 'Портовый маяк', x: 268, z: 268 },
];

export function PhoneModal({
  hud,
  onClose,
  onSpawnVehicle,
  onRepairAndClear,
  onHealFull,
  onSetWaypoint,
  onCycleAtmosphere,
  onCycleCamera,
  onCycleRadio,
  onCycleTexturePack,
  onOpenScanner,
}: PhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>('cars');
  const [dial, setDial] = useState('');
  const [dialMsg, setDialMsg] = useState<string | null>(null);

  const handleDialSubmit = () => {
    const code = dial.trim();
    if (code === '911') {
      onSpawnVehicle('police');
      setDialMsg('Патруль вызван');
    } else if (code === '103' || code === '112') {
      onSpawnVehicle('ambulance');
      setDialMsg('Скорая едет к вам');
    } else if (code === '777') {
      onHealFull();
      setDialMsg('Здоровье и броня 100%');
    } else if (code === '555') {
      onRepairAndClear();
      setDialMsg('Розыск снят, авто чистое');
    } else if (code === '888') {
      onSpawnVehicle('limo');
      setDialMsg('Лимузин подан');
    } else if (code === '999') {
      onSpawnVehicle('muscle');
      setDialMsg('Маслкар подан');
    } else {
      setDialMsg('Коды: 911, 103, 555, 777, 888, 999');
    }
    setDial('');
  };

  return (
    <div
      className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 w-[264px] sm:w-[280px] pointer-events-auto select-none"
      role="dialog"
      aria-label="Игровой телефон"
      data-testid="phone-modal"
    >
      <div className="bg-[#0e131a]/95 border-2 border-[#e5a93c]/75 shadow-2xl overflow-hidden flex flex-col max-h-[62vh] sm:max-h-[66vh]">
        {/* Phone Status Bar */}
        <div className="flex items-center justify-between px-3 py-2 bg-[#161c26] border-b border-[#f2eee4]/12">
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#e5a93c]" />
            <span className="font-display text-xs tracking-wider text-[#f2eee4] uppercase">
              СЕКТОР-ФОН
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-[#76c982]">
              ${hud.cash.toLocaleString('ru-RU')}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть телефон"
              data-testid="phone-close"
              className="w-6 h-6 flex items-center justify-center text-[#f2eee4]/70 hover:text-white hover:bg-[#f2eee4]/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 border-b border-[#f2eee4]/12 bg-[#121821]">
          {(
            [
              { id: 'cars', label: 'Авто' },
              { id: 'service', label: 'Сервис' },
              { id: 'system', label: 'Опции' },
              { id: 'dial', label: 'Набор' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#e5a93c] text-[#0c1016]'
                  : 'text-[#f2eee4]/75 hover:text-[#e5a93c]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="p-2.5 overflow-y-auto flex-1 space-y-1.5">
          {tab === 'cars' && (
            <>
              <div className="text-[10px] uppercase tracking-wider text-[#f2eee4]/55 px-1 pb-0.5">
                Доставка машины к игроку
              </div>
              {CALLABLE_VEHICLES.map((kind) => {
                const a = VEHICLE_ARCHETYPES[kind];
                return (
                  <button
                    key={kind}
                    type="button"
                    data-testid={`phone-spawn-${kind}`}
                    onClick={() => onSpawnVehicle(kind)}
                    className="w-full flex items-center justify-between px-2.5 py-2 bg-[#171f2b] hover:bg-[#1f2a3a] border border-[#f2eee4]/10 hover:border-[#e5a93c]/60 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Car className="w-3.5 h-3.5 text-[#e5a93c] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f2eee4] truncate">
                          {a.name}
                        </div>
                        <div className="text-[10px] text-[#f2eee4]/55 truncate">
                          {a.subtitle}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </>
          )}

          {tab === 'service' && (
            <>
              <button
                type="button"
                onClick={onRepairAndClear}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-[#192822] hover:bg-[#22382f] border border-[#76c982]/40 text-left cursor-pointer"
              >
                <Wrench className="w-4 h-4 text-[#76c982] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#f2eee4]">
                    Механик + снять розыск
                  </div>
                  <div className="text-[10px] text-[#f2eee4]/60">
                    Чинит авто и сбрасывает звёзды
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onHealFull}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-[#172432] hover:bg-[#1f3145] border border-[#4d9ad4]/40 text-left cursor-pointer"
              >
                <HeartPulse className="w-4 h-4 text-[#4d9ad4] shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#f2eee4]">
                    Аптечка и бронежилет
                  </div>
                  <div className="text-[10px] text-[#f2eee4]/60">
                    Восстанавливает ОЗ и броню до 100%
                  </div>
                </div>
              </button>

              <div className="pt-1.5 text-[10px] uppercase tracking-wider text-[#f2eee4]/55 px-1">
                Быстрые метки GPS
              </div>
              {QUICK_PINS.map((pin) => (
                <button
                  key={pin.label}
                  type="button"
                  onClick={() => {
                    onSetWaypoint(pin.x, pin.z, pin.label);
                    onClose();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 bg-[#171f2b] hover:bg-[#1f2a3a] border border-[#f2eee4]/10 hover:border-[#38bdf8]/60 text-left cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                  <span className="text-xs text-[#f2eee4]">{pin.label}</span>
                </button>
              ))}
            </>
          )}

          {tab === 'system' && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={onCycleAtmosphere}
                className="w-full flex items-center justify-between px-3 py-2 bg-[#171f2b] hover:bg-[#1f2a3a] border border-[#f2eee4]/10 cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs text-[#f2eee4]">
                  <CloudRain className="w-3.5 h-3.5 text-[#38bdf8]" />
                  Погода
                </span>
                <span className="text-[11px] font-semibold text-[#e5a93c]">
                  {hud.atmosphereLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={onCycleCamera}
                className="w-full flex items-center justify-between px-3 py-2 bg-[#171f2b] hover:bg-[#1f2a3a] border border-[#f2eee4]/10 cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs text-[#f2eee4]">
                  <Camera className="w-3.5 h-3.5 text-[#e5a93c]" />
                  Камера
                </span>
                <span className="text-[11px] font-semibold text-[#e5a93c]">
                  {hud.cameraModeLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={onCycleRadio}
                className="w-full flex items-center justify-between px-3 py-2 bg-[#171f2b] hover:bg-[#1f2a3a] border border-[#f2eee4]/10 cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs text-[#f2eee4]">
                  <Radio className="w-3.5 h-3.5 text-[#e5a93c]" />
                  Радио
                </span>
                <span className="text-[11px] font-semibold text-[#e5a93c] truncate max-w-[115px]">
                  {hud.radioName}
                </span>
              </button>
              <button
                type="button"
                onClick={onCycleTexturePack}
                className="w-full flex items-center justify-between px-3 py-2 bg-[#171f2b] hover:bg-[#1f2a3a] border border-[#f2eee4]/10 cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs text-[#f2eee4]">
                  <Layers className="w-3.5 h-3.5 text-[#38bdf8]" />
                  Текстуры
                </span>
                <span className="text-[11px] font-semibold text-[#e5a93c]">
                  {hud.texturePackLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenScanner();
                }}
                className="w-full flex items-center justify-between px-3 py-2 bg-[#171f2b] hover:bg-[#1f2a3a] border border-[#f2eee4]/10 cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs text-[#f2eee4]">
                  <Search className="w-3.5 h-3.5 text-[#76c982]" />
                  Сканер города
                </span>
                <span className="font-mono text-[10px] text-[#f2eee4]/55">Tab</span>
              </button>
              <div className="pt-1 flex items-center gap-1.5 text-[10px] text-[#f2eee4]/55 px-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#e5a93c] shrink-0" />
                <span>Открыть/закрыть телефон: клавиша P</span>
              </div>
            </div>
          )}

          {tab === 'dial' && (
            <div className="space-y-2">
              <div className="bg-[#0a0d12] border border-[#f2eee4]/20 px-3 py-2 font-mono text-lg text-center tracking-[0.25em] text-[#e5a93c] min-h-[42px]">
                {dial || '—'}
              </div>
              {dialMsg && (
                <div className="text-[10px] text-center text-[#76c982] font-medium">
                  {dialMsg}
                </div>
              )}
              <div className="grid grid-cols-3 gap-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      if (k === 'C') {
                        setDial('');
                        setDialMsg(null);
                      } else if (k === 'OK') {
                        handleDialSubmit();
                      } else if (dial.length < 6) {
                        setDial((prev) => prev + k);
                      }
                    }}
                    className={`py-2 font-mono text-sm font-bold cursor-pointer border border-[#f2eee4]/10 ${
                      k === 'OK'
                        ? 'bg-[#76c982] text-[#0c1016] hover:bg-[#8cd897]'
                        : k === 'C'
                          ? 'bg-[#3b2024] text-[#f87171] hover:bg-[#4e282d]'
                          : 'bg-[#171f2b] text-[#f2eee4] hover:bg-[#232f40]'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-[#f2eee4]/55 text-center leading-relaxed">
                911 полиция · 103 скорая · 555 сервис · 777 лечение · 888 лимузин · 999 маслкар
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
