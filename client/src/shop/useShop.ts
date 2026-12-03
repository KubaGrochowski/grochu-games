import { useCallback, useEffect, useRef, useState } from 'react';
import { nextMidnight, nextRefresh, type CrateCounts, type CrateId, type Reward, type ShopState } from '@grochu/shared';

export type ShopCall = <T>(fn: string, args?: Record<string, unknown>) => Promise<T>;
interface Wallet {
  crates: CrateCounts;
  balance: number;
}

/**
 * Stan Sklepu. Pobiera się od nowa o północy i o 18:00 (zegar bazy) oraz po powrocie do aplikacji.
 * `refreshed` rośnie o 18:00 — sygnał do animacji odświeżenia.
 * Argumenty muszą być stałe (w grze: rpc, serverNow, patchProfile; w katalogu: FakeShop).
 */
export function useShop(call: ShopCall, now: () => number, setBalance: (n: number) => void) {
  const [shop, setShop] = useState<ShopState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshed, setRefreshed] = useState(0);
  const [busy, setBusy] = useState(false);
  /** Odpowiedź na pytanie sprzed zakupu nie może nadpisać stanu po zakupie. */
  const seq = useRef(0);
  /** Animacja nagrody albo otwierania sama pokaże nowe saldo — w jej trakcie nic nie pobieramy. */
  const hold = useRef(false);

  const reload = useCallback(async () => {
    if (hold.current) return;
    const mine = ++seq.current;
    try {
      const s = await call<ShopState>('shop_get');
      if (mine !== seq.current) return;
      setShop(s);
      setBalance(s.balance);
      setError(null);
    } catch (e) {
      if (mine === seq.current) setError((e as Error).message);
    }
  }, [call, setBalance]);

  useEffect(() => {
    void reload();
    const back = () => document.visibilityState === 'visible' && void reload();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [reload]);

  // najbliższa granica: północ (nowy prezent) albo 18:00 (nowa oferta); po błędzie ponowna próba
  const [round, setRound] = useState(0);
  useEffect(() => {
    const t = now();
    const at = nextRefresh(t);
    const wait = error ? 30_000 : Math.min(at, nextMidnight(t)) - t + 400; // zapas na różnicę zegarów
    const id = window.setTimeout(() => {
      if (now() >= at) setRefreshed((n) => n + 1);
      setRound((n) => n + 1);
      void reload();
    }, wait);
    return () => window.clearTimeout(id);
  }, [shop, error, round, now, reload]);

  const setCrates = useCallback((crates: CrateCounts) => setShop((s) => s && { ...s, crates }), []);
  /** Trwa otwieranie skrzynki. */
  const setHold = useCallback((on: boolean) => {
    if (on) seq.current++;
    hold.current = on;
  }, []);

  const free = () => {
    hold.current = false;
    setBusy(false);
  };
  const finish = (w: Wallet) => {
    setCrates(w.crates);
    setBalance(w.balance);
    free();
  };
  /** Zapis w bazie. Po błędzie (także zerwanym połączeniu) pokazujemy to, co naprawdę jest na koncie. */
  const write = async <T extends Wallet>(fn: string, args: Record<string, unknown>): Promise<T> => {
    setHold(true);
    setBusy(true);
    try {
      return await call<T>(fn, args);
    } catch (e) {
      free();
      void reload();
      throw e;
    }
  };

  return {
    shop,
    error,
    refreshed,
    busy,
    reload,
    setCrates,
    setHold,
    buy: async (crate: CrateId) => finish(await write('crate_buy', { p_crate: crate })),
    /** Nagroda jest już na koncie; `land` pokazuje ją w licznikach (wywołaj, gdy doleci). */
    claim: async (date: string) => {
      const r = await write<Wallet & { rewards: Reward[] }>('gift_claim', { p_date: date });
      setShop((s) => s && { ...s, gifts: s.gifts.map((g) => (g.date === date ? { ...g, state: 'claimed' as const } : g)) });
      let landed = false;
      const land = () => {
        if (landed) return;
        landed = true;
        finish(r);
      };
      return { rewards: r.rewards, land };
    },
  };
}
export type Shop = ReturnType<typeof useShop>;

/** Dzisiejszy prezent czeka (kropka na zakładce). */
export const giftWaiting = (s: ShopState | null) => !!s?.gifts.some((g) => g.state === 'today');
