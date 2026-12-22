// Startet das Spiel ohne Menüs und schreibt mit, was es meldet.
import { startGame } from '../../../src/game/main'
import type { GameHandle } from '../../../src/game/vertrag'
import { HINWEISE } from '../../../src/ui/texte'
import type { LevelDef, RunResult } from '../../../src/shared/types'

export interface Protokoll {
  spiel: GameHandle
  pausen: string[]
  resultate: RunResult[]
  leer: number
  ereignisse: string[]
  laden: number[]
  hinweise: Record<string, string>
  /** Was `play` lädt */
  level: LevelDef | null
}
declare global {
  interface Window {
    __p: Protokoll
  }
}

const p: Omit<Protokoll, 'spiel'> = {
  pausen: [],
  resultate: [],
  leer: 0,
  ereignisse: [],
  laden: [],
  hinweise: HINWEISE,
  level: null,
}
const spiel = startGame(
  document.getElementById('app')!,
  {
    onPause: (g) => p.pausen.push(g),
    onFinish: (r) => p.resultate.push(r),
    onEmpty: () => p.leer++,
    onEvent: (e) => p.ereignisse.push(e.type),
  },
  { ladeLevel: async () => window.__p.level!, onLaden: (a) => p.laden.push(a) },
)
window.__p = Object.assign(p, { spiel })
