// Feste Zeichen für Effekte und Anzeige: Staub, Sterne, Warnschild, Finger, Hinweisleiste.
import type Phaser from 'phaser'
import { TINTE, bogen, fuelle, herzPfad, kasten, oval, sternPfad, strich, type Stift } from './stift'

/** Bildnummern im Bogen FX, je 64 × 64. */
export const FX = 'fx'
export const F = {
  staub: '0',
  stern: '1',
  herz: '2',
  tropfen: '3',
  funke: '4',
  schnipsel: '5',
  blatt: '6',
  schnee: '7',
  dampf: '8',
  flocke: '9',
} as const

/** Feinheit des Bogens über Ronja */
export const SEGEL_STUFEN = 25

const FX_ZEICHNER: ((s: Stift) => void)[] = [
  (s) => oval(s, 32, 32, 24, 22, '#fff8ea', 4, 0),
  (s) => {
    sternPfad(s, 32, 34, 27, 12)
    fuelle(s, '#ffd93d', 5)
  },
  (s) => {
    herzPfad(s, 32, 34, 21)
    fuelle(s, '#ff5d73', 5)
  },
  (s) => {
    s.beginPath()
    s.moveTo(32, 5)
    s.quadraticCurveTo(38, 20, 46, 32)
    s.arc(32, 40, 17, -0.5, Math.PI + 0.5)
    s.quadraticCurveTo(26, 20, 32, 5)
    fuelle(s, '#9fdcff', 4, '#2f6f9c')
  },
  (s) => {
    const g = s.createRadialGradient(32, 32, 2, 32, 32, 30)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,252,225,.8)')
    g.addColorStop(1, 'rgba(255,250,210,0)')
    s.fillStyle = g
    s.fillRect(0, 0, 64, 64)
  },
  (s) => {
    s.fillStyle = '#fff'
    s.fillRect(14, 22, 36, 20)
  },
  (s) => {
    s.beginPath()
    s.moveTo(6, 32)
    s.quadraticCurveTo(30, 4, 58, 32)
    s.quadraticCurveTo(30, 60, 6, 32)
    fuelle(s, '#fff', 3, 'rgba(60,30,20,.7)')
    strich(s, [8, 32, 54, 32], 3, 'rgba(60,30,20,.6)')
  },
  (s) => oval(s, 32, 32, 18, 18, '#ffffff', 0),
  (s) => {
    s.fillStyle = 'rgba(255,255,255,.85)'
    s.beginPath()
    s.arc(24, 36, 17, 0, 7)
    s.arc(40, 34, 15, 0, 7)
    s.arc(31, 22, 14, 0, 7)
    s.fill()
  },
  // Blauer Rand, damit sie auch vor Schnee zu sehen ist.
  (s) => {
    for (const [breite, farbe] of [
      [15, '#5b8fc4'],
      [7, '#ffffff'],
    ] as const)
      for (let i = 0; i < 3; i++) {
        const [c, d] = [Math.cos((i * Math.PI) / 3) * 22, Math.sin((i * Math.PI) / 3) * 22]
        strich(s, [32 - c, 32 - d, 32 + c, 32 + d], breite, farbe)
      }
  },
]

