import type { Food, Macros, MealItem, MealVariant } from './types';

export const KCAL_PER_G = { p: 4, c: 4, f: 9 } as const;

export const ZERO: Macros = { p: 0, c: 0, f: 0, kcal: 0 };

export function kcalOf(p: number, c: number, f: number): number {
  return p * KCAL_PER_G.p + c * KCAL_PER_G.c + f * KCAL_PER_G.f;
}

export function macros(p: number, c: number, f: number): Macros {
  return { p, c, f, kcal: kcalOf(p, c, f) };
}

/** Coefficient poids cuit / poids cru actif (1 si l'aliment est pesé cru / sec). */
export function cookFactor(food: Food): number {
  return food.weighedCooked && food.cooked ? food.cooked : 1;
}

/** Poids affiché dans l'assiette : grammes cuits si pesé cuit, unités converties en grammes. */
export function servedGramsOf(food: Food, qty: number): number {
  return food.unitWeight ? qty * food.unitWeight : qty;
}

/** Poids cru / sec équivalent (base des valeurs nutritionnelles et de la liste de courses). */
export function gramsOf(food: Food, qty: number): number {
  return servedGramsOf(food, qty) / cookFactor(food);
}

/** Quantité (dans l'unité de l'aliment) correspondant à un poids cru / sec. */
export function qtyFromRawGrams(food: Food, rawGrams: number): number {
  return food.unitWeight ? rawGrams / food.unitWeight : rawGrams * cookFactor(food);
}

/** Les féculents et légumineuses passent en poids cuit (la crème de riz et les flocons restent secs). */
export function withCookedMode(foods: Food[], cookedMode: boolean): Food[] {
  return foods.map((f) => {
    const { weighedCooked: _ignored, ...rest } = f;
    return cookedMode && f.cooked ? { ...rest, weighedCooked: true } : rest;
  });
}

export function foodMacros(food: Food, qty: number): Macros {
  const g = gramsOf(food, qty) / 100;
  return macros(food.p * g, food.c * g, food.f * g);
}

export function itemMacros(item: MealItem): Macros {
  return foodMacros(item.food, item.qty);
}

export function addMacros(a: Macros, b: Macros): Macros {
  return macros(a.p + b.p, a.c + b.c, a.f + b.f);
}

export function subMacros(a: Macros, b: Macros): Macros {
  return macros(a.p - b.p, a.c - b.c, a.f - b.f);
}

export function scaleMacros(a: Macros, k: number): Macros {
  return macros(a.p * k, a.c * k, a.f * k);
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce(addMacros, ZERO);
}

export function variantMacros(v: MealVariant): Macros {
  return sumMacros(v.items.map(itemMacros));
}

/**
 * Chiffres ronds de la méthode :
 * - 50 g pour tout ce qui se sert dans l'assiette (riz cuit, quinoa cuit, pommes de terre, viande, poisson, skyr, compote…)
 * - 10 g pour ce qui se pèse sec (crème de riz, farine de sarrasin, avoine)
 * - 5 g pour la whey, les huiles et les oléagineux ; 1 unité pour les œufs et les fruits entiers
 */
export function stepOf(food: Food): number {
  if (food.unitWeight) return 1;
  switch (food.category) {
    case 'huile':
    case 'oleagineux':
    case 'complement':
      return 5;
    case 'matiere_grasse':
      return food.f > 30 ? 5 : 50;
    case 'feculent':
    case 'legumineuse':
      return food.weighedCooked || food.c < 30 ? 50 : 10;
    default:
      return food.c > 50 ? 10 : 50; // dattes, miel : petites quantités
  }
}

export function roundToStep(food: Food, qty: number): number {
  const s = stepOf(food);
  return Math.round(qty / s) * s;
}

/** Bornes de quantité d'un aliment (g, ou unités). */
export function boundsOf(food: Food): { min: number; max: number; minUsed: number } {
  const raw = defaultBounds(food);
  // bornes par défaut exprimées en cru : converties en poids cuit si besoin
  const k = cookFactor(food);
  const def = k === 1 ? raw : { min: Math.round((raw.min * k) / 5) * 5, max: Math.round((raw.max * k) / 5) * 5 };
  // bornes ramenées sur la grille des chiffres ronds
  const s = stepOf(food);
  const rawMax = food.max ?? def.max;
  const min = Math.min(Math.ceil((food.min ?? def.min) / s) * s, Math.max(s, Math.floor(rawMax / s) * s));
  const max = Math.max(min, Math.floor(rawMax / s) * s);
  return { min, max, minUsed: min > 0 ? min : Math.max(s, Math.ceil(minIfUsed(food) / s) * s) };
}

/** Quantité minimale quand un aliment optionnel est présent (pas de « 1 g de noisettes »). */
function minIfUsed(food: Food): number {
  if (food.unitWeight) return 1;
  switch (food.category) {
    case 'huile':
      return 3;
    case 'oleagineux':
      return 5;
    case 'matiere_grasse':
      return food.f > 30 ? 5 : 50;
    default:
      return 30;
  }
}

function defaultBounds(food: Food): { min: number; max: number } {
  if (food.unitWeight) return { min: 1, max: 3 };
  switch (food.category) {
    case 'viande':
    case 'poisson':
      return food.p > 24 || food.roles.includes('prot_pdj_sale') ? { min: 50, max: 250 } : { min: 100, max: 300 };
    case 'proteine_vegetale':
      return { min: 60, max: 300 };
    case 'laitage':
      return { min: 50, max: 400 };
    case 'complement':
      return { min: 10, max: 60 };
    case 'legumineuse':
      return { min: 30, max: 150 };
    case 'feculent':
      return food.c < 30 ? { min: 80, max: 700 } : food.c < 50 ? { min: 30, max: 200 } : { min: 20, max: 180 };
    case 'legume':
      return { min: 50, max: 400 };
    case 'fruit':
      return { min: 0, max: 300 };
    case 'huile':
      return { min: 0, max: 30 };
    case 'oleagineux':
      return { min: 0, max: 50 };
    case 'matiere_grasse':
      return { min: 0, max: 30 };
    default:
      return { min: 0, max: 300 };
  }
}

/** Affichage d'une quantité : « 150 g » ou « 2 œufs (100 g) ». */
export function formatQty(item: MealItem): string {
  const f = item.food;
  if (f.unitWeight) {
    const label = f.unitLabel ?? 'unité';
    const plural = item.qty > 1 && !label.endsWith('s') ? label + 's' : label;
    return `${item.qty} ${plural} (${Math.round(servedGramsOf(f, item.qty))} g)`;
  }
  if (f.weighedCooked) return `${Math.round(item.qty)} g cuit`;
  if (f.cooked) return `${Math.round(item.qty)} g cru`;
  return `${Math.round(item.qty)} g`;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Répartition des calories en % (protéines / glucides / lipides). */
export function macroPercents(m: Macros): { p: number; c: number; f: number } {
  if (m.kcal <= 0) return { p: 0, c: 0, f: 0 };
  return {
    p: (m.p * 4 * 100) / m.kcal,
    c: (m.c * 4 * 100) / m.kcal,
    f: (m.f * 9 * 100) / m.kcal,
  };
}
