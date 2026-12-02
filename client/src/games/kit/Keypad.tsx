import { useEffect } from 'react';

interface Props {
  onDigit: (d: number) => void;
  onBack: () => void;
  /** Bez OK — np. Matma sprawdza sama, gdy liczba cyfr się zgadza. */
  onOk?: () => void;
  disabled?: boolean;
}

/** Klawiatura numeryczna minigier (duże klawisze pod kciuk) + obsługa klawiatury fizycznej. */
export function Keypad({ onDigit, onBack, onOk, disabled }: Props) {
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) onDigit(Number(e.key));
      else if (e.key === 'Backspace') onBack();
      else if (e.key === 'Enter' && onOk) onOk();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDigit, onBack, onOk, disabled]);

  const keys: (number | 'back' | 'ok' | null)[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, onOk ? 'back' : null, 0, onOk ? 'ok' : 'back'];
  return (
    <div className={`keypad ${disabled ? 'is-disabled' : ''}`}>
      {keys.map((k, i) =>
        k == null ? (
          <span key={i} />
        ) : (
          <button
            key={i}
            type="button"
            className={`keypad__key t-display ${k === 'ok' ? 'keypad__key--ok' : ''} ${k === 'back' ? 'keypad__key--back' : ''}`}
            disabled={disabled}
            onPointerDown={(e) => {
              e.preventDefault();
              if (k === 'back') onBack();
              else if (k === 'ok') onOk?.();
              else onDigit(k);
            }}
          >
            {k === 'back' ? '⌫' : k === 'ok' ? 'OK' : k}
          </button>
        ),
      )}
    </div>
  );
}
