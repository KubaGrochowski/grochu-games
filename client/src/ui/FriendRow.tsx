import { useRef } from 'react';
import { CheckIcon, PadIcon } from './icons';
import { Pea, type PeaLook } from '../pea/Pea';
import { sfx } from '../lib/sfx';

export type FriendStatus = 'online' | 'ingame' | 'offline';

export interface FriendRowData {
  id: string;
  nick: string;
  tag: string;
  status: FriendStatus;
  look?: PeaLook;
}

interface Props {
  friend: FriendRowData;
  selected?: boolean;
  onToggle?: (id: string) => void;
  onLongPress?: (id: string) => void;
}

const STATUS_LABEL: Record<FriendStatus, string> = {
  online: 'Dostępny do walki',
  ingame: 'W grze',
  offline: 'Offline',
};

const LONG_PRESS_MS = 500;

/** Wiersz znajomego: tap = zaznacz do bitwy, przytrzymanie = karta gracza. */
export function FriendRow({ friend, selected, onToggle, onLongPress }: Props) {
  const timer = useRef<number | null>(null);
  const longFired = useRef(false);
  const selectable = friend.status === 'online';

  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };

  return (
    <button
      type="button"
      className="friend"
      data-status={friend.status}
      aria-pressed={selectable ? !!selected : undefined}
      aria-disabled={!selectable || undefined}
      onPointerDown={() => {
        longFired.current = false;
        clear();
        timer.current = window.setTimeout(() => {
          longFired.current = true;
          sfx.play('whoosh');
          onLongPress?.(friend.id);
        }, LONG_PRESS_MS);
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (longFired.current || !selectable) return;
        sfx.play('pop');
        onToggle?.(friend.id);
      }}
    >
      <span className="friend__avatar">
        <Pea size={30} idle={false} look={friend.look} emote={friend.status === 'offline' ? 'sleep' : 'calm'} />
      </span>
      <span className="friend__text">
        <span className="friend__nick">
          {friend.nick}
          <span className="friend__tag">#{friend.tag}</span>
        </span>
        <span className="friend__status">{STATUS_LABEL[friend.status]}</span>
      </span>
      {selected ? (
        <span className="friend__check" aria-hidden="true">
          <CheckIcon size={18} />
        </span>
      ) : friend.status === 'ingame' ? (
        <PadIcon size={22} style={{ color: 'var(--ui-gray-3)' }} />
      ) : (
        <span key={friend.status} className={`friend__dot ${friend.status === 'offline' ? 'friend__dot--offline' : 'friend__dot--pop'}`} aria-hidden="true" />
      )}
    </button>
  );
}
