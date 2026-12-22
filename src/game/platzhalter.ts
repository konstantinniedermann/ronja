// Einfache Formen für alles, was im Manifest fehlt oder nicht geladen werden konnte.
// Gleicher Massstab und gleiche Standlinie wie die echten Bilder, darum merkt der Rest des Spiels nichts davon.
import type Phaser from 'phaser'
import type { PlayerAnim, TileArt, UiArt, WorldId } from '../shared/types'
import { TINTE, bogen, fuelle, herzPfad, kasten, oval, strich, type Stift } from './stift'

type Texturen = Phaser.Textures.TextureManager
const TAU = Math.PI * 2

const FARBEN: Record<WorldId, { himmel: [string, string]; fern: string; nah: string; busch: string }> = {
  haus: { himmel: ['#dfe9d6', '#c9d8bf'], fern: '#bccdb2', nah: '#e6d9c2', busch: '#d8c6a6' },
  garten: { himmel: ['#a9ddff', '#eefaff'], fern: '#cfeac2', nah: '#b3dca0', busch: '#97cb84' },
  wald: { himmel: ['#ffe6b8', '#fff6e0'], fern: '#f0d3a0', nah: '#dfb27a', busch: '#c79a66' },
  bach: { himmel: ['#b5e6f5', '#f0fbff'], fern: '#c5e3cf', nah: '#a2d3b4', busch: '#84c09a' },
  dorf: { himmel: ['#ffd9bd', '#fff3e6'], fern: '#eccdb9', nah: '#dcae98', busch: '#c39580' },
  berge: { himmel: ['#a8c8f0', '#eef6ff'], fern: '#dbe7f7', nah: '#c3d6ee', busch: '#aac3e2' },
}
const BODEN: Record<WorldId, { oben: string; unten: string }> = {
  haus: { oben: '#c98d55', unten: '#8d5a3b' },
  garten: { oben: '#64b84c', unten: '#94643f' },
  wald: { oben: '#c9772f', unten: '#6f4a33' },
  bach: { oben: '#4fa55e', unten: '#7f6148' },
  dorf: { oben: '#b9aa9b', unten: '#877a72' },
  berge: { oben: '#f6fbff', unten: '#7c8aa5' },
}

const breiten: Record<string, [number, number]> = {
  geschirrspueler_aktiv: [512, 256],
  backofen_aktiv: [512, 256],
  ziel: [384, 256],
  ziel_umarmt: [384, 256],
  sofa: [320, 192],
  plattform: [352, 128],
  knochen: [128, 128],
  kissen: [128, 128],
  decke: [256, 192],
}

// Ab hier in Weltpixeln, Nullpunkt = Mitte der Standlinie, y nach unten.

function augen(s: Stift, x: number, y: number, art: 'frech' | 'ko') {
  for (const d of [-9, 9]) {
    oval(s, x + d, y, 7, 8, '#fff', 2)
    if (art === 'ko') {
      strich(s, [x + d - 3, y - 3, x + d + 3, y + 3], 2, TINTE)
      strich(s, [x + d + 3, y - 3, x + d - 3, y + 3], 2, TINTE)
    } else {
      oval(s, x + d - 2, y + 1, 3, 4, TINTE, 0)
      strich(s, [x + d - 7, y - (d < 0 ? 11 : 6), x + d + 7, y - (d < 0 ? 6 : 11)], 3, TINTE)
    }
  }
}

