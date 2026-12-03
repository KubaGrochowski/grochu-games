import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { ASSET_COUNT, loadAssets } from '../assets.manifest';
import { isNetworkError, useAuth } from '../auth/useAuth';

/** Serwer milczy tak długo → błąd. */
const TIMEOUT_MS = 10_000;
/** Kanał na żywo bywa zablokowany (szkolne Wi-Fi), a gra radzi sobie bez niego — nie trzymamy przez to na progu. */
const REALTIME_MS = 4_000;

interface BootFacts {
  assets: number;
  realtime: boolean;
  friends: boolean;
  /** Strona odświeżona w środku bitwy — liczy się każda sekunda, wchodzimy bez animacji. */
  inBattle: boolean;
  reload?: () => void;
}

let facts: BootFacts = { assets: 0, realtime: false, friends: false, inBattle: false };
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Zgłoszenia z wnętrza aplikacji (patrz `BootReport` w App.tsx). */
export function reportBoot(p: Partial<BootFacts>) {
  facts = { ...facts, ...p };
  listeners.forEach((l) => l());
}

let started = false;

/**
 * Start aplikacji: assety + 3 kroki (sesja, kanał na żywo Supabase, znajomi).
 * Bez logowania nie ma czego łączyć ani pobierać — te dwa kroki od razu są zaliczone.
 */
export function useAppBoot() {
  const auth = useAuth();
  const f = useSyncExternalStore(subscribe, () => facts);
  const [failed, setFailed] = useState(false);
  const [noRealtime, setNoRealtime] = useState(false);

  useEffect(() => {
    if (started) return;
    started = true;
    loadAssets(() => reportBoot({ assets: facts.assets + 1 }));
  }, []);

  const offline = auth.status === 'error' && isNetworkError(auth.error);
  const session = auth.status !== 'loading' && !offline;
  const inside = auth.status === 'ready';
  const friends = session && (!inside || f.friends);
  const realtime = session && (!inside || f.realtime || noRealtime);
  const answered = session && friends;

  useEffect(() => {
    if (answered || failed) return;
    if (offline || !navigator.onLine) return setFailed(true);
    const t = window.setTimeout(() => setFailed(true), TIMEOUT_MS);
    const lost = () => setFailed(true);
    window.addEventListener('offline', lost);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('offline', lost);
    };
  }, [answered, session, failed, offline]);

  useEffect(() => {
    if (!answered || realtime) return;
    const t = window.setTimeout(() => setNoRealtime(true), REALTIME_MS);
    return () => window.clearTimeout(t);
  }, [answered, realtime]);

  const { retry: retryAuth } = auth;
  const retry = useCallback(() => {
    if (!navigator.onLine) return;
    if (session) facts.reload?.();
    else retryAuth();
    setFailed(false);
  }, [session, retryAuth]);

  // odpowiedź przyszła jednak sama albo wrócił internet
  useEffect(() => {
    if (!failed) return;
    if (answered) return setFailed(false);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [failed, answered, retry]);

  return {
    progress: (f.assets + +session + +realtime + +friends) / (ASSET_COUNT + 3),
    status: failed ? ('error' as const) : ('loading' as const),
    retry,
    inBattle: f.inBattle,
  };
}
