// Gezeichnete Symbole im Comic-Stil der Spielgrafik. Was die Grafik gerendert liefert, geht vor.
import type { UiArt } from '../shared/types'
import { symbolBild } from './bilder'

const STERN = 'M24 4l6 12.6 13.8 1.8-10.1 9.5 2.5 13.7L24 35l-12.2 6.6 2.5-13.7L4.2 18.4 18 16.6z'
const KISSEN = 'M8 12q16 4 32 0 4 12 0 25-16-4-32 0-4-12 0-25z'
const HERZ = 'M24 41C10 31 5 24 5 16.5a9.5 9.5 0 0 1 19-2.5 9.5 9.5 0 0 1 19 2.5C43 24 38 31 24 41z'
const LAUTSPRECHER = '<path fill="#fff6e0" d="M6 18h8l11-9v30l-11-9H6z"/>'
/** Zwei verbundene Noten, deutlich anders als der Lautsprecher der Geräusche */
const NOTEN = '<path fill="#fff6e0" d="M16 11 40 5v25a6 5 0 1 1-5-5V15l-14 3.5V36a6 5 0 1 1-5-5z"/>'
const linie = (d: string) => `<path fill="none" d="${d}"/>`
/** Dicke Linie mit Kontur, für Pfeile und Zeichen. */
const strich = (d: string, farbe = '#fff') =>
  `<path fill="none" stroke-width="12" d="${d}"/><path fill="none" stroke="${farbe}" stroke-width="5.5" d="${d}"/>`

const FORMEN = {
  stern: `<path fill="#ffc93c" d="${STERN}"/><path fill="#fff3b8" stroke="none" d="M23 11l-3.6 7.5-7 1z"/>`,
  stern_leer: `<path fill="#6d87a0" fill-opacity=".45" d="${STERN}"/>`,
  herz: `<path fill="#f4607f" d="${HERZ}"/><path fill="none" stroke="#ffd0da" d="M12 18q0-5 4-5.5"/>`,
  knochen:
    '<path fill="#fff6e0" d="M15 27 27 15c-3-6 5-11 8-5 6 2 4 10-2 9L20 32c3 6-5 11-8 5-6-2-3-11 3-10z"/>',
  kissen: `<path fill="#f4607f" d="${KISSEN}"/><path fill="#ffd0da" stroke="none" d="M24 31c-6-4-7-6-7-8.5a3.6 3.6 0 0 1 7-1 3.6 3.6 0 0 1 7 1c0 2.5-1 4.5-7 8.5z"/>`,
  ton_an: LAUTSPRECHER + linie('M31 17q6 7 0 14M36 11q11 13 0 26'),
  ton_aus: LAUTSPRECHER + strich('M32 18l10 12M42 18 32 30', '#f4607f'),
  musik_an: NOTEN,
  musik_aus:
    `<g transform="translate(-6 3) scale(.86)">${NOTEN}</g>` + strich('M33 28l10 12M43 28 33 40', '#f4607f'),
  spielen: '<path fill="#fff6e0" d="M15 8.5 39 24 15 39.5z"/>',
  weiter: strich('M9 24h27M26 12l12 12-12 12'),
  zurueck: strich('M39 24H12M22 12 10 24l12 12'),
  schliessen: strich('M13 13l22 22M35 13 13 35'),
  plus: strich('M24 10v28M10 24h28'),
  nochmal: strich('M36 15a15 15 0 1 0 3 13M38 6v11H27'),
  pokal:
    linie('M13 12H6q0 11 9 12M35 12h7q0 11-9 12') +
    '<path fill="#ffc93c" d="M12 6h24v12q0 12-12 12T12 18zM21 30h6v6h-6zM14 36h20v6H14z"/><path fill="none" stroke="#fff3b8" d="M17 11v8"/>',
  teilen:
    linie('M15 24 33 13M15 24l18 11') +
    '<circle cx="13" cy="24" r="6.5" fill="#ffc93c"/><circle cx="34" cy="12" r="6.5" fill="#f4607f"/><circle cx="34" cy="36" r="6.5" fill="#67b84f"/>',
  karte:
    '<path fill="#9ad27c" d="M5 11l12-4 14 5 12-4v29l-12 4-14-5-12 4z"/><path fill="none" d="M17 7v29M31 12v29"/><path fill="none" stroke="#f4607f" d="M10 28q6-9 12-3t14-8"/>',
  buch: '<path fill="#fff6e0" d="M24 12Q14 6 5 9v28q10-3 19 3 9-6 19-3V9q-9-3-19 3z"/><path fill="none" d="M24 12v28M10 17q5-1 9 1M10 24q5-1 9 1M29 18q4-2 9-1M29 25q4-2 9-1"/>',
  schloss:
    '<path fill="none" stroke-width="9" d="M15 22v-6a9 9 0 0 1 18 0v6"/><path fill="none" stroke="#dfe6ea" stroke-width="3.5" d="M15 22v-6a9 9 0 0 1 18 0v6"/><rect x="9" y="21" width="30" height="21" rx="6" fill="#ffc93c"/><path d="M24 29v5"/>',
  pfote:
    '<g stroke="none"><ellipse cx="11" cy="21" rx="4.5" ry="6" transform="rotate(-24 11 21)"/><ellipse cx="19.5" cy="12" rx="4.5" ry="6.5"/><ellipse cx="29.5" cy="12" rx="4.5" ry="6.5"/><ellipse cx="37.5" cy="21" rx="4.5" ry="6" transform="rotate(24 37.5 21)"/><path d="M24.5 22c7 0 13 9 11 14.5-1.6 4.5-7 2.5-11 2.5s-9.4 2-11-2.5C11.5 31 17.5 22 24.5 22z"/></g>',
  uhr: '<path fill="#f4607f" d="M20 3h8v7h-8z"/><circle cx="24" cy="26" r="16.5" fill="#fff6e0"/><path fill="none" d="M24 16v10l6 5"/>',
  geraet:
    '<rect x="8" y="5" width="32" height="37" rx="6" fill="#fff"/><circle cx="24" cy="27" r="9.5" fill="#6cb8f0"/><path fill="none" d="M20 24l3 3m0-3-3 3M26 24l3 3m0-3-3 3M20 32q4-3 8 0M13 11h8"/>',
  serie:
    '<path fill="#ff8a3c" d="M27 3 9 27h12l-3 18 21-26H26z"/><path fill="#ffd98a" stroke="none" d="M24 11 14.5 24H20z"/>',
  schild:
    '<path fill="#67b84f" d="M24 4q8 5 17 5 1 25-17 35Q6 34 7 9q9 0 17-5z"/>' + strich('M16 24l6 6 11-12'),
  handy:
    '<rect x="13" y="4" width="22" height="40" rx="5" fill="#fff6e0"/><rect x="17" y="10" width="14" height="25" fill="#8fd3f4"/><path d="M23 39.5h2"/>',
} satisfies Partial<Record<UiArt, string>> & Record<string, string>

export type SymbolName = keyof typeof FORMEN

export function symbol(name: SymbolName, klasse = ''): HTMLSpanElement {
  const el = document.createElement('span')
  el.className = `symbol ${klasse}`
  el.setAttribute('aria-hidden', 'true')
  const gerendert = symbolBild(name)
  if (gerendert) {
    const bild = new Image()
    bild.src = gerendert
    bild.alt = ''
    el.append(bild)
  } else el.innerHTML = `<svg viewBox="0 0 48 48">${FORMEN[name]}</svg>`
  return el
}
