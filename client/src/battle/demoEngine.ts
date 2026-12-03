/**
 * Tryb demo (tylko `npm run dev` z `?demo`): lokalna kopia „sędziego” z 0004_battles.sql,
 * z botami-znajomymi, którzy przyjmują wyzwania i wysyłają wyniki. Do oglądania bitwy bez
 * drugiego konta. Logika celowo odwzorowuje funkcje w bazie (te same czasy i punktacja).
 */
import { FakeShop } from '../shop/fakeShop';
import { CRATES, DUPLICATE_REFUND, GAMES, ITEMS, PITY_LIMIT, RACE, WIN_REWARD, type CrateId, type GameId, type Rarity } from '@grochu/shared';
import { DEMO_FRIENDS, DEMO_ME, demoForcedRarity, demoInventory, demoLook, demoWallet } from '../lib/demo';
import { MINI_GAMES } from '../games';
import { scoreRound } from './scoring';
import { botCaught, botPlayMs, encodeBot } from './bot';
import { TIMING, type BattlePlayer, type BattleRound, type BattleState } from './types';

let battle: BattleState | null = null;
/** Zakończone bitwy demo — do rankingu, bilansu i historii. */
const history: BattleState[] = [];
const listeners = new Set<() => void>();
const timers: number[] = [];

