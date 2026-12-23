import { normalize } from './filters';
import { autoKcal } from './targets';
import type { Settings } from './settings';
import { EMPTY_OPTIONS, type Diet, type DietBase, type DietOptions, type Food, type FoodRole, type FoodTag, type Objective, type Phase, type SlotKind, type Student } from './types';

/**
 * Lecture des indications libres de la coach (« n'aime pas le saumon, 1900 kcal, dîner léger… »).
 * Tout est fait par des règles, sans intelligence artificielle ni envoi sur Internet :
 * ce qui est compris est affiché, ce qui ne l'est pas aussi (jamais ignoré en silence).
 */

export interface ParsedIndications {
  options: Partial<DietOptions>;
  refuseIds: string[];
  prefereIds: string[];
  kcalTraining?: number;
  kcalRest?: number;
  kcalDelta: { training: number; rest: number };
  carbs: { training?: number; rest?: number };
  fat?: number;
  fatPerKg?: number;
  fatDelta: number;
  objective?: Objective;
  phase?: Phase;
  trainingTime?: string;
  sessionsPerWeek?: number;
  mealFactors: Partial<Record<SlotKind, number>>;
  breakfastFruit: boolean;
  /** ce que le générateur applique */
  understood: string[];
  /** compris, mais contraire à la méthode : non appliqué */
  notApplied: string[];
  /** morceaux de texte non compris */
  unknown: string[];
  /** allergie citée mais aliment non reconnu : à vérifier absolument */
  dangers: string[];
}

interface Alias {
  words: string;
  label: string;
  match: (f: Food) => boolean;
}
const ids = (...list: string[]) => (f: Food) => list.includes(f.id);
const named = (re: RegExp) => (f: Food) => re.test(normalize(f.name));
const tagged = (t: FoodTag) => (f: Food) => f.tags.includes(t);

