import type { Settings } from './settings';
import type { DayType, FoodRole, MacroKey, SlotKind } from './types';

export interface RoleSpec {
  role: FoodRole;
  /** macro que cet aliment pilote (estimation de départ) ; absent = part du minimum */
  driver?: MacroKey;
  /** quantité fixe (légumes, fruit entier) : non ajustée par l'algorithme */
  fixed?: boolean;
  optional?: boolean;
}

export interface MealTemplate {
  id: string;
  name: string;
  roles: RoleSpec[];
}

export const TEMPLATES: Record<string, MealTemplate> = {
  // ---- méthode Booty Flow
  pdj_oeufs: {
    id: 'pdj_oeufs',
    name: "Œufs entiers (+ blancs d'œufs) + sarrasin, crème de riz ou avoine",
    roles: [
      { role: 'oeuf_pdj', driver: 'f' },
      { role: 'blanc_oeuf', driver: 'p', optional: true },
      { role: 'gluc_farine', driver: 'c' },
    ],
  },
  pdj_oeufs_fruit: {
    id: 'pdj_oeufs_fruit',
    name: "Œufs entiers (+ blancs d'œufs) + sarrasin, crème de riz ou avoine + fruit",
    roles: [
      { role: 'oeuf_pdj', driver: 'f' },
      { role: 'blanc_oeuf', driver: 'p', optional: true },
      { role: 'gluc_farine', driver: 'c' },
      { role: 'fruit_pdj', fixed: true, optional: true },
    ],
  },
  repas_soir: {
    id: 'repas_soir',
    name: 'Poisson + féculent + légumes + matière grasse',
    roles: [
      { role: 'poisson_soir', driver: 'p' },
      { role: 'fec_repas', driver: 'c' },
      { role: 'legume', fixed: true },
      { role: 'mg_repas', driver: 'f', optional: true },
    ],
  },
  pdj_oeufs_keto: {
    id: 'pdj_oeufs_keto',
    name: "Œufs entiers (+ blancs d'œufs) + matière grasse",
    roles: [
      { role: 'oeuf_pdj', driver: 'f' },
      { role: 'blanc_oeuf', driver: 'p', optional: true },
      { role: 'mg_pdj_sale', driver: 'f' },
    ],
  },
  repas_soir_keto: {
    id: 'repas_soir_keto',
    name: 'Poisson + légumes + matière grasse',
    roles: [
      { role: 'poisson_soir', driver: 'p' },
      { role: 'legume', fixed: true },
      { role: 'mg_repas', driver: 'f' },
      { role: 'mg_repas', driver: 'f', optional: true },
    ],
  },
  // ---- autres modèles (utilisés quand l'élève ne peut pas manger d'œufs, etc.)
  pdj_sucre: {
    id: 'pdj_sucre',
    name: 'Petit-déjeuner sucré',
    roles: [
      { role: 'prot_pdj', driver: 'p' },
      { role: 'gluc_pdj', driver: 'c' },
      { role: 'fruit_pdj', fixed: true, optional: true },
      { role: 'mg_pdj', driver: 'f', optional: true },
    ],
  },
  pdj_sale: {
    id: 'pdj_sale',
    name: 'Petit-déjeuner salé',
    roles: [
      { role: 'prot_pdj_sale', driver: 'p' },
      { role: 'blanc_oeuf', driver: 'p', optional: true },
      { role: 'gluc_pdj_sale', driver: 'c' },
      { role: 'mg_pdj_sale', driver: 'f', optional: true },
    ],
  },
  repas: {
    id: 'repas',
    name: 'Protéine + féculent + légumes + matière grasse',
    roles: [
      { role: 'prot_repas', driver: 'p' },
      { role: 'fec_repas', driver: 'c' },
      { role: 'legume', fixed: true },
      { role: 'mg_repas', driver: 'f', optional: true },
    ],
  },
  collation: {
    id: 'collation',
    name: 'Protéine + glucide + oléagineux',
    roles: [
      { role: 'prot_collation', driver: 'p' },
      { role: 'gluc_collation', driver: 'c' },
      { role: 'mg_collation', driver: 'f', optional: true },
    ],
  },
  pre: {
    id: 'pre',
    name: 'Crème de riz + banane',
    roles: [{ role: 'pre_banane', fixed: true }, { role: 'pre_creme_riz', driver: 'c' }],
  },
  post: {
    id: 'post',
    name: 'Compote + whey hydrolysée',
    roles: [
      { role: 'post_proteine', driver: 'p' },
      { role: 'post_compote', driver: 'c' },
    ],
  },
  pdj_keto: {
    id: 'pdj_keto',
    name: 'Petit-déjeuner cétogène',
    roles: [
      { role: 'prot_pdj_sale', driver: 'p' },
      { role: 'blanc_oeuf', driver: 'p', optional: true },
      { role: 'mg_pdj_sale', driver: 'f' },
    ],
  },
  repas_keto: {
    id: 'repas_keto',
    name: 'Protéine + légumes + matière grasse',
    roles: [
      { role: 'prot_repas', driver: 'p' },
      { role: 'legume', fixed: true },
      { role: 'mg_repas', driver: 'f' },
      { role: 'mg_repas', driver: 'f', optional: true },
    ],
  },
  collation_keto: {
    id: 'collation_keto',
    name: 'Protéine + fruits rouges + oléagineux',
    roles: [
      { role: 'prot_collation', driver: 'p' },
      { role: 'gluc_keto', driver: 'c', optional: true },
      { role: 'mg_collation', driver: 'f' },
    ],
  },
};

