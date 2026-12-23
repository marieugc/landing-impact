import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BootyFlowDB, deleteStudent, ensureSeeded, exportBackup, importBackup, loadSettings } from '../src/db/db';
import { DEFAULT_FOODS } from '../src/engine/foods';
import { EMPTY_OPTIONS, type Student } from '../src/engine/types';

const student: Student = {
  firstName: 'Léa',
  age: 29,
  sex: 'F',
  height: 165,
  weight: 62,
  objective: 'perte_de_gras',
  phase: 'deficit',
  level: 'Intermédiaire',
  sessionsPerWeek: 4,
  trainingTime: '18:00',
  useAdjustedWeight: false,
  options: { ...EMPTY_OPTIONS },
  notes: '',
  createdAt: '2026-10-18',
};

describe('stockage local', () => {
  it('copie la base d’aliments au premier lancement', async () => {
    const d = new BootyFlowDB('t1');
    await ensureSeeded(d);
    expect(await d.foods.count()).toBe(DEFAULT_FOODS.length);
    expect((await loadSettings(d)).fatGkg).toBe(0.9);
  });

  it('sauvegarde puis import JSON : rien n’est perdu', async () => {
    const a = new BootyFlowDB('t2');
    await ensureSeeded(a);
    const id = await a.students.add(student);
    await a.weights.add({ studentId: id, date: '2026-10-01', weight: 63 });
    const backup = JSON.parse(JSON.stringify(await exportBackup(a)));

    const b = new BootyFlowDB('t3');
    await importBackup(backup, b);
    expect((await b.students.toArray())[0].firstName).toBe('Léa');
    expect(await b.weights.count()).toBe(1);
    expect(await b.foods.count()).toBe(DEFAULT_FOODS.length);
  });

  it('refuse un fichier qui n’est pas une sauvegarde', async () => {
    await expect(importBackup({ foo: 1 }, new BootyFlowDB('t4'))).rejects.toThrow();
  });

  it('supprimer une élève supprime ses diètes et son suivi', async () => {
    const d = new BootyFlowDB('t5');
    const id = await d.students.add(student);
    await d.weights.add({ studentId: id, date: '2026-10-01', weight: 63 });
    await deleteStudent(id, d);
    expect(await d.weights.count()).toBe(0);
    expect(await d.students.count()).toBe(0);
  });
});

describe('mise à jour d’une ancienne base', () => {
  it('ajoute le coefficient cuit / cru et renomme les aliments non modifiés', async () => {
    const { upgradeFood } = await import('../src/db/db');
    const old = { ...DEFAULT_FOODS.find((f) => f.id === 'riz_basmati')!, name: 'Riz basmati (cru)', cooked: undefined };
    delete old.cooked;
    const up = upgradeFood(old);
    expect(up.cooked).toBe(2.6);
    expect(up.name).toBe('Riz basmati');
    const renamed = upgradeFood({ ...old, name: 'Mon riz' });
    expect(renamed.name).toBe('Mon riz');
  });
});

describe('passage à la méthode Booty Flow', () => {
  it('met à jour les rôles, ajoute les nouveaux aliments et garde les valeurs de la coach', async () => {
    const { upgradeFoods } = await import('../src/db/db');
    const old = DEFAULT_FOODS.filter((f) => !['farine_sarrasin', 'merlu', 'dorade'].includes(f.id)).map((f) => ({ ...f }));
    Object.assign(old.find((f) => f.id === 'whey')!, { name: 'Whey isolate', p: 88, c: 2, f: 1 });
    Object.assign(old.find((f) => f.id === 'pates')!, { roles: ['fec_repas'], p: 14 });
    const mine = { ...old[0], id: 'perso_x', custom: true, roles: ['prot_repas' as const] };
    const up = upgradeFoods([...old, mine]);
    const get = (id: string) => up.find((f) => f.id === id)!;
    expect(up.length).toBe(DEFAULT_FOODS.length + 1);
    expect(get('whey').name).toBe('Whey hydrolysée');
    expect(get('pates').roles).toEqual(['fec_autre']);
    expect(get('pates').p).toBe(14);
    expect(get('perso_x')).toEqual(mine);
  });

  it('réglages déjà enregistrés : 2 g/kg et 4 repas les jours de repos', async () => {
    const { mergeSettings } = await import('../src/engine/settings');
    const s = mergeSettings({ proteinGkg: { perte_de_gras: 2, recomposition: 1.8, prise_de_masse: 1.8 }, coachName: 'Marie' });
    expect(s.proteinGkg.recomposition).toBe(2);
    expect(s.restSplit.collation_libre).toBeUndefined();
    expect(s.coachName).toBe('Marie');
    expect(mergeSettings({ ...s, proteinGkg: { perte_de_gras: 2.2, recomposition: 2.2, prise_de_masse: 2.2 } }).proteinGkg.recomposition).toBe(2.2);
  });
});

describe('migration Dexie v1 -> v2', () => {
  it('une base créée avant la mise à jour reçoit les coefficients au prochain lancement', async () => {
    const { default: Dexie } = await import('dexie');
    const v1 = new Dexie('tmig');
    v1.version(1).stores({ students: '++id, firstName, createdAt', diets: '++id, studentId, createdAt', weights: '++id, studentId, date', foods: 'id, name, category', settings: 'key' });
    const rice = { ...DEFAULT_FOODS.find((f) => f.id === 'riz_basmati')!, name: 'Riz basmati (cru)' };
    delete rice.cooked;
    await v1.table('foods').put(rice);
    v1.close();
    const v2 = new BootyFlowDB('tmig');
    const got = await v2.foods.get('riz_basmati');
    expect(got?.cooked).toBe(2.6);
    expect(got?.name).toBe('Riz basmati');
    expect(await v2.foods.get('farine_sarrasin')).toBeTruthy();
  });
});
