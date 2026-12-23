import { kcalOf } from './nutrition';
import type { Settings } from './settings';
import type { DayTarget, DayType, MacroOverrides, Objective, Phase, Sex } from './types';

export const OBJECTIVE_LABELS: Record<Objective, string> = {
  perte_de_gras: 'Perte de gras',
  recomposition: 'Recomposition',
  prise_de_masse: 'Prise de masse',
};

export const PHASE_LABELS: Record<Phase, string> = {
  deficit: 'Déficit',
  maintenance: 'Maintenance',
  surplus: 'Surplus',
  refeed: 'Refeed (+ glucides)',
  diet_break: 'Diet break',
  keto: 'Cétogène + rebonds glucidiques',
};

export const DAY_LABELS: Record<DayType, string> = {
  training: 'Jour training',
  rest: 'Jour repos',
  refeed: 'Jour refeed',
  rebond: 'Jour rebond glucidique',
};

export function bmi(weightKg: number, heightCm: number): number {
  const h = heightCm / 100;
  return weightKg / (h * h);
}

/** Poids ajusté : poids à IMC 25 + facteur × l'excédent. */
export function adjustedWeight(weightKg: number, heightCm: number, factor: number): number {
  const h = heightCm / 100;
  const ideal = 25 * h * h;
  if (weightKg <= ideal) return weightKg;
  return ideal + factor * (weightKg - ideal);
}

/** Métabolisme de base Mifflin-St Jeor (kcal / jour). */
export function mifflinBmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'H' ? 5 : -161);
}

export function activityFactor(sessionsPerWeek: number, factors: Settings['activityFactors']): number {
  if (sessionsPerWeek <= 1) return factors[0];
  if (sessionsPerWeek <= 3) return factors[1];
  if (sessionsPerWeek <= 5) return factors[2];
  return factors[3];
}

export function estimatedMaintenance(
  p: { sex: Sex; weight: number; height: number; age: number; sessionsPerWeek: number },
  settings: Settings,
): number {
  return Math.round(mifflinBmr(p.sex, p.weight, p.height, p.age) * activityFactor(p.sessionsPerWeek, settings.activityFactors));
}

/** Écart minimum entre un jour training et un jour repos (kcal). */
export const MIN_DAY_GAP = 100;

/** Moyenne visée sur la semaine par rapport à la maintenance. */
const OBJECTIVE_FACTOR: Record<Objective, number> = { perte_de_gras: 0.85, recomposition: 0.95, prise_de_masse: 1.1 };

/**
 * Total calorique proposé quand la coach n'en donne pas : maintenance estimée × objectif,
 * réparti avec 200 kcal de plus les jours training, arrondi à 50 kcal.
 * Le jour repos ne descend jamais sous le métabolisme de base estimé.
 */
export function autoKcal(
  p: { sex: Sex; weight: number; height: number; age: number; sessionsPerWeek: number; objective: Objective; phase: Phase },
  settings: Settings,
): { training: number; rest: number } {
  const stable = p.phase === 'diet_break' || (p.phase === 'maintenance' && p.objective !== 'recomposition');
  const avg = estimatedMaintenance(p, settings) * (stable ? 1 : OBJECTIVE_FACTOR[p.objective]);
  const trainingDays = Math.min(7, Math.max(0, p.sessionsPerWeek));
  const r50 = (x: number) => Math.round(x / 50) * 50;
  const bmr = Math.ceil(mifflinBmr(p.sex, p.weight, p.height, p.age) / 50) * 50;
  const rest = Math.max(bmr, r50(avg - (200 * trainingDays) / 7));
  return { training: rest + 200, rest };
}

export interface TargetInput {
  weight: number;
  height: number;
  objective: Objective;
  phase: Phase;
  useAdjustedWeight: boolean;
  kcalTraining: number;
  kcalRest: number;
  overrides?: MacroOverrides;
}

