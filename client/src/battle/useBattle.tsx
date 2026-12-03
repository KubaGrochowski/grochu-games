import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { DEMO } from '../lib/demo';
import { rpc as call } from '../lib/rpc';
import { useAuth } from '../auth/useAuth';
import { resetClock, serverNow, syncClock, toLocal } from './clock';
import { onDemoChange } from './demoEngine';
import { emoteToBot, newBotBattle, submitToBot, tickBot } from './bot';
import type { BattlePlayer, BattleState, BotLevel } from './types';

interface BattleCtx {
  battle: BattleState | null;
  me: BattlePlayer | null;
  /** Ktoś mnie wyzywa i czeka na odpowiedź. */
  incoming: boolean;
  /** Wysłałem wyzwanie i czekam na odpowiedzi. */
  hosting: boolean;
  /** Gram (albo oglądam wyniki zakończonej bitwy) — pokaż ekran bitwy. */
  inBattle: boolean;
  invite: (ids: string[]) => Promise<void>;
  /** Trening z botem — od razu, bez zaproszeń i bez bazy. */
  playBot: (level: BotLevel) => void;
  respond: (accept: boolean) => Promise<void>;
  startNow: () => Promise<void>;
  leave: () => Promise<void>;
  submit: (round: number, score: number) => Promise<void>;
  /** Głos na rewanż (wszyscy, którzy zostali, muszą kliknąć). */
  rematch: (yes: boolean) => Promise<void>;
  /** Pokaż minę innym (wyniki rundy). */
  showEmote: (itemId: string) => Promise<void>;
  /** „Do ogródka” po bitwie: głos „nie” na rewanż + zamknięcie ekranu. */
  goHome: () => void;
  /** Zamknij zakończoną / anulowaną bitwę (powrót do ogródka). */
  dismiss: () => void;
}

const Ctx = createContext<BattleCtx | null>(null);

/** Trwa gra z botem — wieści z bazy nie mogą jej przerwać. */
const botRunning = (b: BattleState | null) => !!b?.bot && b.status === 'playing';

/**
 * Bitwy przez funkcje w bazie (0004_battles.sql). Baza jest sędzią; klient:
 * - słucha zmian przez Supabase Realtime (+ zapasowe odpytywanie co 4 s),
 * - w chwilach granicznych (koniec zaproszenia, koniec rundy) woła `battle_tick`,
 * - przelicza czasy z zegara bazy na lokalny (`clock.ts`).
 */
