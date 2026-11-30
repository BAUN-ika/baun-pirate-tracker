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
  when?: (u: TourUser) => boolean;
}
export interface TourUser {
  isAdmin: boolean;
  isPirate: boolean;
  isCollector: boolean;
  data: CurrentUserData | null;
}

// NAPOMENA: vodiči ne objašnjavaju interna pravila prioriteta poena.

/** Glavni obilazak — dodaj/ukloni korake ovdje kad se funkcije promijene. */
export const TOUR_STEPS: TourStep[] = [
  { id: "welcome", title: "Dobrodošao u Pirate Tracker", body: "Kratak obilazak najvažnijih dijelova aplikacije. Traje oko minute i možeš ga ponovo pokrenuti bilo kada." },
  { id: "nav", targets: ['[data-tour="sidebar"]', '[data-tour="mobile-menu"]'], title: "Navigacija", body: "Sve sekcije su ovdje. Vidiš samo stranice kojima tvoja uloga ima pristup." },
  { id: "tenant", targets: ['[data-tour="tenant-bar"]'], title: "Savez i svijet", body: "Ovdje vidiš u kojem si svijetu i savezu. Ako si član više saveza, ovdje se prebacuješ između njih." },
  { id: "dashboard", route: "/dashboard", targets: ['[data-tour="dashboard-stats"]'], title: "Početna", body: "Brzi pregled saveza: broj naloga, ukupni poeni, posljednje promjene i vrijeme do sljedećeg highscore reseta." },
  { id: "accounts", route: "/accounts", targets: ['[data-tour="add-account"]', '[data-tour="page-header"]'], title: "Moji nalozi", body: "Dodaj svoje Ikariam naloge sa koordinatama tvrđave i piratskim poenima. Poeni se odmah vide svuda u aplikaciji." },
  { id: "mass-missions", route: "/accounts", targets: ['[data-tour="mass-missions"]'], title: "Masovne misije", body: "Pokreni istu misiju (1h–16h) za sve svoje naloge odjednom. Kad misija istekne, nagrada se automatski dodaje poenima." },
  { id: "scanner", route: "/pirate-scanner", targets: ['[data-tour="bookmarklet"]', '[data-tour="page-header"]'], title: "Pirate Scanner", body: "Prevuci ovo dugme u traku sa oznakama u browseru. Na Ikariam highscore stranici klikni ga i lista se uvozi jednim klikom." },
  { id: "highscore", route: "/highscore/submit", targets: ['[data-tour="highscore-paste"]'], title: "Ručni unos liste", body: "Ako ne koristiš skener, kopiraj tekst highscore liste iz igre i zalijepi ga ovdje." },
  { id: "points", route: "/points", targets: ['[data-tour="points-filters"]'], title: "Piratski poeni saveza", body: "Svi nalozi saveza sa poenima i statusom. Pretraži, sortiraj i filtriraj po vlasniku ili statusu." },
  { id: "points-actions", route: "/points", targets: ['[data-tour="target-actions"]'], title: "Kreni i Pokupi", body: "„Kreni“ javlja ostalima da ideš po poene, a „Pokupi“ označava da su poeni pokupljeni.", when: (u) => u.isCollector },
  { id: "map", route: "/map", targets: ['[data-tour="map-legend"]', '[data-tour="page-header"]'], title: "Piratska mapa", body: "Boja tačke pokazuje odnos prema igraču, a veličina i jačina boje koliko poena ima. Zumiraj točkićem ili dugmadima." },
  { id: "clusters", route: "/clusters", targets: ['[data-tour="cluster-filters"]', '[data-tour="page-header"]'], title: "Piratski klasteri", body: "Grupe igrača blizu jedni drugih — mjesta gdje jednim putem pokupiš najviše poena. Najbliži poeni rade isto od tvojih koordinata." },
  { id: "regions", route: "/regions", targets: ['[data-tour="regions-toolbar"]', '[data-tour="page-header"]'], title: "Rejoni pirata", body: "Svaki pirat ima svoje rejone: koordinate, opsege i igrače koje kupi. Dodaj ih ručno ili uvezi iz Excela.", when: (u) => u.isPirate },
  { id: "admin", route: "/admin", targets: ['[data-tour="page-header"]'], title: "Admin panel", body: "Upravljaj korisnicima i ulogama, odnosima prema savezima i igračima, te trajanjem pirate runde.", when: (u) => u.isAdmin },
  { id: "help", targets: ['[data-tour="help"]'], title: "Pomoć je uvijek tu", body: "Obilazak možeš ponovo pokrenuti ovdje. Na svakoj stranici dugme „?“ pored naslova pokreće kratak vodič samo za tu stranicu." },
];

const header = (title: string, body: string): TourStep => ({ id: "intro", targets: ['[data-tour="page-header"]'], title, body });

