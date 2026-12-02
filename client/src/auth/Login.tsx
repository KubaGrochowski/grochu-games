import { useState, type FormEvent } from 'react';
import { useAuth } from './useAuth';
import { PASSWORD_MIN, PasswordField } from './PasswordField';
import { Shell } from './Shell';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { Pea, type PeaEmote } from '../pea/Pea';

/** Logowanie i zakładanie konta: e-mail + hasło. */
export function Login() {
  const { signInWithPassword, signUp, sendLoginLink } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [emote, setEmote] = useState<PeaEmote>('calm');
  const up = mode === 'up';

  const run = async (job: () => Promise<string | void>) => {
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      const note = await job();
      setEmote('happy');
      if (note) setInfo(note);
    } catch (x) {
      setErr((x as Error).message);
      setEmote('sad');
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (!up) return signInWithPassword(email.trim(), password);
      const ready = await signUp(email.trim(), password);
      if (!ready) return `Konto prawie gotowe — potwierdź je linkiem wysłanym na ${email.trim()}.`;
    });
  };

  const forgot = () => {
    if (!email.includes('@')) {
      setErr('Wpisz najpierw swój e-mail.');
      return;
    }
    void run(async () => {
      await sendLoginLink(email.trim());
      return 'Wysłaliśmy link do logowania. Otwórz go w tej samej przeglądarce, a potem ustaw nowe hasło: koło zębate → „Zmień hasło”.';
    });
  };

  return (
    <Shell>
      <div className="auth__pea">
        <Pea size={120} emote={emote} look={{ head: 'hat_acorn' }} />
      </div>
      <Panel title={up ? 'Załóż konto' : 'Zaloguj się'}>
        <form className="auth__form" onSubmit={submit}>
          <label className="auth__label" htmlFor="email">
            E-mail
          </label>
          <input
            id="email"
            className="input auth__input"
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            placeholder="ty@przyklad.pl"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <PasswordField value={password} onChange={setPassword} fresh={up} />
          <Button type="submit" size="lg" block disabled={busy || !email.includes('@') || password.length < (up ? PASSWORD_MIN : 1)}>
            {busy ? 'Chwileczkę…' : up ? 'Załóż konto' : 'Zaloguj się'}
          </Button>
        </form>
        {err && (
          <p className="auth__error" role="alert">
            {err}
          </p>
        )}
        {info && (
          <p className="auth__info" role="status">
            {info}
          </p>
        )}
        <p className="auth__small">
          {up ? 'Masz już konto? ' : 'Pierwszy raz tutaj? '}
          <button
            type="button"
            className="auth__link"
            onClick={() => {
              setMode(up ? 'in' : 'up');
              setErr(null);
              setInfo(null);
            }}
          >
            {up ? 'Zaloguj się' : 'Załóż konto'}
          </button>
        </p>
        {!up && (
          <p className="auth__small">
            <button type="button" className="auth__link" disabled={busy} onClick={forgot}>
              Nie pamiętam hasła
            </button>
          </p>
        )}
      </Panel>
    </Shell>
  );
}
