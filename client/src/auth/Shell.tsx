import type { ReactNode } from 'react';
import './auth.css';

/** Wspólny układ ekranów przed wejściem do gry: logo i panel. */
export function Shell({ children }: { children: ReactNode }) {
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
