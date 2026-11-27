import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { publicUrl } from '../collections/recipeImport';
import { supabase } from '../shared/client';
import EventPreferences from './EventPreferences';
import './events.css';

type DateEvent = {
  id: string;
  title: string;
  starts_at: string;
  closes_at: string | null;
  venue: string;
  city: string;
  price: string | null;
  description: string;
  source_url: string;
  image_url: string | null;
  started: boolean;
};

type EventRound = {
  card: DateEvent | null;
  position: number;
  total: number;
  waiting: boolean;
  matches: DateEvent[];
};

const dateFormat = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});

function EventLink({ event }: { event: DateEvent }) {
  const url = publicUrl(event.source_url);
  return url?.startsWith('https://') ? <a className="date-event-link" href={url} target="_blank" rel="noopener noreferrer" aria-label={`Zum Event: ${event.title} (neuer Tab)`}>Zum Event <span aria-hidden="true">↗</span></a> : null;
}

function EventCard({ event, busy, onVote }: { event: DateEvent; busy: boolean; onVote: (yes: boolean) => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [offset, setOffset] = useState(0);
  const pointer = useRef<{ id: number; x: number; y: number; locked: boolean } | null>(null);
  const image = event.image_url ? publicUrl(event.image_url) : null;

  function start(e: PointerEvent<HTMLElement>) {
    if (busy || !e.isPrimary || e.button !== 0 || (e.target as Element).closest('a')) return;
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY, locked: false };
  }

  function move(e: PointerEvent<HTMLElement>) {
    const first = pointer.current;
    if (!first || first.id !== e.pointerId) return;
    const dx = e.clientX - first.x;
    const dy = e.clientY - first.y;
    if (!first.locked) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { pointer.current = null; return; }
      if (Math.abs(dx) < 10) return;
      first.locked = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setOffset(dx);
  }

  function finish(e: PointerEvent<HTMLElement>, cancelled = false) {
    const first = pointer.current;
    if (!first || first.id !== e.pointerId) return;
    pointer.current = null;
    setOffset(0);
    const dx = e.clientX - first.x;
    if (!cancelled && !busy && first.locked && Math.abs(dx) >= 64) onVote(dx > 0);
  }

  return <article className="date-event-card" data-dragging={offset !== 0} style={{ transform: `translateX(${offset}px) rotate(${Math.max(-13, Math.min(13, offset / 12))}deg)` }}
    onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={e => finish(e, true)} onLostPointerCapture={e => { if (e.target === e.currentTarget) finish(e, true); }}>
    {image?.startsWith('https://') && !imageFailed && <img className="date-event-image" src={image} onError={() => setImageFailed(true)} alt="" draggable={false} referrerPolicy="no-referrer" />}
    <div className="date-event-copy">
      <div className="date-event-meta"><time dateTime={event.starts_at}>{event.closes_at ? `Bis ${dateFormat.format(new Date(event.closes_at))}` : dateFormat.format(new Date(event.starts_at))}</time><EventLink event={event} /></div>
      <h2>{event.title}</h2>
      <p>{event.description}</p>
      <dl><div><dt>Ort</dt><dd>{event.venue}, {event.city}</dd></div><div><dt>Preis</dt><dd>{event.price ?? 'Beim Veranstalter'}</dd></div></dl>
    </div>
    {Math.abs(offset) >= 38 && <span className="date-event-swipe" data-answer={offset > 0} aria-hidden="true">{offset > 0 ? 'Ja, gern' : 'Weiter'}</span>}
  </article>;
}

