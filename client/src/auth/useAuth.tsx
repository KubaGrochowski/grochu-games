import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Slot } from '@grochu/shared';
import { supabase } from '../lib/supabase';
import type { PeaLook } from '../pea/Pea';
import { rpc } from '../lib/rpc';
import { DEMO, DEMO_ME, demoLook, demoWallet } from '../lib/demo';

export interface Profile {
  id: string;
  nick: string;
  tag: string;
  swietliki: number;
  pity_counter: number;
  created_at: string;
}

type Status = 'no-config' | 'loading' | 'signed-out' | 'no-profile' | 'ready' | 'error';

interface AuthState {
  status: Status;
  session: Session | null;
  profile: Profile | null;
  look: PeaLook;
  /** Rośnie po każdej zmianie wyglądu zapisanej w bazie — sygnał dla znajomych (usePresence). */
  lookRev: number;
  /** Załóż przedmiot albo zdejmij (null). Widać od razu; błąd zapisu cofa zmianę. */
  equip: (slot: Slot, itemId: string | null) => Promise<void>;
  error: string | null;
  /** true = od razu zalogowany; false = Supabase czeka na potwierdzenie maila (opcja „Confirm email”). */
  signUp: (email: string, password: string) => Promise<boolean>;
  /** Link jednorazowy dla istniejącego konta („Nie pamiętam hasła”). */
  sendLoginLink: (email: string) => Promise<void>;
  setPassword: (password: string) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createProfile: (nick: string) => Promise<void>;
  refresh: () => Promise<void>;
  /** Od początku: sesja i profil (po błędzie sieci przy starcie). */
  retry: () => void;
  /** Saldo / licznik gwarancji zwrócone przez bazę — do licznika bez ponownego pobierania profilu. */
  patchProfile: (p: Partial<Pick<Profile, 'swietliki' | 'pity_counter'>>) => void;
}

const Ctx = createContext<AuthState | null>(null);

