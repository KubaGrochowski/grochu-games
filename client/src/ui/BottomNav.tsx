import type { ReactNode } from 'react';
import { Badge } from './Badge';
import { BattleNavIcon, CratesNavIcon, FriendsNavIcon, RankingNavIcon, WardrobeNavIcon } from './NavIcons';
import { sfx } from '../lib/sfx';

export type NavId = 'skrzynki' | 'szafa' | 'bitwa' | 'znajomi' | 'ranking';

const NAV: { id: NavId; label: string; icon: (size: number) => ReactNode }[] = [
  { id: 'skrzynki', label: 'Skrzynki', icon: (s) => <CratesNavIcon size={s} /> },
  { id: 'szafa', label: 'Szafa', icon: (s) => <WardrobeNavIcon size={s} /> },
  { id: 'bitwa', label: 'Bitwa', icon: (s) => <BattleNavIcon size={s} /> },
  { id: 'znajomi', label: 'Znajomi', icon: (s) => <FriendsNavIcon size={s} /> },
  { id: 'ranking', label: 'Ranking', icon: (s) => <RankingNavIcon size={s} /> },
];

interface Props {
  value: NavId;
  onChange: (id: NavId) => void;
  badges?: Partial<Record<NavId, number>>;
}

/** Dolny pasek: 5 zakładek, środkowa (Bitwa) większa i wystająca ponad pasek. */
export function BottomNav({ value, onChange, badges = {} }: Props) {
  return (
    <nav className="bottomnav" aria-label="Główna nawigacja">
      {NAV.map((n) => {
        const battle = n.id === 'bitwa';
        return (
          <button
            key={n.id}
            type="button"
            className={`navtab ${battle ? 'navtab--battle' : ''}`}
            aria-current={value === n.id ? 'page' : undefined}
            onClick={() => {
              sfx.play('pop');
              onChange(n.id);
            }}
          >
            <span className="badge-host navtab__icon">
              {n.icon(battle ? 46 : 34)}
              <Badge count={badges[n.id] ?? 0} />
            </span>
            {!battle && <span className="navtab__label">{n.label}</span>}
            {battle && <span className="sr-only">{n.label}</span>}
          </button>
        );
      })}
    </nav>
  );
}