/** Du plus précis au plus général : le texte reconnu est retiré avant de chercher la suite. */
const ALIASES: Alias[] = [
  { words: "blancs? d'?\\s?oeufs?", label: "blanc d'œuf", match: ids('blanc_oeuf') },
  { words: 'oeufs? entiers?', label: 'œuf entier', match: ids('oeuf') },
  { words: 'poissons? blancs?', label: 'poissons blancs', match: ids('cabillaud', 'colin', 'merlu', 'dorade') },
  { words: 'poissons? gras', label: 'poissons gras', match: ids('saumon', 'truite', 'maquereau', 'sardine') },
  { words: 'cremes? de riz', label: 'crème de riz', match: named(/creme de riz/) },
  { words: 'galettes? de riz', label: 'galettes de riz', match: named(/galettes de riz/) },
  { words: 'patates? douces?', label: 'patate douce', match: named(/patate douce/) },
  { words: 'pommes? de terre|patates?', label: 'pomme de terre', match: named(/pomme de terre/) },
  { words: 'pois chiches?', label: 'pois chiches', match: ids('pois_chiches') },
  { words: 'haricots? rouges?', label: 'haricots rouges', match: ids('haricots_rouges') },
  { words: 'haricots? verts?', label: 'haricots verts', match: ids('haricots_verts') },
  { words: 'fromages? blancs?', label: 'fromage blanc', match: ids('fromage_blanc') },
  { words: 'cottage(?: cheese)?', label: 'cottage cheese', match: ids('cottage') },
  { words: 'yaourts?', label: 'yaourt', match: named(/yaourt/) },
  { words: 'skyr', label: 'skyr', match: named(/skyr/) },
  { words: 'beurres? de cacahuetes?', label: 'beurre de cacahuète', match: ids('beurre_cacahuete') },
  { words: "purees? d'?\\s?amandes?", label: "purée d'amande", match: ids('puree_amande') },
  { words: 'noix de cajou|cajou', label: 'noix de cajou', match: ids('cajou') },
  { words: 'amandes?', label: 'amandes', match: ids('amandes', 'puree_amande', 'lait_amande') },
  { words: 'noisettes?', label: 'noisettes', match: ids('noisettes') },
  { words: 'chocolat', label: 'chocolat noir', match: ids('chocolat_noir') },
  { words: 'farines? de sarrasin|sarrasin', label: 'farine de sarrasin', match: named(/sarrasin/) },
  { words: "flocons(?: d'?\\s?avoine)?|avoine|porridge", label: 'avoine', match: named(/avoine/) },
  { words: 'riz complet', label: 'riz complet', match: ids('riz_complet') },
  { words: 'riz basmati', label: 'riz basmati', match: ids('riz_basmati') },
  { words: 'riz(?: blanc)?', label: 'riz', match: ids('riz_basmati', 'riz_complet') },
  { words: 'quinoa', label: 'quinoa', match: named(/quinoa/) },
  { words: 'pates', label: 'pâtes', match: named(/^pates/) },
  { words: 'semoule|couscous', label: 'semoule', match: ids('semoule') },
  { words: 'boulgour', label: 'boulgour', match: ids('boulgour') },
  { words: 'lentilles?', label: 'lentilles', match: named(/lentilles/) },
  { words: 'legumineuses?', label: 'légumineuses', match: (f) => f.category === 'legumineuse' },
  { words: 'pains?', label: 'pain', match: named(/^pain/) },
  { words: 'poulets?', label: 'poulet', match: named(/poulet/) },
  { words: 'dindes?', label: 'dinde', match: named(/dinde/) },
  { words: 'viandes? rouges?', label: 'viande rouge', match: ids('boeuf5', 'rumsteck', 'veau', 'canard') },
  { words: 'boeufs?|steaks?|rumsteck', label: 'bœuf', match: ids('boeuf5', 'rumsteck') },
  { words: 'veau', label: 'veau', match: ids('veau') },
  { words: 'canard', label: 'canard', match: ids('canard') },
  { words: 'jambon', label: 'jambon', match: named(/jambon/) },
  { words: 'saumon fume', label: 'saumon fumé', match: ids('saumon_fume') },
  { words: 'saumons?', label: 'saumon', match: named(/saumon/) },
  { words: 'cabillauds?', label: 'cabillaud', match: ids('cabillaud') },
  { words: 'colin|lieu(?: noir)?', label: 'colin / lieu', match: ids('colin') },
  { words: 'merlu', label: 'merlu', match: ids('merlu') },
  { words: 'dorade', label: 'dorade', match: ids('dorade') },
  { words: 'truite', label: 'truite', match: ids('truite') },
  { words: 'maquereaux?', label: 'maquereau', match: ids('maquereau') },
  { words: 'sardines?', label: 'sardines', match: ids('sardine') },
  { words: 'thon', label: 'thon', match: ids('thon') },
  { words: 'crevettes?', label: 'crevettes', match: ids('crevettes') },
  { words: 'tofu', label: 'tofu', match: ids('tofu') },
  { words: 'avocats?', label: 'avocat', match: ids('avocat') },
  { words: "huiles? d'?\\s?olive", label: "huile d'olive", match: ids('huile_olive') },
  { words: 'fruits rouges', label: 'fruits rouges', match: ids('fruits_rouges', 'fraises', 'myrtilles') },
  { words: 'whey', label: 'whey', match: (f) => f.roles.includes('post_proteine') && f.tags.includes('animal') },
  { words: 'compotes?', label: 'compote', match: named(/compote/) },
  { words: 'champignons?', label: 'champignons', match: ids('champignons') },
  { words: 'choux?[- ]fleurs?', label: 'chou-fleur', match: ids('chou_fleur') },
  { words: 'brocolis?', label: 'brocoli', match: ids('brocoli') },
  { words: 'pommes?', label: 'pomme', match: ids('pomme') },
  { words: 'oranges?', label: 'orange', match: ids('orange') },
];

