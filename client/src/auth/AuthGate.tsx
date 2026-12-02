import { useState, type FormEvent, type ReactNode } from 'react';
import { NICK_RE, useAuth } from './useAuth';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { Pea, type PeaEmote } from '../pea/Pea';
import './auth.css';

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <h1 className="auth__logo t-display">
        <span className="auth__logo-top t-on-dark">GROCHU</span>
        <span className="auth__logo-ribbon t-on-forest">GAMES</span>
      </h1>
      {children}
    </div>
  );
}

function Login() {
  const { signInWithEmail, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [emote, setEmote] = useState<PeaEmote>('calm');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await signInWithEmail(email.trim());
      setSent(true);
      setEmote('happy');
    } catch (x) {
      setErr((x as Error).message);
      setEmote('sad');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <div className="auth__pea">
        <Pea size={120} emote={emote} look={{ head: 'hat_acorn' }} />
      </div>
      <Panel title="Zaloguj się">
        {sent ? (
          <div className="auth__sent">
            <p className="auth__lead">
              Wysłaliśmy link na <b>{email}</b>.
            </p>
            <p className="auth__hint">Otwórz go na tym urządzeniu — wrócisz prosto do ogródka.</p>
            <Button variant="light" onClick={() => setSent(false)}>
              Inny adres
            </Button>
          </div>
        ) : (
          <form className="auth__form" onSubmit={submit}>
            <label className="auth__label" htmlFor="email">
              E-mail
            </label>
            <input
              id="email"
              className="input auth__input"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              placeholder="ty@przyklad.pl"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" size="lg" block disabled={busy || !email.includes('@')}>
              {busy ? 'Wysyłam…' : 'Wyślij link'}
            </Button>
            {/* włącz dopiero po skonfigurowaniu Google w Supabase → Auth → Providers */}
            {import.meta.env.VITE_GOOGLE_LOGIN === 'true' && (
              <>
                <div className="auth__or">
                  <span>albo</span>
                </div>
                <Button
                  variant="light"
                  block
                  onClick={async () => {
                    setErr(null);
                    try {
                      await signInWithGoogle();
                    } catch (x) {
                      setErr((x as Error).message);
                    }
                  }}
                >
                  Zaloguj przez Google
                </Button>
              </>
            )}
          </form>
        )}
        {err && <p className="auth__error" role="alert">{err}</p>}
        {import.meta.env.DEV && !sent && <DevPasswordLogin />}
      </Panel>
    </Shell>
  );
}

/**
 * Tylko `npm run dev`: logowanie hasłem na konta testowe utworzone w panelu Supabase
 * (Authentication → Users → Add user, z „Auto Confirm User”). Omija limit maili.
 * W buildzie produkcyjnym ten kod nie istnieje.
 */
function DevPasswordLogin() {
  const { signInWithPassword } = useAuth();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open)
    return (
      <p className="auth__small">
        <button type="button" className="auth__link" onClick={() => setOpen(true)}>
          Tryb deweloperski: e-mail + hasło
        </button>
      </p>
    );

  return (
    <form
      className="auth__form auth__dev"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          await signInWithPassword(email.trim(), password);
        } catch (x) {
          setErr((x as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <span className="auth__dev-label">Tylko lokalnie · konta testowe z panelu Supabase</span>
      <input className="input auth__input" type="email" autoComplete="username" placeholder="E-mail konta testowego" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input auth__input" type="password" autoComplete="current-password" placeholder="Hasło" value={password} onChange={(e) => setPassword(e.target.value)} />
      <Button type="submit" variant="light" block disabled={busy || !email || !password}>
        {busy ? 'Loguję…' : 'Zaloguj hasłem'}
      </Button>
      {err && <p className="auth__error" role="alert">{err}</p>}
    </form>
  );
}

function CreateProfile() {
  const { createProfile, signOut, session } = useAuth();
  const [nick, setNick] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const valid = NICK_RE.test(nick.trim());

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      await createProfile(nick.trim());
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <div className="auth__pea">
        <Pea size={120} emote={valid ? 'happy' : 'calm'} replayKey={valid ? 1 : 0} look={{ head: 'hat_acorn' }} />
      </div>
      <Panel title="Nowy groszek">
        <form className="auth__form" onSubmit={submit}>
          <label className="auth__label" htmlFor="nick">
            Jak się nazywasz?
          </label>
          <input
            id="nick"
            className="input auth__input"
            autoComplete="nickname"
            maxLength={16}
            placeholder="np. Kuba"
            value={nick}
            onChange={(e) => setNick(e.target.value)}
          />
          <p className="auth__hint">
            3–16 znaków: litery, cyfry i _. Tag (np. <b>{nick.trim() || 'Kuba'}#4821</b>) dostaniesz automatycznie — po nim znajdą Cię znajomi.
          </p>
          <Button type="submit" size="lg" block disabled={!valid || busy}>
            {busy ? 'Sadzę groszka…' : 'Zostań groszkiem'}
          </Button>
        </form>
        {err && <p className="auth__error" role="alert">{err}</p>}
        <p className="auth__small">
          Zalogowano jako {session?.user.email}.{' '}
          <button type="button" className="auth__link" onClick={() => void signOut()}>
            Wyloguj
          </button>
        </p>
      </Panel>
    </Shell>
  );
}

/** Bramka: konfiguracja → sesja → profil → aplikacja. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { status, error, refresh, signOut } = useAuth();

  if (status === 'no-config') {
    return (
      <Shell>
        <Panel title="Brak konfiguracji">
          <p className="auth__lead">Uzupełnij client/.env.local (VITE_SUPABASE_URL i VITE_SUPABASE_ANON_KEY) i zrestartuj npm run dev.</p>
        </Panel>
      </Shell>
    );
  }
  if (status === 'loading') {
    return (
      <Shell>
        <div className="auth__pea">
          <Pea size={100} emote="sleep" />
        </div>
      </Shell>
    );
  }
  if (status === 'error') {
    return (
      <Shell>
        <Panel title="Ups">
          <p className="auth__error">{error}</p>
          <div className="auth__row">
            <Button onClick={() => void refresh()}>Spróbuj ponownie</Button>
            <Button variant="light" onClick={() => void signOut()}>
              Wyloguj
            </Button>
          </div>
        </Panel>
      </Shell>
    );
  }
  if (status === 'signed-out') return <Login />;
  if (status === 'no-profile') return <CreateProfile />;
  return <>{children}</>;
}
