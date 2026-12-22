// Gezeichnete Szenen: Logo, Stube, Landkarte und je Ort ein Rundbild. Farben und dunkle Kontur wie in
// der Spielgrafik. Klasse `o` = ohne Kontur, `l` = nur Linie.
import type { WorldId } from '../shared/types'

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
const zug = (klasse: string, dy = 0) =>
  BUCHSTABEN.map(
    (b) =>
      `<path class="${klasse}" transform="translate(${b.x} ${b.y + dy}) rotate(${b.dreh} 36 50)" d="${b.d}"/>`,
  ).join('')

export const LOGO = svg(
  '-8 0 548 172',
  `<defs><linearGradient id="logo" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="110">
    <stop offset=".62" stop-color="#ffcf45"/><stop offset=".62" stop-color="#f59d23"/></linearGradient></defs>
  ${zug('logo-tief', 12)}${zug('logo-rand')}${zug('logo-weiss')}${zug('logo-farbe')}
  <path class="logo-glanz" d="M27 58v26M137 60q3-16 16-22M257 60v22M404 48v24M464 74l6-16"/>`,
  '',
)

/** Das Haus aus dem Garten: Walmdach, Lukarne, Erker, Veranda. */
const HAUS = `
  <path fill="#c9c2b4" d="M112 146h98v12h-98z"/>
  <path fill="#fff0cf" d="M116 88h90v60h-90z"/>
  <path fill="#b8443c" d="M104 90l28-42h58l28 42z"/>
  <path fill="#8f2f31" class="o" d="M112 86l5-8h88l5 8z"/>
  <path fill="#d8836a" d="M183 34h11v26h-11z"/>
  <path fill="#fff0cf" d="M144 84V62h34v22z"/>
  <path fill="#c9544a" d="M138 65l23-19 23 19z"/>
  <path fill="#7cc6ea" d="M150 67h8v12h-8zM164 67h8v12h-8z"/>
  <path fill="#7cc6ea" d="M126 98h11v15h-11zM185 98h11v15h-11zM126 124h11v15h-11zM185 124h11v15h-11z"/>
  <path fill="#4f8f5b" d="M119 98h7v15h-7zM137 98h6v15h-6zM179 98h6v15h-6zM196 98h7v15h-7z"/>
  <path fill="#ffe2ad" d="M147 116h28v31h-28z"/><path fill="#fff8e6" d="M144 108h34v9h-34z"/>
  <path fill="#7cc6ea" d="M151 122h9v16h-9zM163 122h9v16h-9z"/>`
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

