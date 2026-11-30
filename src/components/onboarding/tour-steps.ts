import type { CurrentUserData } from "@/hooks/use-current-user";

export interface TourStep {
  id: string;
  /** Stranica na koju tour prelazi prije koraka. */
  route?: string;
  /** CSS selektori; koristi se prvi vidljivi. Ako ništa nije vidljivo, kartica je centrirana. */
  targets?: string[];
  title: string;
  body: string;
  /** Prikaži samo kad korisnik ima pristup funkciji. */
  when?: (u: { isAdmin: boolean; isCollector: boolean; data: CurrentUserData | null }) => boolean;
}

/** Kratak obilazak — dodaj/ukloni korake ovdje kad se funkcije promijene. */
export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Dobrodošao u Pirate Tracker",
    body: "Kratak obilazak najvažnijih dijelova aplikacije. Traje manje od minute i možeš ga ponovo pokrenuti bilo kada.",
  },
  {
    id: "nav",
    targets: ['[data-tour="sidebar"]', '[data-tour="mobile-menu"]'],
    title: "Navigacija",
    body: "Sve sekcije su ovdje. Vidiš samo stranice kojima tvoja uloga ima pristup.",
  },
  {
    id: "accounts",
    route: "/accounts",
    targets: ['[data-tour="add-account"]', '[data-tour="page-header"]'],
    title: "Moji nalozi",
    body: "Dodaj svoje Ikariam naloge sa koordinatama tvrđave i piratskim poenima. Poeni uneseni ovdje uvijek imaju prednost i odmah se vide svuda u aplikaciji.",
  },
  {
    id: "mass-missions",
    route: "/accounts",
    targets: ['[data-tour="mass-missions"]'],
    title: "Masovne misije",
    body: "Pokreni istu misiju (1h–16h) za sve svoje naloge odjednom. Kad misija istekne, nagrada se automatski dodaje poenima svakog naloga.",
  },
  {
    id: "scanner",
    route: "/pirate-scanner",
    targets: ['[data-tour="page-header"]'],
    title: "Pirate Scanner",
    body: "Postavi bookmarklet i jednim klikom na Ikariam highscore stranici uvezi cijelu listu sa koordinatama — bez kopiranja.",
  },
  {
    id: "highscore",
    route: "/highscore/submit",
    targets: ['[data-tour="highscore-paste"]'],
    title: "Highscore unos",
    body: "Ručna alternativa skeneru: zalijepi tekst highscore liste. CURRENT_PLAYER linija ažurira tvoj nalog; ostali igrači se ažuriraju samo ako nije bilo novije promjene od 18:00.",
  },
  {
    id: "points",
    route: "/points",
    targets: ['[data-tour="page-header"]'],
    title: "Piratski poeni saveza",
    body: "Svi nalozi saveza sa poenima i statusom. „Kreni“ javlja ostalima da ideš po poene, a „Pokupi“ ih postavlja na 0 i bilježi učinak pirata.",
  },
  {
    id: "map",
    route: "/map",
    targets: ['[data-tour="page-header"]'],
    title: "Mapa, klasteri i najbliži poeni",
    body: "Mapa 100×100 prikazuje igrače po poenima, odnosu i statusu. Piratski klasteri i Najbliži poeni pomažu da nađeš najisplativije mete.",
  },
  {
    id: "admin",
    route: "/admin",
    targets: ['[data-tour="page-header"]'],
    title: "Admin panel",
    body: "Upravljaj korisnicima i ulogama, odnosima prema savezima i igračima, te trajanjem pirate runde.",
    when: (u) => u.isAdmin,
  },
  {
    id: "help",
    targets: ['[data-tour="help"]'],
    title: "Pomoć je uvijek tu",
    body: "Obilazak možeš ponovo pokrenuti ovdje. Pređi mišem preko dugmadi i ikona (ili ih dodirni na telefonu) za kratka objašnjenja.",
  },
];
