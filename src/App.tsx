import { useEffect, useRef, useState, type FormEvent } from 'react';
import config from '../app.config.json';
import HouseholdPreview, { Symbol, type HouseholdPage } from './HouseholdPreview';
import { readNotes, saveNotes, type Note } from './storage';
import { useSharedShopping, type ShoppingItem } from './shared/useSharedShopping';
import { useFamilyProfiles } from './family/useFamilyProfiles';
import { useFolderEntries } from './collections/useFolderEntries';
import { extractSharedUrl } from './collections/recipeImport';
import { monday, useMealPlan } from './meals/useMealPlan';
import { useHouseholdTasks } from './tasks/useHouseholdTasks';
import GlobalSearch from './search/GlobalSearch';
import Settings from './settings/Settings';
import LayoutDiagnostics from './ui/LayoutDiagnostics';
import { applyTheme, readTheme, saveTheme, type Theme } from './theme';

type Page = HouseholdPage | `notes` | `more` | `welcome` | `search` | `settings`;
type Profile = `masha` | `damian`;
const profileKey = `together.profile.v1`;
const shareKey = `together.recipe-share`;
function readSharedRecipe() {
  const params = new URLSearchParams(window.location.search);
  const incoming = extractSharedUrl(params.get(`share_url`) || ``) || extractSharedUrl(params.get(`share_text`) || ``);
  if (incoming) return incoming;
  try { return extractSharedUrl(sessionStorage.getItem(shareKey) || ``); } catch { return null; }
}

function readProfile(): Profile | null {
  try {
    const value = localStorage.getItem(profileKey);
    return value === `masha` || value === `damian` ? value : null;
  } catch { return null; }
}

