// Einzige Verdrahtungsstelle zwischen Spiel und Levels. Die Levels werden erst beim Start eines Laufs geladen.
import type { LevelDef, LevelId } from '../shared/types'

export type LadeLevel = (id: LevelId) => Promise<LevelDef>

export const ladeLevel: LadeLevel = async (id) => (await import('../levels')).LEVELS[id]
