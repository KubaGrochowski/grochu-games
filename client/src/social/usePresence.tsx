import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/useAuth';
import { useConnections } from './useConnections';
import { DEMO, DEMO_STATUS } from '../lib/demo';

export type PresenceStatus = 'online' | 'ingame' | 'offline';

interface PresenceMeta {
  status: Exclude<PresenceStatus, 'offline'>;
  at: number;
  /** Wersja wyglądu — tylko sygnał „odśwież”, sam wygląd zawsze z bazy. */
  rev?: number;
}

interface PresenceState {
  statusOf: (uid: string) => PresenceStatus;
  /** Moment (ms), w którym gracz pojawił się online — do animacji „wchodzi online”. */
  onlineSince: (uid: string) => number | undefined;
  myStatus: Exclude<PresenceStatus, 'offline'>;
  setMyStatus: (s: Exclude<PresenceStatus, 'offline'>) => void;
  connected: boolean;
}

const Ctx = createContext<PresenceState | null>(null);

const CHANNEL = 'grochu:presence';

/**
 * Obecność online przez Supabase Realtime Presence (bez własnego serwera — działa na GitHub Pages).
 * Każdy zalogowany gracz „trackuje” swój status na wspólnym kanale; klient pokazuje tylko znajomych.
 * Bitwy (etap 7) i tak przejdą przez autorytatywny serwer gry.
 */
export function PresenceProvider({ children }: { children: ReactNode }) {
  const { session, lookRev } = useAuth();
  const { reload, friends } = useConnections();
  const friendsRef = useRef(new Set<string>());
  friendsRef.current = new Set(friends.map((f) => f.id));
  const uid = session?.user.id;
  const [state, setState] = useState<Record<string, PresenceMeta>>({});
  const [since, setSince] = useState<Record<string, number>>({});
  const [myStatus, setMyStatusState] = useState<Exclude<PresenceStatus, 'offline'>>('online');
  const [connected, setConnected] = useState(false);
  const channel = useRef<RealtimeChannel | null>(null);
  const sinceRef = useRef<Record<string, number>>({});
  const statusRef = useRef(myStatus);
  statusRef.current = myStatus;
  const revRef = useRef(lookRev);
  revRef.current = lookRev;
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const revs = useRef<Record<string, number>>({});
  const lookTimer = useRef(0);

  // tryb demo: stałe statusy, Tomek co 6 s wchodzi/wychodzi
  useEffect(() => {
    if (!DEMO) return;
    const build = (tomek: boolean) => {
      const out: Record<string, PresenceMeta> = {};
      for (const [k, v] of Object.entries(DEMO_STATUS)) if (v !== 'offline') out[k] = { status: v, at: 0 };
      if (tomek) out['d-tomek'] = { status: 'online', at: Date.now() };
      return out;
    };
    let on = false;
    setState(build(on));
    setConnected(true);
    const iv = window.setInterval(() => setState(build((on = !on))), 6000);
    return () => window.clearInterval(iv);
  }, []);

  useEffect(() => {
    if (!supabase || !uid || DEMO) return;
    const ch = supabase.channel(CHANNEL, { config: { presence: { key: uid } } });
    channel.current = ch;

    ch.on('presence', { event: 'sync' }, () => {
      const raw = ch.presenceState<PresenceMeta>();
      const next: Record<string, PresenceMeta> = {};
      for (const [key, metas] of Object.entries(raw)) {
        // kilka kart tego samego gracza → „w grze” wygrywa z „online”
        const best = metas.find((m) => m.status === 'ingame') ?? metas[metas.length - 1];
        if (best) next[key] = { status: best.status, at: best.at };
        // ktoś zmienił ubranie → dociągnij listę znajomych (seria zmian = jedno zapytanie)
        const rev = Math.max(0, ...metas.map((m) => m.rev ?? 0));
        const seen = revs.current[key];
        revs.current[key] = rev;
        if (key !== uid && seen !== undefined && rev > seen && friendsRef.current.has(key)) {
          window.clearTimeout(lookTimer.current);
          lookTimer.current = window.setTimeout(() => void reloadRef.current(), 250);
        }
      }
      const now = Date.now();
      const out: Record<string, number> = {};
      for (const k of Object.keys(next)) out[k] = sinceRef.current[k] ?? now;
      sinceRef.current = out;
      setSince(out);
      setState(next);
    });

    ch.subscribe(async (status) => {
      setConnected(status === 'SUBSCRIBED');
      if (status === 'SUBSCRIBED') await ch.track({ status: statusRef.current, at: Date.now(), rev: revRef.current });
    });

    return () => {
      channel.current = null;
      setConnected(false);
      void supabase?.removeChannel(ch);
    };
  }, [uid]);

  const setMyStatus = useCallback((s: Exclude<PresenceStatus, 'offline'>) => {
    setMyStatusState(s);
    void channel.current?.track({ status: s, at: Date.now(), rev: revRef.current });
  }, []);

  // mój nowy wygląd jest już w bazie → daj znać znajomym
  useEffect(() => {
    if (lookRev) void channel.current?.track({ status: statusRef.current, at: Date.now(), rev: lookRev });
  }, [lookRev]);

  const statusOf = useCallback((id: string): PresenceStatus => state[id]?.status ?? 'offline', [state]);
  const onlineSince = useCallback((id: string) => since[id], [since]);
  const value = useMemo<PresenceState>(
    () => ({ statusOf, onlineSince, myStatus, setMyStatus, connected }),
    [statusOf, onlineSince, myStatus, setMyStatus, connected],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePresence(): PresenceState {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePresence poza <PresenceProvider>');
  return v;
}