const ORTE: Record<WorldId, string> = {
  haus: `<path class="o" fill="#a9c3a0" d="M0 0h320v200H0z"/><path class="o" fill="#9ab690" d="M60 0h14v150H60zM100 0h14v150h-14zM206 0h14v150h-14zM246 0h14v150h-14z"/>
    <path fill="#d39a62" d="M-5 146h330v60H-5z"/><path class="l" stroke="#b67b46" d="M0 164h320M0 184h320M100 146v18M190 164v20"/>
    <path fill="#8fd6f5" d="M112 18h96v78h-96z"/><path class="o" fill="#8ccf6b" d="M114 76q26-20 50-4t42-6v28h-92z"/>${wolke(128, 38, 0.7)}
    <path class="l" stroke="#fff" stroke-width="6" d="M160 20v74M113 56h94"/><path fill="none" d="M112 18h96v78h-96z"/>
    <path fill="#fff6e0" d="M104 10h22q2 50-18 84zM216 10h-22q-2 50 18 84z"/>
    <path fill="#c9b189" d="M92 98q0-10 10-10h116q10 0 10 10v40H92z"/>
    <path fill="#e2cfa6" d="M98 116h62v24H98zM160 116h62v24h-62z"/>
    <path fill="#d8c295" d="M84 112q12-8 18 4v38H82zM236 112q-12-8-18 4v38h20z"/><path fill="#d8c295" d="M98 138h124v16H98z"/>
    <path fill="#a9d4f2" d="M176 86h34l4 46q-20 8-40 0z"/><path class="l" stroke="#fff" stroke-width="4" d="M175 122q20 7 38 0"/>`,
  garten: `<path class="o" fill="#8fd6f5" d="M0 0h320v200H0z"/><circle class="o" cx="236" cy="38" r="17" fill="#fff0a8"/>${wolke(70, 40)}
    <path fill="#a6dc86" d="M-5 128q80-34 160-8t170-10v100H-5z"/>${HAUS}
    <path fill="#74c25a" d="M-5 158q90-18 170-4t160-6v60H-5z"/>
    <path fill="#e9d9b4" d="M150 152h20q0 16 26 48h-70q24-30 24-48z"/>
    <path fill="#fff6e0" d="M62 142l6-7 6 7v32H62zM82 140l6-7 6 7v32H82zM226 138l6-7 6 7v32h-12zM246 138l6-7 6 7v32h-12z"/>
    <circle cx="110" cy="178" r="9" fill="#d9ec4a"/><path class="l" stroke="#fff" d="M104 172q7 6 1 13"/>`,
  wald: `<path class="o" fill="#ffd89a" d="M0 0h320v200H0z"/><path class="o" fill="#f2b76a" d="M0 90q40-44 80-10t80-20 80 20 80-10v130H0z"/>
    ${tanne(84, 150, 1.5, '#4d8a56')}${laubbaum(232, 154, 1.35, '#e0632f', '#f58d4a')}${laubbaum(130, 148, 1.2, '#f0a22e', '#ffc860')}${tanne(184, 150, 1.25, '#5f9c5c')}
    <path fill="#8a9c3c" d="M-5 150q80-18 160-4t170-6v70H-5z"/><path fill="#6d7f30" class="o" d="M0 178q90-14 170-2t150-4v30H0z"/>
    <path fill="#8a5a3a" d="M130 172q0-12 12-12h40q12 0 12 12v6h-64z"/><ellipse cx="186" cy="169" rx="9" ry="10" fill="#e5bd88"/>
    <path fill="#e0632f" d="M88 176q8-10 18-4-6 10-18 4zM214 182q10-8 18 0-10 8-18 0z"/><path fill="#f0a22e" d="M110 188q8-8 16-2-8 8-16 2z"/>`,
  bach: `<path class="o" fill="#a5e3f2" d="M0 0h320v200H0z"/>${wolke(180, 32)}
    <path fill="#5fae6a" d="M-5 110q50-70 100-30t70-20 70 26 90-16v80H-5z"/><path class="o" fill="#4a9659" d="M40 98q14-22 30-22-6 14 0 22zM200 92q18-16 32-12-10 10-8 18z"/>
    <path fill="#8fd06f" d="M-5 118q90-20 170-6t160-8v30H-5z"/>
    <path fill="#3fb4d8" d="M-5 128q80 10 165 2t165 2v75H-5z"/>
    <path class="l" stroke="#d8f6ff" d="M76 146q10-7 20 0t20 0M196 142q10-7 20 0t20 0M90 184q10-7 20 0t20 0M190 186q10-7 20 0t20 0"/>
    <path fill="#e0438f" d="M96 158q64-16 130-2 8 4-2 8-62 12-126 2-8-4-2-8z"/><path class="l" stroke="#ffb3d6" d="M108 158q50-9 100-3"/>
    <path fill="#74b84f" d="M46 150q6-30 24-22 14-14 22 4 12 2 8 18zM232 146q2-20 18-16 12-10 20 6 8 2 6 12z"/>`,
  dorf: `<path class="o" fill="#9bdcf4" d="M0 0h320v200H0z"/>${wolke(90, 26, 0.9)}<path fill="#8fce74" d="M-5 110q80-50 160-20t170-6v70H-5z"/>
    <path fill="#ffe3b3" d="M66 88h58v72H66z"/><path fill="#d2583f" d="M56 92l39-40 39 40z"/><path fill="#7cc6ea" d="M76 102h13v16H76zM100 102h13v16h-13z"/><path fill="#8a5a3a" d="M86 132h18v28H86z"/>
    <path fill="#fff6e0" d="M130 74h48v86h-48z"/><path fill="#b8443c" d="M122 78l32-46 32 46z"/><path fill="#7cc6ea" d="M147 88h14v18h-14z"/><circle cx="154" cy="64" r="8" fill="#fff"/><path class="l" d="M154 60v4l3 2"/>
    <path fill="#f5c08a" d="M184 94h64v66h-64z"/><path fill="#d2583f" d="M174 98l42-34 42 34z"/><path fill="#7cc6ea" d="M196 108h13v16h-13zM222 108h13v16h-13z"/>
    <path fill="#4f9a52" d="M184 160v-34q8-8 8 6 10 0 4 12 8 6 0 16z"/>
    <path fill="#cfc7b8" d="M-5 156h330v50H-5z"/><path class="l" stroke="#a89f90" d="M70 176h24M214 182h26M86 190h18"/>
    <path fill="#a9a39a" d="M150 132h12v34h-12z"/><path fill="#8f8a83" d="M120 162h74l-7 24h-60z"/><path fill="#5fc4ea" d="M124 162h66l-2 6h-62z"/><path class="l" stroke="#5fc4ea" stroke-width="5" d="M163 140q14 2 14 20"/>`,
  berge: `<path class="o" fill="#b9def5" d="M0 0h320v200H0z"/>
    <path fill="#8ba6d6" d="M-10 150 70 48l54 66 46-88 58 78 34-34 80 80z"/>
    <path fill="#fff" d="M70 48l25 31-13-3-10 10-12-10-12 2zM170 26l30 41-14-4-14 12-12-14-13 5zM262 70l18 18-12 0-7 7-10-14z"/>
    ${tanne(78, 158, 1.25, '#4b8a78', true)}${tanne(240, 160, 1.45, '#3f7d70', true)}${tanne(212, 154, 0.9, '#5a9a86', true)}
    <path fill="#f4fbff" d="M-5 152q80-20 160-2t170-8v65H-5z"/><path class="o" fill="#cfe6f6" d="M0 182q80-14 170 0t150-6v26H0z"/>
    <path fill="#8d8f9c" d="M128 158q6-22 26-18 20-6 28 18z"/><path fill="#fff" d="M133 148q8-12 21-8 14-4 22 8-10-3-16 2-12-6-27-2z"/>
    <g class="o" fill="#fff"><circle cx="90" cy="40" r="3"/><circle cx="130" cy="20" r="2.5"/><circle cx="216" cy="36" r="3"/><circle cx="244" cy="100" r="3"/><circle cx="118" cy="96" r="2.5"/><circle cx="196" cy="110" r="3"/></g>`,
}

