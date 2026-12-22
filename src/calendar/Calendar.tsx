import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SharedShoppingState } from '../shared/useSharedShopping';
import { useGoogleCalendar, type GoogleCalendar } from './useGoogleCalendar';
import { compareEvents, dateKey, eventDate, eventTime, isEventOnDay, plusDays } from './eventDates';
import { Symbol } from '../ui/Symbol';
import './calendar.css';

const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

function days(month: Date) {
  const offset = (month.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => plusDays(month, index - offset));
}

function CalendarChoices({ calendars, disabled, onSave }: {
  calendars: GoogleCalendar[];
  disabled: boolean;
  onSave: (next: GoogleCalendar[]) => void;
}) {
  const update = (id: string, field: 'selected' | 'shared', value: boolean) =>
    onSave(calendars.map(item => item.id === id ? { ...item, [field]: value } : item));
  return <section className="calendar-choices" aria-label="Google calendar visibility" lang="en">
    <h2>Your Google calendars</h2>
    <p>Only you see them by default. Share only calendars your partner may see.</p>
    {calendars.map(item => <article key={item.id} className="calendar-choice">
      <span className="calendar-dot" style={{ background: item.color }} />
      <div><strong>{item.summary}</strong>{item.primary && <small>Primary calendar</small>}</div>
      <label><input type="checkbox" checked={item.selected} disabled={disabled} onChange={event => update(item.id, 'selected', event.target.checked)} />Show</label>
      <label><input type="checkbox" checked={item.shared} disabled={disabled || !item.selected} onChange={event => update(item.id, 'shared', event.target.checked)} />Share</label>
    </article>)}
  </section>;
}

export default function Calendar({ shopping, onTasks, focusEventId }: {
  shopping: SharedShoppingState;
  onTasks: () => void;
  focusEventId?: string;
}) {
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [view, setView] = useState<'month' | 'agenda'>('agenda');
  const [returnStatus] = useState(() => {
    const url = new URL(window.location.href);
    const status = url.searchParams.get('calendar');
    if (status) { url.searchParams.delete('calendar'); window.history.replaceState(window.history.state, '', url.href); }
    return status;
  });
  const data = useGoogleCalendar({ userId: shopping.session?.user.id, household: shopping.household });
  const { refresh, loading } = data;
  const eventToFocus = useRef<HTMLElement>(null);
  const load = useCallback((includeSettings = true) => {
    if (view === 'month') return refresh(month, new Date(month.getFullYear(), month.getMonth() + 1, 1), includeSettings);
    const today = plusDays(new Date(), 0);
    return refresh(today, plusDays(today, 31), includeSettings);
  }, [month, refresh, view]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (focusEventId && !loading && view === 'agenda') eventToFocus.current?.scrollIntoView({ block: 'center' });
  }, [data.events, focusEventId, loading, view]);

  const agenda = useMemo(() => [...data.events].sort(compareEvents), [data.events]);
  const monthName = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' }).format(month);
  const connected = !!shopping.session && !!shopping.household;
  return <section className="calendar-page" lang="de">
    <h1>Kalender<span>.</span></h1>
    <div className="section-actions"><button type="button" onClick={onTasks}><Symbol name="plans" />Aufgaben</button></div>
    {!connected ? <p className="intro">Melde dich an und verbinde euren Haushalt, um Termine zu sehen.</p> : <>
      {returnStatus && returnStatus !== 'connected' && <p className="feedback error-message" role="alert">Google Kalender konnte nicht verbunden werden.</p>}
      {data.error && <p className="feedback error-message" role="alert">{data.error}</p>}
      {data.notice && <p className="feedback" role="status">{data.notice}</p>}
      <div className="calendar-controls">
        <div className="calendar-switch" role="group" aria-label="Kalenderansicht">
          <button aria-pressed={view === 'agenda'} onClick={() => setView('agenda')}>Agenda</button>
          <button aria-pressed={view === 'month'} onClick={() => setView('month')}>Monat</button>
        </div>
        <button className="text-button" disabled={loading || data.busy} onClick={() => void load()}>{loading ? 'Lädt …' : 'Aktualisieren'}</button>
      </div>
      {view === 'month' ? <>
        <div className="month-heading">
          <button aria-label="Vorheriger Monat" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
          <h2>{monthName}</h2>
          <button aria-label="Nächster Monat" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
        </div>
        <div className="month-grid" aria-label={monthName}>
          {weekdays.map(day => <span key={day} className="month-weekday">{day}</span>)}
          {days(month).map(day => {
            const key = dateKey(day);
            const outside = day.getMonth() !== month.getMonth();
            const events = outside || loading ? [] : agenda.filter(event => isEventOnDay(event, key));
            return <div className={`month-day${outside ? ' outside' : ''}`} key={key}>
              <time dateTime={key}>{day.getDate()}</time>
              {events.slice(0, 3).map(event => <span className="month-event" title={`${eventTime(event)} ${event.title}`} key={event.id} style={{ borderColor: event.color }}>{event.title}</span>)}
              {events.length > 3 && <small>+{events.length - 3} weitere</small>}
            </div>;
          })}
        </div>
      </> : <div className="calendar-agenda">
        <h2>Nächste Termine</h2>
        {loading ? <p className="calendar-empty" role="status">Termine werden geladen …</p>
          : agenda.length ? agenda.map(event => <article key={event.id} ref={event.id === focusEventId ? eventToFocus : undefined}
            className={`agenda-event${event.id === focusEventId ? ' agenda-event-highlighted' : ''}`}>
            <span className="calendar-dot" style={{ background: event.color }} />
            <time dateTime={event.start.date ?? event.start.dateTime}>{eventDate(event)} · {eventTime(event)}</time>
            <div><strong>{event.title}</strong><small>{event.calendar}{event.own ? '' : ' · Für euch geteilt'}</small></div>
          </article>) : !data.error && <p className="calendar-empty">Keine Termine in den nächsten 31 Tagen.</p>}
      </div>}
      {!data.connected && !loading && <section className="calendar-connect">
        <h2>Google Kalender verbinden</h2>
        <p>Kalendertermine kannst du in Together ansehen.</p>
        <button className="primary" disabled={data.busy} onClick={() => void data.connect()}>Google Kalender verbinden</button>
      </section>}
      {data.connected && <details className="calendar-connection-settings">
        <summary>Google Kalender verwalten</summary>
        <CalendarChoices calendars={data.calendars} disabled={data.busy || loading} onSave={next => void data.saveCalendars(next).then(saved => { if (saved) void load(false); })} />
        <button className="text-action calendar-disconnect" disabled={data.busy} onClick={() => {
          if (window.confirm('Google Kalender trennen? Together liest dann keine Termine mehr aus diesem Kalender.')) void data.disconnect();
        }}>Google Kalender trennen</button>
      </details>}
    </>}
  </section>;
}
