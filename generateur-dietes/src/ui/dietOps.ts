import { generateDays, isDayOk, regenerateMeal, rebalanceDay, selectVariant, type GenContext } from '../engine/generator';
import { roundToStep, servedGramsOf, stepOf, withCookedMode } from '../engine/nutrition';
import { createRng, randomSeed } from '../engine/random';
import { applyIndications, baseOf, parseIndications, type ParsedIndications } from '../engine/indications';
import type { Settings } from '../engine/settings';
import { autoKcal, computeTargets, PHASE_LABELS, type TargetResult } from '../engine/targets';
import { todayISO } from './hooks';
import type { DayPlan, Diet, Food, Student } from '../engine/types';

export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

export function targetsFor(diet: Diet, student: Student, settings: Settings): TargetResult {
  return computeTargets(
    {
      weight: diet.weight,
      height: student.height,
      objective: diet.objective,
      phase: diet.phase,
      useAdjustedWeight: student.useAdjustedWeight,
      kcalTraining: diet.kcalTraining,
      kcalRest: diet.kcalRest,
      overrides: diet.overrides,
    },
    settings,
  );
}

/** Met à jour les cibles des journées déjà générées (les totaux sont revérifiés). */
export function applyTargets(diet: Diet, targets: TargetResult): Diet {
  diet.days = diet.days
    .filter((d) => targets.dayTypes.includes(d.dayType))
    .map((d) => {
      const t = targets.days[d.dayType]!;
      // passage cétogène <-> classique : la structure change, il faut régénérer
      if (t.keto !== d.target.keto) return { ...d, target: t, meals: [], ok: false };
      const nd = { ...d, target: t };
      nd.ok = nd.meals.length > 0 && isDayOk(nd);
      return nd;
    });
  return diet;
}

/** Aliments tels que le générateur les utilise (féculents en poids cuit si le réglage est actif). */
export function foodsForGeneration(foods: Food[], settings: Settings): Food[] {
  return withCookedMode(foods, settings.cookedStarches);
}

export function makeCtx(diet: Diet, foods: Food[], settings: Settings): GenContext {
  return { foods: foodsForGeneration(foods, settings), options: diet.options, settings, rng: createRng(randomSeed()), mealFactors: diet.mealFactors, breakfastFruit: diet.breakfastFruit };
}

export function generateAll(diet: Diet, targets: TargetResult, ctx: GenContext): Diet {
  diet.days = generateDays(ctx, targets, diet.trainingTime, diet.days);
  return diet;
}

export function regenerateOneDay(diet: Diet, dayIndex: number, targets: TargetResult, ctx: GenContext): Diet {
  const d = diet.days[dayIndex];
  const fresh = generateDays(ctx, { ...targets, dayTypes: [d.dayType] }, diet.trainingTime, [d]);
  diet.days[dayIndex] = fresh[0];
  return diet;
}

/** Nouvelle diète à partir de la fiche et des indications (pas encore générée ni enregistrée). */
export function newDiet(
  student: Student,
  indications: string,
  foods: Food[],
  settings: Settings,
  kcal: { training?: number; rest?: number } = {},
): { diet: Diet; parsed: ParsedIndications } {
  const auto = autoKcal(student, settings);
  const manual = kcal.training !== undefined || kcal.rest !== undefined;
  const training = kcal.training ?? (kcal.rest !== undefined ? kcal.rest + 200 : auto.training);
  const diet: Diet = {
    studentId: student.id ?? 0,
    createdAt: todayISO(),
    title: 'Plan alimentaire',
    phase: student.phase,
    objective: student.objective,
    weight: student.weight,
    kcalTraining: training,
    kcalRest: kcal.rest ?? (manual ? training - 200 : auto.rest),
    overrides: {},
    options: { ...student.options },
    trainingTime: student.trainingTime,
    days: [],
    trainingDaysPerWeek: Math.min(7, student.sessionsPerWeek),
    restDaysPerWeek: 7 - Math.min(7, student.sessionsPerWeek),
    notes: '',
  };
  diet.base = { ...baseOf(diet), autoKcal: !manual };
  const parsed = applyIndications(diet, indications, student, foods, settings);
  // un total saisi à la main dans la case l'emporte sur le texte
  if (kcal.training !== undefined) diet.kcalTraining = kcal.training;
  if (kcal.rest !== undefined) diet.kcalRest = kcal.rest;
  diet.title = `Plan ${PHASE_LABELS[diet.phase].toLowerCase()}`;
  return { diet, parsed };
}

