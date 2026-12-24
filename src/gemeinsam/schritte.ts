import type { Geraet } from './geraet'
import { SCHRITTE, type Schritt } from './texte'

/** Safari 26 legt «Teilen» hinter drei Punkte, Safari 27 hinter drei Striche. */
export function schritteFuer({ art, browser, fassung }: Geraet): readonly Schritt[] {
  if (art === 'iphone' || art === 'ipad') {
    if (browser === 'eingebaut') return SCHRITTE.eingebautApple
    if (browser === 'chrome') return SCHRITTE.chromeApple
    if (browser !== 'safari') return SCHRITTE.andereApple
    if (art === 'ipad') return SCHRITTE.ipad
    return fassung >= 27 ? SCHRITTE.safariSeite : fassung === 26 ? SCHRITTE.safariMehr : SCHRITTE.safari
  }
  return SCHRITTE[browser === 'safari' ? 'andere' : browser]
}
