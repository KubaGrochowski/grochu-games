import { useState, type FormEvent, type ReactNode } from 'react';
import { NICK_RE, useAuth } from './useAuth';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { Pea } from '../pea/Pea';
import { Login } from './Login';
import { Shell } from './Shell';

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
export function AuthGate({ children, hold }: { children: ReactNode; /** Trwa ekran ładowania — nie pokazuj pod nim formularzy. */ hold?: boolean }) {
  const { status, error, refresh, signOut } = useAuth();

  if (hold && status !== 'ready') return null;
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
