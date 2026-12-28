/**
 * What people can ask for. To add a service: add its id, add one line below and one icon in icons.ts.
 * Keywords cover English, French and Kinyarwanda. They power the search and the free job drafter.
 */
export const GROUP_IDS = ['repairs', 'cleaning', 'moving', 'outdoor', 'beauty', 'tech', 'events', 'lessons', 'office', 'other'] as const;
export type GroupId = (typeof GROUP_IDS)[number];
export const CATEGORY_IDS = [
  'plumbing', 'electrical', 'painting', 'carpentry', 'appliance', 'welding', 'masonry',
  'cleaning', 'laundry',
  'moving', 'errands',
  'gardening', 'farming',
  'hair', 'beauty',
  'phones', 'computers', 'internet',
  'cooking', 'serving', 'decoration', 'photography',
  'lessons', 'languages',
  'design', 'bookkeeping', 'translation',
  'other',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/**
 * What staff check before a worker can send an offer: nothing, the person's ID, or their ID and the licence the law asks for.
 * Childcare, medical care, carrying passengers and security guarding are left out until each is approved.
 */
export type TrustNeeded = 'open' | 'id' | 'licence';
export interface Label { en: string; rw: string; fr: string }
export interface Category { id: CategoryId; group: GroupId; label: Label; needs: TrustNeeded; /** Shown first. */ common: boolean; /** The catalogue version that added it. */ since: number; keywords: readonly string[] }

export const GROUPS: ReadonlyArray<{ id: GroupId; label: Label }> = [
  { id: 'repairs', label: { en: 'Home repairs', rw: 'Gusana mu rugo', fr: 'Réparations à la maison' } },
  { id: 'cleaning', label: { en: 'Cleaning and laundry', rw: 'Isuku no kumesa', fr: 'Ménage et linge' } },
  { id: 'moving', label: { en: 'Moving and errands', rw: 'Kwimuka no gutumwa', fr: 'Déménagement et courses' } },
  { id: 'outdoor', label: { en: 'Garden and small farm', rw: 'Ubusitani n’umurima', fr: 'Jardin et petite ferme' } },
  { id: 'beauty', label: { en: 'Hair and beauty at home', rw: 'Gusuka, kogosha n’ubwiza', fr: 'Coiffure et beauté à domicile' } },
  { id: 'tech', label: { en: 'Phones, computers and internet', rw: 'Telefone, mudasobwa na interineti', fr: 'Téléphones, ordinateurs et internet' } },
  { id: 'events', label: { en: 'Events', rw: 'Ibirori', fr: 'Événements' } },
  { id: 'lessons', label: { en: 'Lessons', rw: 'Amasomo', fr: 'Cours' } },
  { id: 'office', label: { en: 'Design and office work', rw: 'Akazi ko mu biro', fr: 'Bureau et design' } },
  { id: 'other', label: { en: 'Something else', rw: 'Ibindi', fr: 'Autre' } },
];

/** Apps send the version they know. An older app gets "Something else" for a service that came later. */
export const CATALOG_VERSION = 9; // 3 to 9 add no service, only new alerts: the reminder, support, ID checks, endorsements, invites, the end of Gold and an invite that counts.
export const CATALOG_HEADER = 'x-pm-catalog';

export const CATEGORIES: readonly Category[] = [
  { id: 'plumbing', group: 'repairs', needs: 'id', common: true, since: 1, label: { en: 'Plumbing', rw: 'Gusana amazi', fr: 'Plomberie' }, keywords: ['pipe', 'leak', 'tap', 'toilet', 'sink', 'drain', 'water', 'shower', 'plumber', 'amazi', 'robine', 'umuyoboro', 'umusarane', 'ubwiherero', 'fuite', 'robinet', 'tuyau', 'plombier'] },
  { id: 'electrical', group: 'repairs', needs: 'licence', common: true, since: 1, label: { en: 'Electrical', rw: 'Gukora amashanyarazi', fr: 'Électricité' }, keywords: ['socket', 'light', 'wire', 'wiring', 'power', 'switch', 'breaker', 'electric', 'electrician', 'amashanyarazi', 'umuriro', 'itara', 'prise', 'lampe', 'courant', 'électricien'] },
  { id: 'painting', group: 'repairs', needs: 'open', common: true, since: 1, label: { en: 'Painting', rw: 'Gusiga irangi', fr: 'Peinture' }, keywords: ['paint', 'painting', 'painter', 'irangi', 'gusiga', 'peindre', 'peinture'] },
  { id: 'carpentry', group: 'repairs', needs: 'open', common: true, since: 1, label: { en: 'Carpentry', rw: 'Ububaji', fr: 'Menuiserie' }, keywords: ['door', 'hinge', 'wood', 'shelf', 'furniture', 'cupboard', 'bed', 'carpenter', 'urugi', 'ububaji', 'igitanda', 'akabati', 'porte', 'meuble', 'menuisier'] },
  { id: 'appliance', group: 'repairs', needs: 'open', common: true, since: 1, label: { en: 'Appliance repair', rw: 'Gusana ibikoresho', fr: 'Réparation d’appareils' }, keywords: ['fridge', 'freezer', 'oven', 'cooker', 'washing machine', 'television', 'tv', 'microwave', 'frigo', 'firigo', 'televiziyo', 'micro-ondes', 'machine à laver'] },
  { id: 'welding', group: 'repairs', needs: 'open', common: false, since: 2, label: { en: 'Welding', rw: 'Gusudira', fr: 'Soudure' }, keywords: ['weld', 'metal', 'gate', 'railing', 'gusudira', 'icyuma', 'soud', 'portail', 'métal'] },
  { id: 'masonry', group: 'repairs', needs: 'open', common: false, since: 2, label: { en: 'Building and masonry', rw: 'Ubwubatsi', fr: 'Maçonnerie' }, keywords: ['brick', 'cement', 'plaster', 'tile', 'mason', 'builder', 'wall', 'ubwubatsi', 'kubaka', 'umufundi', 'sima', 'amatafari', 'urukuta', 'maçon', 'brique', 'ciment', 'carrelage', 'mur'] },
  { id: 'cleaning', group: 'cleaning', needs: 'id', common: true, since: 1, label: { en: 'Cleaning', rw: 'Gukora isuku', fr: 'Nettoyage' }, keywords: ['clean', 'cleaning', 'sweep', 'mop', 'isuku', 'gukubura', 'gusukura', 'usukura', 'nsukurira', 'koza', 'nettoyer', 'nettoyage', 'ménage'] },
  { id: 'laundry', group: 'cleaning', needs: 'id', common: true, since: 2, label: { en: 'Laundry and ironing', rw: 'Kumesa no gutera ipasi', fr: 'Lessive et repassage' }, keywords: ['laundry', 'wash clothes', 'ironing', 'kumesa', 'imyenda', 'ipasi', 'lessive', 'repass', 'linge'] },
  { id: 'moving', group: 'moving', needs: 'open', common: true, since: 1, label: { en: 'Moving and lifting', rw: 'Kwimuka no guterura', fr: 'Déménagement' }, keywords: ['move', 'moving', 'lift', 'carry', 'load', 'kwimuka', 'gutwara', 'guterura', 'déménager', 'porter'] },
  { id: 'errands', group: 'moving', needs: 'id', common: false, since: 2, label: { en: 'Errands and shopping', rw: 'Gutumwa no guhaha', fr: 'Courses' }, keywords: ['errand', 'shopping', 'groceries', 'market', 'deliver', 'queue', 'gutumwa', 'guhaha', 'isoko', 'courses', 'marché', 'livr'] },
  { id: 'gardening', group: 'outdoor', needs: 'open', common: true, since: 1, label: { en: 'Garden and yard', rw: 'Gukora ubusitani', fr: 'Jardinage' }, keywords: ['garden', 'grass', 'hedge', 'tree', 'yard', 'ubusitani', 'ibyatsi', 'igiti', 'jardin', 'pelouse', 'arbre'] },
  { id: 'farming', group: 'outdoor', needs: 'open', common: false, since: 2, label: { en: 'Small farm work', rw: 'Imirimo y’ubuhinzi', fr: 'Petits travaux agricoles' }, keywords: ['farm', 'harvest', 'digging', 'weeding', 'sowing', 'crops', 'guhinga', 'umurima', 'gusarura', 'kubagara', 'ferme', 'récolte', 'champ', 'labour'] },
  { id: 'hair', group: 'beauty', needs: 'id', common: true, since: 2, label: { en: 'Hair at home', rw: 'Gusuka no kogosha', fr: 'Coiffure à domicile' }, keywords: ['hair', 'haircut', 'braid', 'barber', 'dreadlock', 'umusatsi', 'gusuka', 'kogosha', 'imisatsi', 'cheveux', 'coiff', 'tresse'] },
  { id: 'beauty', group: 'beauty', needs: 'id', common: false, since: 2, label: { en: 'Nails and make-up', rw: 'Gusiga inzara na makiyaje', fr: 'Ongles et maquillage' }, keywords: ['nails', 'manicure', 'pedicure', 'make-up', 'makeup', 'inzara', 'makiyaje', 'ongles', 'manucure', 'maquill'] },
  { id: 'phones', group: 'tech', needs: 'open', common: false, since: 2, label: { en: 'Phone repair', rw: 'Gusana telefone', fr: 'Réparation de téléphones' }, keywords: ['phone', 'smartphone', 'cracked screen', 'telefoni', 'téléphone', 'écran'] },
  { id: 'computers', group: 'tech', needs: 'open', common: false, since: 2, label: { en: 'Computer help', rw: 'Gukora mudasobwa', fr: 'Aide informatique' }, keywords: ['computer', 'laptop', 'printer', 'software', 'mudasobwa', 'ordinateur', 'imprimante', 'logiciel'] },
  { id: 'internet', group: 'tech', needs: 'open', common: false, since: 2, label: { en: 'Internet and TV set-up', rw: 'Gushyiraho interineti na TV', fr: 'Internet et installation TV' }, keywords: ['wifi', 'wi-fi', 'internet', 'router', 'decoder', 'antenna', 'satellite dish', 'interineti', 'murandasi', 'dekoderi', 'antenne', 'décodeur', 'routeur'] },
  { id: 'cooking', group: 'events', needs: 'open', common: false, since: 2, label: { en: 'Cooking for events', rw: 'Guteka mu birori', fr: 'Cuisine pour événements' }, keywords: ['cooking', 'catering', 'chef', 'buffet', 'guteka', 'umutetsi', 'cuisine', 'cuisinier', 'traiteur'] },
  { id: 'serving', group: 'events', needs: 'open', common: false, since: 2, label: { en: 'Serving guests', rw: 'Kwakira abashyitsi', fr: 'Service aux invités' }, keywords: ['waiter', 'waitress', 'serving', 'serve guests', 'abashyitsi', 'kwakira', 'serveur', 'serveuse', 'invités'] },
  { id: 'decoration', group: 'events', needs: 'open', common: false, since: 2, label: { en: 'Decoration', rw: 'Gutaka', fr: 'Décoration' }, keywords: ['decor', 'balloon', 'flowers', 'gutaka', 'indabo', 'ballon', 'fleurs', 'décor'] },
  { id: 'photography', group: 'events', needs: 'open', common: false, since: 2, label: { en: 'Photos and video', rw: 'Gufata amafoto na videwo', fr: 'Photo et vidéo' }, keywords: ['photograph', 'photo shoot', 'video', 'gufotora', 'amafoto', 'videwo', 'vidéo'] },
  { id: 'lessons', group: 'lessons', needs: 'open', common: false, since: 2, label: { en: 'Lessons for adults', rw: 'Amasomo y’abakuru', fr: 'Cours pour adultes' }, keywords: ['lesson', 'tutor', 'teacher', 'teach me', 'driving theory', 'amasomo', 'kwiga', 'umwarimu', 'cours', 'professeur', 'apprendre'] },
  { id: 'languages', group: 'lessons', needs: 'open', common: false, since: 2, label: { en: 'Language lessons', rw: 'Kwiga indimi', fr: 'Cours de langues' }, keywords: ['language', 'english', 'french', 'swahili', 'icyongereza', 'igifaransa', 'igiswahili', 'indimi', 'anglais', 'français', 'langue'] },
  { id: 'design', group: 'office', needs: 'open', common: false, since: 2, label: { en: 'Design', rw: 'Gushushanya no gutunganya', fr: 'Design graphique' }, keywords: ['logo', 'poster', 'flyer', 'design', 'graphic', 'invitation card', 'gushushanya', 'affiche', 'graphi'] },
  { id: 'bookkeeping', group: 'office', needs: 'open', common: false, since: 2, label: { en: 'Bookkeeping', rw: 'Ibaruramari', fr: 'Comptabilité' }, keywords: ['bookkeep', 'accounts', 'accounting', 'tax return', 'invoice', 'ibaruramari', 'umusoro', 'comptab', 'impôt', 'facture'] },
  { id: 'translation', group: 'office', needs: 'open', common: false, since: 2, label: { en: 'Translation', rw: 'Guhindura mu zindi ndimi', fr: 'Traduction' }, keywords: ['translat', 'translate', 'letter', 'document', 'translation', 'interpreter', 'guhindura mu', 'umusemuzi', 'gusemura', 'traduire', 'traduction', 'traducteur', 'interprète'] },
  { id: 'other', group: 'other', needs: 'open', common: false, since: 1, label: { en: 'Something else', rw: 'Ibindi', fr: 'Autre' }, keywords: [] },
];

export const isCategory = (id: string): id is CategoryId => CATEGORY_IDS.some((c) => c === id);
export function getCategory(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1]!;
}
/** The service as an app with catalogue `version` knows it. */
export const knownTo = (id: CategoryId, version: number): CategoryId => (getCategory(id).since > version ? 'other' : id);

