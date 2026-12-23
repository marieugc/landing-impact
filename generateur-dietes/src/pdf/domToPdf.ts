import { jsPDF } from 'jspdf';
import blackItalic from '../assets/fonts/Archivo-BlackItalic.ttf?url';
import extraBold from '../assets/fonts/Archivo-ExtraBold.ttf?url';
import medium from '../assets/fonts/Archivo-Medium.ttf?url';
import semiBold from '../assets/fonts/Archivo-SemiBold.ttf?url';
import wideBlack from '../assets/fonts/Archivo-WideBlack.ttf?url';
import wideBold from '../assets/fonts/Archivo-WideBold.ttf?url';

/**
 * Convertit des pages HTML (A4, en mm) en PDF : le navigateur fait la mise en page avec la feuille de style
 * d'origine des plans Booty Flow, puis chaque texte et chaque cadre est redessiné au même endroit dans le PDF.
 * Le texte reste net et sélectionnable.
 */
const FONTS: Record<string, string> = { Medium: medium, SemiBold: semiBold, ExtraBold: extraBold, WideBold: wideBold, WideBlack: wideBlack, BlackItalic: blackItalic };
/** hauteur du haut de la boîte de texte à la ligne de base, en em (métriques d'Archivo) */
const ASCENT = 0.878;
const MM = 25.4 / 96;

const fontCache = new Map<string, Promise<string>>();
function base64(url: string): Promise<string> {
  let p = fontCache.get(url);
  if (!p) {
    p = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error('police introuvable, recharge la page');
      const b = new Uint8Array(await r.arrayBuffer());
      let s = '';
      for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
      return btoa(s);
    });
    p.catch(() => fontCache.delete(url));
    fontCache.set(url, p);
  }
  return p;
}

const rgba = (c: string): [number, number, number, number] => {
  const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
  return [m[0], m[1], m[2], m[3] ?? 1];
};

