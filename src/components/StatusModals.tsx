import type { HudSnapshot } from '../game/GameEngine';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ hud, onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0e]/80"
      role="dialog"
      aria-modal="true"
      aria-label="Пауза"
    >
      <div className="w-full max-w-md hud-panel p-6 space-y-5">
        <div className="flex items-baseline justify-between border-b border-[#f2eee4]/12 pb-3">
          <h2 className="font-display text-3xl tracking-wider text-[#e5a93c] uppercase">Пауза</h2>
          <span className="font-mono text-sm text-[#76c982] tabular-nums">
            ${hud.cash.toLocaleString('ru-RU')}
          </span>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 bg-[#e5a93c] text-[#0e1116] font-display text-lg tracking-wider font-bold hover:bg-[#f0ba54] cursor-pointer"
          >
            Продолжить
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="py-2 bg-[#161b23] text-[#f2eee4] border border-[#f2eee4]/20 hover:border-[#e5a93c] text-sm font-semibold cursor-pointer"
            >
              Заново
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="py-2 bg-[#161b23] text-[#f2eee4] border border-[#f2eee4]/20 hover:border-[#e5a93c] text-sm font-semibold cursor-pointer"
            >
              В меню
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onTitle: () => void;
}

export function GameOverModal({ hud, onRestart, onTitle }: GameOverModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0e]/85"
      role="dialog"
      aria-modal="true"
      aria-label="Игра окончена"
    >
      <div className="w-full max-w-md hud-panel p-6 text-center space-y-5">
        <h2 className="font-display text-4xl tracking-wider uppercase text-[#ef4444]">
          Арестован
        </h2>

        <div className="grid grid-cols-2 gap-2 border-y border-[#f2eee4]/12 py-4">
          <div>
            <div className="font-mono text-xl font-bold text-[#76c982] tabular-nums">
              ${hud.cash.toLocaleString('ru-RU')}
            </div>
            <div className="text-[11px] text-[#f2eee4]/60 mt-0.5">Деньги</div>
          </div>
          <div>
            <div className="font-mono text-xl font-bold text-[#e5a93c] tabular-nums">
              {hud.stolenCount}
            </div>
            <div className="text-[11px] text-[#f2eee4]/60 mt-0.5">Угнано</div>
          </div>
        </div>

        <div className="text-xs text-[#f2eee4]/65 font-mono tabular-nums">
          Рекорд: ${hud.bestCash.toLocaleString('ru-RU')}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="w-full py-3 bg-[#e5a93c] text-[#0e1116] font-display text-lg tracking-wider font-bold hover:bg-[#f0ba54] cursor-pointer"
          >
            Попробовать снова
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2 bg-[#161b23] text-[#f2eee4] border border-[#f2eee4]/20 hover:border-[#e5a93c] text-sm font-semibold cursor-pointer"
          >
            В главное меню
          </button>
        </div>
      </div>
    </div>
  );
}
