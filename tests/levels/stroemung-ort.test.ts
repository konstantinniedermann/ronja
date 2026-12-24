// Ohne eigene Kachel sähe Strömung wie gewöhnlicher Boden aus und schöbe Ronja trotzdem.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { LevelDef, WorldId } from '../../src/shared/types'
import { ausbaulevel } from '../fixtures/ausbau'

const manifest = JSON.parse(
  readFileSync(new URL('../../public/assets/manifest.json', import.meta.url), 'utf8'),
) as { worlds: Partial<Record<WorldId, { tiles?: Record<string, string> }>> }
const ARTEN = ['strom_vor', 'strom_zurueck'] as const

/** Strömungsarten in diesem Level, sofern seiner Welt eine der beiden Kacheln fehlt. */
const unsichtbar = (l: LevelDef): string[] =>
  ARTEN.every((a) => manifest.worlds[l.world]?.tiles?.[a])
    ? []
    : ARTEN.filter((a) => l.tiles.some((reihe) => reihe.includes(a)))

test.each(Object.values(LEVELS))('Level $id: Strömung nur, wo es Kacheln dafür gibt', (level) => {
  expect(unsichtbar(level)).toEqual([])
})

test('die Prüfung erkennt Strömung in einer Welt ohne Kacheln', () => {
  expect(unsichtbar(ausbaulevel('dorf'))).toEqual([...ARTEN])
  expect(unsichtbar(ausbaulevel('bach'))).toEqual([])
})
