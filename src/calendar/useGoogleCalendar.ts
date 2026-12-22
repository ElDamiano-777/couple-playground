import { useCallback, useRef, useState } from 'react';
import { supabase } from '../shared/client';

export type GoogleCalendar = { id: string; summary: string; color: string; primary?: boolean; selected: boolean; shared: boolean };
export type CalendarEvent = { id: string; title: string; start: { date?: string; dateTime?: string; timeZone?: string }; end: { date?: string; dateTime?: string; timeZone?: string }; calendar: string; color: string; own: boolean };
const failure = 'We couldn’t load Google Calendar. Check your connection and try again.';

export function useGoogleCalendar({ userId, household }: { userId?: string; household: string | null }) {
  const [calendars, setCalendars] = useState<GoogleCalendar[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const invoke = useCallback(async (body: Record<string, unknown>) => {
    const result = await supabase.functions.invoke('calendar-google', { body });
    if (result.error) {
      const context = 'context' in result.error ? result.error.context : null;
      if (context instanceof Response) {
        if (context.status === 404) throw new Error('Google Calendar is not available yet. Ask the app owner to finish setup.');
        const payload = await context.json().catch(() => null) as { error?: string } | null;
        if (payload?.error) throw new Error(payload.error);
        if (context.status === 401) throw new Error('Your session expired. Sign in again and retry.');
      }
      throw new Error('Google Calendar is unavailable. Check your connection or ask the app owner to finish setup.');
    }
    if ((result.data as { error?: string } | null)?.error) throw new Error((result.data as { error: string }).error);
    return result.data as Record<string, unknown>;
  }, []);
  const request = useRef(0);
  const refresh = useCallback(async (start: Date, end: Date, includeSettings = true) => {
    if (!userId || !household) return;
    const generation = ++request.current;
    setLoading(true);
    setError('');
    try {
      const [data, settings] = await Promise.all([
        invoke({ action: 'events', timeMin: start.toISOString(), timeMax: end.toISOString() }),
        includeSettings ? invoke({ action: 'calendars' }) : null,
      ]);
      if (request.current !== generation) return;
      if (settings) {
        setConnected(settings.connected === true);
        setCalendars(Array.isArray(settings.calendars) ? settings.calendars as GoogleCalendar[] : []);
      }
      setEvents(Array.isArray(data.events) ? data.events as CalendarEvent[] : []);
    } catch (value) {
      if (request.current !== generation) return;
      setEvents([]);
      setError(value instanceof Error ? value.message : failure);
    } finally {
      if (request.current === generation) setLoading(false);
    }
  }, [household, invoke, userId]);

  const connect = async () => {
    setBusy(true); setError('');
    try {
      const data = await invoke({ action: 'connect' });
      if (typeof data.url !== 'string') throw new Error('Could not start Google connection.');
      window.location.assign(data.url);
    } catch (value) { setError(value instanceof Error ? value.message : failure); setBusy(false); }
  };
  const saveCalendars = async (next: GoogleCalendar[]) => {
    setBusy(true); setError('');
    try {
      await invoke({ action: 'preferences', calendars: next.map(item => ({ id: item.id, selected: item.selected, shared: item.shared })) });
      setCalendars(next); setNotice('Calendar visibility saved.');
      return true;
    } catch (value) { setError(value instanceof Error ? value.message : failure); return false; }
    finally { setBusy(false); }
  };
  const disconnect = async () => {
    setBusy(true); setError('');
    try { await invoke({ action: 'disconnect' }); ++request.current; setLoading(false); setConnected(false); setCalendars([]); setEvents([]); setNotice('Google Calendar disconnected.'); }
    catch (value) { setError(value instanceof Error ? value.message : failure); }
    finally { setBusy(false); }
  };
  return { calendars, events, connected, loading, busy, error, notice, refresh, connect, saveCalendars, disconnect };
}