function geraet(s: Stift, name: string, t: number) {
  const [art, phase = 'ruhe'] = name.split('_') as [string, string?]
  const mimik = phase === 'ko' ? 'ko' : 'frech'
  s.rotate(phase === 'ko' ? 0.15 : 0)
  if (art === 'waschmaschine') {
    kasten(s, -27, -63, 54, 60, 7, '#f4f8ff')
    oval(s, 0, -24, 17, 17, '#4f9be8')
    oval(s, Math.cos(t * TAU) * 6, -24 + Math.sin(t * TAU) * 6, 6, 5, '#d9efff', 0)
    augen(s, 0, -52, mimik)
  } else if (art === 'tumbler') {
    oval(s, -14, -7, 7, 7, '#5a5666')
    oval(s, 14, -7, 7, 7, '#5a5666')
    oval(s, 0, -31, 26, 24, '#ffc02e')
    oval(s, 0, -22, 12, 7, '#8a2f1d')
    augen(s, 0, -39, mimik)
  } else if (art === 'geschirrspueler') {
    if (phase === 'aktiv') {
      kasten(s, -75, -10, 50, 8, 3, '#e9604f')
      for (const x of [-68, -54, -40]) strich(s, [x, -10, x, -24], 4, '#8a94a0')
    }
    kasten(s, -26, -59, 52, 56, 6, '#3fb8a6')
    kasten(s, -19, -34, 38, 24, 5, phase === 'aktiv' ? '#123f45' : '#6fdccb')
    augen(s, 0, -47, mimik)
  } else {
    if (phase === 'aktiv') {
      s.beginPath()
      s.moveTo(-28, -48)
      for (let i = 0; i <= 8; i++)
        s.lineTo(-34 - i * 11, (i % 2 ? -46 : -38) - Math.sin(t * TAU + i) * 4 + i * 1.5)
      s.lineTo(-126, -24)
      for (let i = 8; i >= 0; i--) s.lineTo(-34 - i * 11, (i % 2 ? -2 : -10) + Math.cos(t * TAU + i) * 3 - i)
      s.closePath()
      fuelle(s, '#ff7a1f')
      oval(s, -62, -24, 34, 10, '#ffe27a', 0)
    }
    kasten(s, -28, -63, 56, 60, 5, phase === 'ruhe' || phase === 'ko' ? '#b52c38' : '#ff5a2c')
    kasten(s, -20, -36, 40, 26, 4, phase === 'ruhe' || phase === 'ko' ? '#3b1e22' : '#ffc23f')
    for (const x of [-14, -4, 6]) {
      s.beginPath()
      s.moveTo(x, -34)
      s.lineTo(x + 8, -34)
      s.lineTo(x + 4, -25)
      fuelle(s, '#fff6e6', 1)
    }
    augen(s, 0, -50, mimik)
  }
}

function mensch(s: Stift, t: number, sitzt: boolean, umarmt: boolean, welt: WorldId) {
  if (sitzt) {
    kasten(s, -70, -56, 140, 44, 10, welt === 'haus' ? '#d9c9a5' : '#b87a41')
    kasten(s, -72, -28, 144, 22, 6, welt === 'haus' ? '#efe3c6' : '#cf8f50')
  }
  const y = sitzt ? 8 : 0
  strich(s, [-7, -30 + y, -8, -4], 10, '#46618f')
  strich(s, [7, -30 + y, 8, -4], 10, '#46618f')
  const w = Math.sin(t * TAU) * 5
  if (!umarmt) {
    strich(s, [-13, -62 + y, -32, -78 + y + w], 8, '#e0a878')
    strich(s, [13, -62 + y, 32, -78 + y - w], 8, '#e0a878')
  }
  kasten(s, -15, -68 + y, 30, 40, 10, sitzt ? '#d6463f' : '#ffc93c')
  oval(s, 0, -84 + y, 15, 16, '#e9b98c')
  oval(s, 0, -95 + y, 16, 9, '#6b3f26')
  oval(s, -5, -83 + y, 2, 2.5, TINTE, 0)
  oval(s, 5, -83 + y, 2, 2.5, TINTE, 0)
  strich(s, [-5, -76 + y, 0, -74 + y, 5, -76 + y], 2, TINTE)
  if (umarmt) {
    s.save()
    s.translate(-4, -36 + y)
    s.scale(0.62, 0.62)
    hund(s, { t, art: 'schmusen', ohr: '#8d8a92', fell: '#f3e6cc', weste: false })
    s.restore()
    strich(s, [14, -60 + y, 12, -42 + y, -8, -40 + y], 8, '#e0a878')
  }
}

interface Pose {
  t: number
  art: PlayerAnim
  ohr: string
  fell: string
  weste: boolean
}

