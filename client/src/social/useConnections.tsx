import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { authErrorMessage, useAuth } from '../auth/useAuth';
import type { PeaLook } from '../pea/Pea';
import { DEMO, DEMO_FRIENDS } from '../lib/demo';

export type Relation = 'none' | 'outgoing' | 'incoming' | 'friends';

export interface Player {
  id: string;
  nick: string;
  tag: string;
  relation: Relation;
  look: PeaLook;
  since?: string;
}

interface ConnectionsState {
  loading: boolean;
  friends: Player[];
  incoming: Player[];
  outgoing: Player[];
  error: string | null;
  reload: () => Promise<void>;
  search: (q: string) => Promise<Player[]>;
  send: (id: string) => Promise<Relation>;
  respond: (id: string, accept: boolean) => Promise<void>;
  remove: (id: string) => Promise<void>;
  inviteCode: () => Promise<string>;
  regenerateInviteCode: () => Promise<string>;
  acceptInvite: (code: string) => Promise<Player>;
}

const Ctx = createContext<ConnectionsState | null>(null);

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Brak konfiguracji Supabase.');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(authErrorMessage(error));
  return data as T;
}

/** Link-zaproszenie: #/dodaj/<kod> (działa też na GitHub Pages pod podścieżką). */
export function inviteUrl(code: string) {
  return `${location.origin}${location.pathname}#/dodaj/${code}`;
}

/**
 * Połączenia ze znajomymi. Zmiany przez funkcje w bazie (RPC), odświeżanie na żywo przez
 * Supabase Realtime (INSERT/UPDATE dotyczące mnie) + przy powrocie do karty i co 60 s
 * (usunięcia nie przechodzą przez filtr Realtime).
 */
export function ConnectionsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [all, setAll] = useState<Player[]>(DEMO ? DEMO_FRIENDS : []);
  const [loading, setLoading] = useState(!DEMO);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  const reload = useCallback(async () => {
    if (DEMO) return;
    try {
      const rows = await rpc<Player[]>('my_connections');
      setAll(rows ?? []);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const reloadSoon = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void reload(), 150);
  }, [reload]);

  useEffect(() => {
    if (!supabase || !uid || DEMO) return;
    void reload();
    const ch = supabase
      .channel(`connections:${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'connections', filter: `addressee_id=eq.${uid}` }, reloadSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'connections', filter: `requester_id=eq.${uid}` }, reloadSoon)
      .subscribe();
    const onFocus = () => reloadSoon();
    window.addEventListener('focus', onFocus);
    const iv = window.setInterval(reloadSoon, 60_000);
    return () => {
      void supabase?.removeChannel(ch);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(iv);
    };
  }, [uid, reload, reloadSoon]);

  const value = useMemo<ConnectionsState>(
    () => ({
      loading,
      error,
      friends: all.filter((p) => p.relation === 'friends').sort((a, b) => a.nick.localeCompare(b.nick, 'pl')),
      incoming: all.filter((p) => p.relation === 'incoming'),
      outgoing: all.filter((p) => p.relation === 'outgoing'),
      reload,
      search: async (q) => (await rpc<Player[]>('search_players', { p_query: q })) ?? [],
      send: async (id) => {
        const rel = await rpc<Relation>('send_friend_request', { p_target: id });
        await reload();
        return rel;
      },
      respond: async (id, accept) => {
        await rpc('respond_friend_request', { p_requester: id, p_accept: accept });
        await reload();
      },
      remove: async (id) => {
        await rpc('remove_connection', { p_other: id });
        await reload();
      },
      inviteCode: () => rpc<string>('get_invite_code'),
      regenerateInviteCode: () => rpc<string>('regenerate_invite_code'),
      acceptInvite: async (code) => {
        const rows = await rpc<Player[]>('accept_invite', { p_code: code });
        await reload();
        if (!rows?.[0]) throw new Error('Ten link-zaproszenie jest nieważny.');
        return rows[0];
      },
    }),
    [all, loading, error, reload],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConnections(): ConnectionsState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConnections poza <ConnectionsProvider>');
  return v;
}