export function zeichenAnlegen(t: Phaser.Textures.TextureManager): void {
  bogen(t, FX, 64, 64, FX_ZEICHNER.length, (s, _t, i) => FX_ZEICHNER[i]!(s))

  bogen(t, 'schatten', 128, 32, 1, (s) => {
    s.fillStyle = 'rgba(35,25,50,.34)'
    s.beginPath()
    s.ellipse(64, 16, 62, 14, 0, 0, 7)
    s.fill()
  })
  bogen(t, 'achtung', 96, 88, 1, (s) => {
    s.beginPath()
    s.moveTo(48, 8)
    s.lineTo(90, 80)
    s.lineTo(6, 80)
    s.closePath()
    fuelle(s, '#ffd21f', 9)
    kasten(s, 43, 30, 10, 26, 5, TINTE, 0)
    oval(s, 48, 67, 6, 6, TINTE, 0)
  })
  bogen(t, 'ring', 128, 128, 1, (s) => {
    s.lineWidth = 9
    s.strokeStyle = '#fff'
    s.beginPath()
    s.arc(64, 64, 56, 0, 7)
    s.stroke()
  })
  bogen(t, 'finger', 128, 160, 1, (s) => {
    s.beginPath()
    s.moveTo(46, 22)
    s.arc(58, 22, 12, Math.PI, 0)
    s.lineTo(70, 66)
    s.bezierCurveTo(74, 58, 88, 60, 88, 72)
    s.bezierCurveTo(94, 64, 106, 68, 105, 80)
    s.bezierCurveTo(114, 76, 121, 84, 120, 94)
    s.lineTo(116, 124)
    s.quadraticCurveTo(112, 152, 84, 152)
    s.lineTo(66, 152)
    s.quadraticCurveTo(50, 152, 40, 134)
    s.lineTo(14, 98)
    s.bezierCurveTo(8, 88, 22, 78, 31, 88)
    s.lineTo(46, 104)
    s.closePath()
    fuelle(s, '#ffe3c9', 7)
    strich(s, [70, 66, 70, 90], 5, TINTE)
    strich(s, [88, 72, 88, 92], 5, TINTE)
    strich(s, [105, 80, 104, 96], 5, TINTE)
  })
  bogen(t, 'pille', 96, 96, 1, (s) => {
    s.fillStyle = 'rgba(38,28,52,.62)'
    s.beginPath()
    s.roundRect(0, 0, 96, 96, 46)
    s.fill()
  })
  bogen(t, 'blase', 96, 96, 1, (s) => kasten(s, 5, 5, 86, 86, 32, '#fffdf6', 8))
  bogen(t, 'pauseknopf', 128, 128, 1, (s) => {
    oval(s, 64, 64, 56, 56, '#fffdf6', 9)
    kasten(s, 43, 39, 14, 50, 6, TINTE, 0)
    kasten(s, 71, 39, 14, 50, 6, TINTE, 0)
  })
  bogen(t, 'pausescheibe', 128, 128, 1, (s) => oval(s, 64, 64, 56, 56, '#fffdf6', 9))
  bogen(t, 'loch', 512, 512, 1, (s) => {
    s.fillStyle = '#2b2233'
    s.fillRect(0, 0, 512, 512)
    s.globalCompositeOperation = 'destination-out'
    s.beginPath()
    s.arc(256, 256, 240, 0, 7)
    s.fill()
  })
  bogen(t, 'voll', 8, 8, 1, (s) => {
    s.fillStyle = '#fff'
    s.fillRect(0, 0, 8, 8)
  })
  bogen(t, 'verlauf', 66, 10, 1, (s) => {
    const g = s.createLinearGradient(0, 0, 64, 0)
    g.addColorStop(0, 'rgba(43,34,51,.92)')
    g.addColorStop(0.7, 'rgba(43,34,51,.55)')
    g.addColorStop(1, 'rgba(43,34,51,0)')
    s.fillStyle = g
    s.fillRect(0, 0, 66, 10)
  })
  bogen(t, 'schreck', 256, 128, 1, (s) => {
    s.scale(2, 1)
    const g = s.createRadialGradient(64, 64, 42, 64, 64, 92)
    g.addColorStop(0, 'rgba(230,40,60,0)')
    g.addColorStop(1, 'rgba(230,40,60,.95)')
    s.fillStyle = g
    s.fillRect(0, 0, 128, 128)
  })
  // Lücken: nach unten immer dunkler
  bogen(t, 'abgrund', 8, 128, 1, (s) => {
    const g = s.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, 'rgba(38,26,48,.5)')
    g.addColorStop(0.45, 'rgba(38,26,48,.86)')
    g.addColorStop(1, 'rgba(38,26,48,.98)')
    s.fillStyle = g
    s.fillRect(0, 0, 8, 128)
  })
  bogen(t, 'klippe', 32, 96, 1, (s) => {
    const g = s.createLinearGradient(0, 0, 32, 0)
    g.addColorStop(0, 'rgba(35,22,45,.55)')
    g.addColorStop(1, 'rgba(35,22,45,0)')
    s.fillStyle = g
    s.fillRect(0, 0, 32, 96)
    s.fillStyle = TINTE
    s.fillRect(0, 0, 5, 96)
  })
  // Aufwind: Säule mit weichen Seiten, oben verweht. Die Seiten sind je 60 breit, die Mitte lässt sich dehnen.
  bogen(t, 'aufwind', 180, 576, 1, (s) => {
    const hoch = s.createLinearGradient(0, 0, 0, 576)
    hoch.addColorStop(0, 'rgba(255,255,255,0)')
    hoch.addColorStop(0.3, 'rgba(240,250,255,.42)')
    hoch.addColorStop(1, 'rgba(225,244,255,.66)')
    s.fillStyle = hoch
    s.fillRect(0, 0, 180, 576)
    s.globalCompositeOperation = 'destination-in'
    const quer = s.createLinearGradient(0, 0, 180, 0)
    quer.addColorStop(0, 'rgba(0,0,0,0)')
    quer.addColorStop(0.3, 'rgba(0,0,0,1)')
    quer.addColorStop(0.7, 'rgba(0,0,0,1)')
    quer.addColorStop(1, 'rgba(0,0,0,0)')
    s.fillStyle = quer
    s.fillRect(0, 0, 180, 576)
  })
  // Geschwungener Pfeil nach oben, wie die Pfeile in den Strömungskacheln
  bogen(t, 'windpfeil', 64, 128, 1, (s) => {
    const pfad = () => {
      s.beginPath()
      s.moveTo(30, 118)
      s.bezierCurveTo(14, 92, 46, 76, 32, 46)
    }
    pfad()
    s.lineWidth = 17
    s.strokeStyle = TINTE
    s.stroke()
    s.beginPath()
    s.moveTo(32, 8)
    s.lineTo(54, 48)
    s.lineTo(10, 48)
    s.closePath()
    fuelle(s, '#fff', 6)
    pfad()
    s.lineWidth = 9
    s.strokeStyle = '#fff'
    s.stroke()
  })
  // Strombett: deckt die kleinen Pfeile der Kachel ab und reicht etwas tiefer. Waagrecht nahtlos, beginnt 11 unter der
  // Oberkante, darüber bleibt der Schaum der Kachel.
  bogen(t, 'strombett', 384, 55, 1, (s) => {
    const grund = () => {
      s.moveTo(-4, 47)
      for (let x = 0; x < 384; x += 96) s.bezierCurveTo(x + 28, 41, x + 60, 53, x + 96, 47)
      s.lineTo(392, 47)
    }
    s.beginPath()
    grund()
    s.lineTo(392, 0)
    s.lineTo(-4, 0)
    s.closePath()
    const g = s.createLinearGradient(0, 0, 0, 46)
    g.addColorStop(0, '#58bfe1')
    g.addColorStop(1, '#3fa3cf')
    s.fillStyle = g
    s.fill()
    s.beginPath()
    grund()
    s.lineWidth = 4
    s.strokeStyle = '#291c19'
    s.stroke()
  })
  // Schaumkeile, die mit dem Wasser ziehen: zwei hintereinander, der vordere kräftig. Blau gerandet statt mit Tinte,
  // damit sie zum Wasser gehören und nicht nach einem Ding aussehen.
  for (const [key, richtung] of [
    ['stromkeil_vor', 1],
    ['stromkeil_zurueck', -1],
  ] as const)
    bogen(t, key, 192, 58, 1, (s) => {
      if (richtung < 0) {
        s.translate(192, 0)
        s.scale(-1, 1)
      }
      const keil = (x: number, farbe: string, rand: string) => {
        s.beginPath()
        s.moveTo(x, 4)
        s.quadraticCurveTo(x + 34, 14, x + 54, 29)
        s.quadraticCurveTo(x + 34, 44, x, 54)
        s.quadraticCurveTo(x + 18, 40, x + 24, 29)
        s.quadraticCurveTo(x + 18, 18, x, 4)
        s.closePath()
        fuelle(s, farbe, 4, rand)
      }
      keil(28, '#b5e6f6', '#3f9cc8')
      keil(76, '#ffffff', '#2b7fae')
    })
  // Spur an Ronjas Pfoten. 0: mit dem Strom, lange Streifen nach hinten (Pfoten am rechten Rand).
  // 1: gegen den Strom, Bugwelle vor den Pfoten (Pfoten am linken Rand).
  bogen(t, 'stromspur', 208, 72, 2, (s, _t, i) => {
    const rand = '#2b7fae'
    if (i === 0) {
      for (const [y, lang, dick, hub] of [
        [60, 190, 13, 0],
        [42, 130, 10, 6],
      ] as const) {
        s.beginPath()
        s.moveTo(202, y + 4)
        s.quadraticCurveTo(202 - lang / 2, y - dick, 202 - lang, y - hub)
        s.quadraticCurveTo(202 - lang / 2, y + dick, 202, y + 4)
        s.closePath()
        fuelle(s, '#fff', 2, rand)
      }
      return
    }
    // Runder, flacher Schaum, nichts Spitzes: Sonst sähe er aus wie etwas, das im Weg liegt.
    const schaum = (mehr: number, farbe: string) => {
      s.fillStyle = farbe
      for (const [x, y, r] of [
        [18, 60, 10],
        [36, 52, 15],
        [56, 54, 13],
        [73, 60, 9],
        [87, 65, 5],
      ] as const) {
        s.beginPath()
        s.arc(x, y, r + mehr, 0, 7)
        s.fill()
      }
    }
    s.beginPath()
    s.rect(0, 0, 208, 70)
    s.clip()
    schaum(2.5, rand)
    schaum(0, '#fff')
    s.fillStyle = '#b5e6f6'
    s.beginPath()
    s.ellipse(48, 68, 34, 8, 0, 0, 7)
    s.fill()
  })
  // 0: Kiesufer, Land links, Kachelkante bei x = 32. Farben und Kiesel wie in den Bodenkacheln am Bach.
  // 1: Gischt, wo zwei Strömungen aufeinandertreffen.
  bogen(t, 'stromufer', 128, 96, 2, (s, _t, i) => {
    if (i === 0) {
      const rand = '#291c19'
      const boeschung = () => {
        s.moveTo(50, 2)
        s.bezierCurveTo(64, 6, 62, 28, 78, 41)
        s.bezierCurveTo(88, 50, 96, 56, 110, 58)
      }
      // Schaum am Wasser, nur bis zum Grund
      s.save()
      s.beginPath()
      s.rect(32, 3, 96, 50)
      s.clip()
      s.beginPath()
      boeschung()
      s.lineWidth = 15
      s.strokeStyle = '#fff'
      s.stroke()
      s.restore()
      s.beginPath()
      boeschung()
      s.lineTo(104, 64)
      s.lineTo(32, 64)
      s.lineTo(32, 2)
      s.closePath()
      s.fillStyle = '#b79e74'
      s.fill()
      // Heller Sand oben läuft zum Wasser hin aus.
      s.beginPath()
      s.moveTo(32, 3)
      s.lineTo(50, 3)
      s.quadraticCurveTo(60, 7, 62, 18)
      s.lineTo(52, 25)
      s.lineTo(44, 21)
      s.lineTo(32, 24)
      s.closePath()
      s.fillStyle = '#e4dfc6'
      s.fill()
      strich(s, [32, 24, 44, 21, 52, 25, 62, 18], 3, rand)
      strich(s, [32, 1, 50, 1], 3, rand)
      s.beginPath()
      boeschung()
      s.lineWidth = 4
      s.strokeStyle = rand
      s.stroke()
      // Kiesel. Die am linken Rand verdecken Steine, die an der Kachelkante abgeschnitten sind.
      for (const [x, y, rx, ry, farbe] of [
        [30, 15, 12, 8, '#9aa298'],
        [52, 15, 9, 7, '#f4eddd'],
        [64, 35, 9, 6, '#8d8485'],
        [82, 53, 8, 5, '#e0d8c4'],
        [22, 58, 18, 12, '#9aa298'],
        [42, 66, 19, 13, '#8d8485'],
        [24, 76, 12, 8, '#e0d8c4'],
      ] as const) {
        s.beginPath()
        s.ellipse(x, y, rx, ry, -0.15, 0, 7)
        fuelle(s, farbe, 2, rand)
      }
      return
    }
    for (const [linie, mehr] of [
      [5, 0],
      [0, -1],
    ] as const)
      for (const [x, y, r] of [
        [46, 27, 13],
        [64, 17, 14],
        [82, 27, 13],
        [64, 34, 14],
      ] as const)
        oval(s, x, y, r + mehr, r + mehr, '#fff', linie)
  })
  bogen(t, 'rettungsblase', 304, 304, 1, (s) => {
    const g = s.createRadialGradient(152, 152, 60, 152, 152, 142)
    g.addColorStop(0, 'rgba(190,235,255,.08)')
    g.addColorStop(0.75, 'rgba(170,225,255,.24)')
    g.addColorStop(1, 'rgba(255,190,225,.6)')
    s.beginPath()
    s.arc(152, 152, 140, 0, 7)
    s.fillStyle = g
    s.fill()
    s.lineWidth = 12
    s.strokeStyle = '#3f78a8'
    s.stroke()
    s.lineWidth = 6
    s.strokeStyle = '#fff'
    s.stroke()
    for (const [von, bis, breite] of [
      [3.45, 4.2, 15],
      [4.36, 4.48, 15],
      [0.5, 0.95, 9],
    ] as const) {
      s.beginPath()
      s.arc(152, 152, 116, von, bis)
      s.lineWidth = breite
      s.strokeStyle = 'rgba(255,255,255,.92)'
      s.stroke()
    }
  })
  // Restliche Segelzeit: Bild 0 leer, das letzte voll. Der Bogen nimmt von rechts nach links ab.
  bogen(t, 'segelbogen', 160, 80, SEGEL_STUFEN + 1, (s, _t, i) => {
    const [von, bis] = [Math.PI * 1.2, Math.PI * 1.8]
    const linie = (ende: number, breite: number, farbe: string) => {
      s.beginPath()
      s.arc(80, 100, 76, von, ende)
      s.lineWidth = breite
      s.strokeStyle = farbe
      s.stroke()
    }
    linie(bis, 23, TINTE)
    linie(bis, 13, '#fffdf6')
    if (i > 0) linie(von + ((bis - von) * i) / SEGEL_STUFEN, 13, '#3fb4ee')
  })
  // Wellenkamm, waagrecht nahtlos
  bogen(t, 'welle', 192, 32, 1, (s) => {
    s.beginPath()
    s.moveTo(-10, 40)
    for (let x = -10; x <= 202; x += 2) s.lineTo(x, 14 + Math.sin((x / 96) * Math.PI * 2) * 6)
    s.lineTo(202, 40)
    s.closePath()
    s.fillStyle = 'rgba(255,255,255,.28)'
    s.fill()
    s.lineWidth = 6
    s.strokeStyle = 'rgba(255,255,255,.95)'
    s.stroke()
  })
}
