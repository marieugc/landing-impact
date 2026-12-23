import { jsPDF } from 'jspdf';
import blackItalicUrl from '../assets/fonts/Archivo-BlackItalic.ttf?url';
import boldUrl from '../assets/fonts/Archivo-Bold.ttf?url';
import regularUrl from '../assets/fonts/Archivo-Regular.ttf?url';
import { defaultRefGrams, EQUIVALENCE_GROUPS, equivalences } from '../engine/equivalences';
import { dayTotals } from '../engine/generator';
import { servedGramsOf, variantMacros } from '../engine/nutrition';
import type { Settings } from '../engine/settings';
import type { ShoppingGroup } from '../engine/shopping';
import { OBJECTIVE_LABELS } from '../engine/targets';
import type { DayType, Diet, Food, MealItem, SlotKind, Student } from '../engine/types';
import type { PdfLogo, RGB } from './brand';

/**
 * PDF au modèle Booty Flow : bandeau violet avec logo, cartes de macros, une carte par repas
 * avec les choix numérotés, une page par type de journée, puis équivalences et repères.
 */

const INK: RGB = [29, 15, 58];
const PAGE: RGB = [248, 245, 255];
const VIOLET: RGB = [60, 18, 136];
const ACCENT: RGB = [150, 80, 230];
const SOFT: RGB = [150, 118, 205];
const CHIP: RGB = [236, 226, 253];
const LINE: RGB = [227, 214, 251];

const DAY_TITLE: Record<DayType, string> = { training: 'JOURS TRAINING', rest: 'JOURS OFF', refeed: 'JOUR REFEED', rebond: 'JOUR REBOND' };
const DAY_EMOJI: Record<DayType, string> = { training: '🏋️', rest: '😴', refeed: '⚡', rebond: '⚡' };
const MEAL: Record<SlotKind, { icon: string; name: string; hint: string }> = {
  petit_dej: { icon: '🍳', name: 'Petit-déjeuner', hint: '' },
  midi: { icon: '🍽️', name: 'Déjeuner', hint: '' },
  collation: { icon: '🍏', name: 'Collation', hint: 'après-midi' },
  collation_libre: { icon: '🍓', name: 'Collation', hint: '' },
  pre: { icon: '⚡', name: 'Pré-training', hint: '1 h avant' },
  post: { icon: '💪', name: 'Post-training', hint: 'juste après' },
  soir: { icon: '🌙', name: 'Dîner', hint: '' },
};

/** Caractères présents dans la police embarquée (emojis du message personnel retirés). */
const clean = (s: string) => s.replace(/\u202f/g, '\u00a0').replace(/[^\n\x20-\xffœŒŸ’‘“”–—…•−×→€]/gu, '').replace(/ {2,}/g, ' ');

async function base64(url: string): Promise<string> {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

/** Emoji dessiné par le navigateur puis inséré en image (les polices PDF n'ont pas d'emojis). */
function emojiPng(e: string): string | null {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const x = c.getContext('2d');
  if (!x) return null;
  x.font = '72px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(e, 48, 52);
  return c.toDataURL('image/png');
}

/** Bandeau violet : dégradé et halo dessinés une fois, en image. */
function heroImage(ratio: number): string {
  const c = document.createElement('canvas');
  c.width = 1240;
  c.height = Math.round(1240 * ratio);
  const x = c.getContext('2d') as CanvasRenderingContext2D;
  const g = x.createLinearGradient(0, 0, c.width * 0.5, c.height);
  g.addColorStop(0, '#2a0b55');
  g.addColorStop(0.45, '#3a0f78');
  g.addColorStop(1, '#1c0640');
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  const r = x.createRadialGradient(c.width * 0.85, 0, 0, c.width * 0.85, 0, c.width * 0.45);
  r.addColorStop(0, 'rgba(150,80,240,.5)');
  r.addColorStop(1, 'rgba(150,80,240,0)');
  x.fillStyle = r;
  x.fillRect(0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.92);
}

/** Logo aux coins arrondis, posé sur le violet du bandeau. */
function roundedLogo(logo: PdfLogo): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 900;
      c.height = Math.round(900 * logo.ratio);
      const x = c.getContext('2d') as CanvasRenderingContext2D;
      x.beginPath();
      x.roundRect(0, 0, c.width, c.height, 36);
      x.clip();
      x.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(logo.data);
    img.src = logo.data;
  });
}