export default function Events({ ready, loading, signedIn, onBack, onSignIn }: { ready: boolean; loading: boolean; signedIn: boolean; onBack: () => void; onSignIn: () => void }) {
  const [round, setRound] = useState<EventRound>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [showMatches, setShowMatches] = useState(false);
  const refreshing = useRef(false);
  const saving = useRef(false);
  const revision = useRef(0);
  const mounted = useRef(false);

  const load = useCallback(async (vote?: { id: string; yes: boolean }) => {
    if (!ready || saving.current || (!vote && refreshing.current)) return;
    const request = ++revision.current;
    if (vote) {
      saving.current = true;
      setBusy(true);
      setError(false);
    } else refreshing.current = true;
    try {
      const { data, error: rpcError } = await supabase.rpc('together_event_round', vote ? { vote_event: vote.id, vote_yes: vote.yes } : {});
      if (rpcError || !data) throw new Error('Event round unavailable');
      if (mounted.current && revision.current === request) {
        setRound(data as EventRound);
        setError(false);
      }
    } catch {
      if (mounted.current && revision.current === request) setError(true);
    } finally {
      if (vote) {
        saving.current = false;
        if (mounted.current) setBusy(false);
      } else refreshing.current = false;
    }
  }, [ready]);

  useEffect(() => {
    mounted.current = true;
    void load();
    const refresh = () => { if (document.visibilityState === 'visible') void load(); };
    const interval = window.setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => { mounted.current = false; window.clearInterval(interval); document.removeEventListener('visibilitychange', refresh); };
  }, [load]);
  if (showPreferences && ready) return <EventPreferences onBack={() => setShowPreferences(false)} />;
  const card = round?.card;
  const vote = (yes: boolean) => { if (card) void load({ id: card.id, yes }); };

  return <section className="preview-page date-events" lang="de">
    <button className="text-action navigation-back" onClick={showMatches ? () => setShowMatches(false) : onBack}>{showMatches ? '‹ Zurück' : '‹ Home'}</button>
    <h1>{showMatches ? 'Eure Matches' : 'Was geht?'}</h1>
    {loading ? <p role="status">Ideen werden geladen …</p> : !ready ? <div><p>{signedIn ? 'Verbinde zuerst euren gemeinsamen Bereich.' : 'Melde dich an, um gemeinsam abzustimmen.'}</p><button className="primary" onClick={onSignIn}>{signedIn ? 'Zum gemeinsamen Bereich' : 'Anmelden'}</button></div>
      : !round && !error ? <p role="status">Ideen werden geladen …</p>
      : showMatches ? <div className="date-event-matches">{round?.matches.map(event => <article key={event.id}>
        <h2>{event.title}</h2><p>{dateFormat.format(new Date(event.starts_at))}</p><p>{event.venue}, {event.city}</p>
        {event.started && <p>{event.closes_at ? 'Termin vorbei' : 'Hat schon begonnen'}</p>}<EventLink event={event} />
      </article>)}{!round?.matches.length && <p>Sobald ihr beide Ja sagt, erscheint die Idee hier.</p>}</div>
      : card ? <>
        <p className="date-event-progress" aria-live="polite">Karte {round.position} von {round.total}</p>
        <EventCard key={card.id} event={card} busy={busy} onVote={vote} />
        <div className="date-event-controls"><button className="text-action" disabled={busy} onClick={() => vote(false)}>Weiter</button><button className="primary" disabled={busy} onClick={() => vote(true)}>Ja, gern</button></div>
      </> : round && <p role="status">{round.waiting ? 'Du bist durch. Die nächste Runde kommt, sobald ihr beide fertig seid.' : 'Für diese Woche sind keine weiteren Ideen da.'}</p>}
    {error && <div role="alert"><p>Die Ideen konnten gerade nicht geladen oder gespeichert werden.</p><button className="text-action" onClick={() => void load()}>Erneut laden</button></div>}
    {ready && !showMatches && <button className="text-action date-event-match-link" onClick={() => setShowPreferences(true)}>Meine Vorlieben</button>}
    {!showMatches && !!round?.matches.length && <button className="text-action date-event-match-link" onClick={() => setShowMatches(true)}>{round.matches.length === 1 ? '1 Match ansehen' : `${round.matches.length} Matches ansehen`}</button>}
  </section>;
}
