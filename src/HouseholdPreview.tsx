import { useEffect, useMemo, useState } from 'react';
import FamilyProfiles from './family/FamilyProfiles';
import Pets from './family/Pets';
import type { FamilyProfilesState } from './family/useFamilyProfiles';
import SharedShopping from './shared/SharedShopping';
import type { SharedShoppingState } from './shared/useSharedShopping';
import { FamilySections, OurSections, type HouseholdPage } from './folders/FolderPages';
import { Symbol } from './ui/Symbol';
import FolderEntries from './collections/FolderEntries';
import Wishlist from './wishlist/Wishlist';
import SharedMemories from './memories/SharedMemories';
import Recipes from './collections/Recipes';
import type { FolderEntriesState } from './collections/useFolderEntries';
import { publicUrl } from './collections/recipeImport';
import Calendar from './calendar/Calendar';
import Events from './events/Events';
import MealPlanner from './meals/MealPlanner';
import { activeMealSlots, localDate, monday, type MealPlanItem, type MealPlanState, type MealSlot } from './meals/useMealPlan';
import Tasks from './tasks/Tasks';
import TaskBadges from './tasks/TaskBadges';
import type { HouseholdTask, HouseholdTasksState } from './tasks/useHouseholdTasks';
import Expenses from './expenses/Expenses';
import PartnerNotes from './notes/PartnerNotes';
import { usePartnerNotes } from './notes/usePartnerNotes';
import './notes/partner-notes.css';
import OurTimeTogether from './couple/OurTimeTogether';
import Offers, { OffersStrip } from './offers/Offers';
import DiscoverRecipes from './offers/DiscoverRecipes';
import PurchasePreview from './offers/PurchasePreview';
import { useOffers } from './offers/useOffers';
import type { PurchaseChange } from './shared/useSharedShopping';
import { TodayCalendar } from './calendar/TodayCalendar';

export { isHouseholdPage, type HouseholdPage } from './folders/FolderPages';

