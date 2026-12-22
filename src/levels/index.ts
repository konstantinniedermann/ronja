import type { LevelDef, LevelId } from '../shared/types'
import { level0 } from './level0'
import { level1 } from './level1'
import { level2 } from './level2'
import { level3 } from './level3'
import { level4 } from './level4'
import { level5 } from './level5'

export const LEVELS: Record<LevelId, LevelDef> = {
  0: level0,
  1: level1,
  2: level2,
  3: level3,
  4: level4,
  5: level5,
}
export { parseLevel } from './parser'