/** Aliments simples dont le nom suffit (légumes, fruits…) et aliments ajoutés par la coach. */
function autoAliases(foods: Food[]): Alias[] {
  return foods
    .filter((f) => f.custom || (f.id !== 'noix' && ['legume', 'fruit', 'laitage', 'oleagineux', 'huile'].includes(f.category)))
    .map((f) => {
      const name = normalize(f.name).replace(/\(.*?\)/g, '').trim();
      const single = !f.custom && !/\s/.test(name) ? name.replace(/s$/, '') : name;
      return { words: single.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[sx]?', label: f.name.toLowerCase(), match: ids(f.id) };
    })
    .filter((a) => a.words.length > 4)
    .sort((a, b) => b.words.length - a.words.length);
}

/** Familles d'aliments liées aux options de la fiche élève. */
const FAMILIES: { words: string; option?: keyof DietOptions; tag?: FoodTag; plantProtein?: boolean; label: string }[] = [
  { words: 'lactose', option: 'sansLactose', label: 'Sans lactose' },
  { words: 'ble', option: 'sansGluten', label: 'Sans blé ni gluten' },
  { words: 'gluten', option: 'sansGluten', label: 'Sans gluten' },
  { words: '(?:proteines? de lait|produits? laitiers?|laitages?|lait|caseine)(?: de vache)?', tag: 'laitier', plantProtein: true, label: 'Sans produits laitiers (whey remplacée par une protéine végétale)' },
  { words: 'fruits? a coques?|noix', option: 'sansFruitsACoque', label: 'Sans fruits à coque ni arachide' },
  { words: 'arachides?|cacahuetes?', tag: 'arachide', label: 'Sans arachide' },
  { words: 'fruits? de mer|crustaces?', tag: 'fruits_de_mer', label: 'Sans fruits de mer' },
  { words: 'soja', tag: 'soja', label: 'Sans soja' },
  { words: 'porc', option: 'sansPorc', label: 'Sans porc' },
  { words: 'poissons?', option: 'sansPoisson', label: 'Sans poisson ni fruits de mer' },
  { words: 'oeufs?', option: 'sansOeufs', label: 'Sans œufs' },
  { words: 'viandes?', tag: 'viande', label: 'Sans viande' },
];

const NEG =
  /\b(sans|ni|pas (?:de|les?|la)\b|pas [dl]'|aimes? (?:pas|plus|guere)|detest\w*|evit\w*|enlev\w*|retir\w*|supprim\w*|exclu\w*|bann\w*|mang\w* (?:pas|plus|jamais)|veut (?:pas|plus)|support\w* (?:pas|plus|mal)|diger\w* (?:pas|plus|mal)|toler\w* (?:pas|plus|mal)|allergi\w*|intoleran\w*|refus\w*|horreur|jamais d[e']|zero|aucune?|stop)\b/;
const POS = /\b(prefer\w*|aim\w*|ador\w*|privilegi\w*|favoris\w*|avec|ajout\w*|mett\w*|mets|inclu\w*|veut|voudrait|raffole|mange\w*)\b/;
const ONLY = /\b(uniquement|seulement|exclusivement|que d(?:u|e|es)\b|que des)\b/;
const ALLERGY = /\b(allergi\w*|intoleran\w*|coeliaque)\b/;
const REST = /\b(repos|off)\b/;
const TRAIN = /\b(entrainements?|training|seances?)\b/;

/** Rôles réellement utilisés par la méthode. */
const METHOD_ROLES: FoodRole[] = ['prot_repas', 'fec_repas', 'legume', 'mg_repas', 'prot_collation', 'gluc_collation', 'mg_collation', 'pre_creme_riz', 'pre_banane', 'post_compote', 'post_proteine', 'oeuf_pdj', 'blanc_oeuf', 'gluc_farine', 'poisson_soir', 'fruit_pdj'];
const ONLY_ROLES: FoodRole[] = ['fec_repas', 'gluc_farine', 'poisson_soir', 'legume', 'prot_collation', 'prot_repas'];

