/**
 * Zegar bazy. Wszystkie czasy bitwy (spinAt, startAt…) są w zegarze bazy, a minigry liczą
 * czas przez Date.now() — więc przeliczamy: lokalny = bazowy − offset.
 * Offset mierzymy kilka razy i bierzemy pomiar z najkrótszym czasem odpowiedzi (NTP w pigułce).
 */
let offset = 0;

export function serverNow(): number {
  return Date.now() + offset;
}

export function toLocal(serverMs: number): number {
  return serverMs - offset;
}

export async function syncClock(fetchServerNow: () => Promise<number>, samples = 4): Promise<number> {
  let best: { rtt: number; off: number } | null = null;
  for (let i = 0; i < samples; i++) {
    const t0 = Date.now();
    try {
      const s = await fetchServerNow();
      const t1 = Date.now();
      const rtt = t1 - t0;
      const off = s - (t0 + rtt / 2);
      if (!best || rtt < best.rtt) best = { rtt, off };
    } catch {
      /* spróbujemy następnym razem */
    }
  }
  if (best) offset = Math.round(best.off);
  return offset;
}

/** Tryb demo: zegar „bazy” = zegar lokalny. */
export function resetClock() {
  offset = 0;
}