/** Tłumaczy błędy Supabase/Postgresa na komunikaty po polsku. */
export function authErrorMessage(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (msg.includes('invalid_nick') || msg.includes('profiles_nick_check'))
    return 'Nick: 3–16 znaków — litery (także polskie), cyfry i _.';
  if (msg.includes('nick_taken')) return 'Ten nick jest bardzo oblegany — wybierz inny.';
  if (msg.includes('profile_exists')) return 'Masz już profil.';
  if (msg.includes('rate_limited')) return 'Za dużo zaproszeń — odczekaj chwilę.';
  if (msg.includes('not_friends')) return 'Wyzwać możesz tylko znajomych.';
  if (msg.includes('bad_invitees')) return 'Wybierz od 1 do 4 znajomych.';
  if (msg.includes('already_in_battle')) return 'Jesteś już w trakcie bitwy.';
  if (msg.includes('invite_expired')) return 'To wyzwanie już wygasło.';
  if (msg.includes('nobody_accepted')) return 'Nikt jeszcze nie przyjął wyzwania.';
  if (msg.includes('battle_not_found')) return 'Ta bitwa już się skończyła.';
  if (msg.includes('rematch_expired')) return 'Czas na rewanż minął — wyzwij znajomych od nowa.';
  if (msg.includes('round_closed')) return 'Za późno — runda już się skończyła.';
  if (msg.includes('too_early')) return 'Runda jeszcze się nie zaczęła.';
  if (msg.includes('score_out_of_range')) return 'Serwer odrzucił wynik (poza zakresem).';
  if (msg.includes('round_scores')) return 'Wynik tej rundy już wysłany.';
  if (msg.includes('no_games_enabled')) return 'Brak dostępnych minigier w bazie.';
  if (msg.includes('not_enough_swietliki')) return 'Masz za mało Świetlików na tę skrzynkę.';
  if (msg.includes('crates_too_fast')) return 'Za szybko! Odczekaj chwilę przed następną skrzynką.';
  if (msg.includes('crate_not_found')) return 'Nie ma takiej skrzynki.';
  if (msg.includes('no_crates')) return 'Nie masz już takiej skrzynki.';
  if (msg.includes('gift_claimed')) return 'Ten prezent masz już odebrany.';
  if (msg.includes('gift_not_today')) return 'Ten prezent nie jest na dziś.';
  if (msg.includes('gift_missing')) return 'Dziś nie ma prezentu.';
  if (msg.includes('gift_past')) return 'Ten dzień już minął.';
  if (msg.includes('bad_gift')) return 'Zła ilość albo rodzaj prezentu.';
  if (msg.includes('not_admin')) return 'To konto nie może ustawiać prezentów.';
  if (msg.includes('item_not_owned')) return 'Nie masz jeszcze tego przedmiotu.';
  if (msg.includes('bad_slot') || msg.includes('slot_required')) return 'Tego nie da się tu założyć.';
  if (msg.includes('too_many_connections')) return 'Masz już maksymalną liczbę znajomych (200).';
  if (msg.includes('cannot_add_self')) return 'To Twój własny groszek.';
  if (msg.includes('player_not_found')) return 'Nie ma takiego gracza.';
  if (msg.includes('request_not_found')) return 'To zaproszenie już nie istnieje.';
  if (msg.includes('invite_not_found')) return 'Ten link-zaproszenie jest nieważny albo został zmieniony.';
  if (msg.includes('Could not find the function')) return 'Baza nie jest zaktualizowana — uruchom najnowszą migrację z supabase/migrations.';
  if (msg.includes('items_not_seeded')) return 'Baza nie ma przedmiotów — uruchom supabase/seed_items.sql.';
  if (msg.includes('create_profile') && msg.includes('Could not find'))
    return 'Baza nie jest skonfigurowana — uruchom supabase/migrations/0001_init.sql.';
  if (msg.toLowerCase().includes('email rate limit'))
    return 'Limit maili na tę godzinę się skończył — spróbuj później.';
  if (msg.toLowerCase().includes('rate limit')) return 'Za dużo prób — odczekaj chwilę i spróbuj ponownie.';
  if (msg.toLowerCase().includes('invalid login credentials')) return 'Zły e-mail albo hasło.';
  if (msg.toLowerCase().includes('email not confirmed')) return 'Konto czeka na potwierdzenie — kliknij link z maila.';
  if (msg.toLowerCase().includes('already registered')) return 'Ten e-mail ma już konto — zaloguj się.';
  if (msg.toLowerCase().includes('signups not allowed')) return 'Nie ma konta z tym adresem.';
  if (msg.toLowerCase().includes('different from the old')) return 'To jest Twoje obecne hasło — wpisz inne.';
  if (msg.toLowerCase().includes('reauthentication') || msg.toLowerCase().includes('session missing'))
    return 'Dla bezpieczeństwa wyloguj się, zaloguj ponownie i spróbuj jeszcze raz.';
  if (msg.toLowerCase().includes('security purposes')) return 'Odczekaj minutę i spróbuj ponownie.';
  if (msg.toLowerCase().includes('not authorized')) return 'Na ten adres nie możemy teraz wysłać maila.';
  if (msg.toLowerCase().includes('password')) return 'To hasło jest za słabe — wymyśl dłuższe i trudniejsze.';
  if (msg.toLowerCase().includes('invalid') && msg.toLowerCase().includes('email')) return 'Ten adres e-mail wygląda na nieprawidłowy.';
  return msg;
}