/** Après une modification à la main des paramètres : la base suit, sans compter deux fois les indications. */
export function syncBase(d: Diet, foods: Food[]): void {
  if (!d.base) return;
  const p = parseIndications(d.indications ?? '', foods);
  const overrides = { ...d.overrides, c: { ...(d.overrides.c ?? {}) } };
  if (p.fat !== undefined || p.fatPerKg !== undefined || p.fatDelta) overrides.f = d.base.overrides.f;
  if (overrides.f === undefined) delete overrides.f;
  if (p.carbs.training !== undefined) delete overrides.c.training;
  if (p.carbs.rest !== undefined) delete overrides.c.rest;
  const kcalChanged = (k: 'training' | 'rest', v: number) => {
    const abs = k === 'training' ? p.kcalTraining : p.kcalRest;
    return abs === undefined ? v - p.kcalDelta[k] : v;
  };
  const { refuseIds: _r, prefereIds: _p, ...options } = d.options;
  for (const [k, v] of Object.entries(p.options)) if (v === true) (options as Record<string, unknown>)[k] = (d.base.options as unknown as Record<string, unknown>)[k];
  d.base = {
    kcalTraining: kcalChanged('training', d.kcalTraining),
    kcalRest: kcalChanged('rest', d.kcalRest),
    autoKcal: false,
    objective: p.objective ? d.base.objective : d.objective,
    phase: p.phase ? d.base.phase : d.phase,
    overrides,
    options,
    trainingTime: p.trainingTime ? d.base.trainingTime : d.trainingTime,
    sessionsPerWeek: p.sessionsPerWeek ? d.base.sessionsPerWeek : d.trainingDaysPerWeek,
  };
}

// ---------------------------------------------------------------- actions sur un repas

export const mealActions = {
  regenerate(day: DayPlan, mi: number, ctx: GenContext) {
    regenerateMeal(ctx, day, mi);
  },
  toggleLock(day: DayPlan, mi: number) {
    day.meals[mi].locked = !day.meals[mi].locked;
  },
  select(day: DayPlan, mi: number, vi: number) {
    selectVariant(day, mi, vi);
  },
  setQty(day: DayPlan, mi: number, ii: number, qty: number) {
    const it = day.meals[mi].variants[day.meals[mi].selected].items[ii];
    it.qty = Math.max(0, qty);
    it.manual = true;
    day.ok = isDayOk(day);
  },
  setFood(day: DayPlan, mi: number, ii: number, food: Food) {
    const it = day.meals[mi].variants[day.meals[mi].selected].items[ii];
    // on garde le poids dans l'assiette (ex. 200 g de riz cuit -> 200 g de pâtes cuites)
    const grams = servedGramsOf(it.food, it.qty);
    it.food = { ...food };
    it.qty = food.unitWeight ? Math.max(1, Math.round(grams / food.unitWeight)) : Math.max(stepOf(food), roundToStep(food, grams));
    it.manual = true;
    it.fixed = false;
    day.ok = isDayOk(day);
  },
  remove(day: DayPlan, mi: number, ii: number) {
    day.meals[mi].variants[day.meals[mi].selected].items.splice(ii, 1);
    day.ok = isDayOk(day);
  },
  add(day: DayPlan, mi: number, food: Food) {
    day.meals[mi].variants[day.meals[mi].selected].items.push({ food: { ...food }, qty: food.unitWeight ? 1 : 100, manual: true });
    day.ok = isDayOk(day);
  },
  /** Rééquilibrage : ajuste les lignes non modifiées à la main des repas non verrouillés. */
  rebalance(day: DayPlan) {
    rebalanceDay(day);
  },
  /** Libère les modifications manuelles d'un repas (le rééquilibrage pourra les ajuster). */
  unpin(day: DayPlan, mi: number) {
    for (const it of day.meals[mi].variants[day.meals[mi].selected].items) delete it.manual;
  },
};
