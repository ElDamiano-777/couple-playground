import type { CalendarEvent } from './useGoogleCalendar';

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function startOfDay(day: string) {
  return new Date(`${day}T00:00:00`);
}

export function plusDays(date: Date, count: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);
}

function eventStart(event: CalendarEvent) {
  return event.start.date ? startOfDay(event.start.date) : new Date(event.start.dateTime ?? '');
}

export function compareEvents(a: CalendarEvent, b: CalendarEvent) {
  return eventStart(a).getTime() - eventStart(b).getTime() || a.id.localeCompare(b.id);
}

export function isEventOnDay(event: CalendarEvent, day: string) {
  if (event.start.date) return event.start.date <= day && (event.end?.date ? day < event.end.date : event.start.date === day);
  const start = eventStart(event);
  const lower = startOfDay(day);
  const upper = plusDays(lower, 1);
  if (!event.end?.dateTime) return start >= lower && start < upper;
  return start < upper && new Date(event.end.dateTime) > lower;
}

export function eventTime(event: CalendarEvent) {
  return event.start.date ? 'Ganztägig' : event.start.dateTime
    ? new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(eventStart(event))
    : '';
}

export function eventDate(event: CalendarEvent) {
  const date = eventStart(event);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}
