import { useSyncExternalStore } from 'react';

/** Podczas gry tło stoi — cała moc urządzenia idzie na minigrę. */
let calm = false;
const listeners = new Set<() => void>();

export function setWorldCalm(v: boolean) {
  if (v === calm) return;
  calm = v;
  listeners.forEach((l) => l());
}

export function useWorldCalm(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => calm,
  );
}
