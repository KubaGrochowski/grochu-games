import { useCallback, useEffect, useMemo, useState } from 'react';
import { FREE_SLOTS, ITEMS, ITEMS_BY_ID, RARITY_LABELS, SLOT_LABELS, type Item, type Slot } from '@grochu/shared';
import { ItemCard } from '../../ui/ItemCard';
import { ItemLook } from '../../ui/ItemLook';
import { Button } from '../../ui/Button';
import { Pea, type PeaLook } from '../../pea/Pea';
import { equippedEmote } from '../../pea/emote';
import { Stone } from './Stone';
import { useAuth } from '../../auth/useAuth';
import { loadInventory } from '../../lib/inventory';
import { sfx } from '../../lib/sfx';
import './szafa.css';

const SLOTS: Slot[] = ['skin', 'eyes', 'emote', 'head', 'face', 'back'];
/** Skin i mina są zawsze jakieś — nie da się ich zdjąć. */
const REQUIRED: Slot[] = ['skin', 'emote'];
const ORDER = { common: 0, rare: 1, epic: 2, legendary: 3 };

/**
 * Szafa (spec 1.3, 1.6): duży podgląd na kamyku, 6 slotów i przedmioty slotu.
 * Tap w posiadany = załóż / zdejmij (od razu zapis w bazie). Tap w niezdobyty = tylko przymiarka.
 */
export function Szafa({ active, show, goCrates }: { active: boolean; show: (t: string) => void; goCrates: () => void }) {
  const { look, equip } = useAuth();
  const [slot, setSlot] = useState<Slot>('skin');
  const [owned, setOwned] = useState<Set<string> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tryOn, setTryOn] = useState<string | null>(null);
  const [replay, setReplay] = useState(0);

  const load = useCallback(async () => {
    try {
      setOwned(new Set(await loadInventory()));
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);

  // świeży ekwipunek przy każdym wejściu (np. po otwarciu skrzynki)
  useEffect(() => {
    if (active) void load();
    else setTryOn(null);
  }, [active, load]);

  const has = (i: Item) => FREE_SLOTS.includes(i.slot) || !!owned?.has(i.id);
  const items = useMemo(
    () =>
      ITEMS.filter((i) => i.slot === slot).sort(
        (a, b) => Number(owned?.has(b.id) ?? false) - Number(owned?.has(a.id) ?? false) || ORDER[a.rarity] - ORDER[b.rarity],
      ),
    [slot, owned],
  );

  const tried = tryOn ? ITEMS_BY_ID[tryOn] : undefined;
  const preview: PeaLook = tried ? { ...look, [tried.slot]: tried.id } : look;
  const shown = tried ?? (look[slot] ? ITEMS_BY_ID[look[slot]!] : undefined);

  const tap = async (item: Item) => {
    setReplay((r) => r + 1);
    if (!has(item)) {
      setTryOn(tryOn === item.id ? null : item.id);
      return;
    }
    setTryOn(null);
    const on = look[item.slot] === item.id;
    if (on && REQUIRED.includes(item.slot)) return;
    if (!on) sfx.play('ding');
    try {
      await equip(item.slot, on ? null : item.id);
    } catch (e) {
      sfx.play('thud');
      show((e as Error).message);
    }
  };

  return (
    <div className="szafa">
      <div className="szafa__preview">
        <div className="szafa__pea">
          <Pea size={126} look={preview} emote={equippedEmote(preview)} replayKey={replay} />
          <Stone />
        </div>
        <div className="szafa__info" aria-live="polite">
          <span className="szafa__slot">{SLOT_LABELS[slot]}</span>
          <span className="szafa__name t-display t-on-dark">{shown?.name ?? (slot === 'eyes' ? 'Czarne' : 'Nic')}</span>
          {shown && <span className={`szafa__rarity szafa__rarity--${shown.rarity}`}>{FREE_SLOTS.includes(shown.slot) ? 'Darmowe' : RARITY_LABELS[shown.rarity]}</span>}
          {tried && (
            <>
              <span className="szafa__try">Przymiarka — jeszcze nie Twoje</span>
              <Button size="sm" onClick={goCrates}>
                Do skrzynek
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="szafa__slots" role="tablist" aria-label="Sloty">
        {SLOTS.map((s) => {
          const it = look[s] ? ITEMS_BY_ID[look[s]!] : undefined;
          return (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={s === slot}
              className="szafa__tab"
              onClick={() => {
                if (s !== slot) sfx.play('tick');
                setSlot(s);
                setTryOn(null);
              }}
            >
              <span className="szafa__tab-art">{it ? <ItemLook item={it} size={28} /> : <span className="szafa__empty" />}</span>
              {SLOT_LABELS[s]}
            </button>
          );
        })}
      </div>

      <div className="szafa__items" role="tabpanel" aria-label={SLOT_LABELS[slot]}>
        {err ? (
          <div className="szafa__msg">
            <p className="auth__error">{err}</p>
            <Button variant="light" size="sm" onClick={() => void load()}>
              Spróbuj ponownie
            </Button>
          </div>
        ) : !owned ? (
          <p className="szafa__msg">Ładuję…</p>
        ) : (
          <div className="szafa__grid">
            {items.map((i) => (
              <ItemCard
                key={i.id}
                item={i}
                art={<ItemLook item={i} size={60} />}
                equipped={look[i.slot] === i.id}
                locked={!has(i)}
                selected={tryOn === i.id}
                onClick={() => void tap(i)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
