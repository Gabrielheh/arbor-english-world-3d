import { KEYBOARD_ROWS, getFingerHintForChar, getKeyDefForChar } from '../engine/keyboard';

interface VirtualKeyboardProps {
  nextChar: string | null;
  lastPressedKey?: string | null;
  lastPressedCorrect?: boolean | null;
  showFingerHint?: boolean;
  hideHint?: boolean; // True during blind recall so the keyboard doesn't spoil the answer!
}

export function VirtualKeyboard({
  nextChar,
  lastPressedKey = null,
  lastPressedCorrect = null,
  showFingerHint = true,
  hideHint = false,
}: VirtualKeyboardProps) {
  const targetDef = hideHint ? null : getKeyDefForChar(nextChar);
  const fingerHint = hideHint ? null : getFingerHintForChar(nextChar);
  const normalizedLast = lastPressedKey?.toLowerCase() ?? null;

  return (
    <div className="w-full max-w-3xl mx-auto select-none" aria-hidden="true">
      <div className="surface-well rounded-2xl p-2 sm:p-2.5 border border-white/12 space-y-1 sm:space-y-1.5">
        {KEYBOARD_ROWS.map((row, rowIdx) => (
          <div key={rowIdx} className="flex items-stretch justify-center gap-1 sm:gap-1.5">
            {row.map((key) => {
              const isTarget = Boolean(targetDef && key.id === targetDef.id);
              const isLastPressed =
                normalizedLast !== null &&
                ((key.char && key.char.toLowerCase() === normalizedLast) ||
                  (key.id === 'Backspace' && normalizedLast === 'backspace') ||
                  (key.id === 'Enter' && normalizedLast === 'enter') ||
                  (key.id === ' ' && normalizedLast === ' '));

              let toneClass =
                'bg-white/7 border-white/12 text-[var(--ink-secondary)] shadow-[inset_0_-2px_0_rgba(0,0,0,0.32)]';

              if (isLastPressed && lastPressedCorrect === false) {
                toneClass =
                  'bg-[#f08074]/35 border-[#f08074] text-[#ffecea] shadow-[0_0_16px_rgba(240,128,116,0.35)] scale-[0.97]';
              } else if (isLastPressed && lastPressedCorrect === true) {
                toneClass =
                  'bg-[#6ec498]/32 border-[#88d4ad] text-[#e7fbf0] shadow-[0_0_14px_rgba(110,196,152,0.3)] scale-[0.97]';
              } else if (isTarget) {
                toneClass =
                  'bg-[#f2c14e] border-[#ffdf85] text-[#121612] font-bold shadow-[0_0_20px_rgba(242,193,78,0.48)]';
              }

              return (
                <div
                  key={key.id}
                  style={{ flexGrow: key.width ?? 1, flexBasis: 0 }}
                  className={`relative h-8 sm:h-9 rounded-lg border flex items-center justify-center text-[11px] sm:text-xs font-medium transition-all duration-100 ${toneClass}`}
                >
                  <span>{key.label}</span>
                  {key.homeRowBump && (
                    <span
                      className={`absolute bottom-1 w-3 h-[2px] rounded-full ${
                        isTarget ? 'bg-[#121612]/65' : 'bg-white/35'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {showFingerHint && (
        <div className="mt-2 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)] min-h-[18px]">
          {hideHint ? (
            <span>Digite de memória — a tecla destacada fica oculta nesta etapa</span>
          ) : fingerHint ? (
            <>
              <span>Próxima tecla:</span>
              <span className="px-2 py-0.5 rounded bg-[#f2c14e]/20 border border-[#f2c14e]/45 text-[#f7d87c] font-semibold">
                {fingerHint.keyLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--ink-secondary)] font-medium">
                {fingerHint.fingerLabelPt}
              </span>
            </>
          ) : (
            <span>Posicione os indicadores nas teclas F e J</span>
          )}
        </div>
      )}
    </div>
  );
}
