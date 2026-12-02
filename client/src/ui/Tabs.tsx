import type { ReactNode } from 'react';
import { Badge } from './Badge';
import { sfx } from '../lib/sfx';

export interface TabDef<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: number;
}

interface Props<T extends string> {
  tabs: TabDef<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}

/** Zakładki-segmenty: jasne kafelki, aktywna zielona i uniesiona. */
export function Tabs<T extends string>({ tabs, value, onChange, label }: Props<T>) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={t.id === value}
          className="tab"
          onClick={() => {
            if (t.id !== value) sfx.play('tick');
            onChange(t.id);
          }}
        >
          {t.icon}
          <span className="tab__label">{t.label}</span>
          {t.badge ? <Badge count={t.badge} /> : null}
        </button>
      ))}
    </div>
  );
}
