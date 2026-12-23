import type { jsPDF } from 'jspdf';
import { defaultRefGrams, EQUIVALENCE_GROUPS, equivalences } from '../engine/equivalences';
import { dayTotals } from '../engine/generator';
import { fiberOf } from '../engine/foods';
import { gramsOf, variantMacros } from '../engine/nutrition';
import type { Settings } from '../engine/settings';
import type { ShoppingGroup } from '../engine/shopping';
import { OBJECTIVE_LABELS } from '../engine/targets';
import type { DayType, Diet, Food, MealItem, MealVariant, SlotKind, Student } from '../engine/types';
import type { PdfLogo } from './brand';
import { htmlToPdf } from './domToPdf';

/** Feuille de style d'origine des plans Booty Flow (Anaïs, Khadija, Alma…) : mêmes mesures, couleurs et polices. */
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{font-family:Medium;color:#1d0f3a;background:#fff;-webkit-text-size-adjust:100%}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;background:#f8f5ff;display:flex;flex-direction:column}
.hero{position:relative;padding:3mm 15mm 0;background:#2a0b55;color:#fff;overflow:hidden;flex:none}
.logo{display:block;margin:0 auto;width:66mm;border-radius:3mm}
.eyebrow{margin-top:2.5mm;font-family:WideBold;letter-spacing:.42em;font-size:8.6pt;line-height:1.2;color:#c9a6ff;white-space:nowrap}
.name{font-family:BlackItalic;font-size:36pt;line-height:1;letter-spacing:-.01em;margin-top:1mm;white-space:nowrap}
.title{font-family:BlackItalic;font-size:36pt;line-height:1.05;color:#ead9ff;white-space:nowrap}
.title small{font-size:.86em}
.subrow{display:flex;align-items:center;justify-content:space-between;padding:6mm 0 9mm}
.pill{display:inline-block;background:#e6cdfd;color:#1d0f3a;border-radius:20mm;padding:2mm 5mm;font-family:WideBlack;letter-spacing:.14em;font-size:10pt;line-height:1.2;white-space:nowrap}
.pill .sub{font-family:SemiBold;letter-spacing:.06em;font-size:8.5pt;color:#5a2aa8;margin-left:2mm}
.emoji{font-size:21pt;margin-right:3mm;line-height:1}
.body{flex:1;min-height:0;padding:6mm 15mm 0;margin-bottom:3mm}
.stats{display:grid;grid-template-columns:repeat(5,1fr);gap:4mm}
.stat{background:#fff;border:1px solid #e3d6fb;border-radius:4mm;height:19mm;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1}
.stat b{font-family:ExtraBold;font-weight:400;font-size:17pt;color:#3c1288;letter-spacing:-.01em}
.stat span{font-family:WideBold;letter-spacing:.3em;font-size:6pt;color:#a98ad8;margin-top:1mm}
.stat.main{border:none;background:#5a1fae}
.stat.main b{color:#fff}.stat.main span{color:#cdb3f7}
.chips{display:flex;flex-wrap:wrap;gap:2.5mm;margin-top:4mm}
.chip{background:#ece2fd;border-radius:2.5mm;padding:1.5mm 3mm;font-family:SemiBold;font-size:7.6pt;line-height:1.2;color:#1d0f3a}
.chip em{font-style:normal;color:#6a2ed6;font-family:SemiBold}
.thead{display:grid;grid-template-columns:52mm 1fr 22mm;padding:5mm 4mm 2.5mm;font-family:WideBold;letter-spacing:.38em;font-size:6.4pt;line-height:1.2;color:#9a72d8}
.thead div:last-child{text-align:center}
.row{display:grid;grid-template-columns:52mm 1fr 22mm;align-items:center;background:#fff;border:1px solid #e6dcfa;border-left:1.2mm solid #a46cf2;border-radius:2.2mm;padding:3.2mm 4mm;margin-bottom:2.6mm;min-height:13mm}
.meal{font-family:ExtraBold;font-size:11pt;line-height:1.2;color:#1d0f3a;display:flex;flex-direction:column}
.meal .t{display:flex;align-items:center;gap:1.6mm}
.meal .ic{font-size:10.5pt}
.meal small{font-family:Medium;font-size:6.6pt;color:#7a3fd6;margin-top:.6mm;padding-left:6mm}
.food{font-size:8.7pt;line-height:1.5;padding-right:3mm}
.food .opt{padding-left:5.5mm;position:relative}
.food .opt+.opt{margin-top:.8mm}
.num{position:absolute;left:0;top:.45mm;width:3.6mm;height:3.6mm;border-radius:50%;background:#ece2fd;color:#5a1fc0;font-family:ExtraBold;font-size:6pt;line-height:3.6mm;text-align:center}
.kcal{text-align:center;font-family:ExtraBold;font-size:11pt;color:#5a1fc0}
.foot{flex:none;display:flex;justify-content:space-between;padding:0 15mm 9mm;font-family:WideBold;letter-spacing:.38em;font-size:6.4pt;line-height:1.2;color:#a98ad8}
.hero.compact .subrow{padding:5mm 0 7mm}
.sect{font-family:WideBold;letter-spacing:.38em;font-size:6.6pt;line-height:1.2;color:#9a72d8;margin:5mm 0 2.5mm 1mm}
.sect:first-child{margin-top:0}
.eq{display:grid;grid-template-columns:52mm 1fr;align-items:center;background:#fff;border:1px solid #e6dcfa;border-left:1.2mm solid #a46cf2;border-radius:2.2mm;padding:3mm 4mm;margin-bottom:2.2mm}
.eq .k{font-family:ExtraBold;font-size:9.5pt;line-height:1.25;padding-right:3mm}
.eq .k small{display:block;font-family:Medium;font-size:6.6pt;color:#7a3fd6;margin-top:.5mm}
.eq .v{font-size:8.6pt;line-height:1.5}
.eq .v i{font-style:normal;color:#b79be6}
.rule{display:grid;grid-template-columns:9mm 1fr;align-items:start;background:#fff;border:1px solid #e6dcfa;border-radius:2.2mm;padding:3mm 4mm;margin-bottom:2.2mm;font-size:8.6pt;line-height:1.5}
.rule .ic{font-size:11pt;line-height:1.2}
.rule b{font-family:ExtraBold;font-weight:400}
.note{margin-top:3mm;background:#ece2fd;border-radius:2.5mm;padding:3mm 4mm;font-size:7.8pt;line-height:1.5;color:#3a2066}
.note b{font-family:ExtraBold;font-weight:400}
.t1 .row{padding-top:2.2mm;padding-bottom:2.2mm;margin-bottom:2mm}.t1 .food{line-height:1.38}.t1 .thead{padding-top:4mm}
.t2 .row{padding-top:1.7mm;padding-bottom:1.7mm;margin-bottom:1.6mm;min-height:11mm}.t2 .food{font-size:8.1pt;line-height:1.32}.t2 .num{top:.2mm}.t2 .thead{padding-top:3mm;padding-bottom:2mm}.t2 .body{padding-top:4mm}.t2 .subrow{padding:4mm 0 5mm}
.t3 .food{font-size:7.4pt;line-height:1.26}.t3 .food .opt+.opt{margin-top:.4mm}.t3 .num{top:0;transform:none}.t3 .eq,.t3 .rule{padding-top:2mm;padding-bottom:2mm;margin-bottom:1.6mm}.t3 .logo{width:52mm}
`;

const DAY: Record<DayType, { title: string; emoji: string }> = {
  training: { title: 'JOURS TRAINING', emoji: '🏋️‍♀️' },
  rest: { title: 'JOURS OFF', emoji: '😴' },
  refeed: { title: 'JOUR REFEED', emoji: '⚡' },
  rebond: { title: 'JOUR REBOND', emoji: '⚡' },
};
const MEAL: Record<SlotKind, { icon: string; name: string; hint: string }> = {
  petit_dej: { icon: '🍳', name: 'Petit-déjeuner', hint: '' },
  midi: { icon: '🍽️', name: 'Déjeuner', hint: '' },
  collation: { icon: '🍎', name: 'Collation', hint: '' },
  collation_libre: { icon: '🍓', name: 'Collation', hint: '' },
  pre: { icon: '⚡', name: 'Pré-training', hint: '1h avant la séance' },
  post: { icon: '💪', name: 'Post-training', hint: 'juste après la séance' },
  soir: { icon: '🌙', name: 'Dîner', hint: '' },
};

/** Texte sûr pour le HTML, limité aux caractères de la police (emojis du message retirés). */
const esc = (s: string) =>
  s
    .replace(/\u202f/g, '\u00a0')
    .replace(/'/g, '’')
    .replace(/[^\n\x20-\xffœŒŸ’‘“”–—…•−×→€]/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
const em = (e: string, cls = '') => `<span class="em ${cls}">${e}</span>`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const r5 = (n: number) => Math.round(n / 5) * 5;
const G = '\u00a0g';

/** « riz basmati cuit », « pommes de terre cuites » */
function foodName(f: Food): string {
  const name = f.name.replace(/\s*\(.*?\)/g, '').replace(/^([A-ZÀ-ÝŒ])(?=[a-zà-ÿœ' ])/, (m) => m.toLowerCase());
  if (f.id === 'pdt') return f.weighedCooked ? 'pommes de terre cuites' : 'pommes de terre';
  if (!f.weighedCooked) return name;
  return `${name} ${/^(patate|polenta|semoule)/.test(name) ? 'cuite' : /^(pâtes|lentilles)/.test(name) ? 'cuites' : /^(pois|haricots)/.test(name) ? 'cuits' : 'cuit'}`;
}

export function itemText(it: MealItem): string {
  const f = it.food;
  if (!f.unitWeight) return `${foodName(f)} ${Math.round(it.qty)}${G}`;
  const l = f.unitLabel ?? 'unité';
  const many = it.qty > 1;
  return `${it.qty}\u00a0${l}${many && !/[sx]$/.test(l) ? 's' : ''}${f.id === 'oeuf' ? (many ? ' entiers' : ' entier') : ''}`;
}
const variantText = (v: MealVariant) => esc(capital(v.items.map(itemText).join(', ')));

export interface MaisonInput {
  diet: Diet;
  student: Student;
  settings: Settings;
  foods: Food[];
  shopping: ShoppingGroup[];
  /** plusieurs choix numérotés par repas (sinon un seul repas, comme sur les plans d'origine) */
  choices: boolean;
  equivalences: boolean;
  withShopping: boolean;
  logo: PdfLogo | null;
}

export async function exportMaisonPdf(a: MaisonInput): Promise<{ pdf: jsPDF; filename: string }> {
  const { diet, student, settings, foods, logo } = a;
  const eyebrow = `PLAN ALIMENTAIRE · ${OBJECTIVE_LABELS[diet.objective].toUpperCase()}`;
  const name = esc(student.firstName).toUpperCase() || 'MON PLAN';
  const pages: { html: string; foot: string }[] = [];

  const hero = (title: string, count: string, pill: string, sub: string, icon: string, compact = false) => `
    <div class="hero${compact ? ' compact' : ''}">${logo ? `<img class="logo" src="${logo.data}">` : '<div style="height:24mm"></div>'}
    <div class="eyebrow">${eyebrow}</div><div class="name">${name}</div>
    <div class="title" data-main="${title.replace(/&/g, '&amp;')}">${title.replace(/&/g, '&amp;')}${count ? ` <small>${count}</small>` : ''}</div>
    <div class="subrow"><span class="pill">${pill}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span>${em(icon, 'emoji')}</div></div>`;

  // ---------------------------------------------------------------- une page par type de journée
  const perKg = Math.round(((diet.days[0]?.target.p ?? 0) / diet.weight) * 10) / 10;
  const chips = [
    `Protéines : <em>${String(perKg).replace('.', ',')}\u00a0g/kg</em>`,
    'Viandes et poissons <em>pesés crus</em>',
    'Crème de riz et farines <em>pesées crues</em>',
    settings.cookedStarches ? 'Riz et féculents <em>pesés cuits</em>' : 'Riz et féculents <em>pesés crus</em>',
  ];
  for (const day of diet.days) {
    const tot = dayTotals(day);
    const fib = day.meals.reduce((s, m) => s + (m.variants[m.selected]?.items ?? []).reduce((x, it) => x + (fiberOf(it.food) * gramsOf(it.food, it.qty)) / 100, 0), 0);
    const count = day.dayType === 'training' ? `(×${diet.trainingDaysPerWeek})` : day.dayType === 'rest' ? `(×${diet.restDaysPerWeek})` : '';
    const structured = day.meals.some((m) => m.slot === 'pre');
    const sub = structured ? `séance à ${diet.trainingTime.replace(':', 'h').replace(/^0/, '')}` : day.dayType === 'rest' ? 'sans pré ni post-training' : '';
    const stat = (v: string, l: string, main = false) => `<div class="stat${main ? ' main' : ''}"><b>${v}</b><span>${l}</span></div>`;
    const rows = day.meals
      .map((m) => {
        const info = MEAL[m.slot];
        const v = m.variants[m.selected];
        if (!v) return '';
        const all = a.choices && m.variants.length > 1;
        const list = all ? [v, ...m.variants.filter((_, i) => i !== m.selected)] : [v];
        const hint = [m.time.replace(/^0/, ''), info.hint, all ? 'au choix' : ''].filter(Boolean).join(' · ');
        const food = all ? list.map((x, i) => `<div class="opt"><span class="num">${i + 1}</span>${variantText(x)}</div>`).join('') : variantText(v);
        return `<div class="row"><div class="meal"><span class="t">${em(info.icon, 'ic')}<span>${info.name}</span></span><small>${hint}</small></div><div class="food">${food}</div><div class="kcal">~${r5(variantMacros(v).kcal)}</div></div>`;
      })
      .join('');
    const first = day === diet.days[0];
    const message = first && esc(diet.notes) ? `<div class="note">${esc(diet.notes).replace(/\n/g, '<br>')}</div>` : '';
    const rest = day.dayType === 'rest' && !day.target.keto ? '<div class="note"><b>Jours off :</b> pas de collation pré ni post-training. Les glucides baissent, les protéines ne changent pas.</div>' : '';
    const kcal = r5(tot.kcal);
    pages.push({
      foot: DAY[day.dayType].title,
      html: `${hero(DAY[day.dayType].title, count, `${em('≈')} ${kcal} KCAL`, sub, DAY[day.dayType].emoji)}
        <div class="body"><div class="stats">${stat(String(kcal), 'KCAL', true)}${stat(`${Math.round(tot.p)}${G}`, 'PROTÉINES')}${stat(`${Math.round(tot.c)}${G}`, 'GLUCIDES')}${stat(`${Math.round(tot.f)}${G}`, 'LIPIDES')}${stat(`${Math.round(fib)}${G}`, 'FIBRES')}</div>
        <div class="chips">${chips.map((c) => `<div class="chip">${c}</div>`).join('')}</div>
        <div class="thead"><div>REPAS</div><div>ALIMENTS</div><div>KCAL</div></div>${rows}${rest}${message}</div>`,
    });
  }

  // ---------------------------------------------------------------- équivalences et règles
  const eq = (k: string, small: string, v: string[]) => `<div class="eq"><div class="k">${k}${small ? `<small>${small}</small>` : ''}</div><div class="v">${v.join(' <i>·</i> ')}</div></div>`;
  if (a.equivalences) {
    const LABEL: Record<string, string> = { riz_basmati: 'midi et soir', poulet: 'pesé cru', cabillaud: 'le soir, pesé cru', creme_riz: 'petit-déjeuner, pesée crue', skyr: 'collation' };
    const blocks = Object.keys(LABEL).map((id) => {
      const g = EQUIVALENCE_GROUPS.find((x) => x.refId === id);
      if (!g) return '';
      const pool = foods.filter(
        (f) =>
          f.roles.some((r) => g.roles.includes(r)) &&
          (id !== 'poulet' || (!f.roles.includes('poisson_soir') && f.category !== 'proteine_vegetale')) &&
          (id !== 'skyr' || f.category === 'laitage') &&
          (f.id !== 'flocons_sg' || diet.options.sansGluten) &&
          (f.id !== 'skyr_sl' || diet.options.sansLactose),
      );
      const ref = pool.find((f) => f.id === id) ?? pool[0];
      if (!ref) return '';
      const qty = defaultRefGrams(ref, g.refGrams);
      const list = equivalences(ref, qty, g.macro, pool).map((e) => esc(`${foodName(e.food)} ${e.grams}${G}`));
      return list.length ? eq(esc(capital(`${foodName(ref)} ${qty}${G}`)), LABEL[id], [capital(list[0]), ...list.slice(1)]) : '';
    });
    const rule = (icon: string, t: string, body: string) => `<div class="rule">${em(icon, 'ic')}<div><b>${t} :</b> ${body}</div></div>`;
    pages.push({
      foot: 'ÉQUIVALENCES & RÈGLES',
      html: `${hero('ÉQUIVALENCES & RÈGLES', '', 'À GARDER SOUS LA MAIN', '', '🔁', true)}
        <div class="body"><div class="sect">ÉQUIVALENCES</div>${blocks.join('')}<div class="sect">RÈGLES</div>
        ${rule('🍚', 'Pesée', settings.cookedStarches ? 'le riz et les féculents se pèsent après cuisson, égouttés, sans matière grasse. Viandes, poissons, crème de riz et farines se pèsent crus.' : 'tout se pèse cru, avant cuisson.')}
        ${rule('🏋️‍♀️', 'Training et off', 'plus de glucides les jours d’entraînement, moins les jours off. Les protéines ne changent pas.')}
        ${esc(settings.pdfAdvice) ? rule('💧', 'Au quotidien', esc(settings.pdfAdvice)) : ''}</div>`,
    });
  }

  // ---------------------------------------------------------------- liste de courses
  if (a.withShopping && a.shopping.length) {
    pages.push({
      foot: 'LISTE DE COURSES',
      html: `${hero('LISTE DE COURSES', '', 'POUR LA SEMAINE', `${diet.trainingDaysPerWeek} jours training, ${diet.restDaysPerWeek} jours off`, '🛒', true)}
        <div class="body"><div class="sect">À ACHETER</div>${a.shopping
          .map((g) =>
            eq(
              esc(g.label.replace(/\s*\(.*?\)/, '')),
              g.category === 'feculent' ? 'poids cru' : '',
              g.lines.map((l) => esc(`${l.food.name.replace(/\s*\(.*?\)/, '')} ${l.units ? `×\u00a0${l.units}` : l.grams >= 1000 ? `${String(l.grams / 1000).replace('.', ',')}\u00a0kg` : `${l.grams}${G}`}`)),
            ),
          )
          .join('')}${a.choices ? '<div class="note">Calculée avec le choix 1 de chaque repas.</div>' : ''}</div>`,
    });
  }

  const sign = esc(['BOOTY FLOW COACHING', settings.coachContact].filter(Boolean).join(' · ')).toUpperCase();
  const html = pages.map((p, i) => `<section class="page">${p.html}<div class="foot"><span>${sign}</span><span>${p.foot.replace('&', '&amp;')} · ${i + 1}/${pages.length}</span></div></section>`).join('');
  const pdf = await htmlToPdf(CSS, html, fitPages);
  pdf.setProperties({ title: `Plan alimentaire ${student.firstName}`, author: 'Booty Flow Coaching' });
  return { pdf, filename: `Plan-alimentaire-${student.firstName.trim().replace(/[^\p{L}\d]+/gu, '-') || 'eleve'}.pdf` };
}

/** Titres trop longs réduits ; pages trop remplies resserrées par paliers pour tenir sur une feuille. */
function fitPages(d: Document): void {
  d.querySelectorAll<HTMLElement>('.name,.title,.eyebrow').forEach((t) => {
    let size = 100;
    const base = parseFloat((d.defaultView as Window).getComputedStyle(t).fontSize);
    while (t.scrollWidth > t.clientWidth + 1 && size > 30) t.style.fontSize = `${(base * (size -= 4)) / 100}px`;
  });
  d.querySelectorAll<HTMLElement>('.page').forEach((p) => {
    const body = p.querySelector<HTMLElement>('.body') as HTMLElement;
    for (const c of ['t1', 't2', 't3']) {
      if (body.scrollHeight <= body.clientHeight) break;
      p.classList.add(c);
    }
    // dernier recours : contenu réduit d'un bloc pour ne jamais couper un repas
    for (let z = 0.96; body.scrollHeight > body.clientHeight && z > 0.5; z -= 0.04) {
      p.querySelectorAll<HTMLElement>('.food,.eq .v,.rule,.note').forEach((e) => (e.style.fontSize = `${7.4 * z}pt`));
    }
  });
}
