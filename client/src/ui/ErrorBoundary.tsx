import { Component, type ReactNode } from 'react';
import { Panel } from './Panel';
import { Button } from './Button';

/** Nieoczekiwany błąd ekranu → komunikat z odświeżeniem zamiast pustej strony (bitwa wraca sama z bazy). */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crash" role="alert">
        <Panel title="Ojej!">
          <p>Coś się zepsuło w ogródku. Odśwież grę — Twoje konto, Świetliki i trwająca bitwa są bezpieczne.</p>
          <Button block onClick={() => location.reload()}>
            Odśwież
          </Button>
        </Panel>
      </div>
    );
  }
}
