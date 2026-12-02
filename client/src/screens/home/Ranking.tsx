import { useEffect, useState } from 'react';
import { Panel } from '../../ui/Panel';
import { Pea, type PeaLook } from '../../pea/Pea';
import { FireflyIcon } from '../../ui/icons';
import { RankingNavIcon } from '../../ui/NavIcons';
import { useAuth } from '../../auth/useAuth';
import { useConnections } from '../../social/useConnections';
import { useBattle } from '../../battle/useBattle';
import { rpc } from '../../lib/rpc';

interface RankRow {
  id: string;
  nick: string;
  tag: string;
  look: PeaLook;
  wins: number;
  battles: number;
}

interface HistoryRow {
  id: string;
  at: number;
  place: number;
  points: number;
  earned: number;
  rematch: boolean;
  others: { nick: string; place: number }[] | null;
}

const when = (ms: number) => {
  const d = new Date(ms);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
};

/** Ranking tygodnia wśród znajomych (wygrane bitwy od poniedziałku, Ty podświetlony) + Twoja historia. */
export function Ranking() {
  const { session } = useAuth();
  const { friends } = useConnections();
  const { battle } = useBattle();
  const me = session?.user.id;
  const [rows, setRows] = useState<RankRow[] | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [err, setErr] = useState<string | null>(null);

  // odśwież po każdej zakończonej bitwie i zmianie listy znajomych
  const finishedKey = battle?.status === 'finished' ? battle.id : '';
  useEffect(() => {
    let alive = true;
    Promise.all([rpc<RankRow[]>('friends_ranking'), rpc<HistoryRow[]>('my_recent_battles', { p_limit: 10 })])
      .then(([r, h]) => {
        if (!alive) return;
        setRows(r ?? []);
        setHistory(h ?? []);
        setErr(null);
      })
      .catch((e: Error) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [friends.length, finishedKey]);

  return (
    <div className="home__soon">
      <Panel title="Ranking tygodnia">
        {err && <p className="auth__error">{err}</p>}
        {!rows ? (
          <p className="fpanel__empty-text">Ładuję…</p>
        ) : (
          <ol className="rank">
            {rows.map((r, i) => (
              <li key={r.id} className={`rank__row ${r.id === me ? 'rank__row--me' : ''}`}>
                <span className="rank__pos num">{i + 1}</span>
                <span className="friend__avatar">
                  <Pea size={30} idle={false} look={r.look} />
                </span>
                <span className="friend__nick rank__nick">
                  {r.nick}
                  <span className="friend__tag">#{r.tag}</span>
                  <span className="rank__sub">{r.battles ? `bitwy: ${r.battles}` : 'jeszcze bez bitew'}</span>
                </span>
                <span className="rank__wins num" title="Wygrane w tym tygodniu">
                  <RankingNavIcon size={22} /> {r.wins}
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className="fpanel__hint">Wygrane bitwy od poniedziałku.</p>
      </Panel>

      <Panel title="Ostatnie bitwy">
        {history.length === 0 ? (
          <p className="fpanel__empty-text">Brak bitew — wyzwij kogoś na Polanie!</p>
        ) : (
          <ul className="hist">
            {history.map((h) => (
              <li key={h.id} className={`hist__row ${h.place === 1 ? 'is-win' : ''}`}>
                <span className="hist__place num">{h.place}.</span>
                <span className="hist__who">
                  <span className="hist__vs">vs {(h.others ?? []).map((o) => o.nick).join(', ') || '—'}</span>
                  <span className="hist__meta">
                    {when(h.at)} · {h.points} pkt{h.rematch ? ' · rewanż' : ''}
                  </span>
                </span>
                <span className="hist__earned num">
                  <FireflyIcon size={16} /> +{h.earned}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
