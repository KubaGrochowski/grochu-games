import type { CrateId } from './items';

/**
 * Sklep: kalendarz prezentów i dzienne odświeżenie oferty. Wszystkie daty i godziny są polskie
 * (Europe/Warsaw), niezależnie od strefy telefonu. O tym, co wolno odebrać, decyduje baza (0015_shop.sql).
 */
export const SHOP_REFRESH_HOUR = 18;

export type RewardType = 'swietliki' | 'straczek' | 'zloty_strak';
export interface Reward {
  type: RewardType;
  amount: number;
}
/** Skrzynka, którą daje nagroda; brak = Świetliki. */
export const REWARD_CRATE: Partial<Record<RewardType, CrateId>> = { straczek: 'strączek', zloty_strak: 'złoty_strąk' };
export const REWARD_LABELS: Record<RewardType, string> = { swietliki: 'Świetliki', straczek: 'Strączek', zloty_strak: 'Złoty Strąk' };
/** Najwięcej w jednym prezencie (te same liczby w `_valid_rewards`). */
export const REWARD_MAX: Record<RewardType, number> = { swietliki: 10000, straczek: 50, zloty_strak: 50 };

export type GiftState = 'today' | 'claimed' | 'missed' | 'future';
export interface Gift {
  /** RRRR-MM-DD */
  date: string;
  rewards: Reward[];
  state: GiftState;
}
/** Dziś tylko skrzynki; dzienne promocje dojdą jako kolejne typy. */
export type ShopOffer = { type: 'crate'; id: CrateId; price: number };
export type CrateCounts = Partial<Record<CrateId, number>>;

/** Odpowiedź `shop_get` z bazy. */
export interface ShopState {
  now: number;
  today: string;
  refreshAt: number;
  gifts: Gift[];
  offers: ShopOffer[];
  crates: CrateCounts;
  balance: number;
  admin: boolean;
}

const FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Warsaw',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Data i godzina w Polsce w danej chwili. */
export function warsaw(ms: number): { date: string; h: number; m: number; s: number } {
  const p = Object.fromEntries(FMT.formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, h: +p.hour, m: +p.minute, s: +p.second };
}

/** Chwila, w której w Polsce jest dana data i godzina. */
export function warsawMs(date: string, h = 0, m = 0, s = 0): number {
  const wall = Date.parse(`${date}T00:00:00Z`) + ((h * 60 + m) * 60 + s) * 1000;
  let t = wall;
  // dwa przybliżenia wystarczą także w dni zmiany czasu
  for (let i = 0; i < 2; i++) {
    const w = warsaw(t);
    t += wall - (Date.parse(`${w.date}T00:00:00Z`) + ((w.h * 60 + w.m) * 60 + w.s) * 1000);
  }
  return t;
}

export function addDays(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Najbliższe odświeżenie sklepu (18:00), zawsze po `now`. */
export function nextRefresh(now: number): number {
  const w = warsaw(now);
  return warsawMs(w.h >= SHOP_REFRESH_HOUR ? addDays(w.date, 1) : w.date, SHOP_REFRESH_HOUR);
}

/** Najbliższa polska północ. */
export const nextMidnight = (now: number) => warsawMs(addDays(warsaw(now).date, 1));

/** „1 h 28 min”, a w ostatniej godzinie „59 min 05 s”. */
export function formatCountdown(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  if (sec >= 3600) {
    const min = Math.ceil(sec / 60);
    return min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`;
  }
  const s = sec % 60;
  return sec >= 60 ? `${Math.floor(sec / 60)} min ${String(s).padStart(2, '0')} s` : `${s} s`;
}

const DAYS = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
const DAYS_SHORT = ['ndz', 'pon', 'wt', 'śr', 'czw', 'pt', 'sob'];
const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** „środa, 3 grudnia” */
export const formatDay = (date: string) => `${DAYS[weekday(date)]}, ${+date.slice(8)} ${MONTHS[+date.slice(5, 7) - 1]}`;
export const shortWeekday = (date: string) => DAYS_SHORT[weekday(date)];

/** „300” albo „×2”. */
export const formatReward = (r: Reward) => (REWARD_CRATE[r.type] ? `×${r.amount}` : String(r.amount));
