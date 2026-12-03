import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ACCESSORIES } from '@grochu/shared';
import { Button } from '../ui/Button';
import { Panel } from '../ui/Panel';
import { Tabs } from '../ui/Tabs';
import { Badge } from '../ui/Badge';
import { FriendsNavIcon } from '../ui/NavIcons';
import { BottomNav, type NavId } from '../ui/BottomNav';
import { ResourceCounter } from '../ui/ResourceCounter';
import { FriendRow, type FriendRowData } from '../ui/FriendRow';
import { ItemCard } from '../ui/ItemCard';
import { ItemArt } from '../ui/ItemArt';
import { BattleButton } from '../ui/BattleButton';
import { Pea } from '../pea/Pea';
import { PeaShowcase } from './PeaShowcase';
import { FireflyIcon, GearIcon, LinkIcon, SearchIcon, SoundIcon, SwordsIcon } from '../ui/icons';
import { sfx } from '../lib/sfx';
import { ShopDemo } from '../shop/ShopDemo';
import { LoadingDemo } from './loading/LoadingDemo';
import { useAuth } from '../auth/useAuth';
import { useConnections } from '../social/useConnections';
import { GAMES, type GameId } from '@grochu/shared';
import { Roulette } from '../battle/Roulette';
import { GameIcon } from '../games/GameIcon';
import '../battle/battle.css';
import './catalog.css';

const UI_COLORS = ['ui-birch', 'ui-birch-mid', 'ui-gray-1', 'ui-gray-2', 'ui-gray-3', 'ui-forest', 'ui-forest-dark', 'ui-forest-light', 'ui-text'];
const WORLD_COLORS = ['bg-deep', 'bg-mid', 'surface', 'outline', 'pea', 'pea-light', 'pea-shadow', 'glow', 'firefly', 'mist', 'rose', 'text', 'text-dim'];
const RARITY_COLORS = ['r-common', 'r-rare', 'r-epic', 'r-legendary'];

const FRIENDS: FriendRowData[] = [
  { id: 'ola', nick: 'Ola', tag: '1204', status: 'online', look: { skin: 'skin_blossom', head: 'hat_leaf' } },
  { id: 'bartek', nick: 'Bartek', tag: '7781', status: 'online', look: { skin: 'skin_classic', face: 'glasses_pixel' } },
  { id: 'maja', nick: 'Maja', tag: '3309', status: 'ingame', look: { skin: 'skin_night' } },
  { id: 'tomek', nick: 'Tomek', tag: '0042', status: 'offline', look: { skin: 'skin_moss', head: 'hat_acorn' } },
];

type FriendTab = 'online' | 'wszyscy' | 'zaproszenia';

/** Ruletka do oglądania bez bitwy: losowa gra, losowy seed. */
function RouletteDemo() {
  const ids = Object.keys(GAMES) as GameId[];
  const [spin, setSpin] = useState({ gameId: 'refleks' as GameId, seed: 7, at: Date.now() - 10_000, n: 0 });
  return (
    <div className="cat-roul">
      <Roulette
        key={spin.n}
        gameId={spin.gameId}
        seed={spin.seed}
        spinAt={spin.at}
        played={['celownik', 'stroop']}
        peas={FRIENDS.slice(0, 3).map((f) => ({ id: f.id, look: f.look ?? {} }))}
      />
      <Button
        icon={<SwordsIcon size={20} />}
        onClick={() =>
          setSpin((s) => ({ gameId: ids[Math.floor(Math.random() * ids.length)], seed: (Math.random() * 2 ** 31) | 0, at: Date.now(), n: s.n + 1 }))
        }
      >
        Zakręć
      </Button>
      <div className="cat-row">
        {ids.map((id) => (
          <span key={id} className="binstr__icon" title={GAMES[id].name}>
            <GameIcon id={id} size={40} />
          </span>
        ))}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cat-section">
      <h2 className="cat-h2 t-display t-on-dark">{title}</h2>
      {children}
    </section>
  );
}

function Swatches({ names }: { names: string[] }) {
  return (
    <div className="swatches">
      {names.map((n) => (
        <div key={n} className="swatch">
          <span className="swatch__chip" style={{ background: `var(--${n})` }} />
          <code>--{n}</code>
        </div>
      ))}
    </div>
  );
}

