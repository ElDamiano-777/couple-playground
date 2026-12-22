import { useEffect } from 'react';
import { compareEvents, dateKey, eventTime, isEventOnDay, plusDays, startOfDay } from './eventDates';
import { useGoogleCalendar } from './useGoogleCalendar';
import { Symbol } from '../ui/Symbol';

export function TodayCalendar({ userId, household, day, onOpen, onEvent }: {
  userId?: string;
  household: string | null;
  day: string;
  onOpen: () => void;
  onEvent: (id: string) => void;
}) {
  const { events, error, loading, refresh } = useGoogleCalendar({ userId, household });
  useEffect(() => {
    if (!userId || !household) return;
    const start = startOfDay(day);
    const load = () => { if (!document.hidden) void refresh(start, plusDays(start, 1), false); };
    load();
    document.addEventListener('visibilitychange', load);
    return () => document.removeEventListener('visibilitychange', load);
  }, [day, refresh, household, userId]);

  const appointments = events.filter(event => isEventOnDay(event, day)).sort(compareEvents);
  return <section className="dashboard-card today-calendar" aria-labelledby="today-calendar-title">
    <div className="home-card-header">
      <h2 id="today-calendar-title"><span className="dashboard-icon"><Symbol name="calendar" /></span>Termine</h2>
      <button className="home-view-all" onClick={onOpen}>Zum Kalender</button>
    </div>
    {!userId || !household ? <p className="home-empty">Melde dich für deine Termine an.</p>
      : loading ? <p className="home-empty" role="status">Termine werden geladen …</p>
      : error ? <p className="home-empty" role="status">Termine sind gerade nicht verfügbar.</p>
      : appointments.length ? <ul className="today-appointments">
        {appointments.map(event => <li key={event.id}>
          <button type="button" className="home-task" onClick={() => onEvent(event.id)}>
            <span>{event.start.dateTime && dateKey(new Date(event.start.dateTime)) < day ? 'Läuft noch' : eventTime(event)}</span>
            <strong>{event.title}</strong>
          </button>
        </li>)}
      </ul> : <p className="home-empty">Heute stehen keine Termine an.</p>}
  </section>;
}