export const ort = (welt: WorldId) => svg('60 0 200 200', ORTE[welt])
/** Dieselbe Szene in ganzer Breite, für die Bilder der Geschichte. */
export const ortBreit = (welt: WorldId) => svg('0 0 320 200', ORTE[welt])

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
    <path fill="#7f9fce" d="M458 164l44-52 32 34 34-60 48 68 22-22 84 60v32H458z"/>
    <path fill="#fff" d="M568 86l22 31-10-2-10 8-9-9-8 2zM502 112l12 13-8 0-6 5-7-7z"/>
    <path fill="#a6dc86" d="M458 176q66-34 132-8t132-10v66H458z"/><path fill="#74c25a" d="M458 204q66-20 132-4t132-6v30H458z"/>
    <path class="l" stroke="#fffaf0" stroke-width="11" d="M590 32v192M458 120h264"/><path class="l" d="M584 32v82M596 32v82M584 126v98M596 126v98M458 114h126M458 126h126M596 114h126M596 126h126"/>
    <path fill="none" stroke="#fffaf0" stroke-width="14" d="M456 30h268v196H456z"/><path fill="none" d="M449 23h282v210H449zM463 37h254v182H463z"/></g>
  <path fill="#8a5a3a" d="M420 8h340v9H420z"/>
  <path fill="#f2778f" d="M428 16h62q8 110-34 212h-30q10-110 2-212z"/><path class="o" fill="#d95676" d="M444 18h12q4 110-14 208h-8q16-100 10-208z"/>
  <path fill="#f2778f" d="M752 16h-62q-8 110 34 212h30q-10-110-2-212z"/><path class="o" fill="#d95676" d="M736 18h-12q-4 110 14 208h8q-16-100-10-208z"/>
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
  <path fill="#4db9de" d="M404 214q44 0 30 30t-10 60 26 76h-104q-10-50 14-82t44-84z"/><path class="l" stroke="#d8f6ff" d="M402 268q8-6 16 0t16 0M376 320q8-6 16 0t16 0"/>
  <path class="o" fill="#fff" fill-opacity=".9" d="M600 218q60-8 205 0v160H690q-80-30-52-80t-38-80z"/>
  ${tanne(782, 236, 1, '#3f7d70', true)}${tanne(640, 226, 0.7, '#5a9a86', true)}
  <path fill="#6fb850" d="M-5 322q90-30 190-2t176 66v20H-5z"/><path fill="#e9f5fc" d="M560 384q70-54 245-38v40H560z"/>
  ${laubbaum(20, 340, 0.9, '#5fae4b', '#86cf6b')}`,
)
