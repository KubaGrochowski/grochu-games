import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button';
import { useAuth } from '../../auth/useAuth';
import { LoadingScreen, WAITS } from './LoadingScreen';

/** Katalog: ekran ładowania z ręcznym postępem, błędem i wyborem scenki czekania. */
export function LoadingDemo() {
  const { look } = useAuth();
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  const [progress, setProgress] = useState(0.3);
  const [error, setError] = useState(false);
  const [wait, setWait] = useState<number>();

  const restart = (p: number) => {
    setRun((r) => r + 1);
    setProgress(p);
    setError(false);
  };

  if (!open) return <Button onClick={() => setOpen(true)}>Pokaż ekran ładowania</Button>;
  return createPortal(
    <>
      <LoadingScreen key={run} progress={progress} status={error ? 'error' : 'loading'} onRetry={() => setError(false)} look={look} wait={wait} />
      <div className="load-demo">
        <input type="range" min={0} max={100} value={Math.round(progress * 100)} aria-label="Postęp" onChange={(e) => setProgress(+e.target.value / 100)} />
        <button type="button" aria-pressed={error} onClick={() => setError((e) => !e)}>
          Błąd
        </button>
        {WAITS.map((w, i) => (
          <button key={w} type="button" aria-pressed={wait === i} onClick={() => setWait(wait === i ? undefined : i)}>
            {w}
          </button>
        ))}
        <button type="button" onClick={() => restart(0.3)}>
          Od nowa
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          Zamknij
        </button>
      </div>
    </>,
    document.body,
  );
}
