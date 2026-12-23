import Dexie, { type Table } from 'dexie';
import { DEFAULT_FOODS, LEGACY_NAMES } from '../engine/foods';
import { mergeSettings, type Settings } from '../engine/settings';
import type { Diet, Food, Student, WeightEntry } from '../engine/types';

/** Données stockées dans le navigateur (IndexedDB), uniquement sur cet ordinateur. */
export class BootyFlowDB extends Dexie {
  students!: Table<Student, number>;
  diets!: Table<Diet, number>;
  weights!: Table<WeightEntry, number>;
  foods!: Table<Food, string>;
  settings!: Table<{ key: string; value: unknown }, string>;

  constructor(name = 'booty-flow-dietes') {
    super(name);
    this.version(1).stores({
      students: '++id, firstName, createdAt',
      diets: '++id, studentId, createdAt',
      weights: '++id, studentId, date',
      foods: 'id, name, category',
      settings: 'key',
    });
    // v2 : féculents en poids cuit (coefficient cuit / cru ajouté aux aliments par défaut)
    this.version(2)
      .stores({})
      .upgrade((tx) =>
        tx
          .table('foods')
          .toCollection()
          .modify((f: Food) => Object.assign(f, upgradeFood(f))),
      );
    // v3 : méthode Booty Flow (rôles des aliments, chiffres ronds, farine de sarrasin, merlu, dorade)
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        const table = tx.table('foods');
        const all: Food[] = await table.toArray();
        if (all.length) await table.bulkPut(upgradeFoods(all));
      });
  }
}

const DEFAULTS_BY_ID = new Map(DEFAULT_FOODS.map((f) => [f.id, f]));

/** Ajoute le coefficient cuit / cru aux aliments par défaut d'une ancienne base (noms personnalisés conservés). */
export function upgradeFood(f: Food): Food {
  const def = DEFAULTS_BY_ID.get(f.id);
  if (!def || f.custom || !def.cooked || f.cooked !== undefined) return f;
  return { ...f, cooked: def.cooked, name: f.name === LEGACY_NAMES[f.id] ? def.name : f.name };
}

/** Aliments remplacés par la méthode : anciennes valeurs, pour ne pas écraser celles saisies par la coach. */
const OLD_WHEY = { name: 'Whey isolate', p: 88, c: 2, f: 1 };
const ADDED_IDS = ['farine_sarrasin', 'merlu', 'dorade'];

/** Passe une base déjà enregistrée à la méthode Booty Flow (valeurs nutritionnelles de la coach conservées). */
export function upgradeFoods(foods: Food[]): Food[] {
  const out = foods.map((raw) => {
    const f = upgradeFood(raw);
    const def = DEFAULTS_BY_ID.get(f.id);
    if (!def || f.custom) return f;
    const next: Food = { ...f, roles: [...def.roles], min: def.min, max: def.max };
    if (f.id === 'whey' && f.name === OLD_WHEY.name && f.p === OLD_WHEY.p && f.c === OLD_WHEY.c && f.f === OLD_WHEY.f) {
      Object.assign(next, { name: def.name, p: def.p, c: def.c, f: def.f });
    }
    return next;
  });
  const have = new Set(out.map((f) => f.id));
  for (const id of ADDED_IDS) if (!have.has(id)) out.push(DEFAULTS_BY_ID.get(id) as Food);
  return out;
}

export const db = new BootyFlowDB();

/** Au premier lancement : copie la base d'aliments par défaut. */
export async function ensureSeeded(d: BootyFlowDB = db): Promise<void> {
  const seeded = await d.settings.get('seeded');
  if (seeded) return;
  await d.transaction('rw', d.foods, d.settings, async () => {
    if ((await d.foods.count()) === 0) await d.foods.bulkPut(DEFAULT_FOODS);
    await d.settings.put({ key: 'seeded', value: true });
  });
}

export async function loadSettings(d: BootyFlowDB = db): Promise<Settings> {
  const row = await d.settings.get('settings');
  return mergeSettings((row?.value as Partial<Settings>) ?? null);
}

export async function saveSettings(s: Settings, d: BootyFlowDB = db): Promise<void> {
  await d.settings.put({ key: 'settings', value: s });
}

export async function resetFoods(d: BootyFlowDB = db): Promise<void> {
  await d.transaction('rw', d.foods, async () => {
    const customs = (await d.foods.toArray()).filter((f) => f.custom);
    await d.foods.clear();
    await d.foods.bulkPut([...DEFAULT_FOODS, ...customs]);
  });
}

/** Supprime une élève avec ses diètes et son suivi du poids. */
export async function deleteStudent(id: number, d: BootyFlowDB = db): Promise<void> {
  await d.transaction('rw', d.students, d.diets, d.weights, async () => {
    await d.diets.where('studentId').equals(id).delete();
    await d.weights.where('studentId').equals(id).delete();
    await d.students.delete(id);
  });
}

// ---------------------------------------------------------------- sauvegarde / import

export interface Backup {
  app: 'booty-flow-generateur-dietes';
  version: 1;
  exportedAt: string;
  students: Student[];
  diets: Diet[];
  weights: WeightEntry[];
  foods: Food[];
  settings: { key: string; value: unknown }[];
}

export async function exportBackup(d: BootyFlowDB = db): Promise<Backup> {
  return {
    app: 'booty-flow-generateur-dietes',
    version: 1,
    exportedAt: new Date().toISOString(),
    students: await d.students.toArray(),
    diets: await d.diets.toArray(),
    weights: await d.weights.toArray(),
    foods: await d.foods.toArray(),
    settings: await d.settings.toArray(),
  };
}

export function validateBackup(data: unknown): Backup {
  const b = data as Backup;
  if (!b || typeof b !== 'object' || b.app !== 'booty-flow-generateur-dietes') {
    throw new Error("Ce fichier n'est pas une sauvegarde du générateur de diètes Booty Flow.");
  }
  for (const k of ['students', 'diets', 'weights', 'foods', 'settings'] as const) {
    if (!Array.isArray(b[k])) throw new Error(`Sauvegarde incomplète (${k} manquant).`);
  }
  return b;
}

/** Sauvegarde faite après la mise à jour : les rôles modifiés par la coach sont gardés tels quels. */
function isMethodBackup(b: Backup): boolean {
  return b.foods.some((f) => f.id === 'farine_sarrasin' || f.roles.includes('gluc_farine'));
}

/** Remplace toutes les données par celles de la sauvegarde. */
export async function importBackup(data: unknown, d: BootyFlowDB = db): Promise<void> {
  const b = validateBackup(data);
  await d.transaction('rw', [d.students, d.diets, d.weights, d.foods, d.settings], async () => {
    await Promise.all([d.students.clear(), d.diets.clear(), d.weights.clear(), d.foods.clear(), d.settings.clear()]);
    await d.students.bulkPut(b.students);
    await d.diets.bulkPut(b.diets);
    await d.weights.bulkPut(b.weights);
    await d.foods.bulkPut(isMethodBackup(b) ? b.foods : upgradeFoods(b.foods));
    await d.settings.bulkPut(b.settings);
  });
}