const emit = () => listeners.forEach((l) => l());
export function onDemoChange(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
const clone = () => (battle ? (JSON.parse(JSON.stringify({ ...battle, now: Date.now() })) as BattleState) : null);
const err = (code: string) => new Error(code);

/** Typowe wyniki botów (przeciętny gracz). */
const BOT_SCORES: Record<GameId, [number, number]> = {
  refleks: [220, 480],
  celownik: [80_000, 40_000],
  simon: [4, 8],
  matma: [10, 22],
  ile: [4, 9],
  stroop: [14, 26],
  klikacz: [45, 80],
  balans: [5000, 40000],
  rzut: [4, 18],
};

/** Boty w wyścigu: oddają wynik, gdy ktoś dobiegnie pierwszy. */
let raceWatch: (() => void)[] = [];
/** Jak `submit_score` w bazie: zwycięzca wyścigu zamyka rundę. */
function checkRace(r: BattleRound) {
  if (r.gameId !== 'celownik' || !r.scores.some((s) => (s.score ?? 0) > RACE.goal)) return;
  const rest = raceWatch;
  raceWatch = [];
  rest.forEach((give) => later(400, give));
}

function newRound(n: number, spinAt: number) {
  if (!battle) return;
  raceWatch = [];
  const used = battle.rounds.map((r) => r.gameId);
  const pool = (Object.keys(MINI_GAMES) as GameId[]).filter((g) => !used.includes(g));
  const ids = pool.length ? pool : (Object.keys(MINI_GAMES) as GameId[]);
  const gameId = ids[Math.floor(Math.random() * ids.length)];
  const startAt = spinAt + TIMING.spinMs + TIMING.instructionsMs + TIMING.countdownMs;
  const r: BattleRound = {
    round: n,
    gameId,
    seed: (Math.random() * 2 ** 32) >>> 0,
    spinAt,
    startAt,
    endAt: startAt + GAMES[gameId].durationMs + 3000,
    finalizedAt: null,
    scores: [],
  };
  battle.rounds.push(r);
  battle.round = n;
  for (const p of battle.players) {
    if (p.id === DEMO_ME.id || p.status !== 'accepted') continue;
    const [lo, hi] = BOT_SCORES[gameId];
    const score = encodeBot(gameId, Math.round(lo + Math.random() * (hi - lo)), Math.random());
    const give = () => {
      if (!battle || battle.round !== n || r.finalizedAt || r.scores.some((s) => s.userId === p.id)) return;
      // ktoś był szybszy w wyścigu
      const won = gameId === 'celownik' ? Math.max(0, ...r.scores.map((s) => s.score ?? 0)) : 0;
      r.scores.push({ userId: p.id, score: won > RACE.goal ? botCaught(score, RACE.win - won) : score, place: null, points: 0 });
      checkRace(r);
      tick();
      emit();
    };
    later(startAt - Date.now() + botPlayMs(gameId, score, r.seed), give);
    if (gameId === 'celownik') raceWatch.push(give);
  }
  later(r.endAt - Date.now() + 50, () => {
    tick();
    emit();
  });
}

function finish() {
  if (!battle) return;
  const active = battle.players.filter((p) => p.status === 'accepted' || p.status === 'left');
  // jak w SQL: kto wyszedł, ląduje za wszystkimi, którzy zostali
  const rankKey = (p: BattlePlayer) => (p.status === 'left' ? -1000 : 0) + p.points;
  for (const p of active) p.place = 1 + active.filter((q) => rankKey(q) > rankKey(p)).length;
  battle.status = 'finished';
  battle.finishedAt = Date.now();
  // nagrody jak w _award (bez limitu dziennego i „tego samego składu” — demo jest krótkie)
  const full = battle.rounds.filter((r) => r.finalizedAt).length >= TIMING.rounds;
  for (const p of active) {
    if (p.status === 'left') {
      p.reward = { left: true, total: 0 };
      continue;
    }
    const win = full && p.place === 1 ? WIN_REWARD : 0;
    p.reward = { win, halved: false, capped: false, full, total: win };
  }
  const me = battle.players.find((p) => p.id === DEMO_ME.id);
  if (me?.reward) demoWallet.swietliki += me.reward.total;
  history.push(JSON.parse(JSON.stringify(battle)) as BattleState);
}

function startRematch() {
  if (!battle) return;
  const old = battle;
  const yes = old.players.filter((p) => p.status === 'accepted' && p.rematchVote);
  battle = {
    id: 'demo-' + Date.now(),
    status: 'playing',
    hostId: old.hostId,
    round: 0,
    expiresAt: Date.now(),
    finishedAt: null,
    rematchOf: old.id,
    rematchId: null,
    now: Date.now(),
    players: yes.map((p) => player(p.id, 'accepted')),
    rounds: [],
  };
  old.rematchId = battle.id;
  newRound(1, Date.now() + TIMING.introMs);
}

function finalize(r: BattleRound) {
  if (!battle) return;
  scoreRound(r, battle.rounds, battle.players, Date.now());
  const active = battle.players.filter((p) => p.status === 'accepted').length;
  // boty czasem reagują miną
  const emotes = ITEMS.filter((i) => i.slot === 'emote');
  for (const p of battle.players) {
    if (p.id === DEMO_ME.id || p.status !== 'accepted' || Math.random() < 0.4) continue;
    later(1000 + Math.random() * 2200, () => {
      p.emote = { item: emotes[Math.floor(Math.random() * emotes.length)].id, at: Date.now() };
      emit();
    });
  }
  if (r.round >= TIMING.rounds || active < 2) finish();
  else newRound(r.round + 1, Date.now() + TIMING.resultsMs);
}

function tick() {
  if (!battle) return;
  const now = Date.now();
  if (battle.status === 'inviting') {
    if (now >= battle.expiresAt || !battle.players.some((p) => p.status === 'invited')) {
      for (const p of battle.players) if (p.status === 'invited') p.status = 'declined';
      if (battle.players.some((p) => p.status === 'accepted' && p.id !== battle!.hostId)) {
        battle.status = 'playing';
        newRound(1, now + TIMING.introMs);
      } else battle.status = 'cancelled';
    }
  } else if (battle.status === 'playing') {
    const r = battle.rounds[battle.round - 1];
    if (r && !r.finalizedAt) {
      const missing = battle.players.some((p) => p.status === 'accepted' && !r.scores.some((s) => s.userId === p.id));
      if (now >= r.endAt || !missing) finalize(r);
    }
  }
}

function player(id: string, status: BattlePlayer['status']): BattlePlayer {
  const f = id === DEMO_ME.id ? { ...DEMO_ME, look: demoLook.current } : DEMO_FRIENDS.find((x) => x.id === id)!;
  return { id, nick: f.nick, tag: f.tag, look: f.look, status, points: 0, place: null, reward: null, rematchVote: null, emote: null };
}

/** Odpowiednik supabase.rpc dla funkcji bitwy. */
const demoShop = new FakeShop(() => Date.now(), demoWallet);

export async function demoCall(fn: string, args: Record<string, unknown> = {}): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 60));
  switch (fn) {
    case 'server_now':
      return Date.now();
    case 'my_active_battle':
      return battle &&
        ['inviting', 'playing'].includes(battle.status) &&
        battle.players.some((p) => p.id === DEMO_ME.id && (p.status === 'invited' || p.status === 'accepted'))
        ? battle.id
        : null;
    case 'battle_state':
    case 'battle_tick':
      tick();
      return clone();
    case 'create_battle': {
      timers.splice(0).forEach((t) => window.clearTimeout(t));
      const ids = args.p_invitees as string[];
      battle = {
        id: 'demo-' + Date.now(),
        status: 'inviting',
        hostId: DEMO_ME.id,
        round: 0,
        expiresAt: Date.now() + TIMING.inviteMs,
        finishedAt: null,
        rematchOf: null,
        rematchId: null,
        now: Date.now(),
        players: [player(DEMO_ME.id, 'accepted'), ...ids.map((id) => player(id, 'invited'))],
        rounds: [],
      };
      // boty odpowiadają po 1,5–5 s (Zosia zawsze „nie teraz”)
      for (const id of ids) {
        later(1500 + Math.random() * 3500, () => {
          const p = battle?.players.find((x) => x.id === id);
          if (!battle || battle.status !== 'inviting' || p?.status !== 'invited') return;
          p.status = id === 'd-zosia' ? 'declined' : 'accepted';
          tick();
          emit();
        });
      }
      later(TIMING.inviteMs + 50, () => {
        tick();
        emit();
      });
      return clone();
    }
    case 'start_battle_now': {
      if (!battle?.players.some((p) => p.status === 'accepted' && p.id !== DEMO_ME.id)) throw err('nobody_accepted');
      for (const p of battle.players) if (p.status === 'invited') p.status = 'declined';
      tick();
      emit();
      return clone();
    }
    case 'leave_battle': {
      if (!battle) throw err('battle_not_found');
      if (battle.status === 'inviting') battle.status = 'cancelled';
      else if (battle.status === 'playing') {
        battle.players.find((p) => p.id === DEMO_ME.id)!.status = 'left';
        // jak w SQL: bitwa trwa dalej, jeśli zostało co najmniej 2 graczy
        if (battle.players.filter((p) => p.status === 'accepted').length < 2) {
          finish();
          timers.splice(0).forEach((t) => window.clearTimeout(t));
        }
      } else timers.splice(0).forEach((t) => window.clearTimeout(t));
      emit();
      return clone();
    }
    case 'submit_score': {
      const r = battle?.rounds[(args.p_round as number) - 1];
      if (!battle || !r || r.finalizedAt || Date.now() > r.endAt) throw err('round_closed');
      if (Date.now() < r.startAt) throw err('too_early');
      const [lo, hi] = GAMES[r.gameId].scoreRange;
      const score = args.p_score as number;
      if (score < lo || score > hi) throw err('score_out_of_range');
      if (r.scores.some((s) => s.userId === DEMO_ME.id)) throw err('duplicate key round_scores');
      r.scores.push({ userId: DEMO_ME.id, score, place: null, points: 0 });
      checkRace(r);
      tick();
      emit();
      return clone();
    }
    case 'show_emote': {
      const item = args.p_item as string;
      if (!demoInventory.includes(item)) throw err('item_not_owned');
      const me = battle?.players.find((p) => p.id === DEMO_ME.id);
      if (!me || !['playing', 'finished'].includes(battle!.status)) throw err('battle_not_found');
      if (me.emote && Date.now() - me.emote.at < 1000) throw err('emote_too_fast');
      me.emote = { item, at: Date.now() };
      return null;
    }
    case 'request_rematch': {
      const id = args.p_battle as string;
      // stara bitwa (po rewanżu `battle` wskazuje już nową)
      const old = battle?.id === id ? battle : history.find((b) => b.id === id);
      if (!old || old.status !== 'finished') throw err('battle_not_found');
      if (old.rematchId) return JSON.parse(JSON.stringify(old));
      const yes = args.p_yes as boolean;
      old.players.find((p) => p.id === DEMO_ME.id)!.rematchVote = yes;
      if (yes) {
        // boty zgadzają się po 1–2,5 s
        for (const p of old.players) {
          if (p.id === DEMO_ME.id || p.status !== 'accepted' || p.rematchVote != null) continue;
          later(1000 + Math.random() * 1500, () => {
            if (old.rematchId || battle !== old) return;
            p.rematchVote = true;
            if (old.players.every((q) => q.status !== 'accepted' || q.rematchVote != null)) startRematch();
            emit();
          });
        }
      }
      emit();
      return JSON.parse(JSON.stringify(old));
    }
    case 'shop_get':
    case 'gift_claim':
    case 'crate_buy':
    case 'admin_gifts':
    case 'admin_set_gift':
      return demoShop.call(fn, args);
    case 'open_crate': {
      // odwzorowanie open_crate z 0015_shop.sql (Math.random wystarcza do oglądania)
      const c = CRATES[args.p_crate as CrateId];
      const crates = demoShop.takeCrate(c.id);
      const roll = Math.random() * 100;
      const { legendary, epic, rare } = c.chances;
      let rarity: Rarity = roll < legendary ? 'legendary' : roll < legendary + epic ? 'epic' : roll < legendary + epic + rare ? 'rare' : 'common';
      const pity = demoWallet.pity >= PITY_LIMIT && (rarity === 'common' || rarity === 'rare');
      if (pity) rarity = 'epic';
      if (demoForcedRarity) rarity = demoForcedRarity as Rarity;
      const pool = ITEMS.filter((i) => i.rarity === rarity && i.crates.includes(c.id));
      const item = pool[Math.floor(Math.random() * pool.length)];
      const duplicate = demoInventory.includes(item.id);
      if (!duplicate) demoInventory.push(item.id);
      const refund = duplicate ? DUPLICATE_REFUND[rarity] : 0;
      demoWallet.swietliki += refund;
      demoWallet.pity = rarity === 'epic' || rarity === 'legendary' ? 0 : demoWallet.pity + 1;
      return { crate: c.id, itemId: item.id, duplicate, refund, pity, balance: demoWallet.swietliki, pityCounter: demoWallet.pity, crates };
    }
    case 'set_equipped': {
      const slot = args.p_slot as string;
      const item = args.p_item as string | null;
      if (item && slot !== 'eyes' && !demoInventory.includes(item)) throw err('item_not_owned');
      const next = { ...demoLook.current };
      if (item) next[slot] = item;
      else delete next[slot];
      demoLook.current = next;
      return next;
    }
    case 'friends_ranking': {
      const people = [{ id: DEMO_ME.id, nick: DEMO_ME.nick, tag: DEMO_ME.tag, look: demoLook.current }, ...DEMO_FRIENDS.filter((f) => f.relation === 'friends')];
      return people
        .map((p) => {
          const mine = history.flatMap((b) => b.players).filter((x) => x.id === p.id && (x.status === 'accepted' || x.status === 'left'));
          return { ...p, wins: mine.filter((x) => x.place === 1 && x.status === 'accepted').length, battles: mine.length };
        })
        .sort((a, b) => b.wins - a.wins || b.battles - a.battles || a.nick.localeCompare(b.nick, 'pl'));
    }
    case 'head_to_head': {
      const other = args.p_other as string;
      const both = history
        .map((b) => [b.players.find((p) => p.id === DEMO_ME.id), b.players.find((p) => p.id === other)])
        .filter(([m, o]) => m?.place != null && o?.place != null) as [BattlePlayer, BattlePlayer][];
      return {
        wins: both.filter(([m, o]) => m.place! < o.place!).length,
        losses: both.filter(([m, o]) => m.place! > o.place!).length,
        draws: both.filter(([m, o]) => m.place === o.place).length,
        total: both.length,
      };
    }
    case 'my_recent_battles':
      return history
        .filter((b) => b.players.some((p) => p.id === DEMO_ME.id && p.place != null))
        .map((b) => {
          const me = b.players.find((p) => p.id === DEMO_ME.id)!;
          return {
            id: b.id,
            at: b.finishedAt,
            place: me.place,
            points: me.points,
            earned: me.reward?.total ?? 0,
            rematch: !!b.rematchOf,
            others: b.players.filter((p) => p.id !== DEMO_ME.id && p.place != null).map((p) => ({ nick: p.nick, place: p.place })),
          };
        })
        .reverse()
        .slice(0, 10);
    case 'respond_battle':
      return demoRespond(args.p_accept as boolean);
    default:
      throw err('Could not find the function ' + fn);
  }
}

