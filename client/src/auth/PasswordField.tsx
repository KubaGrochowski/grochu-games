import { useState } from 'react';
import './auth.css';

export const PASSWORD_MIN = 8;

/** Pole hasła z podglądem; `fresh` = nowe hasło (podpowiedź długości, menedżer haseł proponuje własne). */
export function PasswordField({ value, onChange, fresh }: { value: string; onChange: (v: string) => void; fresh: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <span className="auth__pass-top">
        <label className="auth__label" htmlFor="password">
          {fresh ? 'Nowe hasło' : 'Hasło'}
        </label>
        <button type="button" className="auth__link auth__show" onClick={() => setShown((s) => !s)}>
          {shown ? 'Ukryj' : 'Pokaż'}
        </button>
      </span>
      <input
        id="password"
        className="input auth__input"
        type={shown ? 'text' : 'password'}
        autoComplete={fresh ? 'new-password' : 'current-password'}
        autoCapitalize="none"
        spellCheck={false}
        required
        maxLength={72}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {fresh && <p className="auth__hint">Co najmniej {PASSWORD_MIN} znaków. Nie używaj hasła z innej strony.</p>}
    </>
  );
}
