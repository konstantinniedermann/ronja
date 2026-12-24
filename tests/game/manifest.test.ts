// Die ausgelieferte Grafik ist vollständig: Kein Level fällt auf Platzhalter zurück.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HUD_BILDER, spriteNamen, variante } from '../../src/game/bedarf'
import { LEVELS } from '../../src/levels/index'
import { GAST, type LevelId, type Manifest } from '../../src/shared/types'

const ORDNER = join(import.meta.dirname, '../../public/assets')
const lies = (pfad: string) => JSON.parse(readFileSync(join(ORDNER, pfad), 'utf8'))
const m: Manifest = lies('manifest.json')
const IDS: LevelId[] = [0, 1, 2, 3, 4, 5]
const GERAETE = ['waschmaschine', 'tumbler', 'geschirrspueler', 'backofen']

const atlanten = new Map<string, Set<string>>()
function hatBilder(seiten: string[], bilder: string[]): boolean {
  const alle = seiten.flatMap((pfad) => {
    if (!atlanten.has(pfad)) {
      const { frames, meta } = lies(pfad)
      const da = existsSync(join(ORDNER, pfad, '..', meta.image))
      atlanten.set(pfad, new Set(da ? Object.keys(frames) : []))
    }
    return [...atlanten.get(pfad)!]
  })
  return bilder.length > 0 && bilder.every((b) => alle.includes(b))
}

it('jede Bilddatei im Manifest existiert', () => {
  const dateien = [
    ...Object.values(m.worlds).flatMap((w) => [
      ...w.layers,
      ...Object.values(w.tiles),
      ...(w.mitte ?? []),
      ...(w.abgrund ? [w.abgrund] : []),
      ...(w.senke ? [w.senke] : []),
    ]),
    ...[m.titel, m.schlussGrund, m.karte].filter((d) => d !== undefined),
    ...Object.values(m.orte),
    ...m.story,
    ...Object.values(m.kapitel ?? {}),
    ...Object.values(m.ui),
  ]
  expect(dateien.filter((d) => !existsSync(join(ORDNER, d)))).toEqual([])
  expect(m.story).toHaveLength(4)
})

it('jede Bildfolge steht in ihrem Atlas', () => {
  const schlecht = Object.entries(m.sprites).filter(([, s]) => !hatBilder([s.atlas], s.frames))
  expect(schlecht.map(([name]) => name)).toEqual([])
})

it.each(['ronja', 'ronjaWeste'] as const)('%s hat alle Bewegungen', (hund) => {
  for (const art of ['lauf', 'sprung', 'fall', 'pirouette', 'sitz', 'schmusen', 'treffer'] as const)
    expect(hatBilder(m[hund].atlas, m[hund].anims[art].frames), art).toBe(true)
  for (const [art, bilder] of [
    ['segeln', 8],
    ['wand', 4],
  ] as const) {
    const a = m[hund].anims[art]
    expect(a?.frames, art).toHaveLength(bilder)
    expect(a!.loop, art).toBe(true)
    expect(hatBilder(m[hund].atlas, a!.frames), art).toBe(true)
  }
})

it('der Schneeball rollt in acht Bildern und zerplatzt', () => {
  expect(m.sprites.schneeball?.frames).toHaveLength(8)
  expect(m.sprites).toHaveProperty('schneeball_ko')
})

it('der Bach hat Kacheln für beide Strömungen, sonst keine Welt', () => {
  for (const [name, welt] of Object.entries(m.worlds))
    for (const art of ['strom_vor', 'strom_zurueck'] as const)
      expect(Boolean(welt.tiles[art]), `${name} ${art}`).toBe(name === 'bach')
  expect(m.worlds.bach.tiles.strom_vor).not.toBe(m.worlds.bach.tiles.strom_zurueck)
})

it('vor den Levels 1 bis 5 steht je ein eigenes Kapitelbild', () => {
  expect(Object.keys(m.kapitel ?? {})).toEqual(['1', '2', '3', '4', '5'])
  expect(new Set(Object.values(m.kapitel!)).size).toBe(5)
})

it('die Menüs haben Fensterbild, Gäste und alle Symbole', () => {
  expect(hatBilder(m.ronja.atlas, m.ronja.anims.fenster.frames)).toBe(true)
  for (const name of Object.values(GAST)) expect(m.sprites, name).toHaveProperty(`hund_${name}`)
  for (const u of [...HUD_BILDER, 'stern', 'stern_leer', 'ton_an', 'ton_aus'])
    expect(m.ui, u).toHaveProperty(u)
})

it('das scharfe Titelbild von Ronja steht in seinem Atlas, falls es eines gibt', () => {
  if (m.titelRonja) expect(hatBilder([m.titelRonja.atlas], m.titelRonja.frames)).toBe(true)
})

it('das bewegte Schlussbild hat Grund und Hunde in den Massen des Rahmens, falls es eines gibt', () => {
  if (!m.schluss) return
  expect(m.schlussGrund).toBeTruthy()
  expect(hatBilder([m.schluss.atlas], m.schluss.frames)).toBe(true)
  const { frames } = lies(m.schluss.atlas)
  for (const f of m.schluss.frames) expect(frames[f].sourceSize).toEqual({ w: 1600, h: 900 })
})

it('jedes Gerät hat ein k.o.-Bild, die gefährlichen auch ihre Phasen', () => {
  for (const g of GERAETE) expect(m.sprites, g).toHaveProperty(`${g}_ko`)
  for (const name of ['geschirrspueler_aktiv', 'backofen_warnung', 'backofen_aktiv'])
    expect(m.sprites).toHaveProperty(name)
})

describe.each(IDS)('Level %i', (id) => {
  const level = LEVELS[id]
  const welt = m.worlds[level.world]
  it('hat jedes Ding und jede Umarmung', () => {
    const fehlt = spriteNamen(level).filter((n) => !m.sprites[variante(m.sprites, n, level.world)])
    expect(fehlt).toEqual([])
  })
  it('die Umarmungen passen zu dem, was Ronja und die Menschen hier tragen', () => {
    for (const mensch of ['checkpoint', 'ziel'] as const) {
      const wartet = variante(m.sprites, mensch, level.world)
      const umarmt = variante(m.sprites, `${mensch}_umarmt`, level.world)
      // Eigene Kleider oder Möbel (Winter, Sofa) gelten auch in der Umarmung, am Bach dazu Ronjas Schwimmweste.
      const eigen = wartet !== mensch || level.world === 'bach'
      expect(umarmt).toBe(eigen ? `${mensch}_umarmt_${level.world}` : `${mensch}_umarmt`)
    }
  })
  it('hat Ebenen, Kacheln, Klippenränder, Zierde und Vorschaubild', () => {
    expect(welt.layers).toHaveLength(3)
    for (const art of ['boden', 'boden_oben', 'einweg', 'wasser', 'eis'] as const)
      expect(welt.tiles[art], art).toBeTruthy()
    for (const art of ['rand_links', 'rand_rechts', 'rand_links_tief', 'rand_rechts_tief'] as const)
      expect(welt.tiles[art], art).toBeTruthy()
    expect(welt.deko.length).toBeGreaterThan(0)
    expect(welt.deko.filter((d) => !m.sprites[d])).toEqual([])
    expect(m.orte[level.world]).toBeTruthy()
  })
})