function hund(s: Stift, { t, art, ohr, fell, weste }: Pose) {
  const g = Math.sin(t * TAU)
  s.save()
  if (art === 'pirouette') {
    // Auf den Hinterbeinen: aufgerichtet, die Drehung zeigt sich als Stauchung in der Breite.
    const b = Math.cos(t * TAU)
    s.scale(Math.abs(b) < 0.25 ? 0.25 * Math.sign(b || 1) : b, 1)
    s.translate(-12, -14)
    s.rotate(-1.05)
  } else if (art === 'sprung') s.rotate(-0.2)
  else if (art === 'fall') s.rotate(0.14)
  else if (art === 'treffer') s.rotate(-0.12 * g)
  const sitzend = art === 'sitz' || art === 'schmusen' || art === 'fenster'
  const y = sitzend ? -20 : -24 + (art === 'lauf' ? g * 2.5 : 0)
  const beine: [number, number][] =
    art === 'lauf'
      ? [
          [-17, Math.sin(t * TAU) * 14],
          [-12, Math.sin(t * TAU + 0.8) * 14],
          [13, Math.sin(t * TAU + 3.3) * 14],
          [18, Math.sin(t * TAU + 4) * 14],
        ]
      : art === 'sprung' || art === 'fall'
        ? [
            [-18, -13],
            [-13, -9],
            [14, 11],
            [18, 15],
          ]
        : [
            [-16, sitzend ? 8 : 0],
            [-11, sitzend ? 6 : 0],
            [14, 0],
            [18, 0],
          ]
  for (const [x, vor] of beine) strich(s, [x, y + 6, x + vor, -4], 9, TINTE)
  for (const [x, vor] of beine) strich(s, [x, y + 6, x + vor, -4], 5, fell)
  // Rute
  const wedel = Math.sin(t * TAU * (sitzend ? 2 : 1)) * 4
  s.beginPath()
  s.moveTo(-22, y - 4)
  s.quadraticCurveTo(-42, y - 12 + wedel, -30, y - 28 + wedel)
  s.lineWidth = 13
  s.strokeStyle = TINTE
  s.stroke()
  s.lineWidth = 8
  s.strokeStyle = fell
  s.stroke()
  oval(s, 0, y, 25, 14, fell, 2.5, sitzend ? -0.35 : 0)
  if (weste) {
    kasten(s, -12, y - 15, 24, 28, 7, '#ffd21f', 2.5)
    strich(s, [-11, y - 1, 11, y - 1], 5, TINTE)
  } else strich(s, [9, y - 13, 12, y + 11], 5, TINTE)
  const kx = 25
  const ky = y - 15 + (sitzend ? -7 : 0)
  oval(s, kx, ky, 14, 13, '#fff6e4', 2.5)
  oval(s, kx + 12, ky + 5, 9, 6.5, '#fff6e4', 2.5)
  oval(s, kx + 19, ky + 2, 3.5, 3, TINTE, 0)
  const flattern = art === 'fall' ? -8 : art === 'lauf' ? g * 3 : 0
  oval(s, kx - 9, ky + 2 + flattern / 2, 6, 12, ohr, 2.5, 0.35 - flattern / 20)
  if (art === 'treffer') {
    strich(s, [kx + 2, ky - 5, kx + 8, ky + 1], 2.5, TINTE)
    strich(s, [kx + 8, ky - 5, kx + 2, ky + 1], 2.5, TINTE)
  } else if (art === 'schmusen') strich(s, [kx + 1, ky - 2, kx + 4, ky - 4, kx + 8, ky - 2], 2.5, TINTE)
  else {
    oval(s, kx + 5, ky - 2, 3.4, 4, TINTE, 0)
    oval(s, kx + 6, ky - 3.5, 1.2, 1.2, '#fff', 0)
  }
  s.restore()
}