export function Catalog() {
  const auth = useAuth();
  const connections = useConnections();
  const [nav, setNav] = useState<NavId>('bitwa');
  const [tab, setTab] = useState<FriendTab>('online');
  const [selected, setSelected] = useState<string[]>(['ola']);
  const [swietliki, setSwietliki] = useState(1240);
  const [muted, setMuted] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [panelKey, setPanelKey] = useState(0);

  const showToast = (t: string) => {
    setToast(t);
    window.setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 1800);
  };

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const visibleFriends =
    tab === 'online' ? FRIENDS.filter((f) => f.status !== 'offline') : tab === 'wszyscy' ? FRIENDS : [];

  return (
    <div className={`catalog ${uiHidden ? 'catalog--hidden' : ''}`}>
      {/* Górny pasek */}
      <header className="topbar">
        <div className="topbar__player">
          <span className="topbar__avatar">
            <Pea size={30} idle={false} look={auth.look} />
            <span className="topbar__level num">1</span>
          </span>
          <span className="topbar__nick t-display t-on-dark">
            {auth.profile?.nick}
            <span className="topbar__tag">#{auth.profile?.tag}</span>
          </span>
        </div>
        <ResourceCounter
          icon={<FireflyIcon size={26} />}
          value={auth.profile?.swietliki ?? 0}
          label="Świetliki"
          onPlus={() => showToast('Tu otworzy się Sklep')}
        />
        <Button
          variant="light"
          iconOnly
          aria-label="Wyloguj"
          title="Wyloguj"
          icon={<GearIcon size={22} />}
          onClick={() => {
            if (window.confirm('Wylogować się?')) void auth.signOut();
          }}
        />
      </header>

      <main className="cat-main">
        <div className="cat-intro">
          <h1 className="t-display t-on-dark cat-h1">Katalog komponentów</h1>
          <p className="cat-lead">Design system Grochu Games — etap 1. UI w kolorach kory brzozy i paproci na nocnym tle ogródka.</p>
          <div className="cat-toolbar">
            <Button
              variant="light"
              size="sm"
              icon={<SoundIcon size={18} muted={muted} />}
              onClick={() => {
                sfx.setMuted(!muted);
                setMuted(!muted);
              }}
            >
              {muted ? 'Dźwięk: wył.' : 'Dźwięk: wł.'}
            </Button>
            <Button variant="light" size="sm" onClick={() => setUiHidden(true)}>
              Pokaż samo tło
            </Button>
            <span className="badge-host">
              <Button size="sm" icon={<FriendsNavIcon size={24} />} onClick={() => (location.hash = '#/znajomi')}>
                Znajomi
              </Button>
              <Badge count={connections.incoming.length} />
            </span>
          </div>
        </div>

        <Section title="Minigry">
          <div className="cat-games">
            {(Object.keys(GAMES) as GameId[]).map((id) => (
              <Button key={id} variant="light" icon={<GameIcon id={id} size={26} />} onClick={() => (location.hash = `#/gra/${id}`)}>
                {GAMES[id].name}
              </Button>
            ))}
          </div>
        </Section>
        <Section title="Ruletka minigier">
          <RouletteDemo />
        </Section>
        <Section title="Groszek">
          <PeaShowcase />
        </Section>

        <Section title="Kolory">
          <Panel title="Interfejs" pop={false}>
            <Swatches names={UI_COLORS} />
          </Panel>
          <Panel title="Świat gry" pop={false}>
            <div className="panel__inner panel__inner--dark">
              <Swatches names={WORLD_COLORS} />
            </div>
          </Panel>
          <Panel title="Rzadkość" pop={false}>
            <Swatches names={RARITY_COLORS} />
          </Panel>
        </Section>

        <Section title="Typografia">
          <Panel title="Baloo 2 + Nunito" pop={false}>
            <div className="type-demo">
              <div className="type-red t-display t-on-forest">Na zielonym</div>
              <div className="t-display t-on-white" style={{ fontSize: 30 }}>Na brzozie</div>
              <div className="type-dark t-display t-on-dark">Na ciemnym tle gry</div>
              <p className="t-on-white">
                Nunito 800 — tekst interfejsu. Zażółć gęślą jaźń. Liczby: <span className="num" style={{ fontFamily: 'var(--font-display)', fontSize: 22 }}>00:30 · 1 240 · 10/6/4/2/1</span>
              </p>
            </div>
          </Panel>
        </Section>

        <Section title="Przyciski chunky">
          <Panel title="Warianty" pop={false}>
            <div className="row">
              <Button variant="primary">Przyjmij</Button>
              <Button variant="light">Nie teraz</Button>
              <Button variant="gray">Nieaktywny</Button>
              <Button variant="primary" disabled>Zablokowany</Button>
            </div>
            <div className="row">
              <Button size="sm">Mały</Button>
              <Button size="md">Średni</Button>
              <Button size="lg">Duży</Button>
            </div>
            <div className="row">
              <Button icon={<SwordsIcon size={22} />}>Rewanż</Button>
              <Button variant="light" icon={<LinkIcon size={20} />}>Link-zaproszenie</Button>
              <Button variant="light" iconOnly aria-label="Ustawienia" icon={<GearIcon size={22} />} />
            </div>
            <Button block size="lg" onClick={() => showToast('Do ogródka!')}>
              Do ogródka
            </Button>
          </Panel>
        </Section>

        <Section title="Przycisk BATTLE">
          <div className="battle-stage">
            <BattleButton onPress={() => showToast('Otwiera wybór znajomych')} />
          </div>
        </Section>

        <Section title="Panel znajomych">
          <Panel key={panelKey} title="Znajomi">
            <Tabs<FriendTab>
              label="Znajomi"
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'online', label: 'Online' },
                { id: 'wszyscy', label: 'Wszyscy' },
                { id: 'zaproszenia', label: 'Zapr.', badge: 2 },
              ]}
            />
            <div className="friends-body">
              {tab === 'zaproszenia' ? (
                <div className="stack">
                  <label className="input-wrap">
                    <SearchIcon size={18} />
                    <input className="input" placeholder="Nick albo tag, np. Kuba#4821" />
                  </label>
                  <div className="invite-row">
                    <Pea size={30} idle={false} look={{ skin: 'skin_moon' }} />
                    <span className="friend__text">
                      <span className="friend__nick">
                        Kuba<span className="friend__tag">#4821</span>
                      </span>
                      <span className="friend__status">chce zostać znajomym</span>
                    </span>
                    <Button size="sm">Akceptuj</Button>
                    <Button size="sm" variant="light">
                      Odrzuć
                    </Button>
                  </div>
                  <Button variant="light" block icon={<LinkIcon size={18} />} onClick={() => showToast('Skopiowano link-zaproszenie')}>
                    Kopiuj link-zaproszenie
                  </Button>
                </div>
              ) : (
                <div className="friend-list">
                  {visibleFriends.map((f) => (
                    <FriendRow
                      key={f.id}
                      friend={f}
                      selected={selected.includes(f.id)}
                      onToggle={toggle}
                      onLongPress={(id) => showToast(`Karta gracza: ${FRIENDS.find((x) => x.id === id)?.nick}`)}
                    />
                  ))}
                </div>
              )}
            </div>
            <p className="hint-dim">Tap = zaznacz do bitwy · przytrzymaj = karta gracza</p>
          </Panel>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Button variant="light" size="sm" onClick={() => setPanelKey((k) => k + 1)}>
              Powtórz animację panelu
            </Button>
          </div>
        </Section>

        <Section title="Liczniki i powiadomienia">
          <Panel title="Zasoby" pop={false}>
            <div className="row">
              <ResourceCounter icon={<FireflyIcon size={26} />} value={swietliki} label="Świetliki" onPlus={() => setSwietliki((v) => v + 10)} />
              <Button size="sm" onClick={() => setSwietliki((v) => v + 10)}>
                +10 Świetlików
              </Button>
            </div>
            <div className="row">
              {[1, 3, 12].map((n) => (
                <span key={n} className="badge-host badge-demo">
                  <SwordsIcon size={28} />
                  <Badge count={n} />
                </span>
              ))}
            </div>
            <div className="progress" style={{ marginTop: 8 }}>
              <div className="progress__fill" style={{ width: `${((swietliki % 100) / 100) * 100}%` }} />
            </div>
          </Panel>
        </Section>

        <Section title="Sklep — dowolna data i godzina">
          <ShopDemo show={showToast} />
        </Section>

        <Section title="Ekran ładowania">
          <LoadingDemo />
        </Section>

        <Section title="Karty przedmiotów">
          <div className="items-grid">
            {ACCESSORIES.map((it) => (
              <ItemCard key={it.id} item={it} art={<ItemArt id={it.id} />} onClick={() => showToast(it.name)} />
            ))}
          </div>
        </Section>

        <div style={{ height: 120 }} />
      </main>

      <div className="cat-bottom">
        <BottomNav
          value={nav}
          onChange={(id) => {
            if (id === 'znajomi') location.hash = '#/znajomi';
            else setNav(id);
          }}
          badges={{ znajomi: connections.incoming.length, sklep: 1 }}
        />
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            className="toast"
            initial={{ y: -30, opacity: 0, x: '-50%' }}
            animate={{ y: 0, opacity: 1, x: '-50%' }}
            exit={{ y: -20, opacity: 0, x: '-50%' }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {uiHidden && (
        <button type="button" className="show-ui" onClick={() => setUiHidden(false)}>
          Pokaż interfejs
        </button>
      )}
    </div>
  );
}
