// Eigene Bitmap-Schrift, einmal beim Start gezeichnet. So kostet eine neue Zahl keine neue Textur.
import type Phaser from 'phaser'
import { TINTE } from './stift'

export const SCHRIFT = 'spielschrift'
const GROESSE = 64
const KONTUR = 12
const ZEILE = 92
/** Abstand der Zeichen im Bild, damit Umlaute und das j nicht ins Nachbarzeichen ragen */
const LUFT = 14
const ZEICHEN = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '×ÄÖÜäöü…'

/** Schrift der Menüs, damit beides zusammenpasst. */
export const familie = (feld: HTMLElement): string =>
  getComputedStyle(feld).fontFamily || 'system-ui, sans-serif'

export async function schriftAnlegen(szene: Phaser.Scene, schriftart: string): Promise<void> {
  if (szene.cache.bitmapFont.exists(SCHRIFT)) return
  const font = `900 ${GROESSE}px ${schriftart}`
  await document.fonts.load(font).catch(() => [])
  if (szene.cache.bitmapFont.exists(SCHRIFT) || !szene.sys.isActive()) return

  const breite = 1024
  const t = szene.textures.createCanvas(SCHRIFT, breite, 1024)!
  const s = t.context
  s.font = font
  s.textBaseline = 'alphabetic'
  s.lineJoin = 'round'
  s.lineWidth = KONTUR
  s.strokeStyle = TINTE
  s.fillStyle = '#fff'
  const chars: Record<number, object> = {}
  let x = LUFT
  let y = LUFT
  for (const z of ZEICHEN) {
    const lauf = s.measureText(z).width
    const b = Math.ceil(lauf) + KONTUR + 4
    if (x + b > breite) {
      x = LUFT
      y += ZEILE + LUFT
    }
    s.strokeText(z, x + KONTUR / 2 + 2, y + 66)
    s.fillText(z, x + KONTUR / 2 + 2, y + 66)
    chars[z.charCodeAt(0)] = {
      x,
      y,
      width: b,
      height: ZEILE,
      centerX: b / 2,
      centerY: ZEILE / 2,
      xOffset: 0,
      yOffset: 0,
      xAdvance: lauf + 4,
      data: {},
      kerning: {},
      u0: x / breite,
      v0: 1 - y / 1024,
      u1: (x + b) / breite,
      v1: 1 - (y + ZEILE) / 1024,
    }
    x += b + LUFT
  }
  t.refresh()
  szene.cache.bitmapFont.add(SCHRIFT, {
    data: { retroFont: true, font: SCHRIFT, size: GROESSE, lineHeight: ZEILE, chars },
    texture: SCHRIFT,
    frame: null,
  })
}
