import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Panel } from '../ui/Panel';
import { Tabs } from '../ui/Tabs';
import { Button } from '../ui/Button';
import { LinkIcon, SearchIcon } from '../ui/icons';
import { useToast } from '../ui/Toast';
import { Pea } from '../pea/Pea';
import { PlayerRow } from '../social/PlayerRow';
import { inviteUrl, useConnections, type Player } from '../social/useConnections';
import { useAuth } from '../auth/useAuth';
import { sfx } from '../lib/sfx';
import './friends.css';

type Tab = 'znajomi' | 'zaproszenia' | 'dodaj';

/** Wykonuje akcję z obsługą błędu → toast. */
function useAction(show: (t: string) => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key);
    try {
      await fn();
      if (ok) {
        sfx.play('ding');
        show(ok);
      }
    } catch (e) {
      sfx.play('thud');
      show((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}

function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="friends-empty">
      <Pea size={64} emote="sad" />
      <p>{text}</p>
      {children}
    </div>
  );
}

function FriendsTab({ onAdd, show }: { onAdd: () => void; show: (t: string) => void }) {
  const { friends, remove, loading } = useConnections();
  const [confirm, setConfirm] = useState<string | null>(null);
  const { busy, run } = useAction(show);

  if (loading) return <p className="friends-muted">Ładuję…</p>;
  if (!friends.length)
    return (
      <Empty text="Nie masz jeszcze znajomych.">
        <Button onClick={onAdd}>Dodaj znajomych</Button>
      </Empty>
    );

  return (
    <div className="friend-list">
      <AnimatePresence initial={false}>
        {friends.map((p) => (
          <PlayerRow
            key={p.id}
            player={p}
            actions={
              confirm === p.id ? (
                <>
                  <Button size="sm" disabled={busy === p.id} onClick={() => run(p.id, () => remove(p.id), `Usunięto ${p.nick}`)}>
                    Usuń
                  </Button>
                  <Button size="sm" variant="light" onClick={() => setConfirm(null)}>
                    Nie
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="light" onClick={() => setConfirm(p.id)}>
                  Usuń…
                </Button>
              )
            }
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

function RequestsTab({ show }: { show: (t: string) => void }) {
  const { incoming, outgoing, respond, remove } = useConnections();
  const { busy, run } = useAction(show);

  return (
    <div className="friends-stack">
      <h3 className="friends-h3">Otrzymane</h3>
      {incoming.length ? (
        <div className="friend-list">
          <AnimatePresence initial={false}>
            {incoming.map((p) => (
              <PlayerRow
                key={p.id}
                player={p}
                caption="chce zostać znajomym"
                actions={
                  <>
                    <Button size="sm" disabled={busy === p.id} onClick={() => run(p.id, () => respond(p.id, true), `${p.nick} jest teraz Twoim znajomym!`)}>
                      Przyjmij
                    </Button>
                    <Button size="sm" variant="light" disabled={busy === p.id} onClick={() => run(p.id, () => respond(p.id, false))}>
                      Odrzuć
                    </Button>
                  </>
                }
              />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <p className="friends-muted">Brak nowych zaproszeń.</p>
      )}

      <h3 className="friends-h3">Wysłane</h3>
      {outgoing.length ? (
        <div className="friend-list">
          <AnimatePresence initial={false}>
            {outgoing.map((p) => (
              <PlayerRow
                key={p.id}
                player={p}
                caption="czeka na odpowiedź"
                actions={
                  <Button size="sm" variant="light" disabled={busy === p.id} onClick={() => run(p.id, () => remove(p.id), 'Anulowano zaproszenie')}>
                    Anuluj
                  </Button>
                }
              />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <p className="friends-muted">Nie wysłano żadnych zaproszeń.</p>
      )}
    </div>
  );
}

function AddTab({ show }: { show: (t: string) => void }) {
  const { search, send, respond, friends, incoming, outgoing, inviteCode, regenerateInviteCode } = useConnections();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Player[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const { busy, run } = useAction(show);

  // wyszukiwanie z opóźnieniem 300 ms
  useEffect(() => {
    const query = q.trim();
    if (query.replace(/#.*$/, '').length < 2) {
      setResults(null);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        setResults(await search(query));
      } catch (e) {
        show((e as Error).message);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [q, search, show]);

  // relacja liczona z aktualnej listy połączeń — wyniki odświeżają się po każdej akcji
  const relationOf = (p: Player) =>
    friends.some((f) => f.id === p.id)
      ? 'friends'
      : outgoing.some((f) => f.id === p.id)
        ? 'outgoing'
        : incoming.some((f) => f.id === p.id)
          ? 'incoming'
          : 'none';

  useEffect(() => {
    inviteCode().then(setCode, (e: Error) => show(e.message));
  }, [inviteCode, show]);

  const link = code ? inviteUrl(code) : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      sfx.play('ding');
      show('Skopiowano link-zaproszenie');
    } catch {
      show('Nie udało się skopiować — zaznacz link ręcznie.');
    }
  };

  return (
    <div className="friends-stack">
      <label className="input-wrap">
        <SearchIcon size={18} />
        <input
          className="input"
          placeholder="Nick albo nick z tagiem, np. Kuba#4821"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>

      {searching && <p className="friends-muted">Szukam…</p>}
      {!searching && results && !results.length && <p className="friends-muted">Nikogo nie znaleziono.</p>}
      {results && results.length > 0 && (
        <div className="friend-list">
          {results.map((p) => {
            const rel = relationOf(p);
            return (
              <PlayerRow
                key={p.id}
                player={p}
                actions={
                  rel === 'friends' ? (
                    <Button size="sm" variant="gray">Znajomi ✓</Button>
                  ) : rel === 'outgoing' ? (
                    <Button size="sm" variant="gray">Wysłano</Button>
                  ) : rel === 'incoming' ? (
                    <Button size="sm" disabled={busy === p.id} onClick={() => run(p.id, () => respond(p.id, true), `${p.nick} jest teraz Twoim znajomym!`)}>
                      Przyjmij
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={busy === p.id}
                      onClick={() =>
                        run(p.id, async () => {
                          const r = await send(p.id);
                          show(r === 'friends' ? `${p.nick} jest teraz Twoim znajomym!` : `Wysłano zaproszenie do ${p.nick}`);
                        })
                      }
                    >
                      Zaproś
                    </Button>
                  )
                }
              />
            );
          })}
        </div>
      )}

      <h3 className="friends-h3">Link-zaproszenie</h3>
      <p className="friends-muted">Kto wejdzie w ten link, od razu zostanie Twoim znajomym.</p>
      <div className="invite-link">
        <input className="input invite-link__input" readOnly value={link || 'Ładuję…'} onFocus={(e) => e.currentTarget.select()} />
      </div>
      <div className="row">
        <Button icon={<LinkIcon size={18} />} disabled={!link} onClick={copy}>
          Kopiuj link
        </Button>
        {typeof navigator.share === 'function' && (
          <Button
            variant="light"
            disabled={!link}
            onClick={() => void navigator.share({ title: 'Grochu Games', text: 'Wyzwij mnie na pojedynek w Grochu Games!', url: link }).catch(() => {})}
          >
            Udostępnij
          </Button>
        )}
        {confirmNew ? (
          <>
            <Button
              size="sm"
              onClick={() =>
                run(
                  'regen',
                  async () => {
                    setCode(await regenerateInviteCode());
                    setConfirmNew(false);
                  },
                  'Nowy link gotowy — stary już nie działa',
                )
              }
            >
              Tak, nowy link
            </Button>
            <Button size="sm" variant="light" onClick={() => setConfirmNew(false)}>
              Nie
            </Button>
          </>
        ) : (
          <Button size="sm" variant="light" onClick={() => setConfirmNew(true)}>
            Nowy link…
          </Button>
        )}
      </div>
    </div>
  );
}

/** Pełny ekran Znajomi (spec 1.3 p.3): lista, zaproszenia, wyszukiwanie po nicku/tagu, link. */
export function Friends({ embedded = false }: { embedded?: boolean }) {
  const { profile } = useAuth();
  const { friends, incoming, error } = useConnections();
  const [tab, setTab] = useState<Tab>(incoming.length ? 'zaproszenia' : 'znajomi');
  const [toast, show] = useToast();

  return (
    <div className={`friends-screen ${embedded ? 'friends-screen--embedded' : ''}`}>
      {!embedded && (
      <header className="gt__bar">
        <Button variant="light" size="sm" onClick={() => (location.hash = '')}>
          ← Ogródek
        </Button>
        <span className="gt__title t-display t-on-dark">Znajomi</span>
        <code className="gt__seed">
          {profile?.nick}#{profile?.tag}
        </code>
      </header>
      )}

      <Panel title="Znajomi">
        <Tabs<Tab>
          label="Znajomi"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'znajomi', label: `Znajomi ${friends.length ? `(${friends.length})` : ''}`.trim() },
            { id: 'zaproszenia', label: 'Zaproszenia', badge: incoming.length },
            { id: 'dodaj', label: 'Dodaj' },
          ]}
        />
        <div className="friends-body">
          {error && <p className="auth__error">{error}</p>}
          {tab === 'znajomi' && <FriendsTab onAdd={() => setTab('dodaj')} show={show} />}
          {tab === 'zaproszenia' && <RequestsTab show={show} />}
          {tab === 'dodaj' && <AddTab show={show} />}
        </div>
      </Panel>
      {toast}
    </div>
  );
}
