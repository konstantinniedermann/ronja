// Gezeichnete Szenen: Logo, Stube und Landkarte. Farben und dunkle Kontur wie in der Spielgrafik.
// Klasse `o` = ohne Kontur, `l` = nur Linie.
const svg = (box: string, inhalt: string, rest = 'preserveAspectRatio="xMidYMid slice"') =>
  `<svg viewBox="${box}" ${rest}>${inhalt}</svg>`

/** Buchstaben als dicke runde Züge, unabhängig von den Schriften auf dem Gerät. */
const BUCHSTABEN = [
  { x: 24, y: 34, dreh: -5, d: 'M0 100V4h30a27 27 0 0 1 0 54H0M30 58l32 42' },
  { x: 128, y: 26, dreh: 3, d: 'M42 2C16 2 2 24 2 52s14 48 40 48 40-20 40-48S68 2 42 2z' },
  { x: 254, y: 34, dreh: -2, d: 'M0 100V4l62 92V2' },
  { x: 356, y: 28, dreh: 4, d: 'M48 2v66q0 32-26 32-20 0-24-20' },
  { x: 440, y: 34, dreh: -3, d: 'M0 100 36 4l38 96M14 68h46' },
]
/** «J&R» im selben Zug, klein neben dem Namen. */
const KUERZEL = [
  { x: 0, y: 0, dreh: -5, d: 'M44 2v66q0 32-24 32-18 0-22-18' },
  {
    x: 88,
    y: 0,
    dreh: 3,
    d: 'M80 100 20 34C10 16 20 0 37 0s26 20 10 32L18 52C-8 72 4 100 32 100c24 0 40-18 46-44',
  },
  { x: 212, y: 0, dreh: -3, d: 'M0 100V4h30a27 27 0 0 1 0 54H0M30 58l32 42' },
]
const zug = (klasse: string, dy = 0, buchstaben = BUCHSTABEN) =>
  buchstaben
    .map(
      (b) =>
        `<path class="${klasse}" transform="translate(${b.x} ${b.y + dy}) rotate(${b.dreh} 36 50)" d="${b.d}"/>`,
    )
    .join('')

export const LOGO = svg(
  '-8 0 688 172',
  `<defs><linearGradient id="logo" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="110">
    <stop offset=".62" stop-color="#ffcf45"/><stop offset=".62" stop-color="#f59d23"/></linearGradient></defs>
  ${zug('logo-tief', 12)}${zug('logo-rand')}${zug('logo-weiss')}${zug('logo-farbe')}
  <path class="logo-glanz" d="M27 58v26M137 60q3-16 16-22M257 60v22M404 48v24M464 74l6-16"/>
  <g transform="translate(546 74) scale(.49)">${zug('logo-tief', 14, KUERZEL)}${zug('logo-rand', 0, KUERZEL)}${zug('logo-weiss', 0, KUERZEL)}${zug('logo-farbe', 0, KUERZEL)}</g>`,
  '',
)

const wolke = (x: number, y: number, s = 1) =>
  `<path class="o wolke" fill="#fff" transform="translate(${x} ${y}) scale(${s})" d="M0 18a10 10 0 0 1 6-18 15 15 0 0 1 28-2 11 11 0 0 1 12 20z"/>`
const tanne = (x: number, y: number, s: number, farbe: string, schnee = false) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path fill="#7a5138" d="M-4-8h8V4h-8z"/>
  <path fill="${farbe}" d="M0-66l16 24h-8l14 20h-9l13 18h-52l13-18h-9l14-20h-8z"/>${
    schnee
      ? '<path class="o" fill="#fff" d="M0-62l12 17-7-2-5 5-5-5-7 2zM-15-23l9-13 6 5 6-5 9 13-8-2-7 5-7-5z"/>'
      : ''
  }</g>`
const laubbaum = (x: number, y: number, s: number, farbe: string, hell: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path fill="#7a5138" d="M-5 0l2-36h7l2 36z"/>
  <path fill="${farbe}" d="M-22-30a18 18 0 0 1-2-32 24 24 0 0 1 44-10 19 19 0 0 1 6 36q-10 14-26 8-12 6-22-2z"/>
  <path class="o" fill="${hell}" d="M-16-52a16 16 0 0 1 24-20q-16 2-24 20z"/></g>`

