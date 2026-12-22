// Fehlerfreie Tastenfolgen je Level. Level 5 rechnet rund 20 s, darum liegen sie im Zwischenspeicher,
// bis sich Simulation oder Levels ändern.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LEVELS } from '../../src/levels'
import type { LevelId } from '../../src/shared/types'
import { vollesBand } from '../../src/sim/bot'

const wurzel = join(import.meta.dirname, '../..')
const ABLAGE = join(wurzel, 'node_modules/.cache/ronja')

function fingerabdruck(): string {
  const h = createHash('sha256')
  for (const ordner of ['src/sim', 'src/levels', 'src/shared'])
    for (const datei of readdirSync(join(wurzel, ordner)).sort())
      h.update(datei).update(readFileSync(join(wurzel, ordner, datei)))
  return h.digest('hex').slice(0, 16)
}

export function bandFuer(id: LevelId): boolean[] {
  const datei = join(ABLAGE, `band-${id}-${fingerabdruck()}.txt`)
  try {
    return [...readFileSync(datei, 'utf8')].map((z) => z === '1')
  } catch {
    const band = vollesBand(LEVELS[id])
    mkdirSync(ABLAGE, { recursive: true })
    // Zwei Browser rechnen gleichzeitig: Eine halbe Datei darf niemand lesen.
    const vorlaeufig = `${datei}.${process.pid}`
    writeFileSync(vorlaeufig, band.map((b) => (b ? '1' : '0')).join(''))
    renameSync(vorlaeufig, datei)
    return band
  }
}
