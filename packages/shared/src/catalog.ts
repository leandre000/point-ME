/** Service catalogue. Keywords cover English, French and Kinyarwanda and power the offline job drafter. */
export const CATEGORY_IDS = ['plumbing', 'electrical', 'cleaning', 'painting', 'carpentry', 'appliance', 'moving', 'gardening', 'other'] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface Category {
  id: CategoryId;
  label: { en: string; rw: string; fr: string };
  /** Starting guide in RWF. PLACEHOLDER values: replace with medians from the pilot price survey before launch. */
  guide: { min: number; max: number };
  keywords: string[];
  /** Higher-risk trades need an ID-verified worker before an offer can be accepted. */
  requiresVerifiedWorker: boolean;
}

export const CATEGORIES: readonly Category[] = [
  { id: 'plumbing', label: { en: 'Plumbing', rw: 'Amazi', fr: 'Plomberie' }, guide: { min: 5000, max: 20000 }, keywords: ['pipe', 'leak', 'tap', 'toilet', 'sink', 'drain', 'water', 'shower', 'plumber', 'amazi', 'robine', 'umuyoboro', 'fuite', 'robinet', 'tuyau', 'plombier'], requiresVerifiedWorker: true },
  { id: 'electrical', label: { en: 'Electrical', rw: 'Amashanyarazi', fr: 'Électricité' }, guide: { min: 5000, max: 25000 }, keywords: ['socket', 'light', 'wire', 'wiring', 'power', 'switch', 'breaker', 'electric', 'electrician', 'amashanyarazi', 'umuriro', 'itara', 'prise', 'lampe', 'courant', 'électricien'], requiresVerifiedWorker: true },
  { id: 'cleaning', label: { en: 'Cleaning', rw: 'Isuku', fr: 'Nettoyage' }, guide: { min: 4000, max: 15000 }, keywords: ['clean', 'cleaning', 'laundry', 'wash', 'ironing', 'isuku', 'koza', 'kumesa', 'nettoyer', 'nettoyage', 'ménage', 'lessive'], requiresVerifiedWorker: true },
  { id: 'painting', label: { en: 'Painting', rw: 'Gusiga irangi', fr: 'Peinture' }, guide: { min: 10000, max: 60000 }, keywords: ['paint', 'painting', 'painter', 'irangi', 'gusiga', 'peindre', 'peinture'], requiresVerifiedWorker: false },
  { id: 'carpentry', label: { en: 'Carpentry', rw: 'Ububaji', fr: 'Menuiserie' }, guide: { min: 5000, max: 30000 }, keywords: ['door', 'hinge', 'wood', 'shelf', 'furniture', 'cupboard', 'bed', 'carpenter', 'urugi', 'ububaji', 'igitanda', 'akabati', 'porte', 'meuble', 'menuisier'], requiresVerifiedWorker: false },
  { id: 'appliance', label: { en: 'Appliance repair', rw: 'Gusana ibikoresho', fr: 'Réparation' }, guide: { min: 5000, max: 25000 }, keywords: ['fridge', 'freezer', 'oven', 'cooker', 'washing machine', 'television', 'tv', 'microwave', 'frigo', 'firigo', 'televiziyo', 'micro-ondes', 'machine à laver'], requiresVerifiedWorker: false },
  { id: 'moving', label: { en: 'Moving and lifting', rw: 'Kwimuka', fr: 'Déménagement' }, guide: { min: 5000, max: 40000 }, keywords: ['move', 'moving', 'lift', 'carry', 'load', 'kwimuka', 'gutwara', 'guterura', 'déménager', 'porter'], requiresVerifiedWorker: false },
  { id: 'gardening', label: { en: 'Garden and yard', rw: 'Ubusitani', fr: 'Jardinage' }, guide: { min: 3000, max: 12000 }, keywords: ['garden', 'grass', 'hedge', 'tree', 'yard', 'ubusitani', 'ibyatsi', 'igiti', 'jardin', 'pelouse', 'arbre'], requiresVerifiedWorker: false },
  { id: 'other', label: { en: 'Something else', rw: 'Ibindi', fr: 'Autre' }, guide: { min: 3000, max: 20000 }, keywords: [], requiresVerifiedWorker: false },
];

export function getCategory(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1]!;
}

export const PLANS = {
  weekly: { id: 'weekly', name: 'Weekly', priceRwf: 1000, days: 7 },
  monthly: { id: 'monthly', name: 'Monthly', priceRwf: 3500, days: 30 },
} as const;
export type PlanId = keyof typeof PLANS;

/** Completed jobs a worker gets before a plan is needed to send NEW offers. Clients never pay. */
export const FREE_WORKER_JOBS = 2;