/** Brak sieci (a nie odpowiedź serwera z błędem). */
export const isNetworkError = (msg: string | null) => /failed to fetch|fetch failed|load failed|networkerror|network request/i.test(msg ?? '');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(DEMO ? ({ user: { id: DEMO_ME.id } } as Session) : null);
  const [profile, setProfile] = useState<Profile | null>(DEMO ? DEMO_ME : null);
  const [look, setLook] = useState<PeaLook>(DEMO ? demoLook.current : {});
  const [status, setStatus] = useState<Status>(DEMO ? 'ready' : supabase ? 'loading' : 'no-config');
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (DEMO) {
      setProfile({ ...DEMO_ME, swietliki: demoWallet.swietliki, pity_counter: demoWallet.pity });
      return;
    }
    if (!supabase) return;
    if (!s) {
      setProfile(null);
      setLook({});
      setStatus('signed-out');
      return;
    }
    const uid = s.user.id;
    const [p, eq] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('equipped').select('slot, item_id').eq('user_id', uid),
    ]);
    if (p.error) {
      setError(authErrorMessage(p.error));
      setStatus('error');
      return;
    }
    setProfile(p.data as Profile | null);
    const l: PeaLook = {};
    for (const row of (eq.data ?? []) as { slot: Slot; item_id: string }[]) {
      l[row.slot] = row.item_id;
    }
    setLook(l);
    setError(null);
    setStatus(p.data ? 'ready' : 'no-profile');
  }, []);

  const start = useCallback(async () => {
    if (!supabase || DEMO) return;
    try {
      const { data, error: e } = await supabase.auth.getSession();
      // wygasły token i brak sieci: to nie jest wylogowanie
      if (e?.name === 'AuthRetryableFetchError') throw e;
      setSession(data.session);
      await loadProfile(data.session);
    } catch {
      setError('Failed to fetch');
      setStatus('error');
    }
  }, [loadProfile]);

  const retry = useCallback(() => {
    setStatus('loading');
    void start();
  }, [start]);

  useEffect(() => {
    if (!supabase || DEMO) return;
    void start();
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      // odśwież profil tylko przy zmianie użytkownika — nie przy odświeżeniu tokenu
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        window.setTimeout(() => void loadProfile(s), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile, start]);

  const [lookRev, setLookRev] = useState(0);
  const equipSeq = useRef(0);
  const equipQueue = useRef<Promise<unknown>>(Promise.resolve());
  const equip = async (slot: Slot, itemId: string | null) => {
    const seq = ++equipSeq.current;
    setLook((l) => ({ ...l, [slot]: itemId ?? undefined }));
    // zapisy po kolei — w bazie zostaje to, co kliknięto jako ostatnie
    const job = equipQueue.current.then(() => rpc<PeaLook>('set_equipped', { p_slot: slot, p_item: itemId }));
    equipQueue.current = job.catch(() => undefined);
    try {
      const saved = await job;
      if (seq === equipSeq.current) setLook(saved);
      setLookRev(Date.now());
    } catch (e) {
      if (DEMO) setLook(demoLook.current);
      else await loadProfile(session);
      throw e;
    }
  };

  const value: AuthState = {
    status,
    session,
    profile,
    look,
    lookRev,
    equip,
    error,
    async signUp(email, password) {
      if (!supabase) return false;
      const { data, error: e } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      });
      if (e) throw new Error(authErrorMessage(e));
      return !!data.session;
    },
    async sendLoginLink(email) {
      if (!supabase) return;
      const { error: e } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + window.location.pathname },
      });
      if (e) throw new Error(authErrorMessage(e));
    },
    async setPassword(password) {
      if (!supabase) return;
      const { error: e } = await supabase.auth.updateUser({ password });
      if (e) throw new Error(authErrorMessage(e));
    },
    async signInWithPassword(email, password) {
      if (!supabase) return;
      const { error: e } = await supabase.auth.signInWithPassword({ email, password });
      if (e) throw new Error(authErrorMessage(e));
    },
    async signOut() {
      await supabase?.auth.signOut();
    },
    async createProfile(nick) {
      if (!supabase) return;
      const { error: e } = await supabase.rpc('create_profile', { p_nick: nick });
      if (e) throw new Error(authErrorMessage(e));
      await loadProfile(session);
    },
    refresh: () => loadProfile(session),
    retry,
    patchProfile: (p) => setProfile((old) => (old ? { ...old, ...p } : old)),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth poza <AuthProvider>');
  return v;
}

/** Walidacja nicka po stronie klienta (ta sama reguła co w bazie). */
export const NICK_RE = /^[A-Za-z0-9_ĄĆĘŁŃÓŚŹŻąćęłńóśźż]{3,16}$/;
