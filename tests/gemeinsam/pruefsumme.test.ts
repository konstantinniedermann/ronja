// Der Ordner ist in ronja-jr und ronja-td Byte für Byte gleich. Wer ihn in einem Repo ändert, soll das merken.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const ORDNER = 'src/gemeinsam'
const SUMMEN = 'pruefsumme.json'

it('der gemeinsame Baustein ist unverändert (sonst in ronja-jr: make gemeinsam NACH=…)', () => {
  const dateien = readdirSync(ORDNER).filter((d) => d !== SUMMEN && !d.startsWith('.'))
  const ist = Object.fromEntries(
    dateien.map((d) => [
      d,
      createHash('sha256')
        .update(readFileSync(join(ORDNER, d)))
        .digest('hex'),
    ]),
  )
  expect(ist).toEqual(JSON.parse(readFileSync(join(ORDNER, SUMMEN), 'utf8')))
})

it('er braucht nichts von ausserhalb', () => {
  for (const d of readdirSync(ORDNER).filter((d) => d.endsWith('.ts')))
    for (const [, von] of readFileSync(join(ORDNER, d), 'utf8').matchAll(
      /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g,
    ))
      expect(von, d).toMatch(/^\.\/[\w.]+$/)
})
