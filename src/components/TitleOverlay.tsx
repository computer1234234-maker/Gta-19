interface TitleOverlayProps {
  onStart: () => void;
  onOpenScanner: () => void;
}

export function TitleOverlay({ onStart, onOpenScanner }: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Subtle scrim strictly on left/bottom for contrast over the live 3D city flyover */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(105deg, rgba(11,15,22,0.84) 0%, rgba(11,15,22,0.42) 42%, rgba(11,15,22,0.08) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col justify-center flex-1 px-6 sm:px-8 md:px-16 max-w-xl mobile-hud-safe">
        {/* Bespoke SVG GTA 3-era Title Lockup */}
        <svg
          viewBox="0 0 460 156"
          className="w-full max-w-[290px] sm:max-w-[420px] h-auto mb-4 sm:mb-5"
          role="img"
          aria-label="СЕКТОР III"
        >
          <rect x="2" y="14" width="12" height="114" fill="#e5a93c" />
          <text
            x="28"
            y="84"
            fill="#f2eee4"
            fontFamily="Oswald, Arial Narrow, sans-serif"
            fontSize="74"
            fontWeight="700"
            letterSpacing="4"
            stroke="#0b0e14"
            strokeWidth="4"
            paintOrder="stroke fill"
          >
            СЕКТОР
          </text>
          <text
            x="28"
            y="132"
            fill="#e5a93c"
            fontFamily="Oswald, Arial Narrow, sans-serif"
            fontSize="48"
            fontWeight="700"
            letterSpacing="12"
            stroke="#0b0e14"
            strokeWidth="3"
            paintOrder="stroke fill"
          >
            III
          </text>
          <line x1="128" y1="117" x2="365" y2="117" stroke="rgba(242,238,228,0.42)" strokeWidth="2" />
          <text
            x="128"
            y="142"
            fill="rgba(242,238,228,0.82)"
            fontFamily="Manrope, sans-serif"
            fontSize="13"
            fontWeight="600"
            letterSpacing="2.5"
          >
            ОТКРЫТЫЙ МИР · УГОН АВТО
          </text>
        </svg>

        <div className="flex flex-wrap items-center gap-3 pointer-events-auto mt-2">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="font-display text-xl tracking-wider px-8 py-3 bg-[#e5a93c] text-[#0e1116] font-bold hover:bg-[#f0ba54] active:translate-y-[1px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2eee4]"
          >
            Начать игру
          </button>

          <button
            type="button"
            onClick={onOpenScanner}
            className="font-body text-sm font-semibold px-5 py-3 bg-[#171c24] text-[#f2eee4] border border-[#f2eee4]/25 hover:border-[#e5a93c] hover:text-[#e5a93c] transition-colors cursor-pointer"
          >
            Открыть сканер
          </button>
        </div>
      </div>

      {/* Single flat control hint along bottom margin */}
      <div className="relative z-10 px-6 sm:px-8 md:px-16 pb-5 text-xs md:text-sm text-[#f2eee4]/80 font-body tracking-wide hud-text-stroke">
        <span className="hidden md:inline">
          WASD Движение · E Угнать авто · P Телефон · Space Дрифт / Прыжок · Shift Рывок · Tab Сканер · Esc Пауза
        </span>
        <span className="md:hidden">
          Джойстик / педали на экране · Свайп по экрану — поворот камеры
        </span>
      </div>
    </div>
  );
}
