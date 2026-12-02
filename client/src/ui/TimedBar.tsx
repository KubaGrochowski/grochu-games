import { useState } from 'react';

/**
 * Pasek, który sam zapełnia się od `startAt` (Date.now()) przez `durationMs` — zawsze do samego końca.
 * Jedna animacja CSS na GPU: bez re-renderów i bez doganiania szerokości.
 */
export function TimedBar({ startAt, durationMs }: { startAt: number; durationMs: number }) {
  // liczone raz: zmiana opóźnienia w trakcie (np. korekta zegara) przesuwałaby trwającą animację
  const [delay] = useState(() => startAt - Date.now());
  return (
    <div className="progress">
      <div className="progress__timed needs-motion" style={{ animationDuration: `${durationMs}ms`, animationDelay: `${delay}ms` }} />
    </div>
  );
}