/** Mini-vodiči po stranici (dugme „?“ u zaglavlju). Ključ = pathname. */
export const PAGE_TOURS: Record<string, TourStep[]> = {
  "/dashboard": [
    header("Početna", "Pregled stanja saveza i piratskih operacija."),
    { id: "stats", targets: ['[data-tour="dashboard-stats"]'], title: "Statistika", body: "Broj naloga, ukupni poeni, posljednji update, broj današnjih unosa liste i vrijeme do highscore reseta i kraja piratskog ciklusa." },
    { id: "tenant", targets: ['[data-tour="tenant-bar"]'], title: "Savez i svijet", body: "Aktivni svijet i savez. Ako si član više saveza, ovdje se prebacuješ." },
  ],
  "/accounts": [
    header("Moji nalozi", "Tvoji Ikariam nalozi i njihovi piratski poeni."),
    { id: "add", targets: ['[data-tour="add-account"]'], title: "Dodaj nalog", body: "Unesi username, koordinate tvrđave i trenutne poene." },
    { id: "mass", targets: ['[data-tour="mass-missions"]'], title: "Masovne misije", body: "Ista misija za sve tvoje naloge odjednom. Pojedinačne misije pokrećeš na kartici svakog naloga." },
  ],
  "/pirate-scanner": [
    header("Pirate Scanner", "Uvoz highscore liste direktno iz igre."),
    { id: "bm", targets: ['[data-tour="bookmarklet"]'], title: "Bookmarklet", body: "Prevuci dugme u traku sa oznakama. Ako traka nije vidljiva, uključi je u postavkama browsera (Ctrl+Shift+B)." },
    { id: "steps", targets: ['[data-tour="scanner-steps"]'], title: "Kako se koristi", body: "Otvori Pirate Fortress rankings u Ikariamu, klikni oznaku, prijavi se u malom prozoru i potvrdi uvoz." },
  ],
  "/highscore/submit": [
    header("Ručni unos liste", "Alternativa skeneru."),
    { id: "paste", targets: ['[data-tour="highscore-paste"]'], title: "Zalijepi listu", body: "Kopiraj highscore stranicu iz igre i zalijepi tekst. Pregled ispod pokazuje validne i nevalidne redove." },
    { id: "save", targets: ['[data-tour="highscore-save"]'], title: "Sačuvaj", body: "Snimi validne redove. Poeni se odmah osvježe u cijeloj aplikaciji." },
  ],
  "/highscore": [header("Highscore lista", "Spojena lista iz svih unosa članova saveza. Tabovi prikazuju trenutni i prethodni period.")],
  "/points": [
    header("Piratski poeni saveza", "Svi nalozi saveza sa poenima i statusom."),
    { id: "filters", targets: ['[data-tour="points-filters"]'], title: "Pretraga i filteri", body: "Traži po username-u, sortiraj i filtriraj po vlasniku ili statusu. „Samo >0“ sakriva naloge bez poena." },
    { id: "actions", targets: ['[data-tour="target-actions"]'], title: "Kreni i Pokupi", body: "„Kreni“ javlja ostalima da ideš po poene, „Pokupi“ ih označava pokupljenim, a „Otkaži“ vraća status.", when: (u) => u.isCollector },
  ],
  "/map": [
    header("Piratska mapa", "Svi igrači na mapi 100×100."),
    { id: "filters", targets: ['[data-tour="map-filters"]'], title: "Filteri", body: "Suzi prikaz po odnosu, statusu ili minimalnim poenima." },
    { id: "legend", targets: ['[data-tour="map-legend"]'], title: "Legenda i zum", body: "Boja = odnos, veličina i jačina = poeni. Zumiraj točkićem miša, dugmadima ili prstima; Reset vraća pogled." },
    { id: "regions", targets: ['[data-tour="map-regions"]'], title: "Rejoni", body: "Uključi prikaz teritorija pirata kao proziran sloj preko mape." },
    { id: "click", targets: ['[data-tour="map-canvas"]'], title: "Akcije na mapi", body: "Pređi preko tačke za detalje, klikni je za Kreni, Pokupi ili Otkaži.", when: (u) => u.isCollector },
  ],
  "/clusters": [
    header("Piratski klasteri", "Grupe igrača sa poenima blizu jedni drugih."),
    { id: "filters", targets: ['[data-tour="cluster-filters"]'], title: "Radius i filteri", body: "Radius određuje koliko polja igrači smiju biti udaljeni. Odnos i status sužavaju igrače, a klasteri se ponovo računaju." },
    { id: "cards", targets: ['[data-tour="cluster-list"]'], title: "Klasteri", body: "Najisplativije grupe su na vrhu. Svaka kartica prikazuje igrače, poene i akcije." },
  ],
  "/nearby": [
    header("Najbliži poeni", "Mete sortirane po udaljenosti."),
    { id: "origin", targets: ['[data-tour="nearby-origin"]'], title: "Tvoje koordinate", body: "Unesi koordinate (npr. 42:57) i lista se sortira od najbližih meta." },
  ],
  "/regions": [
    header("Rejoni pirata", "Teritorije i igrači po piratu."),
    { id: "toolbar", targets: ['[data-tour="regions-toolbar"]'], title: "Pretraga", body: "Traži po piratu, nazivu rejona, koordinati ili igraču." },
    { id: "import", targets: ['[data-tour="regions-import"]'], title: "Excel uvoz", body: "Brz masovni unos igrača. Izaberi pirata i rejon, pa učitaj fajl; prije snimanja vidiš pregled.", when: (u) => u.isPirate },
    { id: "add", targets: ['[data-tour="regions-add"]'], title: "Novi rejon", body: "Dodaj koordinate, opsege i igrače. Sve se kasnije mijenja kroz „Uredi“ na kartici rejona.", when: (u) => u.isPirate },
  ],
  "/performance": [header("Piratski učinak", "Koliko je koji pirat pokupio u ovoj rundi.")],
  "/audit": [header("Audit log", "Istorija promjena u savezu. Klikni red za sve detalje.")],
  "/admin": [header("Admin panel", "Korisnici i uloge, odnosi prema savezima i igračima, te trajanje pirate runde.")],
};