export function BattleProvider({ children }: { children: ReactNode }) {
  const { session, refresh, profile, look } = useAuth();
  const uid = session?.user.id;
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const [battle, setBattle] = useState<BattleState | null>(null);
  const battleRef = useRef<BattleState | null>(null);
  battleRef.current = battle;
  const loading = useRef<string | null>(null);
  /** Zmiana przyszła w trakcie pobierania — pobierz jeszcze raz zamiast czekać na odpytywanie co 4 s. */
  const again = useRef(false);

  const load = useCallback(async (id: string) => {
    if (loading.current === id) {
      again.current = true;
      return;
    }
    loading.current = id;
    again.current = false;
    try {
      const s = await call<BattleState>('battle_state', { p_battle: id });
      // spóźniona odpowiedź o starej bitwie nie cofa nas z rewanżu
      setBattle((prev) => (botRunning(prev) || (prev && prev.rematchOf === s.id) ? prev : s));
    } catch {
      /* bitwa zniknęła albo brak dostępu */
    } finally {
      if (loading.current === id) {
        loading.current = null;
        if (again.current) void load(id);
      }
    }
  }, []);

  const lookForActive = useCallback(async () => {
    if (botRunning(battleRef.current)) return;
    try {
      const id = await call<string | null>('my_active_battle');
      const cur = battleRef.current;
      if (id && id !== cur?.id) await load(id);
    } catch {
      /* bez bitwy */
    }
  }, [load]);

  // start: zegar + czy coś na mnie czeka; zaproszenia na żywo
  useEffect(() => {
    if (!uid) return;
    if (DEMO) resetClock();
    else void syncClock(() => call<number>('server_now'));
    void lookForActive();

    if (DEMO) return onDemoChange(() => void lookForActive().then(() => (battleRef.current && !battleRef.current.bot ? load(battleRef.current.id) : undefined)));
    if (!supabase) return;
    const ch = supabase
      .channel(`battle-invites:${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'battle_players', filter: `user_id=eq.${uid}` }, (p) => {
        const id = (p.new as { battle_id?: string }).battle_id;
        if (id) void load(id);
      })
      .subscribe();
    const onFocus = () => void lookForActive();
    window.addEventListener('focus', onFocus);
    const iv = window.setInterval(() => void lookForActive(), 20_000);
    return () => {
      void supabase?.removeChannel(ch);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(iv);
    };
  }, [uid, load, lookForActive]);

  // zakończona bitwa też jest „żywa” (głosy na rewanż), dopóki gracz jej nie zamknie
  const active = battle && !battle.bot && battle.status !== 'cancelled' ? battle.id : null;

  // bitwa z botem: sędzią jest ten zegar, nie baza
  const botId = battle?.bot ? battle.id : null;
  useEffect(() => {
    if (!botId) return;
    const iv = window.setInterval(() => setBattle((b) => (b?.bot ? tickBot(b, serverNow()) : b)), 200);
    return () => window.clearInterval(iv);
  }, [botId]);

  // rewanż ruszył → przejdź do nowej bitwy
  useEffect(() => {
    if (battle?.rematchId) void load(battle.rematchId);
  }, [battle?.rematchId, load]);

  // koniec bitwy → odśwież saldo Świetlików (liczy je baza)
  const finishedId = battle?.status === 'finished' && !battle.bot ? battle.id : null;
  useEffect(() => {
    if (finishedId) void refreshRef.current();
  }, [finishedId]);

  // zmiany w bieżącej bitwie
  useEffect(() => {
    if (!active || DEMO || !supabase) return;
    let t: number | null = null;
    const soon = () => {
      if (t) window.clearTimeout(t);
      t = window.setTimeout(() => void load(active), 120);
    };
    const ch = supabase
      .channel(`battle:${active}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'battles', filter: `id=eq.${active}` }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'battle_players', filter: `battle_id=eq.${active}` }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'battle_rounds', filter: `battle_id=eq.${active}` }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'round_scores', filter: `battle_id=eq.${active}` }, soon)
      .subscribe();
    const iv = window.setInterval(() => void load(active), 4000);
    return () => {
      if (t) window.clearTimeout(t);
      window.clearInterval(iv);
      void supabase?.removeChannel(ch);
    };
  }, [active, load]);

  // pchnięcie zegara bitwy w chwili granicznej
  const deadline = useMemo(() => {
    if (!battle) return null;
    if (battle.status === 'inviting') return battle.expiresAt;
    if (battle.status === 'playing') {
      const r = battle.rounds[battle.round - 1];
      if (r && !r.finalizedAt) return r.endAt;
    }
    return null;
  }, [battle]);

  useEffect(() => {
    if (!active || deadline == null) return;
    const ms = Math.max(0, toLocal(deadline) - Date.now()) + 250;
    const t = window.setTimeout(async () => {
      try {
        setBattle(await call<BattleState>('battle_tick', { p_battle: active }));
      } catch {
        /* następny pomiar za chwilę */
      }
    }, ms);
    return () => window.clearTimeout(t);
  }, [active, deadline]);

  const me = battle?.players.find((p) => p.id === uid) ?? null;
  // odrzucone przeze mnie zaproszenie — znika
  useEffect(() => {
    if (battle && me?.status === 'declined' && battle.hostId !== uid) setBattle(null);
  }, [battle, me?.status, uid]);

  const run = useCallback(async (fn: string, args: Record<string, unknown>) => {
    const s = await call<BattleState>(fn, args);
    setBattle(s);
  }, []);

  const value = useMemo<BattleCtx>(() => {
    const st = battle?.status;
    const isHost = !!battle && battle.hostId === uid;
    const playBot = (level: BotLevel) => {
      if (uid && profile) setBattle(newBotBattle({ id: uid, nick: profile.nick, tag: profile.tag, look }, level, serverNow()));
    };
    return {
      battle,
      me,
      incoming: st === 'inviting' && me?.status === 'invited' && !isHost && battle!.expiresAt > serverNow() - 1000,
      hosting: st === 'inviting' && isHost,
      inBattle: (st === 'playing' || st === 'finished') && (me?.status === 'accepted' || me?.status === 'left'),
      invite: (ids) => run('create_battle', { p_invitees: ids }),
      playBot,
      respond: async (accept) => {
        if (!battle) return;
        try {
          await run('respond_battle', { p_battle: battle.id, p_accept: accept });
        } finally {
          if (!accept) setBattle(null);
        }
      },
      startNow: async () => {
        if (battle) await run('start_battle_now', { p_battle: battle.id });
      },
      leave: async () => {
        if (!battle) return;
        const id = battle.id;
        setBattle(null);
        if (battle.bot) return;
        await call('leave_battle', { p_battle: id }).catch(() => undefined);
      },
      submit: async (round, score) => {
        if (battle?.bot) setBattle((b) => (b?.id === battle.id ? submitToBot(b, round, score, serverNow()) : b));
        else if (battle) await run('submit_score', { p_battle: battle.id, p_round: round, p_score: score });
      },
      rematch: async (yes) => {
        if (battle?.bot) {
          if (yes) playBot(battle.bot);
        } else if (battle) await run('request_rematch', { p_battle: battle.id, p_yes: yes });
      },
      showEmote: async (itemId) => {
        if (!battle) return;
        if (battle.bot) {
          setBattle((b) => (b?.id === battle.id ? emoteToBot(b, itemId, serverNow()) : b));
          return;
        }
        await call('show_emote', { p_battle: battle.id, p_item: itemId });
        await load(battle.id);
      },
      goHome: () => {
        if (battle?.status === 'finished' && !battle.bot && me?.status === 'accepted' && me.rematchVote == null && !battle.rematchId)
          void call('request_rematch', { p_battle: battle.id, p_yes: false }).catch(() => undefined);
        setBattle(null);
      },
      dismiss: () => setBattle(null),
    };
  }, [battle, me, uid, profile, look, run, load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBattle(): BattleCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBattle poza <BattleProvider>');
  return v;
}