export default function HouseholdPreview({ page, navigate, shopping, family, collections, meals, tasks, viewer, sharedRecipe, onClearSharedRecipe, onNotesDirty, onBack, backLabel }: {
  onBack: () => void;
  backLabel: string;
  page: HouseholdPage;
  navigate: (page: HouseholdPage) => void;
  shopping: SharedShoppingState;
  family: FamilyProfilesState;
  collections: FolderEntriesState;
  meals: MealPlanState;
  tasks: HouseholdTasksState;
  viewer: `masha` | `damian`;
  sharedRecipe: string | null;
  onClearSharedRecipe: () => void;
  onNotesDirty: (dirty: boolean) => void;
}) {
  const offers = useOffers(shopping.session?.user.id, shopping.household, page === 'shopping' || page === 'offers' || page === 'recipes' || page === 'meals' || page === 'discover');
  const recipes = useMemo(() => collections.entries.filter(entry => entry.kind === "recipe"), [collections.entries]);
  const loveNotes = usePartnerNotes(shopping.session?.user.id, shopping.household, page === 'folders' || page === 'partner-notes');
  const [dinnerToOpen, setDinnerToOpen] = useState<MealPlanItem | null>(null);
  const [dinnerToPlan, setDinnerToPlan] = useState<MealPlanItem | { day_index: number; meal_slot: MealSlot } | null>(null);
  const [taskToOpen, setTaskToOpen] = useState<HouseholdTask | null>(null);
  const [purchase, setPurchase] = useState<PurchaseChange[] | null>(null);
  const [calendarEvent, setCalendarEvent] = useState<string>();
  useEffect(() => { if (page !== 'discover') setPurchase(null); if (page !== 'calendar') setCalendarEvent(undefined); }, [page]);
  useEffect(() => { if (page === `home`) { setDinnerToOpen(null); setDinnerToPlan(null); setTaskToOpen(null); } }, [page]);
  if (page === `date-events`) return <Events key={`${shopping.session?.user.id ?? ''}:${shopping.household ?? ''}`}
    ready={!!shopping.session && !!shopping.household} loading={!shopping.authReady || shopping.loading} signedIn={!!shopping.session} onBack={onBack} onSignIn={() => navigate('shopping')} />;

  if (page === 'offers') return <Offers key={shopping.household ?? 'public'} offers={offers} shopping={shopping} onDiscover={() => navigate('discover')} onBack={onBack} backLabel={backLabel} />;

  if (page === 'discover') return <section className="preview-page offers-page">
    <button className="text-action navigation-back" onClick={onBack}>← {backLabel}</button>
    <h1 lang="de">Entdecken<span>.</span></h1>
    {offers.error && <p className="feedback error-message" role="alert">{offers.error}</p>}
    <DiscoverRecipes offers={offers.offers} shopping={shopping} meals={meals} recipes={recipes} save={collections.addDiscoveredRecipe} preview={setPurchase} />
    {purchase && <PurchasePreview entries={purchase} shopping={shopping} close={() => setPurchase(null)} />}
  </section>;

  if (page === 'home') return <Dashboard key={`${shopping.session?.user.id ?? 'guest'}:${shopping.household ?? ''}`}
    navigate={navigate} shopping={shopping} meals={meals} tasks={tasks} collections={collections}
    onCalendarEvent={id => { setCalendarEvent(id); navigate('calendar'); }}
    onDinner={meal => { setDinnerToOpen(meal); navigate('meals'); }}
    onPlan={meal => { setDinnerToPlan(meal); navigate('meals'); }}
    onTask={task => { setTaskToOpen(task); navigate('tasks'); }} />;

  if (page === 'folders') return <section className="preview-page couple-page">
    <h1 lang="de">Wir<span>.</span></h1>
    <OurSections navigate={navigate} unread={loveNotes.unread} />
    <OurTimeTogether key={`${shopping.session?.user.id ?? 'guest'}:${shopping.household ?? ''}`} userId={shopping.session?.user.id} household={shopping.household} onSignIn={() => navigate('shopping')} />
  </section>;

  if (page === 'family') return <section className="preview-page couple-page">
    <button className="text-action navigation-back" onClick={onBack}>← {backLabel}</button>
    <h1 lang="de">Familie<span>.</span></h1>
    <FamilySections navigate={navigate} />
  </section>;

  return <div className="household-preview">
    {[`tasks`, `expenses`, `children`, `wishlist`, `memories`, `places`].includes(page) && <button className="text-action navigation-back" onClick={onBack}>← {backLabel}</button>}
    {page === `shopping` ? <SharedShopping state={shopping} offers={offers.offers} offersStrip={<OffersStrip offers={offers} onOpen={() => navigate('offers')} />} />
      : page === `pets` ? <Pets onBack={onBack} backLabel={backLabel} key={`${family.userId}:${family.household}`} state={family} onSignIn={() => navigate(`shopping`)} />
      : page === `children` ? <FamilyProfiles state={family} fixedKind="child" onSignIn={() => navigate(`shopping`)} />
      : page === `recipes` ? <Recipes onMeals={() => { setDinnerToPlan(null); setDinnerToOpen(null); navigate('meals'); }} onDiscover={() => navigate('discover')} key={`${collections.userId}:${collections.household}`} state={collections} shopping={shopping} offers={offers.offers} sharedRecipe={sharedRecipe} onClearSharedRecipe={onClearSharedRecipe} onSignIn={() => navigate(`shopping`)} />
      : page === `meals` ? <MealPlanner onBack={onBack} backLabel={backLabel} initialMeal={dinnerToOpen} initialPlan={dinnerToPlan} plan={meals} recipes={recipes} shopping={shopping} offers={offers.offers} />
      : page === `tasks` ? <Tasks state={tasks} viewer={viewer} initialTask={taskToOpen} />
      : page === `expenses` ? <Expenses userId={shopping.session?.user.id} household={shopping.household} viewer={viewer} />
      : page === `partner-notes` ? <PartnerNotes userId={shopping.session?.user.id} household={shopping.household} viewer={viewer} state={loveNotes} onBack={onBack} backLabel={backLabel} onDirty={onNotesDirty} />
      : page === `calendar` ? <Calendar key={`${shopping.session?.user.id ?? ''}:${shopping.household ?? ''}`} shopping={shopping} focusEventId={calendarEvent} onTasks={() => { setTaskToOpen(null); navigate('tasks'); }} />
      : page === `memories` ? <SharedMemories key={`${shopping.session?.user.id ?? ''}:${shopping.household ?? ''}`} userId={shopping.session?.user.id} household={shopping.household} onSignIn={() => navigate(`shopping`)} />
      : page === `wishlist` ? <Wishlist key={`${shopping.session?.user.id ?? ''}:${shopping.household ?? ''}`} userId={shopping.session?.user.id} household={shopping.household} onSignIn={() => navigate(`shopping`)} />
      : page === `places` ? <FolderEntries state={collections} onSignIn={() => navigate(`shopping`)} />
      : null}
  </div>;
}