/** Stube für den Titel, 800 × 375. Ronja sitzt in der Mitte des Sofas (`.am-fenster`). */
export const STUBE = svg(
  '0 0 800 375',
  `<path class="o" fill="#a9c3a0" d="M0 0h800v375H0z"/>
  <path class="o" fill="#9dba93" d="${Array.from({ length: 14 }, (_, i) => `M${i * 60} 0h26v300h-26z`).join('')}"/>
  <path fill="#d39a62" d="M-5 300h810v80H-5z"/><path fill="#fff6e0" d="M-5 288h810v14H-5z"/>
  <path class="l" stroke="#b67b46" d="M0 326h800M0 352h800M90 302v24M330 302v24M210 326v26M500 326v26M760 326v26"/>
  <ellipse class="o" cx="597" cy="342" rx="190" ry="12" fill="#a87040"/>
  <g transform="translate(73 36) scale(.88)"><g><path fill="#8fd6f5" d="M456 30h268v196H456z"/>
    <circle class="o" cx="678" cy="70" r="20" fill="#fff0a8"/>
    <g class="ziehend">${wolke(480, 66, 1.2)}${wolke(610, 96, 0.9)}</g>
    <path class="o" fill="#b9dba6" d="M458 178q30-22 60-6 16-26 46-14 30-20 58 6 26-20 52-2 26-12 48 6v58H458z"/><path class="o" fill="#93c67c" d="M458 206q22-22 48-8 20-20 46-2 24-14 44 4 26-20 50-2 24-16 42 0 16-10 34 0v28H458z"/>
    <path class="l" stroke="#fffaf0" stroke-width="11" d="M590 32v192M458 120h264"/><path class="l" d="M584 32v82M596 32v82M584 126v98M596 126v98M458 114h126M458 126h126M596 114h126M596 126h126"/>
    <path fill="none" stroke="#fffaf0" stroke-width="14" d="M456 30h268v196H456z"/><path fill="none" d="M449 23h282v210H449zM463 37h254v182H463z"/></g>
  <path fill="#8a5a3a" d="M420 8h340v9H420z"/>
  <path fill="#f3e6c8" d="M428 16h62q8 110-34 212h-30q10-110 2-212z"/><path class="o" fill="#dfcda3" d="M444 18h12q4 110-14 208h-8q16-100 10-208z"/>
  <path fill="#f3e6c8" d="M752 16h-62q-8 110 34 212h30q-10-110-2-212z"/><path class="o" fill="#dfcda3" d="M736 18h-12q-4 110 14 208h8q-16-100-10-208z"/>
  <path fill="#7a5138" d="M420 330h16v16h-16zM752 330h16v16h-16z"/>
  <path fill="#c2a97e" d="M412 246q0-26 24-26h316q24 0 24 26v62H412z"/>
  <path fill="#e6d4ac" d="M424 262q80-9 170 0v44H424zM594 262q90-9 170 0v44H594z"/><path class="o" fill="#d2bc8e" d="M426 292h166v12H426zM596 292h166v12H596z"/>
  <path fill="#d8c295" d="M396 262q2-20 22-20t22 20v72h-44zM792 262q-2-20-22-20t-22 20v72h44z"/><path fill="#d8c295" d="M438 304h312v30H438z"/>
  <path fill="#a9d4f2" d="M660 216h70l6 88q8 22 2 34-42 10-84 0-4-60 6-122z"/><path class="o" fill="#8bc0e6" d="M716 219h12l6 88q8 20 3 29l-14 3q4-60-7-120z"/>
  <path class="l" stroke="#fff" stroke-width="5" d="M654 316q42 9 84 0M653 326q42 9 86 0"/>
  <path class="o" fill="#fff" d="M690 282c-13-9-16-14-16-19a8 8 0 0 1 16-2 8 8 0 0 1 16 2c0 5-3 10-16 19z"/></g>`,
  'preserveAspectRatio="none"',
)

/** Landschaft hinter der Levelauswahl: vom Garten links bis in den Schnee rechts. */
export const LANDSCHAFT = svg(
  '0 0 800 375',
  `<path class="o" fill="#93d8f5" d="M0 0h800v375H0z"/>
  <g class="ziehend">${wolke(70, 60, 1.5)}${wolke(330, 44, 1.2)}${wolke(520, 92, 0.9)}</g>
  <path fill="#8ba6d6" d="M470 240l80-154 40 60 64-88 62 90 34-36 60 76v80z"/>
  <path fill="#fff" d="M654 58l34 50-15-4-16 13-13-14-13 4zM550 86l22 33-13-3-10 9-10-9-9 2zM750 112l22 28-12-2-8 8-12-14z"/>
  <path fill="#b2e08f" d="M-5 180q110-60 230-24t230-6 180 20 170-16v230H-5z"/>
  ${tanne(196, 176, 0.8, '#5f9c5c')}${tanne(222, 180, 1, '#4d8a56')}${laubbaum(256, 184, 0.8, '#e0632f', '#f58d4a')}${laubbaum(296, 178, 0.7, '#f0a22e', '#ffc860')}
  <path fill="#8dcb68" d="M-5 236q130-40 270-12t270-10 270 6v160H-5z"/>
  <!-- Frei bleiben: die Sterne unter jedem Ort (ORTE in levelauswahl.ts) -->
  <path fill="#4db9de" d="M440 240q44 0 30 30t-10 50 26 76h-104q-10-50 14-76t44-80z"/><path class="l" stroke="#d8f6ff" d="M436 290q8-6 16 0t16 0M410 338q8-6 16 0t16 0"/>
  <path class="o" fill="#fff" fill-opacity=".9" d="M600 218q60-8 205 0v160H690q-80-30-52-80t-38-80z"/>
  ${tanne(793, 236, 1, '#3f7d70', true)}${tanne(690, 334, 0.7, '#5a9a86', true)}
  <path fill="#6fb850" d="M-5 322q90-30 190-2t176 66v20H-5z"/><path fill="#e9f5fc" d="M560 384q70-54 245-38v40H560z"/>
  ${laubbaum(20, 340, 0.9, '#5fae4b', '#86cf6b')}`,
)
