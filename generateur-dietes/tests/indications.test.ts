import { describe, expect, it } from 'vitest';
import { DEFAULT_FOODS } from '../src/engine/foods';
import { applyIndications, parseIndications } from '../src/engine/indications';
import { DEFAULT_SETTINGS } from '../src/engine/settings';
import { EMPTY_OPTIONS, type Student } from '../src/engine/types';
import { generateAll, makeCtx, newDiet, syncBase, targetsFor } from '../src/ui/dietOps';

const p = (t: string) => parseIndications(t, DEFAULT_FOODS);
const student: Student = {
  id: 1, firstName: 'Léa', age: 35, sex: 'F', height: 165, weight: 62, objective: 'recomposition', phase: 'maintenance', level: '', sessionsPerWeek: 4,
  trainingTime: '18:00', useAdjustedWeight: false, options: { ...EMPTY_OPTIONS }, notes: '', createdAt: '2026-12-23',
};

describe('lecture des indications', () => {
  it('aliments refusés, listes, « ni », aliments préférés', () => {
    const r = p("N'aime pas le saumon, le brocoli et les courgettes, préfère le riz");
    expect(r.refuseIds).toEqual(expect.arrayContaining(['saumon', 'brocoli', 'courgette']));
    expect(r.refuseIds).not.toContain('riz_basmati');
    expect(r.prefereIds).toContain('riz_basmati');
    expect(p("n'aime ni le thon ni les crevettes").refuseIds.sort()).toEqual(['crevettes', 'thon']);
    expect(p('remplace le riz par du quinoa')).toMatchObject({ refuseIds: ['riz_basmati', 'riz_complet'], prefereIds: ['quinoa'] });
  });

  it('noms proches : crème de riz ≠ riz, pomme ≠ pomme de terre, noix de cajou ≠ noix', () => {
    expect(p('pas de riz').refuseIds).not.toContain('creme_riz');
    expect(p('évite les pommes').refuseIds).toEqual(['pomme']);
    expect(p('elle aime les noix mais pas les noix de cajou').refuseIds).toEqual(['cajou']);
  });

  it('une nouvelle phrase ne prolonge pas la négation', () => {
    expect(p("N'aime pas le saumon. Riz le midi.").refuseIds).not.toContain('riz_basmati');
  });

  it('allergies et régimes', () => {
    expect(p('allergique aux fruits à coque, sans gluten').options).toMatchObject({ sansFruitsACoque: true, sansGluten: true });
    const lait = p('allergique au lait');
    expect(lait.refuseIds).toEqual(expect.arrayContaining(['whey', 'skyr', 'skyr_sl']));
    expect(lait.options.proteineVegetale).toBe(true);
    expect(p('allergie au sésame').dangers.length).toBe(1);
    expect(p('allergique aux crevettes, au céleri').dangers.length).toBe(1);
    expect(p('végétarienne mais mange du poisson').options.vegetarien).toBeUndefined();
  });

  it('calories et glucides par type de journée', () => {
    expect(p("1 900 kcal les jours d'entraînement et 1650 kcal les jours de repos")).toMatchObject({ kcalTraining: 1900, kcalRest: 1650 });
    expect(p('jours training 1900 kcal repos 1650 kcal')).toMatchObject({ kcalTraining: 1900, kcalRest: 1650 });
    expect(p('baisser de 200 kcal').kcalDelta).toEqual({ training: -200, rest: -200 });
    expect(p('baisser à 1800 kcal').kcalTraining).toBe(1800);
    expect(p("+50 g de glucides les jours d'entraînement").kcalDelta).toEqual({ training: 200, rest: 0 });
  });

  it('protéines : règle des 2 g/kg conservée', () => {
    expect(p('2,5 g/kg de protéines').notApplied.length).toBe(1);
  });

  it('ce qui n’est pas compris est signalé', () => {
    expect(p('a mal au genou').unknown).toEqual(['a mal au genou']);
  });
});

describe('application à une diète', () => {
  it('réappliquer le même texte ne cumule pas', () => {
    const { diet } = newDiet(student, '+200 kcal, dîner léger', DEFAULT_FOODS, DEFAULT_SETTINGS);
    const kt = diet.kcalTraining;
    applyIndications(diet, '+200 kcal, dîner léger', student, DEFAULT_FOODS, DEFAULT_SETTINGS);
    expect(diet.kcalTraining).toBe(kt);
    applyIndications(diet, '', student, DEFAULT_FOODS, DEFAULT_SETTINGS);
    expect(diet.kcalTraining).toBe(kt - 200);
  });

  it('une correction à la main est gardée à la prochaine application', () => {
    const { diet } = newDiet(student, '+200 kcal', DEFAULT_FOODS, DEFAULT_SETTINGS);
    diet.kcalTraining = 2300;
    syncBase(diet, DEFAULT_FOODS);
    applyIndications(diet, '+200 kcal', student, DEFAULT_FOODS, DEFAULT_SETTINGS);
    expect(diet.kcalTraining).toBe(2300);
  });

  it('génère un plan qui respecte tout : 2 g/kg, repos < training, aliments écartés', () => {
    const { diet } = newDiet(student, "n'aime pas le saumon, sans lactose, s'entraîne à 12h", DEFAULT_FOODS, DEFAULT_SETTINGS);
    const t = targetsFor(diet, student, DEFAULT_SETTINGS);
    expect(t.p).toBe(124);
    generateAll(diet, t, makeCtx(diet, DEFAULT_FOODS, DEFAULT_SETTINGS));
    expect(diet.days.every((d) => d.ok)).toBe(true);
    expect(diet.days[1].target.kcal).toBeLessThan(diet.days[0].target.kcal);
    expect(diet.days[0].meals.find((m) => m.slot === 'pre')!.time).toBe('11h00');
    for (const it of diet.days.flatMap((d) => d.meals.flatMap((m) => m.variants.flatMap((v) => v.items)))) {
      expect(it.food.id).not.toBe('saumon');
      expect(it.food.tags).not.toContain('lactose');
    }
  });
});
