import { Symbol, type SymbolName } from '../ui/Symbol';
import './folders.css';

const pages = [
  'home', 'shopping', 'folders', 'recipes', 'calendar', 'offers', 'meals', 'discover',
  'tasks', 'expenses', 'partner-notes', 'pets', 'children', 'family', 'wishlist',
  'places', 'memories', 'date-events',
] as const;

export type HouseholdPage = typeof pages[number];

export function isHouseholdPage(page: string): page is HouseholdPage {
  return pages.some(item => item === page);
}

type Link = { page: HouseholdPage; label: string; icon: SymbolName };
const sharedLinks: Link[] = [
  { page: 'memories', label: 'Erinnerungen', icon: 'folder' },
  { page: 'partner-notes', label: 'Love Notes', icon: 'heart' },
  { page: 'wishlist', label: 'Wunschlisten', icon: 'wishlist' },
  { page: 'date-events', label: 'Ausflugsideen', icon: 'calendar' },
];
const householdLinks: Link[] = [
  { page: 'family', label: 'Familie', icon: 'family' },
  { page: 'places', label: 'Orte', icon: 'pin' },
  { page: 'expenses', label: 'Gemeinsame Ausgaben', icon: 'plans' },
];
const familyLinks: Link[] = [
  { page: 'children', label: 'Kinder', icon: 'family' },
  { page: 'pets', label: 'Haustiere', icon: 'pet' },
];

export function SectionLinks({ links, navigate, unread = 0 }: {
  links: Link[];
  navigate: (page: HouseholdPage) => void;
  unread?: number;
}) {
  return <ul className="section-links" lang="de">
    {links.map(({ page, label, icon }) => <li key={page}>
      <button type="button" onClick={() => navigate(page)}>
        <span className="dashboard-icon"><Symbol name={icon} /></span>
        <span className="section-link-label">{label}</span>
        {page === 'partner-notes' && unread > 0 && <span className="love-note-count">{unread} neu</span>}
        <span className="home-arrow" aria-hidden="true">›</span>
      </button>
    </li>)}
  </ul>;
}

export function OurSections({ navigate, unread }: { navigate: (page: HouseholdPage) => void; unread: number }) {
  return <>
    <SectionLinks links={sharedLinks} navigate={navigate} unread={unread} />
    <h2 className="section-list-heading" lang="de">Haushalt</h2>
    <SectionLinks links={householdLinks} navigate={navigate} />
  </>;
}

export function FamilySections({ navigate }: { navigate: (page: HouseholdPage) => void }) {
  return <SectionLinks links={familyLinks} navigate={navigate} />;
}