/** « riz basmati cuit 200 g », « 3 œufs », « 1 banane » */
export function itemText(it: MealItem): string {
  const f = it.food;
  if (f.unitWeight) {
    const l = f.unitLabel ?? 'unité';
    return `${it.qty} ${l}${it.qty > 1 && !/[sx]$/.test(l) ? 's' : ''}${f.id === 'oeuf' ? (it.qty > 1 ? ' entiers' : ' entier') : ''}`;
  }
  const name = f.name.replace(/\s*\(.*?\)/g, '').replace(/^([A-ZÀ-ÝŒ])(?=[a-zà-ÿœ' ])/, (m) => m.toLowerCase());
  if (f.weighedCooked) return `${name} (${cookedWord(f)}) ${Math.round(it.qty)}\u00a0g`;
  if (['pre_creme_riz', 'gluc_farine'].some((r) => f.roles.includes(r as never))) return `${name} ${Math.round(it.qty)}\u00a0g (à sec)`;
  return `${name} ${Math.round(it.qty)}\u00a0g`;
}
const cookedWord = (f: Food) => (/^(patate|pomme|polenta|semoule)/i.test(f.name) ? 'cuite' : /^(pâtes|lentilles)/i.test(f.name) ? 'cuites' : 'cuit');
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const r5 = (n: number) => Math.round(n / 5) * 5;

export async function exportMaisonPdf(args: {
  diet: Diet;
  student: Student;
  settings: Settings;
  foods: Food[];
  shopping: ShoppingGroup[];
  equivalences: boolean;
  withShopping: boolean;
  logo: PdfLogo | null;
}): Promise<void> {
  const { diet, student, settings, foods, shopping, logo } = args;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const [reg, bold, black] = await Promise.all([regularUrl, boldUrl, blackItalicUrl].map(base64));
  for (const [data, style] of [[reg, 'normal'], [bold, 'bold'], [black, 'bolditalic']]) {
    doc.addFileToVFS(`Archivo-${style}.ttf`, data);
    doc.addFont(`Archivo-${style}.ttf`, 'Archivo', style);
  }
  const W = 210;
  const H = 297;
  const M = 15;
  const CW = W - 2 * M;
  const emojis = new Map<string, string | null>();
  const emoji = (e: string, x: number, y: number, s: number) => {
    if (!emojis.has(e)) emojis.set(e, emojiPng(e));
    const d = emojis.get(e);
    if (d) doc.addImage(d, 'PNG', x, y, s, s, 'e' + e.codePointAt(0), 'FAST');
  };
  const font = (style: 'normal' | 'bold' | 'bolditalic', size: number, color: RGB) => {
    doc.setFont('Archivo', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const lh = (size: number) => size * 0.3528 * 1.28;
  const wrap = (s: string, w: number) => doc.splitTextToSize(clean(s), w) as string[];
  const logoImg = logo ? await roundedLogo(logo) : null;
  const objective = OBJECTIVE_LABELS[diet.objective].toUpperCase();
  const footers: string[] = [];
  let first = true;

  /** Nouvelle page avec son bandeau ; renvoie la position sous le bandeau. */
  const page = (title: string, count: string, icon: string, pill: string | null, foot: string): number => {
    if (!first) doc.addPage();
    first = false;
    footers.push(foot);
    doc.setFillColor(...PAGE);
    doc.rect(0, 0, W, H, 'F');
    const hh = pill ? 66 : 57;
    doc.addImage(heroImage(hh / W), 'JPEG', 0, 0, W, hh, pill ? 'heroA' : 'heroB', 'FAST');
    if (logoImg && logo) {
      const h = Math.min(25, 53 * logo.ratio);
      const w = h / logo.ratio;
      doc.addImage(logoImg, 'PNG', (W - w) / 2, 3.5, w, h, 'logo', 'FAST');
    }
    font('bold', 7.6, [201, 166, 255]);
    doc.text(clean(`PLAN ALIMENTAIRE · ${objective}`), M, 33, { charSpace: 0.75 });
    let size = 27;
    font('bolditalic', size, [255, 255, 255]);
    const name = clean(student.firstName.toUpperCase());
    while (doc.getTextWidth(name) > CW && size > 12) doc.setFontSize(--size);
    doc.text(name, M, 43);
    font('bolditalic', 27, [234, 217, 255]);
    doc.text(clean(title), M, 53.3);
    if (count) {
      const tw = doc.getTextWidth(clean(title));
      doc.setFontSize(23);
      doc.text(count, M + tw + 3, 53.3);
    }
    emoji(icon, W - M - 14, 40, 12);
    if (pill) {
      font('bold', 8.6, INK);
      const pw = doc.getTextWidth(pill) + pill.length * 0.35 + 9;
      doc.setFillColor(230, 205, 253);
      doc.roundedRect(M, 57, pw, 7, 3.5, 3.5, 'F');
      doc.text(pill, M + 4.5, 61.6, { charSpace: 0.35 });
    }
    return hh + 5;
  };

  const card = (x: number, y: number, w: number, h: number) => {
    doc.setFillColor(...ACCENT);
    doc.roundedRect(x, y, 6, h, 2, 2, 'F');
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.roundedRect(x + 1.1, y, w - 1.1, h, 1.8, 1.8, 'FD');
  };

  const statCards = (y: number, stats: [string, string][]) => {
    const gap = 4;
    const w = (CW - gap * (stats.length - 1)) / stats.length;
    stats.forEach(([v, l], i) => {
      const x = M + i * (w + gap);
      if (i === 0) doc.setFillColor(74, 24, 148);
      else doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...(i === 0 ? ([74, 24, 148] as RGB) : LINE));
      doc.roundedRect(x, y, w, 17, 3, 3, 'FD');
      font('bold', 16, i === 0 ? [255, 255, 255] : VIOLET);
      doc.text(v, x + w / 2, y + 8.4, { align: 'center' });
      font('bold', 5.8, i === 0 ? [205, 179, 247] : SOFT);
      const tw = doc.getTextWidth(l) + (l.length - 1) * 0.55;
      doc.text(l, x + (w - tw) / 2, y + 13, { charSpace: 0.55 });
    });
    return y + 17 + 3.5;
  };

  const chips = (y: number, list: string[]) => {
    let x = M;
    for (const c of list) {
      font('bold', 6.9, INK);
      const w = doc.getTextWidth(clean(c)) + 6;
      if (x + w > W - M) {
        x = M;
        y += 6.6;
      }
      doc.setFillColor(...CHIP);
      doc.roundedRect(x, y, w, 5.4, 2.4, 2.4, 'F');
      doc.text(clean(c), x + 3, y + 3.65);
      x += w + 2.4;
    }
    return y + 5.4 + 4.5;
  };

  const weigh = settings.cookedStarches
    ? ['Riz, quinoa, pommes de terre : pesés cuits', 'Viandes et poissons : pesés crus', 'Crème de riz, farine, avoine : pesées à sec']
    : ['Tout est pesé cru / à sec'];
  const perKg = Math.round((diet.days[0]?.target.p / diet.weight) * 10) / 10;

  // ---------------------------------------------------------------- une page par type de journée
  for (const day of diet.days) {
    const tot = dayTotals(day);
    const kcal = String(r5(tot.kcal));
    const count = day.dayType === 'training' ? `(×${diet.trainingDaysPerWeek})` : day.dayType === 'rest' ? `(×${diet.restDaysPerWeek})` : '';
    let y = page(DAY_TITLE[day.dayType], count, DAY_EMOJI[day.dayType], `ENVIRON ${kcal} KCAL PAR JOUR`, DAY_TITLE[day.dayType]);
    y = statCards(y, [
      [kcal, 'KCAL'],
      [`${Math.round(tot.p)} g`, 'PROTÉINES'],
      [`${Math.round(tot.c)} g`, 'GLUCIDES'],
      [`${Math.round(tot.f)} g`, 'LIPIDES'],
    ]);
    y = chips(y, [`Poids : ${String(diet.weight).replace('.', ',')} kg`, `Protéines : ${String(perKg).replace('.', ',')} g/kg`, ...weigh]);

    const NOTE = day.dayType === 'rest' && !day.target.keto ? 'Pas de pré ni de post-training les jours off : les glucides baissent, les protéines ne changent pas.' : '';
    const own = day.dayType === 'training' || diet.days.length === 1 ? clean(diet.notes.trim()) : '';
    const nameW = 44;
    const kcalW = 17;
    const foodW = CW - nameW - kcalW - 8;

    /** Hauteurs des cartes pour une taille de texte donnée. */
    const layout = (size: number, pad: number) => {
      font('normal', size, INK);
      return day.meals.map((m) => {
        const order = [m.selected, ...m.variants.map((_, i) => i).filter((i) => i !== m.selected)];
        const many = m.variants.length > 1;
        const opts = order.map((i) => wrap(capital((m.variants[i]?.items ?? []).map(itemText).join(', ')), foodW - (many ? 5.5 : 0)));
        const h = Math.max(12.5, opts.reduce((s, l) => s + l.length * lh(size), 0) + (opts.length - 1) * 1.1 + 2 * pad);
        return { m, opts, many, h };
      });
    };
    font('normal', 8.6, INK);
    const ownLines = own ? wrap(own, CW - 10) : [];
    const ownH = ownLines.length ? ownLines.length * lh(8.6) + 9 : 0;
    const room = H - 15 - (y + 4) - (NOTE ? 6 : 0) - ownH;
    let size = 8.8;
    let pad = 3.2;
    let rows = layout(size, pad);
    const total = () => rows.reduce((s, r) => s + r.h + 2.2, 0);
    while (total() > room && size > 6.4) {
      size -= 0.2;
      pad = Math.max(1.8, pad - 0.2);
      rows = layout(size, pad);
    }

    font('bold', 6, SOFT);
    doc.text('REPAS', M + 4.5, y, { charSpace: 0.6 });
    doc.text('ALIMENTS', M + nameW + 3, y, { charSpace: 0.6 });
    doc.text('KCAL', W - M - kcalW + 1, y, { charSpace: 0.6 });
    y += 2;
    for (const r of rows) {
      if (y + r.h > H - 13) {
        y = page(DAY_TITLE[day.dayType], '(suite)', DAY_EMOJI[day.dayType], null, DAY_TITLE[day.dayType]);
      }
      card(M, y, CW, r.h);
      const info = MEAL[r.m.slot];
      const mid = y + r.h / 2;
      emoji(info.icon, M + 3.6, mid - 4.4, 5.4);
      font('bold', 10, INK);
      doc.text(info.name, M + 10.4, mid - 0.4);
      font('normal', 6.6, ACCENT);
      doc.text(clean([r.m.time.replace(/^0/, ''), info.hint, r.many ? 'au choix' : ''].filter(Boolean).join(' · ')), M + 10.4, mid + 3.2);
      const textH = r.opts.reduce((s, l) => s + l.length * lh(size), 0) + (r.opts.length - 1) * 1.1;
      let ty = mid - textH / 2 + lh(size) * 0.74;
      const fx = M + nameW + 3;
      r.opts.forEach((lines, k) => {
        if (r.many) {
          doc.setFillColor(...CHIP);
          doc.circle(fx + 1.5, ty - size * 0.123, 1.75, 'F');
          font('bold', 6, VIOLET);
          doc.text(String(k + 1), fx + 1.5, ty - size * 0.123 + 0.75, { align: 'center' });
        }
        font('normal', size, INK);
        for (const l of lines) {
          doc.text(l, fx + (r.many ? 5 : 0), ty);
          ty += lh(size);
        }
        ty += 1.1;
      });
      font('bold', 10, VIOLET);
      const v = r.m.variants[r.m.selected];
      doc.text(`~${v ? r5(variantMacros(v).kcal) : 0}`, W - M - kcalW + 1, mid + 1.2);
      y += r.h + 2.2;
    }
    if (NOTE) {
      font('normal', 7.4, SOFT);
      doc.text(NOTE, M, y + 2.6);
      y += 6;
    }
    if (ownLines.length) {
      if (y + ownH > H - 13) y = page(DAY_TITLE[day.dayType], '(suite)', '💜', null, DAY_TITLE[day.dayType]);
      doc.setFillColor(...CHIP);
      doc.roundedRect(M, y, CW, ownH - 2.5, 2, 2, 'F');
      font('normal', 8.6, INK);
      doc.text(ownLines, M + 5, y + 5.2, { lineHeightFactor: 1.28 });
      y += ownH;
    }
  }

  // ---------------------------------------------------------------- équivalences et repères
  /** Carte avec titre et lignes ; renvoie sa hauteur (dessine si draw). */
  const block = (x: number, y: number, w: number, icon: string, title: string, lead: string, lines: string[], bullets: boolean, draw: boolean, forceH?: number) => {
    const s = 8.2;
    font('bold', s, INK);
    const leadL = lead ? wrap(lead, w - 12) : [];
    font('normal', s, INK);
    const body = lines.map((l) => wrap(l, w - (bullets ? 15.5 : 12)));
    const h = forceH ?? 11 + leadL.length * lh(s) + body.reduce((a, l) => a + l.length * lh(s) + 0.7, 0) + 3;
    if (!draw) return h;
    card(x, y, w, h);
    emoji(icon, x + 5, y + 3.4, 5);
    font('bold', 10, INK);
    doc.text(title, x + 11.4, y + 7.3);
    let ty = y + 14;
    font('bold', s, ACCENT);
    for (const l of leadL) {
      doc.text(l, x + 6, ty);
      ty += lh(s);
    }
    for (const l of body) {
      if (bullets) {
        doc.setFillColor(...ACCENT);
        doc.circle(x + 7, ty - 1, 0.55, 'F');
      }
      font('normal', s, INK);
      l.forEach((t) => {
        doc.text(t, x + (bullets ? 9.5 : 6), ty);
        ty += lh(s);
      });
      ty += 0.7;
    }
    return h;
  };

  if (args.equivalences) {
    let y = page('ÉQUIVALENCES', '', '🔄', null, 'ÉQUIVALENCES');
    const ICONS: Record<string, string> = { creme_riz: '🍳', poulet: '🥩', riz_basmati: '🍚', cabillaud: '🐟', fruits_rouges: '🍓', skyr: '🥛', huile_olive: '🫒' };
    const blocks = EQUIVALENCE_GROUPS.filter((g) => ['creme_riz', 'riz_basmati', 'poulet', 'cabillaud'].includes(g.refId)).flatMap((g) => {
      const pool = foods.filter((f) => f.roles.some((r) => g.roles.includes(r)) && (g.refId !== 'poulet' || (!f.roles.includes('poisson_soir') && f.category !== 'proteine_vegetale')));
      const ref = pool.find((f) => f.id === g.refId) ?? pool[0];
      if (!ref) return [];
      const qty = defaultRefGrams(ref, g.refGrams);
      const eq = equivalences(ref, qty, g.macro, pool.filter((f) => f.id !== 'flocons_sg' || diet.options.sansGluten));
      if (!eq.length) return [];
      const cooked = (f: Food) => (f.weighedCooked ? ` (${cookedWord(f)})` : '');
      return [{
        icon: ICONS[g.refId],
        title: { creme_riz: 'Petit-déjeuner', riz_basmati: 'Féculents', poulet: 'Protéines du midi', cabillaud: 'Poissons du soir' }[g.refId] as string,
        lead: `${ref.name.replace(/\s*\(.*?\)/, '')}${cooked(ref)} ${servedGramsOf(ref, qty)} g =`,
        lines: eq.map((e) => `${e.food.name.replace(/\s*\(.*?\)/, '')}${cooked(e.food)} : ${e.grams} g`),
      }];
    });
    const cw = (CW - 4) / 2;
    for (let i = 0; i < blocks.length; i += 2) {
      const pair = blocks.slice(i, i + 2);
      const h = Math.max(...pair.map((b) => block(0, 0, cw, b.icon, b.title, b.lead, b.lines, true, false)));
      if (y + h > H - 14) y = page('ÉQUIVALENCES', '(suite)', '🔄', null, 'ÉQUIVALENCES');
      pair.forEach((b, k) => block(M + k * (cw + 4), y, cw, b.icon, b.title, b.lead, b.lines, true, true, h));
      y += h + 4;
    }
    const rules = [settings.pdfAdvice, 'Les quantités sont arrondies : inutile de chercher le gramme près, la régularité compte davantage.'];
    const h = block(M, 0, CW, '📏', 'Repères', '', rules, false, false);
    if (y + h > H - 14) y = page('REPÈRES', '', '📏', null, 'REPÈRES');
    block(M, y, CW, '📏', 'Repères', '', rules, false, true);
  }

  // ---------------------------------------------------------------- liste de courses
  if (args.withShopping && shopping.length) {
    const cw = (CW - 4) / 2;
    const start = page('LISTE DE COURSES', '', '🛒', null, 'LISTE DE COURSES');
    font('normal', 8, SOFT);
    doc.text(`Pour la semaine, avec le choix 1 de chaque repas : ${diet.trainingDaysPerWeek} jour(s) training et ${diet.restDaysPerWeek} jour(s) off. Féculents en poids cru à acheter.`, M, start + 1);
    const ys = [start + 5, start + 5];
    const ICON: Record<string, string> = { viande: '🥩', poisson: '🐟', oeuf: '🥚', laitage: '🥛', proteine_vegetale: '🌱', complement: '💪', feculent: '🍚', legumineuse: '🫘', legume: '🥦', fruit: '🍌', huile: '🫒', matiere_grasse: '🥑', oleagineux: '🥜', divers: '🛒' };
    for (const g of shopping) {
      const lines = g.lines.map((l) => {
        const q = l.units ? `${l.units}` : l.grams >= 1000 ? `${String(l.grams / 1000).replace('.', ',')} kg` : `${l.grams} g`;
        return `${l.food.name.replace(/\s*\(.*?\)/, '')} : ${q}`;
      });
      const label = g.label.replace(/\s*\(.*?\)/, '');
      const h = block(0, 0, cw, '', label, '', lines, true, false);
      let k = ys[0] <= ys[1] ? 0 : 1;
      if (ys[k] + h > H - 14) {
        const top = page('LISTE DE COURSES', '(suite)', '🛒', null, 'LISTE DE COURSES');
        ys[0] = ys[1] = top;
        k = 0;
      }
      block(M + k * (cw + 4), ys[k], cw, ICON[g.category] ?? '🛒', label, '', lines, true, true);
      ys[k] += h + 4;
    }
  }

  // ---------------------------------------------------------------- pieds de page
  const n = doc.getNumberOfPages();
  const sign = clean(['BOOTY FLOW COACHING', settings.coachContact].filter(Boolean).join(' · ').toUpperCase());
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    font('bold', 6.4, ACCENT);
    doc.text(sign, M, H - 6.5, { charSpace: 0.5 });
    const f = `${footers[i - 1]} · ${i}/${n}`;
    doc.text(f, W - M - doc.getTextWidth(f) - (f.length - 1) * 0.5, H - 6.5, { charSpace: 0.5 });
  }
  doc.setProperties({ title: clean(`Plan alimentaire ${student.firstName}`), author: 'Booty Flow Coaching' });
  doc.save(`BootyFlow_${clean(student.firstName).replace(/[^\p{L}\d]+/gu, '_')}_${diet.createdAt}.pdf`);
}
