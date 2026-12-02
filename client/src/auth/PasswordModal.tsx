import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { useAuth } from './useAuth';
import { PASSWORD_MIN, PasswordField } from './PasswordField';

/** Zmiana hasła (także ustawienie pierwszego — konta założone dawniej linkiem z maila go nie mają). */
export function PasswordModal({ onClose }: { onClose: () => void }) {
  const { setPassword, session } = useAuth();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await setPassword(value);
      setDone(true);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      className="pcard-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Zmień hasło"
    >
      <div className="pcard" onClick={(e) => e.stopPropagation()}>
        <Panel title="Zmień hasło">
          {done ? (
            <div className="auth__form">
              <p className="auth__lead">Gotowe! Od teraz logujesz się tym hasłem.</p>
              <Button block onClick={onClose}>
                OK
              </Button>
            </div>
          ) : (
            <form className="auth__form" onSubmit={submit}>
              {/* dla menedżera haseł: do którego konta należy nowe hasło */}
              <input type="text" autoComplete="username" value={session?.user.email ?? ''} readOnly hidden />
              <PasswordField value={value} onChange={setValue} fresh />
              {err && (
                <p className="auth__error" role="alert">
                  {err}
                </p>
              )}
              <div className="pcard__actions">
                <Button variant="light" type="button" onClick={onClose}>
                  Anuluj
                </Button>
                <Button type="submit" disabled={busy || value.length < PASSWORD_MIN}>
                  Zapisz
                </Button>
              </div>
            </form>
          )}
        </Panel>
      </div>
    </motion.div>
  );
}
