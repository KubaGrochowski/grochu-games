import { useState } from 'react';
import { ACCESSORIES, EYES, SKINS, SLOT_LABELS, type Slot } from '@grochu/shared';
import { Pea, EMOTE_LABELS, type PeaEmote, type PeaLook } from '../pea/Pea';
import { Panel } from '../ui/Panel';
import { Button } from '../ui/Button';
import { sfx } from '../lib/sfx';

const EMOTES = Object.keys(EMOTE_LABELS) as Exclude<PeaEmote, 'sleep' | 'strain'>[];
const ACC_SLOTS: Exclude<Slot, 'skin' | 'emote'>[] = ['eyes', 'head', 'face', 'back'];

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      className="chip"
      aria-pressed={active}
      onClick={() => {
        sfx.play('tick');
        onClick();
      }}
    >
      {children}
    </button>
  );
}

/** Demo komponentu <Pea />: miny, skiny, dodatki, rozmiary, spojrzenie. */
export function PeaShowcase() {
  const [emote, setEmote] = useState<PeaEmote>('calm');
  const [replay, setReplay] = useState(0);
  const [look, setLook] = useState<PeaLook>({ skin: 'skin_classic', head: 'hat_acorn' });
  const [gaze, setGaze] = useState(0);
  const [special, setSpecial] = useState<'win' | 'podium' | undefined>();

  const play = (e: PeaEmote) => {
    setEmote(e);
    setReplay((r) => r + 1);
  };

  const randomEmote = () => {
    const pool = EMOTES.filter((e) => e !== emote);
    play(pool[Math.floor(Math.random() * pool.length)]);
  };

  const toggleAcc = (slot: (typeof ACC_SLOTS)[number], id: string) =>
    setLook((l) => ({ ...l, [slot]: l[slot] === id ? undefined : id }));

  return (
    <Panel title="Twój groszek" pop={false}>
      <div className="pea-stage">
        <div className="pea-stage__stone" />
        <Pea
          size={170}
          look={look}
          emote={emote}
          replayKey={replay}
          gaze={{ x: gaze, y: 0 }}
          special={special}
          title={`Groszek — mina: ${emote === 'sleep' || emote === 'strain' ? 'Sen' : EMOTE_LABELS[emote]}`}
          onClick={() => {
            sfx.play('pop');
            randomEmote();
          }}
        />
        <span className="pea-stage__hint">Tapnij groszka = losowa mina</span>
      </div>

      <h3 className="pea-h3">Mina</h3>
      <div className="chips">
        {EMOTES.map((e) => (
          <Chip key={e} active={emote === e} onClick={() => play(e)}>
            {EMOTE_LABELS[e]}
          </Chip>
        ))}
        <Chip active={emote === 'sleep'} onClick={() => play('sleep')}>
          Sen (offline)
        </Chip>
      </div>

      <h3 className="pea-h3">Skin</h3>
      <div className="chips">
        {SKINS.map((s) => (
          <Chip key={s.id} active={look.skin === s.id} onClick={() => setLook((l) => ({ ...l, skin: s.id }))}>
            {s.name}
          </Chip>
        ))}
      </div>

      <h3 className="pea-h3">Dodatki</h3>
      {ACC_SLOTS.map((slot) => (
        <div key={slot} className="chips chips--slot">
          <span className="chips__label">{SLOT_LABELS[slot]}</span>
          {[...EYES, ...ACCESSORIES].filter((a) => a.slot === slot).map((a) => (
            <Chip key={a.id} active={look[slot] === a.id} onClick={() => toggleAcc(slot, a.id)}>
              {a.name}
            </Chip>
          ))}
        </div>
      ))}

      <h3 className="pea-h3">Chwile specjalne dodatków</h3>
      <div className="chips">
        <Chip active={special === 'win'} onClick={() => setSpecial((v) => (v === 'win' ? undefined : 'win'))}>
          Wygrana runda
        </Chip>
        <Chip active={special === 'podium'} onClick={() => setSpecial((v) => (v === 'podium' ? undefined : 'podium'))}>
          Podium
        </Chip>
      </div>

      <h3 className="pea-h3">Spojrzenie</h3>
      <div className="row">
        <Button size="sm" variant={gaze === -1 ? 'primary' : 'light'} onClick={() => setGaze(-1)}>
          W lewo
        </Button>
        <Button size="sm" variant={gaze === 0 ? 'primary' : 'light'} onClick={() => setGaze(0)}>
          Prosto
        </Button>
        <Button size="sm" variant={gaze === 1 ? 'primary' : 'light'} onClick={() => setGaze(1)}>
          W prawo
        </Button>
      </div>

      <h3 className="pea-h3">Rozmiary (miniatury bez idle)</h3>
      <div className="pea-sizes">
        {[24, 36, 56, 88].map((s) => (
          <div key={s} className="pea-sizes__cell">
            <Pea size={s} look={look} emote={emote} idle={s >= 56} />
            <code>{s}px</code>
          </div>
        ))}
      </div>
    </Panel>
  );
}
