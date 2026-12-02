import { useEffect, useState } from 'react';
import { ITEMS_BY_ID } from '@grochu/shared';
import { Pea, type PeaLook } from '../pea/Pea';
import { equippedEmote } from '../pea/emote';
import { loadInventory } from '../lib/inventory';

/** Przerwa między minami — baza przyjmuje najwyżej jedną na sekundę. */
const COOLDOWN_MS = 1300;

/** Miny gracza pod wynikami rundy (spec 1.6): tap = mój groszek pokazuje ją wszystkim. */
export function EmoteBar({ look, onEmote }: { look: PeaLook; onEmote: (itemId: string) => void }) {
  const [emotes, setEmotes] = useState<string[]>([]);
  const [wait, setWait] = useState(false);

  useEffect(() => {
    let on = true;
    loadInventory()
      .then((ids) => on && setEmotes(ids.filter((id) => ITEMS_BY_ID[id]?.slot === 'emote')))
      .catch(() => undefined); // bez listy min wyniki i tak działają
    return () => {
      on = false;
    };
  }, []);

  useEffect(() => {
    if (!wait) return;
    const t = window.setTimeout(() => setWait(false), COOLDOWN_MS);
    return () => window.clearTimeout(t);
  }, [wait]);

  return (
    <div className="emotebar" role="group" aria-label="Pokaż minę">
      {emotes.map((id) => (
        <button
          key={id}
          type="button"
          className="emotebar__btn"
          disabled={wait}
          aria-label={`Mina: ${ITEMS_BY_ID[id].name}`}
          onClick={() => {
            setWait(true);
            onEmote(id);
          }}
        >
          <Pea size={28} idle={false} blink={false} look={{ skin: look.skin }} emote={equippedEmote({ emote: id })} />
        </button>
      ))}
    </div>
  );
}