const SLOT_WORDS: { re: RegExp; slots: SlotKind[]; label: string }[] = [
  { re: /petits?[- ]dej\w*|\ble matin\b|\bau reveil\b/, slots: ['petit_dej'], label: 'Petit-déjeuner' },
  { re: /\bmidis?\b|\bdejeuners?\b/, slots: ['midi'], label: 'Repas du midi' },
  { re: /\bcollations?\b|\bgouters?\b|\bl'apres[- ]midi\b/, slots: ['collation'], label: 'Collation' },
  { re: /\bsoirs?\b|\bdiners?\b/, slots: ['soir'], label: 'Repas du soir' },
];

const NEW_SENTENCE = '§§';

function splitClauses(text: string): string[] {
  return normalize(text)
    .replace(/[’`]/g, "'")
    .replace(/(\d)\s(\d{3})\b/g, '$1$2') // « 1 900 kcal »
    .replace(/sans (?:entrainement|training|sport|seance)/g, 'repos')
    .replace(/\b(?:et|mais|par contre|puis)\s+(?=(?:elle\s+|il\s+|je\s+)?(?:n'|ne |prefer|aim|ador|sans\b|pas d|allergi|intoler|detest|evit|privil|avec\b|plus d|moins d))/g, '|')
    .replace(/\s(?=sans\b)/g, '|')
    .replace(/\bmais\b|\bpar contre\b/g, '|')
    .replace(/\bremplac\w* (.+?) par ([^.,;\n]+)/g, '|sans $1|prefere $2|')
    .replace(/(?<!\d)\.|\.(?!\d)|[;!?\n•]/g, `|${NEW_SENTENCE}|`)
    .replace(/(?<!\d),|,(?!\d)/g, '|')
    .replace(/\|\s*[-–]\s+/g, '|')
    .split('|')
    .map((s) => s.replace(/^\s*[-–]\s+(?!\d)/, '').trim())
    .filter((s) => s.length > 1);
}

const EMPTY = (): ParsedIndications => ({
  options: {},
  refuseIds: [],
  prefereIds: [],
  kcalDelta: { training: 0, rest: 0 },
  carbs: {},
  fatDelta: 0,
  mealFactors: {},
  breakfastFruit: false,
  understood: [],
  notApplied: [],
  unknown: [],
  dangers: [],
});

type Which = 'training' | 'rest' | 'both';
const whichDay = (s: string): Which => (REST.test(s) ? (TRAIN.test(s) ? 'both' : 'rest') : TRAIN.test(s) ? 'training' : 'both');
const dayText: Record<Which, string> = { training: ' (jour training)', rest: ' (jour repos)', both: '' };
const sgn = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n);

/** Nombres suivis d'une unité, avec leur signe et le jour concerné. */
function amounts(c: string, unit: string): { value: number; signed: boolean; which: Which }[] {
  const re = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${unit}`, 'g');
  const found = [...c.matchAll(re)];
  const firstDay = c.search(new RegExp(`${REST.source}|${TRAIN.source}`));
  return found.map((m, i) => {
    const start = m.index as number;
    const end = start + m[0].length;
    const prevEnd = i ? (found[i - 1].index as number) + found[i - 1][0].length : 0;
    const nextStart = i + 1 < found.length ? (found[i + 1].index as number) : c.length;
    const before = c.slice(prevEnd, start);
    const after = c.slice(end, nextStart);
    // « training 1900 kcal repos 1650 kcal » ou « 1900 kcal training et 1650 kcal repos »
    const zone = found.length === 1 ? c : firstDay >= 0 && firstDay < (found[0].index as number) ? before : after;
    let sign = 0;
    const absolute = /\b(a|vers|environ)\s*$/.test(before);
    if (/\+\s*$/.test(before) || (/^\s*(de|en) plus/.test(after))) sign = 1;
    else if (/[-−–]\s*$/.test(before) || /^\s*(de|en|d') ?moins/.test(after)) sign = -1;
    else if (!absolute && /\b(baiss|diminu|redui|retir|enlev|moins|descend)\w*/.test(before)) sign = -1;
    else if (!absolute && /\b(augment|mont|ajout|plus|rajout)\w*/.test(before)) sign = 1;
    const v = Number(m[1].replace(',', '.'));
    return { value: sign ? sign * v : v, signed: sign !== 0, which: whichDay(zone) };
  });
}

export function parseIndications(text: string, foods: Food[]): ParsedIndications {
  const r = EMPTY();
  const aliases = [...ALIASES, ...autoAliases(foods)];
  const refuse = new Set<string>();
  const prefer = new Set<string>();
  let last: 'neg' | 'pos' | null = null;
  let lastAllergy = false;
  const ok = (s: string) => {
    if (!r.understood.includes(s)) r.understood.push(s);
  };
  const no = (s: string) => {
    if (!r.notApplied.includes(s)) r.notApplied.push(s);
  };

  for (const clause of splitClauses(text)) {
    // nouvelle phrase : « n'aime pas » ne se prolonge pas
    if (clause === NEW_SENTENCE) {
      last = null;
      lastAllergy = false;
      continue;
    }
    let c = clause;
    let done = false;

    if (/\b(?:aucune?|pas d[e']|sans)\s*(?:allergies?|restrictions?|intolerances?|contraintes?)\b/.test(c)) {
      ok('Aucune restriction alimentaire');
      last = null;
      continue;
    }

    // ---- protéines : règle fixe
    if (/\bproteines?\b/.test(c) && !/proteines? (?:de lait|vegetales?)/.test(c)) {
      const g = /(\d+(?:[.,]\d+)?)\s*g\s*(?:\/|par|de proteines? par)\s*(?:kg|kilo)/.exec(c);
      if (g && Number(g[1].replace(',', '.')) === 2) ok('Protéines : 2 g/kg');
      else no('Protéines : elles restent à 2 g/kg (règle de la méthode). Pour une exception, modifie la case « Protéines » sous la diète.');
      if (!/kcal|glucide|lipide/.test(c)) continue;
      done = true;
    }
    if (/proteines? vegetales?/.test(c)) {
      r.options.proteineVegetale = true;
      ok('Protéine végétale à la place de la whey');
      c = c.replace(/proteines? vegetales?/g, ' ');
      done = true;
    }

    // ---- calories
    const pair = /(\d{4})\s*(?:\/|et)\s*(\d{4})\s*k?cal/.exec(c);
    if (pair) {
      const [a, b] = [Number(pair[1]), Number(pair[2])];
      r.kcalTraining = Math.max(a, b);
      r.kcalRest = Math.min(a, b);
      ok(`${r.kcalTraining} kcal jour training, ${r.kcalRest} kcal jour repos`);
      continue;
    }
    for (const a of amounts(c, 'k?cal\\w*')) {
      done = true;
      if (a.signed) {
        if (a.which !== 'rest') r.kcalDelta.training += a.value;
        if (a.which !== 'training') r.kcalDelta.rest += a.value;
        ok(`${sgn(a.value)} kcal${dayText[a.which]}`);
      } else if (a.value < 1000 || a.value > 6000) {
        no(`« ${clause} » : total calorique hors limites (1000 à 6000 kcal).`);
      } else if (a.which === 'both') {
        r.kcalTraining = a.value;
        r.kcalRest = a.value - 200;
        ok(`${a.value} kcal jour training, ${a.value - 200} kcal jour repos`);
      } else {
        if (a.which === 'training') r.kcalTraining = a.value;
        else r.kcalRest = a.value;
        ok(`${a.value} kcal${dayText[a.which]}`);
      }
    }

    // ---- glucides et lipides
    if (/glucides?|low[- ]carb/.test(c)) {
      done = true;
      const w = whichDay(c);
      const list = amounts(c, 'g(?:rammes?)?\\b');
      const mealOnly = SLOT_WORDS.find((s) => s.re.test(c));
      const push = (g: number, day: Which) => {
        if (day !== 'rest') r.kcalDelta.training += 4 * g;
        if (day !== 'training') r.kcalDelta.rest += 4 * g;
        ok(`${sgn(g)} g de glucides${dayText[day]}, soit ${sgn(4 * g)} kcal`);
      };
      if (list.length) {
        for (const a of list) {
          if (a.signed) push(a.value, a.which);
          else {
            if (a.which !== 'rest') r.carbs.training = a.value;
            if (a.which !== 'training') r.carbs.rest = a.which === 'both' ? Math.max(0, a.value - 50) : a.value;
            ok(a.which === 'both' ? `${a.value} g de glucides jour training, ${Math.max(0, a.value - 50)} g jour repos` : `${a.value} g de glucides${dayText[a.which]}`);
          }
        }
      } else if (mealOnly) {
        const less = /\b(moins|pauvre|peu|baiss\w*|redui\w*)\b/.test(c);
        for (const s of mealOnly.slots) r.mealFactors[s] = less ? 0.7 : 1.35;
        ok(`${mealOnly.label} plus ${less ? 'léger' : 'copieux'} (réparti sur les autres repas)`);
        continue;
      } else if (/\b(moins|baiss\w*|diminu\w*|redui\w*|low|pauvre|peu|limit\w*)\b/.test(c)) push(-30, w);
      else if (/\b(plus|augment\w*|mont\w*|riche|beaucoup)\b/.test(c)) push(30, w);
      else r.unknown.push(clause);
    } else if (/lipides?|matieres? grasses?/.test(c)) {
      done = true;
      const perKg = /(\d+(?:[.,]\d+)?)\s*g\s*(?:\/|par|de lipides? par)\s*(?:kg|kilo)/.exec(c);
      const [a] = amounts(c, 'g(?:rammes?)?\\b');
      if (perKg) {
        r.fatPerKg = Number(perKg[1].replace(',', '.'));
        ok(`Lipides : ${perKg[1]} g/kg`);
      } else if (a && !a.signed) {
        r.fat = a.value;
        ok(`${a.value} g de lipides`);
      } else if (a || /\b(plus|moins|baiss\w*|augment\w*|pauvre|riche)\b/.test(c)) {
        const d = a ? a.value : /\b(moins|baiss\w*|pauvre)\b/.test(c) ? -10 : 10;
        r.fatDelta += d;
        ok(`${sgn(d)} g de lipides`);
      } else r.unknown.push(clause);
    } else if (!done && /\bcalor\w*|\bmange(?:r)? (?:plus|moins)$/.test(c) && /\b(plus|moins|baiss\w*|augment\w*)\b/.test(c)) {
      done = true;
      const d = /\b(moins|baiss\w*)\b/.test(c) ? -150 : 150;
      const w = whichDay(c);
      if (w !== 'rest') r.kcalDelta.training += d;
      if (w !== 'training') r.kcalDelta.rest += d;
      ok(`${sgn(d)} kcal${dayText[w]}`);
    }

    // ---- objectif et phase
    if (/\b(perte de (?:gras|poids|graisses?)|seche|secher|maigrir|perdre|deficit)\b/.test(c)) {
      r.objective = 'perte_de_gras';
      r.phase = r.phase ?? 'deficit';
      ok('Objectif : perte de gras');
      done = true;
    } else if (/\b(prise de (?:masse|muscles?|poids)|prendre (?:du |de la )?(?:muscles?|masse|poids|volume)|surplus)\b/.test(c)) {
      r.objective = 'prise_de_masse';
      r.phase = r.phase ?? 'surplus';
      ok('Objectif : prise de masse');
      done = true;
    } else if (/\brecompo\w*/.test(c)) {
      r.objective = 'recomposition';
      r.phase = r.phase ?? 'maintenance';
      ok('Objectif : recomposition');
      done = true;
    }
    if (/\b(maintenance|maintien)\b/.test(c)) {
      r.phase = 'maintenance';
      ok('Phase : maintenance');
      done = true;
    } else if (/\brefeed\b/.test(c)) {
      r.phase = 'refeed';
      ok('Phase : refeed');
      done = true;
    } else if (/\bcetogenes?\b|\bketo\b/.test(c)) {
      r.phase = 'keto';
      ok('Phase : cétogène');
      done = true;
    }

    // ---- entraînement : heure et nombre de séances
    if (/\bentrain\w*|\btraining\b|\bseances?\b|\bsalle\b|\bfois par semaine\b/.test(c) && !/kcal|glucide|lipide/.test(c)) {
      const n = /\b([1-7])\s*(?:x|fois|seances?|entrainements?|trainings?|jours?)\b/.exec(c);
      if (n) {
        r.sessionsPerWeek = Number(n[1]);
        ok(`${n[1]} séance(s) par semaine`);
        done = true;
      }
      const h = /\b(\d{1,2})\s*(?:h|:|heures?)\s*(\d{2})?\b/.exec(c);
      const time = h && Number(h[1]) < 24 ? `${h[1].padStart(2, '0')}:${h[2] ?? '00'}` : /a jeun/.test(c) ? '07:00' : /\bmatin\b/.test(c) ? '09:00' : /apres[- ]midi/.test(c) ? '15:00' : /\bmidi\b/.test(c) ? '12:00' : /\bsoir\b|fin de journee/.test(c) ? '18:30' : null;
      if (time) {
        r.trainingTime = time;
        ok(`Entraînement à ${time.replace(':', 'h')}`);
        c = c.replace(/\b(le )?(matin|midi|soir)\b|apres[- ]midi/g, ' ');
        done = true;
      }
    }

    // ---- régimes
    if (/\bpescet\w*|\bpesco/.test(c)) {
      foods.filter(tagged('viande')).forEach((x) => refuse.add(x.id));
      ok('Sans viande, poisson autorisé');
      continue;
    }
    for (const [re, key, label] of [
      [/\bvegan\w*|\bvegetalien\w*/, 'vegan', 'Vegan'],
      [/\bvegetarien\w*/, 'vegetarien', 'Végétarienne'],
      [/\bhalal\b/, 'sansPorc', 'Sans porc'],
      [/\banti[- ]?inflammatoires?\b/, 'antiInflammatoire', 'Anti-inflammatoire'],
      [/\bcoeliaque\b/, 'sansGluten', 'Sans gluten'],
    ] as [RegExp, keyof DietOptions, string][]) {
      if (re.test(c)) {
        (r.options as Record<string, unknown>)[key] = true;
        ok(label);
        c = c.replace(re, ' ');
        done = true;
      }
    }

    // ---- fruit au petit-déjeuner
    const breakfast = SLOT_WORDS[0].re;
    if (/\bfruits?\b(?! (?:a coque|de mer))/.test(c) && breakfast.test(c) && !NEG.test(c)) {
      r.breakfastFruit = true;
      ok('Fruit au petit-déjeuner');
      continue;
    }

    // ---- repas plus ou moins copieux
    const slot = SLOT_WORDS.find((s) => s.re.test(c));
    if (slot) {
      const rest = c.replace(slot.re, ' ');
      const small = /\b(pas trop|leger|legere|legers|petite?|moins|pas (?:tres |trop )?faim|peu|reduit|n'a pas faim)\b/.test(rest);
      const big = /\b(copieux|copieuse|gros|grosse|consequent|faim|costaud|plus)\b/.test(rest);
      if (small || big) {
        for (const s of slot.slots) r.mealFactors[s] = small ? 0.7 : 1.35;
        ok(`${slot.label} plus ${small ? 'léger' : 'copieux'}`);
        continue;
      }
    }

    // ---- aliments aimés / refusés
    const allergy = ALLERGY.test(c);
    const only = ONLY.test(c);
    const own: 'neg' | 'pos' | null = NEG.test(c) ? 'neg' : POS.test(c) || only ? 'pos' : null;
    const hits: { label: string; foods: Food[] }[] = [];
    let families: typeof FAMILIES = [];
    let rem = c;
    // les familles « noix », « poisson », « lait »… passent après les aliments précis (noix de cajou, poisson blanc)
    for (const a of aliases) {
      const re = new RegExp(`\\b(?:${a.words})(?![a-z])`, 'g');
      if (!re.test(rem)) continue;
      const list = foods.filter(a.match);
      if (!list.length) continue;
      rem = rem.replace(re, ' ');
      hits.push({ label: a.label, foods: list });
    }
    families = FAMILIES.filter((f) => {
      const re = new RegExp(`\\b(?:${f.words})(?![a-z])`, 'g');
      if (!re.test(rem)) return false;
      rem = rem.replace(re, ' ');
      return true;
    });
    const polarity: 'neg' | 'pos' | null = own ?? (hits.length || families.length ? last ?? 'pos' : null);
    if (hits.length || families.length) {
      if (polarity === 'neg') {
        for (const h of hits) {
          h.foods.forEach((f) => refuse.add(f.id));
          ok(`Sans ${h.label}`);
        }
        for (const f of families) {
          if (f.option) (r.options as Record<string, unknown>)[f.option] = true;
          if (f.tag) foods.filter(tagged(f.tag)).forEach((x) => refuse.add(x.id));
          if (f.plantProtein) r.options.proteineVegetale = true;
          ok(f.label);
        }
      } else {
        for (const h of hits) {
          const usable = h.foods.filter((f) => f.roles.some((x) => METHOD_ROLES.includes(x)));
          if (!usable.length) {
            no(`${h.label[0].toUpperCase()}${h.label.slice(1)} : hors de ta méthode, à ajouter à la main dans le repas si tu le souhaites.`);
            continue;
          }
          usable.forEach((f) => prefer.add(f.id));
          ok(only ? `Uniquement ${h.label}` : `${h.label[0].toUpperCase()}${h.label.slice(1)} privilégié(e)`);
        }
        if (only && hits.length) {
          const keep = new Set(hits.flatMap((h) => h.foods.map((f) => f.id)));
          const chosen = hits.flatMap((h) => h.foods);
          for (const role of ONLY_ROLES) {
            // « que du poulet » ne doit pas retirer le poisson du soir
            if (role === 'prot_repas' && chosen.some((f) => f.roles.includes('poisson_soir'))) continue;
            if (!chosen.some((f) => f.roles.includes(role))) continue;
            foods.filter((f) => f.roles.includes(role) && !keep.has(f.id) && !(role === 'prot_repas' && f.roles.includes('poisson_soir'))).forEach((f) => refuse.add(f.id));
          }
        }
        for (const f of families) {
          // « végétarienne mais mange du poisson » : seule la viande est retirée
          if (f.option === 'sansPoisson' && r.options.vegetarien) {
            delete r.options.vegetarien;
            r.understood = r.understood.filter((x) => x !== 'Végétarienne');
            foods.filter(tagged('viande')).forEach((x) => refuse.add(x.id));
            ok('Sans viande, poisson autorisé');
          } else ok(`${f.label.replace(/^Sans ([a-zœ])/, (_, l: string) => l.toUpperCase())} : déjà possible, rien à changer`);
        }
      }
      last = polarity;
      lastAllergy = allergy || (own === null && lastAllergy);
      // une allergie citée avec un mot non reconnu à côté d'un aliment reconnu
      if (lastAllergy) {
        const left = leftovers(rem);
        if (left.length) r.dangers.push(left.join(' '));
      }
      continue;
    }
    if (own === null && lastAllergy && !done) {
      r.dangers.push(clause);
      continue;
    }
    if (own) {
      last = own;
      lastAllergy = allergy;
    }
    if (allergy) r.dangers.push(clause);
    else if (!done && !r.unknown.includes(clause)) r.unknown.push(clause);
  }

  refuse.forEach((id) => prefer.delete(id));
  r.refuseIds = [...refuse];
  r.prefereIds = [...prefer];
  return r;
}

const STOP = new Set('a au aux avec ce ces cette d dans de des du elle elles en est et il je j la le les leur lui l ma mais mes mon n ne ni ou par pas plus pour qu que qui s sa se ses son sur tres trop un une y aime aimes allergique allergiques allergie allergies intolerante intolerant intolerance intolerances fait severe forte aussi legere tous tout toutes types sorte surtout attention cuit crus cru'.split(' '));
function leftovers(s: string): string[] {
  return s.split(/[^a-z]+/).filter((w) => w.length > 2 && !STOP.has(w));
}

// ---------------------------------------------------------------- application à une diète

/** État de départ mémorisé la première fois, pour que réappliquer un texte ne cumule rien. */
export function baseOf(d: Diet): DietBase {
  return (
    d.base ?? {
      kcalTraining: d.kcalTraining,
      kcalRest: d.kcalRest,
      autoKcal: false,
      objective: d.objective,
      phase: d.phase,
      overrides: { ...d.overrides, c: { ...(d.overrides.c ?? {}) } },
      options: { ...EMPTY_OPTIONS, ...d.options },
      trainingTime: d.trainingTime,
      sessionsPerWeek: d.trainingDaysPerWeek,
    }
  );
}

/** Applique les indications à la diète (en partant toujours de son état de base). */
export function applyIndications(d: Diet, text: string, student: Student, foods: Food[], settings: Settings): ParsedIndications {
  const p = parseIndications(text, foods);
  const b = baseOf(d);
  d.base = b;
  d.indications = text;
  d.objective = p.objective ?? b.objective;
  d.phase = p.phase ?? b.phase;
  d.trainingTime = p.trainingTime ?? b.trainingTime;
  const sessions = p.sessionsPerWeek ?? b.sessionsPerWeek;
  d.trainingDaysPerWeek = Math.min(7, sessions);
  d.restDaysPerWeek = 7 - d.trainingDaysPerWeek;

  let start = { training: b.kcalTraining, rest: b.kcalRest };
  if (b.autoKcal) start = autoKcal({ ...student, weight: d.weight, objective: d.objective, phase: d.phase, sessionsPerWeek: sessions }, settings);
  // un seul total donné : l'autre jour suit avec 200 kcal d'écart
  const training = p.kcalTraining ?? (p.kcalRest !== undefined ? p.kcalRest + 200 : start.training);
  const rest = p.kcalRest ?? (p.kcalTraining !== undefined ? p.kcalTraining - 200 : start.rest);
  d.kcalTraining = training + p.kcalDelta.training;
  d.kcalRest = rest + p.kcalDelta.rest;

  const overrides = { ...b.overrides, c: { ...(b.overrides.c ?? {}) } };
  if (p.carbs.training !== undefined) overrides.c.training = p.carbs.training;
  if (p.carbs.rest !== undefined) overrides.c.rest = p.carbs.rest;
  const baseFat = b.overrides.f ?? settings.fatGkg * d.weight;
  if (p.fat !== undefined) overrides.f = p.fat;
  else if (p.fatPerKg !== undefined) overrides.f = Math.round(p.fatPerKg * d.weight);
  if (p.fatDelta) overrides.f = Math.round((overrides.f ?? baseFat) + p.fatDelta);
  d.overrides = overrides;

  const options = { ...b.options, ...p.options };
  options.refuseIds = p.refuseIds;
  options.prefereIds = p.prefereIds;
  d.options = options;
  d.mealFactors = p.mealFactors;
  d.breakfastFruit = p.breakfastFruit || undefined;
  return p;
}
