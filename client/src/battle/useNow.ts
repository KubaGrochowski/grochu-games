import { useEffect, useState } from 'react';
import { serverNow } from './clock';

/** Bieżący czas BAZY (ms), odświeżany co `everyMs`. */
export function useServerNow(everyMs = 200): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const iv = window.setInterval(() => setNow(serverNow()), everyMs);
    return () => window.clearInterval(iv);
  }, [everyMs]);
  return now;
}
