import { expect, test } from 'vitest'
import { ALLES, ausbaulevel, fuehreVor, rettungslevel } from '../fixtures/ausbau'

test('die Vorführung zeigt jedes neue Element und kommt fehlerfrei ans Ziel', () => {
  const v = fuehreVor(ausbaulevel('bach'), ALLES)
  expect(v.verlauf.at(-1)).toMatchObject({ status: 'ziel', hearts: 3, noHit: true })
  expect(v.verlauf.some((s) => s.schub > 1) && v.verlauf.some((s) => s.schub < 1)).toBe(true)
  expect(v.verlauf.some((s) => s.richtung === -1)).toBe(true)
  for (const art of ['segeln', 'wandsprung', 'schneeball', 'kissen'] as const)
    expect(v.tick(art)).toBeGreaterThan(0)
})

test('das Rettungslevel führt über «Nochmal!» in die Blase, zum Menschen und in den Schneeball', () => {
  const v = fuehreVor(rettungslevel('berge'), [])
  const orte = [v.tick('leer'), v.tick('gerettet'), v.tick('checkpoint', 2), v.tick('treffer')]
  expect(orte[0]).toBeGreaterThan(0)
  expect(orte).toEqual([...orte].sort((a, b) => a - b))
  const blase = (tick: number) => v.verlauf.find((s) => s.tick === tick)!.blase
  expect([blase(orte[1]! + 1), blase(orte[2]! + 1)]).toEqual([true, false])
})