function ding(s: Stift, name: string, t: number, welt: WorldId) {
  if (name.startsWith('checkpoint')) return mensch(s, t, false, name.endsWith('umarmt'), welt)
  if (name.startsWith('ziel')) return mensch(s, t, true, name.endsWith('umarmt'), welt)
  if (name.startsWith('hund_'))
    return hund(s, { t, art: 'sitz', ohr: '#a9713f', fell: '#d9a063', weste: welt === 'bach' })
  if (name === 'knochen') {
    s.translate(0, -14)
    s.rotate(-0.5 + Math.sin(t * TAU) * 0.15)
    const kugeln = [-10, 10].flatMap((x) => [-4, 4].map((y) => [x, y] as const))
    for (const [x, y] of kugeln) oval(s, x, y, 5, 5, '#fff8e6', 3)
    kasten(s, -10, -4, 20, 8, 2, '#fff8e6', 2)
    for (const [x, y] of kugeln) oval(s, x, y, 4, 4, '#fff8e6', 0)
  } else if (name === 'kissen') {
    kasten(s, -20, -32, 40, 30, 10, '#ff7fa0')
    herzPfad(s, 0, -17, 7)
    fuelle(s, '#fff', 0)
  } else if (name === 'sofa') {
    if (welt === 'garten') {
      kasten(s, -58, -48, 116, 12, 5, '#8fe0c0')
      strich(s, [-42, -36, -48, -3], 5, TINTE)
      strich(s, [42, -36, 48, -3], 5, TINTE)
    } else {
      kasten(s, -60, -47, 120, 24, 9, '#e2d3b0')
      kasten(s, -60, -26, 120, 22, 6, '#cdb98f')
    }
  } else if (name === 'plattform') kasten(s, -72, -24, 144, 20, 9, welt === 'bach' ? '#ff5fa8' : '#4f8fe0')
  else if (name === 'decke') kasten(s, -38, -38, 76, 34, 8, '#a5d8ff')
  else if (name.startsWith('deko')) {
    s.globalAlpha = 0.8
    if (name.endsWith('0')) for (const x of [-12, 0, 12]) oval(s, x, -10, 11, 12, FARBEN[welt].busch, 0)
    else if (name.endsWith('1')) {
      strich(s, [0, 0, 0, -20], 4, '#5b8f4a')
      oval(s, 0, -25, 8, 8, '#ff9ec0', 2)
      oval(s, 0, -25, 3, 3, '#ffe27a', 0)
    } else oval(s, 0, -6, 15, 9, '#b9b3ad', 2)
  } else geraet(s, name, t)
}

/** Figur oder Gegenstand. Gibt den Texturschlüssel zurück. */
export function platzhalterSprite(t: Texturen, name: string, welt: WorldId): { key: string; bilder: number } {
  const key = `platzhalter:${name}:${welt}`
  const [b, h] = breiten[name] ?? (name.startsWith('deko') ? [128, 128] : [256, 256])
  const bilder = 6
  bogen(t, key, b, h, bilder, (s, p) => {
    s.translate(b / 2, h - 16)
    s.scale(2, 2)
    ding(s, name, p, welt)
  })
  return { key, bilder }
}

export function platzhalterRonja(
  t: Texturen,
  art: PlayerAnim,
  weste: boolean,
): { key: string; bilder: number } {
  const key = `platzhalter:ronja:${art}:${weste}`
  const bilder = art === 'sprung' || art === 'fall' || art === 'treffer' ? 4 : 12
  bogen(t, key, 256, 256, bilder, (s, p) => {
    s.translate(128, 240)
    s.scale(2, 2)
    hund(s, { t: p, art, ohr: '#8d8a92', fell: '#f3e6cc', weste })
  })
  return { key, bilder }
}

