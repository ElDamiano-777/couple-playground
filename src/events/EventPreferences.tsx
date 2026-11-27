import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../shared/client';

const topics = [
  ['music', 'Live-Musik'], ['nightlife', 'Tanzen & Nachtleben'], ['stage', 'Bühne & Comedy'],
  ['art', 'Kunst & Film'], ['food', 'Essen & Trinken'], ['markets', 'Märkte & Feste'],
  ['making', 'Selber machen'], ['outdoors', 'Aktiv & draußen'],
] as const;

type Preferences = { topics: string[]; favorite_tags: string[]; excluded_tags: string[]; budget_eur: number | null };

export default function EventPreferences({ onBack }: { onBack: () => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [favorites, setFavorites] = useState('');
  const [exclusions, setExclusions] = useState('');
  const [budget, setBudget] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void supabase.rpc('together_date_preferences').then(({ data, error }) => {
      if (!active) return;
      if (error) setLoadFailed(true);
      else if (data) {
        const profile = data as Preferences;
        setChosen(profile.topics);
        setFavorites(profile.favorite_tags.join(', '));
        setExclusions(profile.excluded_tags.join(', '));
        setBudget(profile.budget_eur?.toString() ?? '');
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [attempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const tags = (value: string) => [...new Set(value.split(',').map(item => item.trim()).filter(Boolean))];
    const favorite_tags = tags(favorites);
    const excluded_tags = tags(exclusions);
    if ([favorite_tags, excluded_tags].some(values => values.length > 20 || values.some(tag => tag.length > 40))) {
      setMessage('Maximal 20 Begriffe pro Feld, jeweils bis zu 40 Zeichen.');
      return;
    }
    setSaving(true);
    setMessage('');
    const settings: Preferences = {topics: chosen, favorite_tags, excluded_tags, budget_eur: budget === '' ? null : Number(budget)};
    const { error } = await supabase.rpc('together_date_preferences', {settings});
    setSaving(false);
    setMessage(error ? 'Speichern fehlgeschlagen. Versuch es noch einmal.' : 'Vorlieben gespeichert.');
  }

  return <section className="preview-page date-events" lang="de">
    <button className="text-action navigation-back" onClick={onBack}>‹ Zurück</button>
    <h1>Deine Vorlieben</h1>
    {loading ? <p role="status">Wird geladen …</p> : loadFailed ? <>
      <p role="alert">Deine Vorlieben konnten gerade nicht geladen werden.</p>
      <button className="text-action" onClick={() => {setLoadFailed(false);setLoading(true);setAttempt(value => value + 1);}}>Erneut laden</button>
    </> : <form className="date-preferences" onSubmit={save}>
      <p>Deine Auswahl bleibt privat. Together nutzt sie für eure Wochenideen.</p>
      <fieldset>
        <legend>Was macht dir Spaß?</legend>
        <p>Ohne Auswahl bist du für alle Themen offen.</p>
        {topics.map(([key, label]) => <label key={key}><input type="checkbox" checked={chosen.includes(key)} onChange={event => {
          const checked = event.currentTarget.checked;
          setChosen(previous => checked ? [...previous, key] : previous.filter(item => item !== key));
        }} />{label}</label>)}
      </fieldset>
      <details><summary>Genauer auswählen</summary>
        <label>Besonders gern <input value={favorites} onChange={event => setFavorites(event.target.value)} placeholder="Jazz, Keramik" maxLength={400} /></label>
        <label>Ausblenden <input value={exclusions} onChange={event => setExclusions(event.target.value)} placeholder="Metal, Clubnächte" maxLength={400} /></label>
        <label>Maximal pro Person (€) <input value={budget} onChange={event => setBudget(event.target.value)} type="number" step="1" min="0" max="10000" inputMode="numeric" /></label>
      </details>
      <button className="primary" disabled={saving}>{saving ? 'Wird gespeichert …' : 'Speichern'}</button>
      <p role="status">{message}</p>
    </form>}
  </section>;
}