function Icon({ name }: { name: `heart` | `home` | `note` | `more` | `arrow` | `plus` | `spark` }) {
  const paths = {
    heart: `M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z`,
    home: `m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z`,
    note: `M5 3h14v18H5V3Zm4 5h6m-6 4h6m-6 4h4`,
    more: `M4 12h.01M12 12h.01M20 12h.01`,
    arrow: `M4 12h15m-6-6 6 6-6 6`,
    plus: `M12 5v14M5 12h14`,
    spark: `m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z`,
  };
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export default function App() {
  const shopping = useSharedShopping();
  const family = useFamilyProfiles({ userId: shopping.session?.user.id, household: shopping.household, authReady: shopping.authReady, contextLoading: shopping.loading, isPoc: shopping.isPoc });
  const collections = useFolderEntries({ userId: shopping.session?.user.id, household: shopping.household, authReady: shopping.authReady, contextLoading: shopping.loading, isPoc: shopping.isPoc });
  const meals = useMealPlan({ userId: shopping.session?.user.id, household: shopping.household });
  const tasks = useHouseholdTasks({ userId: shopping.session?.user.id, household: shopping.household });
  const [sharedRecipe, setSharedRecipe] = useState<string | null>(readSharedRecipe);
  const [page, setPage] = useState<Page>(sharedRecipe ? `recipes` : new URLSearchParams(window.location.search).has(`calendar`) ? `calendar` : new URLSearchParams(window.location.search).has(`offers`) ? `offers` : `home`);
  const [shoppingCategory, setShoppingCategory] = useState<ShoppingItem['category'] | null>(null);
  const [profile, setProfile] = useState<Profile | null>(readProfile);
  const [showLayoutDiagnostics, setShowLayoutDiagnostics] = useState(() => new URLSearchParams(window.location.search).get(`layout-debug`) === `1`);
  const diagnosticTaps = useRef<number[]>([]);
  const appRef = useRef<HTMLDivElement>(null);
  const navigationRef = useRef<HTMLElement>(null);
  const navigationRegionRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroll = appRef.current;
    const navigation = navigationRef.current;
    const region = navigationRegionRef.current;
    if (!profile || !scroll || !navigation || !region) return;
    const viewport = window.visualViewport;
    const updateClearance = () => {
      const navTop = navigation.getBoundingClientRect().top;
      const heartTop = navigation.querySelector('.nav-us svg')?.getBoundingClientRect().top ?? navTop;
      const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      // Content scrolls behind the bar; reserve its full overlap only at the end
      // so the final control can clear the raised heart and safe-area inset.
      const obstruction = Math.min(navTop, heartTop, visibleBottom);
      const overlap = Math.max(0, Math.ceil(scroll.getBoundingClientRect().bottom - obstruction));
      scroll.style.setProperty('--navigation-overlap', `${overlap}px`);
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateClearance);
    // Clearance changes padding, not the outer bounds; avoid observing our own writes.
    observer?.observe(scroll, { box: 'border-box' });
    observer?.observe(navigation);
    observer?.observe(region);
    viewport?.addEventListener('resize', updateClearance);
    viewport?.addEventListener('scroll', updateClearance);
    window.addEventListener('resize', updateClearance);
    updateClearance();
    return () => {
      observer?.disconnect();
      viewport?.removeEventListener('resize', updateClearance);
      viewport?.removeEventListener('scroll', updateClearance);
      window.removeEventListener('resize', updateClearance);
      scroll.style.removeProperty('--navigation-overlap');
    };
  }, [profile]);
  const [theme, setTheme] = useState<Theme>(() => readTheme(readProfile()));
  useEffect(() => { const next = readTheme(profile); setTheme(next); applyTheme(next); }, [profile]);
  const changeTheme = (next: Theme) => { setTheme(next); if (profile) saveTheme(profile, next); else applyTheme(next); };
  const waitingForSignIn = useRef(false);
  const [profileSaved, setProfileSaved] = useState(true);
  const [notes, setNotes] = useState<Note[]>([]);
  const [addingNote, setAddingNote] = useState(false);
  const [draft, setDraft] = useState(``);
  const [message, setMessage] = useState(``);
  const [loadFailed, setLoadFailed] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [updateReady, setUpdateReady] = useState(false);

  const [loveNotesDirty, setLoveNotesDirty] = useState(false);
  const hasDraft = loveNotesDirty || !!draft.trim() || shopping.dirty || family.dirty || collections.dirty || !!sharedRecipe;
  useEffect(() => {
    if (!sharedRecipe) return;
    try {
      sessionStorage.setItem(shareKey, sharedRecipe);
      const url = new URL(window.location.href);
      for (const key of [`share_url`, `share_text`, `share_title`]) url.searchParams.delete(key);
      window.history.replaceState(window.history.state, ``, url.href);
    } catch { /* The in-memory link remains available if session storage is blocked. */ }
  }, [sharedRecipe]);
  useEffect(() => {
    if (sharedRecipe && shopping.authReady && shopping.session && shopping.household) {
      collections.setKind(`recipe`);
      setPage(`recipes`);
    }
  }, [sharedRecipe, shopping.authReady, shopping.session, shopping.household]);
  function clearSharedRecipe() {
    setSharedRecipe(null);
    try { sessionStorage.removeItem(shareKey); } catch { /* The link is cleared in memory. */ }
    const url = new URL(window.location.href);
    for (const key of [`share_url`, `share_text`, `share_title`]) url.searchParams.delete(key);
    window.history.replaceState(window.history.state, ``, url.href);
  }

  useEffect(() => {
    try { setNotes(readNotes()); }
    catch { setLoadFailed(true); setMessage(`We couldn’t open your notes. Try reopening the app — we won’t overwrite them.`); }
    const syncConnection = () => setOnline(navigator.onLine);
    window.addEventListener(`online`, syncConnection);
    window.addEventListener(`offline`, syncConnection);
    return () => {
      window.removeEventListener(`online`, syncConnection);
      window.removeEventListener(`offline`, syncConnection);
    };
  }, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (hasDraft) event.preventDefault();
    };
    window.addEventListener(`beforeunload`, warn);
    return () => window.removeEventListener(`beforeunload`, warn);
  }, [hasDraft]);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const check = async () => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: `no-store` });
        if (!response.ok) return;
        const version = await response.json();
        setUpdateReady(typeof version.commit === `string` && version.commit !== __APP_COMMIT__);
      } catch { /* A missed update check must not interrupt the current screen. */ }
    };
    void check();
    window.addEventListener(`focus`, check);
    return () => window.removeEventListener(`focus`, check);
  }, []);

  useEffect(() => {
    if (!shopping.pocUsername) return;
    const value = shopping.pocUsername;
    setProfile(value);
    shopping.setUsername(value);
    try { localStorage.setItem(profileKey, value); setProfileSaved(true); }
    catch { setProfileSaved(false); }
  }, [shopping.pocUsername]);

  useEffect(() => {
    if (!waitingForSignIn.current || !shopping.session) return;
    waitingForSignIn.current = false;
    if (sharedRecipe) setPage('recipes');
    else setPage(new URLSearchParams(window.location.search).has('calendar') ? 'calendar' : 'home');
  }, [shopping.session, sharedRecipe]);

  async function chooseProfile(value: Profile) {
    let needsSignIn = !shopping.session;
    if (shopping.session && shopping.session.user.email !== `${value}@poc.together.invalid`) {
      if ((family.dirty || collections.dirty) && !window.confirm(`Change name and discard unfinished entries? Your saved items stay in your home.`)) return;
      if (!await shopping.signOut()) return;
      needsSignIn = true;
    }
    shopping.setUsername(value);
    shopping.setPassword(``);
    waitingForSignIn.current = needsSignIn;
    setPage(needsSignIn ? `shopping` : `home`);
    try { localStorage.setItem(profileKey, value); setProfileSaved(true); }
    catch { setProfileSaved(false); }
    setProfile(value);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || loadFailed) return;
    const next = [{ id: crypto.randomUUID(), text: draft.trim(), createdAt: new Date().toISOString() }, ...notes];
    try {
      saveNotes(next);
      setNotes(next);
      setDraft(``);
      setMessage(`Saved on this phone.`);
    } catch {
      setMessage(`We couldn’t save that. Your text is still here — please try again.`);
    }
  }

  const [history, setHistory] = useState<Page[]>([]);
  const roots: Page[] = ['home', 'shopping', 'folders', 'places', 'more'];
  const parent = history.at(-1) ?? (page === 'offers' ? 'shopping' : ['pets', 'partner-notes', 'wishlist', 'memories'].includes(page) ? 'folders' : 'more');
  const labels: Partial<Record<Page, string>> = { home: 'Home', shopping: 'Shopping', offers: 'Offers', folders: 'Us', places: 'Places', more: 'More', recipes: 'Recipes', meals: 'Meals', tasks: 'Tasks', expenses: 'Expenses', 'date-events': 'Was geht?', calendar: 'Calendar', children: 'Children', pets: 'Pets', wishlist: 'Wishlist', memories: 'Shared Memories', 'partner-notes': 'Love Notes', notes: 'Personal notes', settings: 'Settings', search: 'Search', activity: 'Example updates', welcome: 'Welcome' };
  const backLabel = labels[parent] ?? 'More';
  const goBack = () => navigate(parent, true);

  function navigate(next: Page, back = false) {
    if (page === 'partner-notes' && next !== page && loveNotesDirty && !window.confirm('Discard your unfinished note?')) return;
    if (next !== page) {
      if (back) setHistory(previous => previous.slice(0, -1));
      else if (roots.includes(next)) setHistory([]);
      else setHistory(previous => [...previous, page]);
    }
    if (next === `home`) meals.setWeekStart(monday());
    if (next === `home` || next === `shopping`) setShoppingCategory(null);
    if (next === `children`) family.setKind(`child`);
    if (next === `pets`) family.setKind(`pet`);
    if (next === `recipes`) collections.setKind(`recipe`);
    if (next === `meals`) { /* The meal plan is always scoped to its visible week. */ }
    if (next === `tasks`) { /* Tasks refresh themselves while the household is open. */ }
    if (next === `wishlist`) collections.setKind(`wish`);
    if (next === `places`) collections.setKind(`place`);
    setPage(next);
    if (!loadFailed) setMessage(``);
    appRef.current?.scrollTo({ top: 0, behavior: `instant` });
  }

  const activeFolder = roots.includes(page) ? page : [...history].reverse().find(item => roots.includes(item)) ?? (page === 'offers' ? 'shopping' : ['pets', 'partner-notes', 'wishlist', 'memories'].includes(page) ? 'folders' : 'more');

  return <div className="app">
    {showLayoutDiagnostics && <LayoutDiagnostics />}
    <a className="skip-link" href="#main">Skip to content</a>
    <header className={`header${page === 'home' ? ' home-header' : ''}`}>
      <a className="wordmark" href={config.basePath} aria-label="Together — Home" onClick={event => { event.preventDefault(); const now = Date.now(); diagnosticTaps.current = [...diagnosticTaps.current.filter(time => now - time < 4000), now]; if (diagnosticTaps.current.length >= 5) { setShowLayoutDiagnostics(true); diagnosticTaps.current = []; } navigate(`home`); }}><img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" /><span className="wordmark-copy"><span className="wordmark-name">{config.name}<i className={`wordmark-status${online ? `` : ` offline`}`} role="img" aria-label={online ? `Device online` : `Device offline`} /></span><small>Damian &amp; Masha</small></span></a>
      <div className="header-tools">{profile ? <><button aria-label="Example updates" onClick={() => navigate(`activity`)}><Symbol name="bell" /></button><button className="header-avatar" aria-label="Open settings" title={`Hi, ${profile === `masha` ? `Masha` : `Damian`}`} onClick={() => navigate(`settings`)}>{profile === `masha` ? `M` : `D`}</button></> : <span className="edition">Your story starts here</span>}</div>
    </header>

    <div className="page-scroll" ref={appRef}>
    {!online && <div className="notice" role="status">You’re offline. You can still save notes on this phone.</div>}
    {updateReady && <div className="notice update" role="status">
      <span>{hasDraft ? `There’s an update. Finish your text first.` : `There’s a little update for you.`}</span>
      <button disabled={hasDraft} onClick={() => window.location.replace(`${config.appUrl}?v=${Date.now()}`)}>Update</button>
    </div>}

    {!profileSaved && profile && <p className="profile-notice" aria-live="polite">We couldn’t save your name on this device. You can still use the app.</p>}
    <main id="main" className="main">
      {!profile ? <section className="profile-choice">
        <p className="eyebrow">A LITTLE SPACE FOR TWO</p>
        <h1>Who’s here<span>?</span></h1>
        <p className="intro">Choose your name, then enter your password to sign in.</p>
        <div className="profile-options">
          <button className="primary" disabled={shopping.busy} onClick={() => { void chooseProfile(`masha`); }}>Masha</button>
          <button className="primary" disabled={shopping.busy} onClick={() => { void chooseProfile(`damian`); }}>Damian</button>
        </div>
        <p className="small-print">Your name fills in the login. Shopping still needs your password.</p>
      </section> : <>
      {([`folders`, `home`, `date-events`, `shopping`, `offers`, `recipes`, `meals`, `tasks`, `expenses`, `partner-notes`, `calendar`, `children`, `pets`, `wishlist`, `memories`, `places`, `activity`] as Page[]).includes(page) && <HouseholdPreview page={page as HouseholdPage} navigate={navigate} onBack={goBack} backLabel={backLabel} shopping={shopping} family={family} onNotesDirty={setLoveNotesDirty} collections={collections} meals={meals} tasks={tasks} viewer={profile ?? `masha`} shoppingCategory={shoppingCategory} sharedRecipe={sharedRecipe} onClearSharedRecipe={clearSharedRecipe} onShoppingCategory={category => { navigate(`shopping`); setShoppingCategory(category); }} />}
      {page === `settings` && profile && <><button className="text-action navigation-back" onClick={goBack}>← {backLabel}</button><Settings signedIn={!!shopping.session} onSignOut={() => { if (!hasDraft || window.confirm(`Sign out and discard unfinished text? Your saved items stay in your home.`)) void shopping.signOut().then(success => { if (success) navigate(`shopping`); }); }} theme={theme} onThemeChange={changeTheme} name={profile === `masha` ? `Masha` : `Damian`} notificationsActive={!!shopping.household} poc={shopping.isPoc} busy={shopping.busy} onChangeName={() => { setProfile(null); setPage(`folders`); appRef.current?.scrollTo({ top: 0, behavior: `instant` }); }} onDeleteAccount={() => { if (window.confirm(`Permanently delete your account? This cannot be undone.`)) void shopping.deleteAccount(); }} /></>}
      {page === `welcome` && <><button className="text-action navigation-back" onClick={goBack}>← {backLabel}</button>
        <section className="hero welcome-hero" lang="en">
          <div className="hero-copy">
            <p className="eyebrow">A LITTLE SPACE FOR THE TWO OF US</p>
            <h1>Masheri<span>!</span></h1>
            <p className="welcome-lead">I’m so happy to see you, my love.</p>
            <div className="welcome-message">
              <p>The first step can feel a little daunting, but there’s nothing to fear here. You don’t need to understand how everything works. Your little app is already running — a blank page for the two of us.</p>
              <p>Now call your assistant, let your imagination run free, and bring your ideas to life. Go for it! There are (almost) no limits here.</p>
              <p>Your assistant will handle the complicated parts. If something isn’t possible, it will explain in simple words and help you find another way.</p>
              <p className="welcome-invitation">Now open ChatGPT and make something wildly wonderful for us, my love :)</p>
              <p className="welcome-signoff"><span>ALL MY LOVE,</span><span>HUGS AND KISSES :**</span></p>
            </div>
            <a className="primary welcome-cta" lang="en" href="https://chatgpt.com/codex/cloud" target="_blank" rel="noopener noreferrer">Open ChatGPT <Icon name="arrow" /></a>
          </div>
          <div className="illustration" aria-hidden="true">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" />
            <span className="little-star star-one">✦</span><span className="little-star star-two">✧</span>
            <div className="heart-card heart-back"><Icon name="heart" /><span>you</span></div>
            <div className="heart-card heart-front"><Icon name="heart" /><span>me</span></div>
            <span className="tiny-label">better together</span>
          </div>
        </section>

        <section className="start-section" aria-labelledby="start-title">
          <div className="section-label"><h2 id="start-title">Start with something small</h2><span>No rush. Make it yours.</span></div>
          <div className="starter-grid">
            <button className="start-card note-card" onClick={() => navigate(`notes`)}>
              <span className="card-icon"><Icon name="note" /></span><span className="card-copy"><strong>A thought for later</strong><span>Keep a little something you don’t want to forget.</span></span><Icon name="arrow" />
            </button>
            <button className="start-card create-card" onClick={() => navigate(`more`)}>
              <span className="card-icon"><Icon name="spark" /></span><span className="card-copy"><strong>Your next idea</strong><span>Imagine what this space could become.</span></span><Icon name="arrow" />
            </button>
          </div>
        </section>
        <aside className="gentle-note"><Icon name="heart" /><p>This is only the beginning. There’s just one rule:<br />make it something you’ll love together.</p></aside>
      </>}

      {page === `notes` && <section className="inner-page"><button className="text-action navigation-back" onClick={goBack}>← {backLabel}</button>
        <p className="eyebrow">THE LITTLE THINGS THAT MATTER</p>
        <h1>Thoughts for later<span>.</span></h1>
        <p className="intro">An idea for an evening, a few kind words, or something just for you.</p>
        <div className="local-label"><span />Only on this phone for now. Not shared with your partner yet.</div>
        <button className="add-fab" aria-label="Add thought" onClick={() => setAddingNote(true)}>+</button>
        {addingNote && <form className="note-form add-sheet" onSubmit={save}>
          <button className="text-action" type="button" onClick={() => setAddingNote(false)}>Close</button>
          <label htmlFor="thought">What would you like to remember?</label>
          <textarea id="thought" value={draft} onChange={event => setDraft(event.target.value)} placeholder="Maybe watching the sunrise by the sea one day…" rows={4} />
          <button className="primary" disabled={!draft.trim() || loadFailed} type="submit">Save thought <Icon name="plus" /></button>
        </form>}
        {message && <p className="feedback" role="status">{message}</p>}
        <div className="saved-heading"><h2>Your notes</h2><span>{notes.length}</span></div>
        {notes.length === 0 && !loadFailed && <div className="empty-state"><Icon name="note" /><p>Your first thought can be a tiny one.</p></div>}
        <div className="notes-list">{notes.map(note => <article className="saved-note" key={note.id}>
          <time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleDateString(`en-GB`, { day: `numeric`, month: `long` })}</time><p>{note.text}</p>
        </article>)}</div>
      </section>}

      {page === `more` && <section className="inner-page">
        <p className="eyebrow">MAKE IT YOURS</p>
        <h1>More<span>.</span></h1>
        <div className="more-shortcuts" aria-label="More sections"><button className="start-card" onClick={() => navigate(`recipes`)}><Symbol name="recipe" /><strong>Recipes</strong><Icon name="arrow" /></button><button className="start-card" onClick={() => navigate(`meals`)}><Symbol name="plans" /><strong>Meals</strong><Icon name="arrow" /></button><button className="start-card" onClick={() => navigate(`tasks`)}><Symbol name="plans" /><strong>Tasks</strong><Icon name="arrow" /></button><button className="start-card" onClick={() => navigate(`expenses`)}><Symbol name="plans" /><strong>Expenses</strong><Icon name="arrow" /></button><button className="start-card" onClick={() => navigate(`calendar`)}><Symbol name="plans" /><strong>Calendar</strong><Icon name="arrow" /></button><button className="start-card" onClick={() => navigate(`children`)}><Symbol name="heart" /><strong>Children</strong><Icon name="arrow" /></button><button className="start-card" onClick={() => navigate(`settings`)}><Icon name="more" /><strong>Settings &amp; notifications</strong><Icon name="arrow" /></button><button className="start-card" onClick={() => navigate(`search`)}><Icon name="spark" /><strong>Search Together</strong><Icon name="arrow" /></button><button className="start-card" onClick={() => navigate(`notes`)}><Icon name="note" /><strong>Personal notes</strong><Icon name="arrow" /></button><button className="start-card create-card" onClick={() => navigate(`activity`)}><Symbol name="bell" /><strong>Example updates</strong><Icon name="arrow" /></button></div>
        <p className="intro">You don’t need to know about computers. Just tell your agent what you’d like to change.</p>
        <div className="help-card"><span className="card-icon"><Icon name="spark" /></span><h2>Say it in your own words</h2><p>Open your chat with your agent, tap the microphone on your keyboard, and describe your idea. After making the change, your agent will send you the app link and tell you where to find it.</p><blockquote>“I’d love a shared list of date ideas here.”</blockquote><p className="muted">You can speak Russian, English or German.</p></div>
        <div className="help-card"><h2>A note for you</h2><button className="primary" onClick={() => navigate(`welcome`)}>Read your welcome</button></div>
        <div className="local-label"><span />This is a little demo. Notes stay in this browser and aren’t shared with your partner yet.</div>
        <p className="small-print">Clearing your browser data also removes these local notes. Other people using the same browser can read them.</p>
      </section>}
      {page === `search` && <GlobalSearch shopping={shopping} collections={collections} tasks={tasks} localNotes={notes} onClose={goBack} />}
      </>}
    </main>

    {page !== `home` && page !== `tasks` && <footer className="footer"><span>Little things bring us closer.</span><span className="footer-heart">♡</span><span>Together · the beginning</span></footer>}
    </div>
    {profile && <div className="bottom-nav-region" ref={navigationRegionRef}><nav ref={navigationRef} className="bottom-nav" aria-label="Main navigation" lang="en">
      {([{ id: `home`, icon: `home`, label: `Home` }, { id: `shopping`, icon: `shopping`, label: `Shopping` }, { id: `folders`, icon: `heart`, label: `Us` }, { id: `places`, icon: `pin`, label: `Places` }, { id: `more`, icon: `more`, label: `More` }] as const).map(item => <button key={item.id} className={`${item.id === `folders` ? `nav-us ` : ``}${activeFolder === item.id ? `active` : ``}`} aria-current={activeFolder === item.id ? `page` : undefined} onClick={() => navigate(item.id)}><Symbol name={item.icon} /><span>{item.label}</span></button>)}
    </nav></div>}
  </div>;
}
