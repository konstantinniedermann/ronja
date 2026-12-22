// Einzige Verdrahtungsstelle zwischen Spiel und Levels.
// Anschluss: async (id) => (await import('../levels')).LEVELS[id]
import type { LevelDef, LevelId } from '../shared/types'

export type LadeLevel = (id: LevelId) => Promise<LevelDef>

export const ladeLevel: LadeLevel = async (id) => {
  throw new Error(`Level ${id} ist noch nicht angeschlossen`)
}