/** Ebene i (0 hinten bis 2 vorne), 2048 × 1024, waagrecht nahtlos. */
export function platzhalterEbene(t: Texturen, i: number, welt: WorldId): string {
  const key = `platzhalter:ebene${i}:${welt}`
  const f = FARBEN[welt]
  const huegel = (s: Stift, y: number, hoch: number, wellen: number, farbe: string) => {
    s.beginPath()
    s.moveTo(0, 1024)
    for (let x = 0; x <= 2048; x += 8) {
      const w = (x / 2048) * TAU
      s.lineTo(x, y - hoch * (0.6 * Math.sin(w * wellen) + 0.4 * Math.sin(w * (wellen * 2 + 1) + 1)))
    }
    s.lineTo(2048, 1024)
    s.fillStyle = farbe
    s.fill()
  }
  bogen(t, key, 2048, 1024, 1, (s) => {
    if (i === 0) {
      const g = s.createLinearGradient(0, 0, 0, 1024)
      g.addColorStop(0, f.himmel[0])
      g.addColorStop(0.8, f.himmel[1])
      s.fillStyle = g
      s.fillRect(0, 0, 2048, 1024)
      if (welt === 'haus') {
        for (let k = 0; k < 4; k++) {
          kasten(s, k * 512 + 130, 210, 250, 300, 12, '#cfeaff', 14, '#f7f3ea')
          strich(s, [k * 512 + 255, 210, k * 512 + 255, 510], 10, '#f7f3ea')
        }
        return
      }
      s.fillStyle = 'rgba(255,255,255,.75)'
      for (let k = 0; k < 6; k++) {
        s.beginPath()
        for (const [dx, r] of [
          [0, 40],
          [48, 54],
          [104, 38],
        ] as const)
          s.arc(120 + k * 330 + dx, 200 + ((k * 137) % 170), r, 0, 7)
        s.fill()
      }
      huegel(s, 720, 90, 2, f.fern)
    } else if (i === 1) huegel(s, 780, 70, 3, f.nah)
    else {
      s.fillStyle = f.busch
      for (let k = 0; k < 16; k++) {
        s.beginPath()
        s.ellipse(64 + k * 128, 960, 80, 90 + ((k * 53) % 60), 0, 0, 7)
        s.ellipse(64 + k * 128 - (k === 0 ? -2048 : 0), 960, 80, 90 + ((k * 53) % 60), 0, 0, 7)
        s.fill()
      }
      s.fillRect(0, 960, 2048, 64)
    }
  })
  return key
}

export function platzhalterKachel(t: Texturen, art: TileArt, welt: WorldId): string {
  const key = `platzhalter:${art}:${welt}`
  const f = BODEN[welt]
  bogen(t, key, 384, 96, 1, (s) => {
    if (art === 'einweg') {
      kasten(s, -20, 3, 424, 30, 4, '#c68a4e', 6)
      for (const x of [96, 192, 288]) strich(s, [x, 6, x, 30], 4, 'rgba(60,35,20,.5)')
      return
    }
    if (art === 'wasser') {
      s.fillStyle = 'rgba(66,160,222,.86)'
      s.fillRect(0, 0, 384, 96)
      s.fillStyle = 'rgba(255,255,255,.22)'
      for (const [x, y] of [
        [40, 40],
        [170, 64],
        [290, 34],
      ] as const)
        s.fillRect(x, y, 56, 7)
      return
    }
    s.fillStyle = f.unten
    s.fillRect(0, 0, 384, 96)
    s.fillStyle = 'rgba(255,255,255,.09)'
    for (let k = 0; k < 6; k++) s.fillRect(20 + k * 64, 40 + ((k * 37) % 40), 26, 9)
    if (art === 'boden') return
    s.fillStyle = art === 'eis' ? '#a6e4ff' : f.oben
    s.fillRect(0, 0, 384, art === 'eis' ? 60 : 30)
    if (art === 'eis') for (const x of [30, 150, 260]) strich(s, [x, 48, x + 40, 14], 7, '#fff')
    s.fillStyle = TINTE
    s.fillRect(0, 0, 384, 5)
  })
  return key
}

export function platzhalterUi(t: Texturen, art: UiArt): string {
  const key = `platzhalter:ui:${art}`
  if (art === 'pause') return 'pauseknopf'
  bogen(t, key, 96, 96, 1, (s) => {
    const leer = art.endsWith('_leer')
    if (art.startsWith('herz')) {
      herzPfad(s, 48, 50, 32)
      fuelle(s, leer ? 'rgba(255,255,255,.18)' : '#ff4f68', 7, leer ? 'rgba(255,255,255,.75)' : TINTE)
    } else if (art.startsWith('kissen')) {
      s.beginPath()
      s.roundRect(12, 20, 72, 56, 20)
      fuelle(s, leer ? 'rgba(255,255,255,.18)' : '#ff7fa0', 7, leer ? 'rgba(255,255,255,.75)' : TINTE)
    } else {
      s.translate(48, 76)
      s.scale(2.4, 2.4)
      ding(s, 'knochen', 0, 'garten')
    }
  })
  return key
}