export interface TargetResult {
  weightRef: number;
  adjusted: boolean;
  /** protéines et lipides de base (identiques tous les jours hors cétogène) */
  p: number;
  f: number;
  days: Partial<Record<DayType, DayTarget>>;
  dayTypes: DayType[];
  warnings: string[];
}

export function dayTypesForPhase(phase: Phase): DayType[] {
  if (phase === 'refeed') return ['training', 'rest', 'refeed'];
  if (phase === 'keto') return ['training', 'rest', 'rebond'];
  return ['training', 'rest'];
}

/**
 * Méthode Booty Flow :
 * 1. protéines = g/kg selon l'objectif (poids ajusté si coché)
 * 2. lipides = g/kg (jamais sous le minimum)
 * 3. glucides = le reste des calories (seul levier entre training et repos)
 */
export function computeTargets(input: TargetInput, settings: Settings): TargetResult {
  const warnings: string[] = [];
  const adjusted = input.useAdjustedWeight && bmi(input.weight, input.height) >= settings.adjustedWeightBmi;
  const weightRef = adjusted ? adjustedWeight(input.weight, input.height, settings.adjustedWeightFactor) : input.weight;
  if (input.useAdjustedWeight && !adjusted) {
    warnings.push(`Poids ajusté non appliqué : IMC inférieur à ${settings.adjustedWeightBmi}.`);
  }

  const o = input.overrides ?? {};
  const p = Math.round(o.p ?? settings.proteinGkg[input.objective] * weightRef);
  const fatMin = Math.round(settings.fatMinGkg * weightRef);
  let f = Math.round(o.f ?? settings.fatGkg * weightRef);
  if (f < fatMin) {
    warnings.push(`Lipides relevés au minimum de ${settings.fatMinGkg} g/kg (${fatMin} g).`);
    f = fatMin;
  }

  // règle de la méthode : un jour training est toujours plus élevé qu'un jour repos
  let kcalRest = input.kcalRest;
  if (kcalRest > input.kcalTraining - MIN_DAY_GAP) {
    kcalRest = input.kcalTraining - MIN_DAY_GAP;
    warnings.push(`Jour repos ramené à ${kcalRest} kcal : il doit rester sous le jour training.`);
  }

  const dayTypes = dayTypesForPhase(input.phase);
  const days: Partial<Record<DayType, DayTarget>> = {};

  for (const dt of dayTypes) {
    const keto = input.phase === 'keto' && dt !== 'rebond';
    let kcalInput = dt === 'rest' ? kcalRest : input.kcalTraining;
    if (dt === 'refeed') kcalInput = Math.round(input.kcalTraining * (1 + settings.refeedCarbPct / 100));

    let dp = p;
    let df = f;
    let dc: number;
    const cOverride = o.c?.[dt];
    if (keto) {
      dc = Math.round(cOverride ?? settings.ketoCarbs);
      df = Math.round((kcalInput - 4 * dp - 4 * dc) / 9);
    } else if (cOverride !== undefined) {
      dc = Math.round(cOverride);
      kcalInput = Math.round(kcalOf(dp, dc, df));
    } else {
      dc = Math.round((kcalInput - 4 * dp - 9 * df) / 4);
    }
    if (dc < 0 || df < 0) {
      warnings.push(`${DAY_LABELS[dt]} : le total calorique est trop bas pour les protéines et lipides fixés.`);
      dc = Math.max(0, dc);
      df = Math.max(0, df);
    }
    days[dt] = { p: dp, c: dc, f: df, kcal: kcalOf(dp, dc, df), kcalInput, keto };
  }

  if (days.training && days.rest && days.rest.kcalInput >= days.training.kcalInput) {
    warnings.push('Avec ces glucides, le jour repos est aussi élevé que le jour training : baisse les glucides du repos.');
  }

  return { weightRef, adjusted, p, f, days, dayTypes, warnings };
}