/** "Électricité" and "electricite" are the same search. */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('’', "'").toLowerCase().trim();
/** Prepared once, on the first search: doing it for every letter typed is slow on a low-cost phone. */
let index: Array<{ c: Category; names: string[]; keys: string[] }> | null = null;
/** Finds services by their name or by a word people use for them, in any of the three languages. The best match comes first. */
export function searchServices(query: string): Category[] {
  const words = plain(query).split(/\s+/).filter((w, _, all) => w.length > 2 || all.length === 1).filter(Boolean);
  if (!words.length) return [];
  index ??= CATEGORIES.map((c) => ({ c, names: Object.values(c.label).map(plain), keys: c.keywords.map(plain) }));
  const score = ({ c, names, keys }: { c: Category; names: string[]; keys: string[] }) => {
    return words.reduce((sum, w) => sum + (names.some((n) => n.startsWith(w)) ? 4 : names.some((n) => n.includes(` ${w}`)) ? 3 : keys.some((k) => k.startsWith(w) || (k.length > 3 && w.startsWith(k))) ? 2 : 0), 0) + (c.common ? 0.5 : 0);
  };
  return index.map((x) => ({ c: x.c, n: score(x) })).filter((x) => x.n >= 1).sort((a, b) => b.n - a.n).map((x) => x.c);
}

/** How many services one worker can list. */
export const MAX_SKILLS = 8;

export const PLANS = {
  weekly: { id: 'weekly', name: 'Weekly', priceRwf: 1000, days: 7 },
  monthly: { id: 'monthly', name: 'Monthly', priceRwf: 3500, days: 30 },
} as const;
export type PlanId = keyof typeof PLANS;

/** Completed jobs a worker gets before a plan is needed to send NEW offers. Asking for help is always free. */
export const FREE_WORKER_JOBS = 2;