export async function htmlToPdf(css: string, pagesHtml: string, fit: (doc: Document) => void): Promise<jsPDF> {
  const names = Object.keys(FONTS);
  const data = await Promise.all(names.map((n) => base64(FONTS[n])));
  const faces = names.map((n, i) => `@font-face{font-family:"${n}";src:url(data:font/ttf;base64,${data[i]})}`).join('');

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0;visibility:hidden';
  document.body.appendChild(frame);
  try {
    const d = frame.contentDocument as Document;
    d.open();
    d.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${faces}${css}</style></head><body>${pagesHtml}</body></html>`);
    d.close();
    await Promise.all(names.map((n) => d.fonts.load(`16px "${n}"`, 'Aé')));
    await d.fonts.ready;
    await Promise.all([...d.images].map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))))));
    fit(d);

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    names.forEach((n, i) => {
      pdf.addFileToVFS(`${n}.ttf`, data[i]);
      pdf.addFont(`${n}.ttf`, n, 'normal');
    });
    [...d.querySelectorAll<HTMLElement>('.page')].forEach((page, i) => {
      if (i) pdf.addPage();
      drawPage(pdf, page, d);
    });
    return pdf;
  } finally {
    frame.remove();
  }
}

function drawPage(pdf: jsPDF, page: HTMLElement, d: Document): void {
  const o = page.getBoundingClientRect();
  const win = d.defaultView as Window & typeof globalThis;
  const X = (x: number) => (x - o.left) * MM;
  const Y = (y: number) => (y - o.top) * MM;

  const visit = (el: HTMLElement) => {
    const s = win.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (s.display === 'none') return;
    if (el.classList.contains('em')) return emoji(pdf, el, s, r, d, X, Y);
    if (el instanceof win.HTMLImageElement) {
      const rad = parseFloat(s.borderTopLeftRadius) || 0;
      pdf.addImage(raster(d, r.width, r.height, rad, (x) => x.drawImage(el, 0, 0, r.width, r.height), 5), 'PNG', X(r.left), Y(r.top), r.width * MM, r.height * MM, 'logo', 'FAST');
      return;
    }
    box(pdf, el, s, r, d, X, Y);
    for (const n of [...el.childNodes]) {
      if (n instanceof win.HTMLElement) visit(n);
      else if (n.nodeType === 3 && n.textContent?.trim()) text(pdf, n as Text, s, d, X, Y);
    }
  };
  visit(page);
}

function raster(d: Document, w: number, h: number, radius: number, paint: (x: CanvasRenderingContext2D) => void, k = 2, jpeg = false): string {
  const c = d.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext('2d') as CanvasRenderingContext2D;
  x.scale(k, k);
  if (radius) {
    const q = Math.min(radius, h / 2, w / 2);
    x.beginPath();
    x.moveTo(q, 0);
    x.arcTo(w, 0, w, h, q);
    x.arcTo(w, h, 0, h, q);
    x.arcTo(0, h, 0, 0, q);
    x.arcTo(0, 0, w, 0, q);
    x.clip();
  }
  paint(x);
  return jpeg ? c.toDataURL('image/jpeg', 0.93) : c.toDataURL('image/png');
}

/** Dégradé CSS à l'angle donné. */
function linear(x: CanvasRenderingContext2D, w: number, h: number, deg: number, stops: [number, string][]) {
  const a = (deg * Math.PI) / 180;
  const len = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  const dx = (Math.sin(a) * len) / 2;
  const dy = (-Math.cos(a) * len) / 2;
  const g = x.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
  stops.forEach(([p, c]) => g.addColorStop(p, c));
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
}
function halo(x: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, rgb: string, alpha: number) {
  x.save();
  x.translate(cx, cy);
  x.scale(rx, ry);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g;
  x.fillRect(-1, -1, 2, 2);
  x.restore();
}

type Map1 = (n: number) => number;

function box(pdf: jsPDF, el: HTMLElement, s: CSSStyleDeclaration, r: DOMRect, d: Document, X: Map1, Y: Map1): void {
  const [x, y, w, h] = [X(r.left), Y(r.top), r.width * MM, r.height * MM];
  if (el.classList.contains('hero')) {
    const mm = 1 / MM;
    const img = raster(d, r.width, r.height, 0, (c) => {
      linear(c, r.width, r.height, 160, [[0, '#2a0b55'], [0.45, '#3a0f78'], [1, '#1c0640']]);
      halo(c, r.width - 40 * mm, 20 * mm, 70 * mm, 60 * mm, '140,70,230', 0.45);
      halo(c, 30 * mm, r.height + 5 * mm, 60 * mm, 45 * mm, '10,0,30', 0.6);
      // lueur du titre, comme le text-shadow d'origine
      const t = el.querySelector<HTMLElement>('.title');
      if (t) {
        const ts = (d.defaultView as Window).getComputedStyle(t);
        const tr = t.getBoundingClientRect();
        const size = parseFloat(ts.fontSize);
        c.font = `${size}px BlackItalic`;
        c.fillStyle = '#ead9ff';
        c.shadowColor = 'rgba(190,130,255,.75)';
        c.shadowBlur = 36;
        const lh = parseFloat(ts.lineHeight);
        const base = tr.top - r.top + lh / 2 + size * (ASCENT - 0.544);
        c.fillText(t.dataset.main ?? '', tr.left - r.left, base);
      }
    }, 2, true);
    pdf.addImage(img, 'JPEG', x, y, w, h, undefined, 'FAST');
    return;
  }
  const rad = Math.min((parseFloat(s.borderTopLeftRadius) || 0) * MM, h / 2, w / 2);
  if (el.classList.contains('main')) {
    pdf.addImage(raster(d, r.width, r.height, rad / MM, (c) => linear(c, r.width, r.height, 150, [[0, '#5a1fae'], [1, '#2c0a63']]), 3), 'PNG', x, y, w, h, 'statmain', 'FAST');
    return;
  }
  const bg = rgba(s.backgroundColor);
  const left = parseFloat(s.borderLeftWidth) || 0;
  const thin = parseFloat(s.borderTopWidth) || 0;
  if (!bg[3] && !thin) return;
  if (left > 2) {
    // filet violet à gauche, recouvert par la carte blanche
    const c = rgba(s.borderLeftColor);
    const b = rgba(s.borderTopColor);
    pdf.setFillColor(c[0], c[1], c[2]);
    pdf.roundedRect(x, y, rad * 3, h, rad, rad, 'F');
    pdf.setFillColor(bg[0], bg[1], bg[2]);
    pdf.setDrawColor(b[0], b[1], b[2]);
    pdf.setLineWidth(0.2);
    pdf.roundedRect(x + left * MM, y + 0.1, w - left * MM - 0.1, h - 0.2, rad * 0.75, rad * 0.75, 'FD');
    return;
  }
  if (bg[3]) pdf.setFillColor(bg[0], bg[1], bg[2]);
  if (thin) {
    const c = rgba(s.borderTopColor);
    pdf.setDrawColor(c[0], c[1], c[2]);
    pdf.setLineWidth(0.2);
  }
  const mode = bg[3] ? (thin ? 'FD' : 'F') : 'S';
  if (rad > 0.05) pdf.roundedRect(x, y, w, h, rad, rad, mode);
  else pdf.rect(x, y, w, h, mode);
}

function text(pdf: jsPDF, n: Text, s: CSSStyleDeclaration, d: Document, X: Map1, Y: Map1): void {
  const size = parseFloat(s.fontSize);
  const c = rgba(s.color);
  pdf.setFont(s.fontFamily.replace(/["']/g, '').split(',')[0].trim(), 'normal');
  pdf.setFontSize(size * 0.75);
  pdf.setTextColor(c[0], c[1], c[2]);
  const spacing = (parseFloat(s.letterSpacing) || 0) * MM;
  const t = n.textContent ?? '';
  const range = d.createRange();
  let line = '';
  let left = 0;
  let top = -1e9;
  const flush = () => {
    const out = line.replace(/\s+$/, '');
    if (out) pdf.text(out, X(left), Y(top) + ASCENT * size * MM, spacing ? { charSpace: spacing } : {});
    line = '';
  };
  for (let i = 0; i < t.length; i++) {
    range.setStart(n, i);
    range.setEnd(n, i + 1);
    const r = range.getClientRects()[0];
    if (!r || (!r.width && /\s/.test(t[i]))) continue;
    if (Math.abs(r.top - top) > size * 0.5) {
      flush();
      top = r.top;
      left = r.left;
      if (/\s/.test(t[i]) && t[i] !== '\u00a0') {
        left = r.right;
        continue;
      }
    }
    line += /\s/.test(t[i]) ? ' ' : t[i];
  }
  flush();
}

/** Emojis (et « ≈ », absent de la police) : dessinés par le navigateur puis insérés en image. */
function emoji(pdf: jsPDF, el: HTMLElement, s: CSSStyleDeclaration, r: DOMRect, d: Document, X: Map1, Y: Map1): void {
  const size = parseFloat(s.fontSize);
  const w = r.width + size * 0.3;
  const h = size * 1.5;
  const img = raster(d, w, h, 0, (x) => {
    x.font = `${s.fontWeight} ${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    x.fillStyle = s.color;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(el.textContent ?? '', w / 2, h / 2 + size * 0.04);
  }, 5);
  pdf.addImage(img, 'PNG', X(r.left + r.width / 2 - w / 2), Y(r.top + r.height / 2 - h / 2), w * MM, h * MM, `em${el.textContent}${Math.round(size)}`, 'FAST');
}
