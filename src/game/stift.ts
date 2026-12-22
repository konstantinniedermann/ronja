// Kleine Zeichenhilfen für Texturen, die erst im Browser entstehen.
import type Phaser from 'phaser'

export const TINTE = '#2b2233'
export type Stift = CanvasRenderingContext2D

/**
 * Bogen aus n gleich grossen Bildern, Nummern '0' bis 'n-1'. In `zeichne` ist t der Fortschritt 0..1
 * und der Nullpunkt links oben im Bild. Vorhandene Texturen bleiben.
 */
export function bogen(
  texturen: Phaser.Textures.TextureManager,
  key: string,
  breite: number,
  hoehe: number,
  n: number,
  zeichne: (s: Stift, t: number, i: number) => void,
): void {
  if (texturen.exists(key)) return
  const spalten = Math.min(n, Math.max(1, Math.floor(2048 / breite)))
  const t = texturen.createCanvas(key, spalten * breite, Math.ceil(n / spalten) * hoehe)!
  const s = t.context
  for (let i = 0; i < n; i++) {
    const x = (i % spalten) * breite
    const y = Math.floor(i / spalten) * hoehe
    s.save()
    s.beginPath()
    s.rect(x, y, breite, hoehe)
    s.clip()
    s.translate(x, y)
    s.lineJoin = s.lineCap = 'round'
    zeichne(s, i / n, i)
    s.restore()
    t.add(String(i), 0, x, y, breite, hoehe)
  }
  t.refresh()
}

/** Füllt und umrandet den aktuellen Pfad. */
export function fuelle(s: Stift, farbe: string, linie = 3, rand = TINTE): void {
  s.fillStyle = farbe
  s.fill()
  if (linie > 0) {
    s.lineWidth = linie
    s.strokeStyle = rand
    s.stroke()
  }
}

export function kasten(
  s: Stift,
  x: number,
  y: number,
  b: number,
  h: number,
  r: number,
  farbe: string,
  l = 3,
  rand = TINTE,
) {
  s.beginPath()
  s.roundRect(x, y, b, h, r)
  fuelle(s, farbe, l, rand)
}

export function oval(s: Stift, x: number, y: number, rx: number, ry: number, farbe: string, l = 3, w = 0) {
  s.beginPath()
  s.ellipse(x, y, rx, ry, w, 0, Math.PI * 2)
  fuelle(s, farbe, l)
}

export function strich(s: Stift, punkte: number[], breite: number, farbe: string) {
  s.beginPath()
  s.moveTo(punkte[0]!, punkte[1]!)
  for (let i = 2; i < punkte.length; i += 2) s.lineTo(punkte[i]!, punkte[i + 1]!)
  s.lineWidth = breite
  s.strokeStyle = farbe
  s.stroke()
}

export function sternPfad(s: Stift, x: number, y: number, aussen: number, innen: number, zacken = 5) {
  s.beginPath()
  for (let i = 0; i < zacken * 2; i++) {
    const r = i % 2 ? innen : aussen
    const w = (i / (zacken * 2)) * Math.PI * 2 - Math.PI / 2
    s.lineTo(x + Math.cos(w) * r, y + Math.sin(w) * r)
  }
  s.closePath()
}

export function herzPfad(s: Stift, x: number, y: number, g: number) {
  s.beginPath()
  s.moveTo(x, y + g * 0.9)
  s.bezierCurveTo(x - g * 1.5, y - g * 0.1, x - g * 0.75, y - g * 1.15, x, y - g * 0.4)
  s.bezierCurveTo(x + g * 0.75, y - g * 1.15, x + g * 1.5, y - g * 0.1, x, y + g * 0.9)
  s.closePath()
}
