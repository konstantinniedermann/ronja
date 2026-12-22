// Ablauf einer Umarmung im Bild: Anflug in Sprung- oder Fallpose, Kontakt, in den Armen, Absprung.
import { HUG_TICKS } from '../sim/constants'
import type { SimState } from '../shared/types'

/** Ticks, bis Ronja in den Armen liegt, und Ticks fürs Loslassen am Ende. */
const IN_DIE_ARME = 12
const LOSLASSEN = 9

export interface Umarmung {
  phase: 'anflug' | 'arme' | 'los'
  /** Fortschritt der Phase; in den Armen: Sekunden seit dem Kontakt */
  weg: number
}

/** null, solange niemand schmust. `anteil`: Lage zwischen vorletztem und letztem Tick, wie beim Zeichnen. */
export function umarmung(s: SimState, anteil = 1): Umarmung | null {
  if (s.status !== 'schmust' && s.status !== 'ziel') return null
  const ticks = HUG_TICKS - s.hugTicks - 1 + anteil
  // Erst der Tick nach dem Ankommen zeigt sie ganz am Ort, vorher gleitet das Bild noch.
  if (HUG_TICKS - s.hugTicks <= IN_DIE_ARME)
    return { phase: 'anflug', weg: Math.min(1, Math.max(0, ticks / IN_DIE_ARME)) }
  const amZiel = s.entities.some((e) => e.kind === 'ziel' && e.phase === 'aktiv')
  if (!amZiel && s.hugTicks < LOSLASSEN)
    return { phase: 'los', weg: (LOSLASSEN - 1 - s.hugTicks + anteil) / (LOSLASSEN - 1) }
  return { phase: 'arme', weg: (ticks - IN_DIE_ARME) / 60 }
}

/** Genau in diesem Tick kommt Ronja an: ab jetzt Herzen. */
export const kontakt = (s: SimState): boolean =>
  s.status === 'schmust' && HUG_TICKS - s.hugTicks === IN_DIE_ARME + 1