/**
 * Aliment de remplacement quand l'aliment de la méthode est exclu (allergie, régime) :
 * sans poisson -> autre protéine le soir, sans banane -> autre fruit, etc.
 */
export const ROLE_FALLBACK: Partial<Record<FoodRole, FoodRole>> = {
  poisson_soir: 'prot_repas',
  fec_repas: 'fec_autre',
  oeuf_pdj: 'blanc_oeuf',
  pre_banane: 'fruit_pdj',
  pre_creme_riz: 'gluc_farine',
  post_compote: 'fruit_pdj',
  post_proteine: 'prot_collation',
};

/** Modèles de repli, seulement si aucun modèle de la méthode n'est réalisable. */
export function fallbackTemplates(slot: SlotKind, keto: boolean): MealTemplate[] {
  if (slot !== 'petit_dej') return [];
  return keto ? [TEMPLATES.pdj_keto] : [TEMPLATES.pdj_sucre, TEMPLATES.pdj_sale];
}

export function templatesForSlot(slot: SlotKind, keto: boolean, breakfastFruit = false): MealTemplate[] {
  const T = TEMPLATES;
  switch (slot) {
    case 'petit_dej':
      return keto ? [T.pdj_oeufs_keto] : [breakfastFruit ? T.pdj_oeufs_fruit : T.pdj_oeufs];
    case 'soir':
      return keto ? [T.repas_soir_keto] : [T.repas_soir];
    case 'midi':
      return keto ? [T.repas_keto] : [T.repas];
    case 'collation':
    case 'collation_libre':
      return keto ? [T.collation_keto] : [T.collation];
    case 'pre':
      return [T.pre];
    case 'post':
      return [T.post];
  }
}

/** Poids des macros dans l'objectif de chaque repas (pré : seuls les glucides comptent, etc.). */
export function mealWeights(slot: SlotKind): Record<MacroKey, number> {
  if (slot === 'pre') return { p: 0, c: 1, f: 0 };
  if (slot === 'post') return { p: 1, c: 1, f: 0 };
  return { p: 1, c: 1, f: 1 };
}

export const SLOT_LABELS: Record<SlotKind, string> = {
  petit_dej: 'Petit-déjeuner',
  midi: 'Repas du midi',
  pre: 'Collation pré-training',
  post: 'Collation post-training',
  collation: "Collation de l'après-midi",
  collation_libre: 'Collation libre',
  soir: 'Repas du soir',
};

export interface SlotPlan {
  slot: SlotKind;
  time: string;
}

export function toMinutes(hhmm: string): number {
  const m = /^(\d{1,2})[:h](\d{2})?$/.exec(hhmm.trim());
  if (!m) return 18 * 60;
  return Number(m[1]) * 60 + Number(m[2] ?? 0);
}

export function toHHMM(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}h${String(m % 60).padStart(2, '0')}`;
}

/**
 * Structure de la journée.
 * Training = 6 prises (ordre adapté à l'heure d'entraînement) ;
 * repos = 4 repas : petit-déjeuner, midi, collation de l'après-midi, soir (ni pré ni post-training).
 */
export function daySlots(dayType: DayType, keto: boolean, trainingTime: string, settings: Settings): SlotPlan[] {
  const trainingStructure = !keto && dayType !== 'rest';
  if (!trainingStructure) {
    return [
      { slot: 'petit_dej', time: '08h00' },
      { slot: 'midi', time: '12h30' },
      { slot: 'collation', time: '16h30' },
      { slot: 'soir', time: '20h00' },
    ];
  }
  const T = toMinutes(trainingTime);
  const pre = T - 60;
  const post = T + settings.trainingDuration;
  const windowStart = pre - 75; // au moins 1 h 15 entre un repas et le pré-training
  const windowEnd = post + 45;
  const base: { slot: SlotKind; t: number }[] = [
    { slot: 'petit_dej', t: 8 * 60 },
    { slot: 'midi', t: 12 * 60 + 30 },
    { slot: 'collation', t: 16 * 60 + 30 },
    { slot: 'soir', t: 20 * 60 },
  ];
  const placed = base.map((b) => {
    if (b.t > windowStart && b.t < windowEnd) return { ...b, t: b.t >= T ? post + 60 : pre - 90 };
    return b;
  });
  placed.push({ slot: 'pre', t: pre }, { slot: 'post', t: post });
  placed.sort((a, b) => a.t - b.t);
  return placed.map((p) => ({ slot: p.slot, time: toHHMM(p.t) }));
}