function Dashboard({ navigate, shopping, meals, tasks, collections, onCalendarEvent, onDinner, onPlan, onTask }: {
  navigate: (page: HouseholdPage) => void;
  shopping: SharedShoppingState;
  meals: MealPlanState;
  tasks: HouseholdTasksState;
  collections: FolderEntriesState;
  onCalendarEvent: (id: string) => void;
  onDinner: (meal: MealPlanItem) => void;
  onPlan: (meal: { day_index: number; meal_slot: MealSlot }) => void;
  onTask: (task: HouseholdTask) => void;
}) {
  const now = new Date();
  const today = localDate(now);
  const todayIndex = (now.getDay() + 6) % 7;
  const dinner = meals.items.find(item => item.week_start === monday(now) && item.day_index === todayIndex && activeMealSlots.includes(item.meal_slot));
  const dinnerRecipe = dinner?.recipe_id ? collections.entries.find(entry => entry.kind === 'recipe' && entry.id === dinner.recipe_id) : null;
  const dinnerPhoto = dinnerRecipe?.recipe_photo || (dinnerRecipe?.recipe_image_url ? publicUrl(dinnerRecipe.recipe_image_url) : null);
  const priorityRank = { high: 0, normal: 1, low: 2 };
  const home = shopping.session && shopping.household;
  const dueTasks = home ? tasks.items.filter(task => task.household_id === home && !task.completed_at && task.due_date && task.due_date <= today)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!) || priorityRank[a.priority] - priorityRank[b.priority] || a.created_at.localeCompare(b.created_at)) : [];
  const count = shopping.items.filter(item => !item.bought && item.household_id === home).length;
  const dinnerReady = !!home && !shopping.loading && !meals.loading && !meals.error && meals.weekStart === monday(now);
  return <section className="preview-page home-dashboard today-dashboard" lang="de">
    <h1>Heute<span>.</span></h1>
    <p className="today-date"><time dateTime={today}>{new Intl.DateTimeFormat('de-DE', { dateStyle: 'full' }).format(now)}</time></p>
    <div className="dashboard-sections">
      <TodayCalendar userId={shopping.session?.user.id} household={shopping.household} day={today}
        onOpen={() => navigate('calendar')} onEvent={onCalendarEvent} />
      <section className="dashboard-card task-dashboard" aria-labelledby="dashboard-tasks-title">
        <div className="home-card-header"><h2 id="dashboard-tasks-title"><span className="dashboard-icon"><Symbol name="plans" /></span>Aufgaben</h2><button className="home-view-all" onClick={() => navigate('tasks')}>Alle Aufgaben</button></div>
        {tasks.error && <p className="feedback error-message" role="alert">{tasks.error}</p>}
        {dueTasks.length > 0 ? <ul className="today-tasks">
          {dueTasks.map(task => <li key={task.id}>
            <input type="checkbox" aria-label={`${task.title} abhaken`} disabled={tasks.busy || !navigator.onLine} onChange={() => { void tasks.complete(task, true); }} />
            <button type="button" className="home-task" onClick={() => onTask(task)}><strong>{task.title}</strong><TaskBadges task={task} /></button>
          </li>)}
        </ul> : <p className="home-empty">{tasks.loading ? 'Aufgaben werden geladen …' : home ? 'Heute ist nichts fällig.' : 'Melde dich für gemeinsame Aufgaben an.'}</p>}
      </section>
      <button className={`dashboard-card home-shortcut dinner-dashboard${dinner ? ' dashboard-active' : ''}`}
        disabled={!!home && !dinnerReady} onClick={() => { if (!home) navigate('shopping'); else if (dinner) onDinner(dinner); else onPlan({ day_index: todayIndex, meal_slot: 'Dinner' }); }}>
        <span className="dashboard-icon"><Symbol name="utensils" /></span>
        {dinnerPhoto && <img className="home-dinner-photo" src={dinnerPhoto} alt="" referrerPolicy="no-referrer" />}
        <span className="home-shortcut-copy"><strong>Abendessen</strong><small>{dinner?.title ?? 'Abendessen planen'}</small></span><span className="home-arrow" aria-hidden="true">›</span>
      </button>
      <button className="dashboard-card home-shortcut today-shopping" onClick={() => navigate('shopping')}>
        <span className="dashboard-icon"><Symbol name="shopping" /></span>
        <span className="home-shortcut-copy"><strong>Einkaufsliste</strong><small>{shopping.loading ? 'Wird geladen …' : !home ? 'Einkaufsliste öffnen' : count === 1 ? '1 Artikel offen' : `${count} Artikel offen`}</small></span><span className="home-arrow" aria-hidden="true">›</span>
      </button>
    </div>
  </section>;
}