/** Demo: znajomy-bot wyzywa Ciebie (żeby zobaczyć panel „WYZWANIE!”). */
export function demoIncomingChallenge(fromId = 'd-ola') {
  timers.splice(0).forEach((t) => window.clearTimeout(t));
  battle = {
    id: 'demo-in-' + Date.now(),
    status: 'inviting',
    hostId: fromId,
    round: 0,
    expiresAt: Date.now() + TIMING.inviteMs,
    finishedAt: null,
    rematchOf: null,
    rematchId: null,
    now: Date.now(),
    players: [player(fromId, 'accepted'), player(DEMO_ME.id, 'invited'), player('d-bartek', 'invited')],
    rounds: [],
  };
  later(2500, () => {
    const p = battle?.players.find((x) => x.id === 'd-bartek');
    if (p && battle?.status === 'inviting' && p.status === 'invited') p.status = 'accepted';
    emit();
  });
  later(TIMING.inviteMs + 50, () => {
    tick();
    emit();
  });
  emit();
}

/** Demo: odpowiedź na wyzwanie od bota. */
export function demoRespond(accept: boolean) {
  const me = battle?.players.find((p) => p.id === DEMO_ME.id);
  if (!battle || !me || me.status !== 'invited' || battle.status !== 'inviting') throw err('invite_expired');
  me.status = accept ? 'accepted' : 'declined';
  if (!accept) {
    tick();
    emit();
    return clone();
  }
  // Bartek dołącza (albo zaraz dołączy) — start po jego odpowiedzi
  const b = battle.players.find((p) => p.id === 'd-bartek');
  if (b && b.status === 'invited') b.status = 'accepted';
  tick();
  emit();
  return clone();
}
