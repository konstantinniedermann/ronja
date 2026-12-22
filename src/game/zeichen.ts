// Feste Zeichen für Effekte und Anzeige: Staub, Sterne, Warnschild, Finger, Sprechblase.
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
} as const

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
  bogen(t, 'zipfel', 64, 56, 1, (s) => {
    s.beginPath()
    s.moveTo(8, 0)
    s.quadraticCurveTo(14, 34, 4, 50)
    s.quadraticCurveTo(40, 38, 54, 0)
    fuelle(s, '#fffdf6', 8)
    s.fillStyle = '#fffdf6'
    s.fillRect(0, 0, 64, 5)
  })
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
