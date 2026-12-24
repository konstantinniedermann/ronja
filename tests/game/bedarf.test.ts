import { expect, test } from 'vitest'
import { bedarf, spriteNamen, variante, type ManifestTeil } from '../../src/game/bedarf'
import { ausbaulevel } from '../fixtures/ausbau'
import { minilevel } from '../fixtures/minilevel'

const s = (atlas: string) => ({ atlas, frames: ['a'], fps: 1 })
const hund = (n: string) => ({ atlas: [`${n}_0.json`, `${n}_1.json`], frameSize: 256, anims: {} })
const welt = (w: string) => ({
  layers: [`${w}/1.webp`, `${w}/2.webp`, `${w}/3.webp`],
  tiles: { boden: `${w}/boden.webp`, rand_links: `${w}/rl.webp` },
  deko: [`deko_${w}`],
})
const manifest = {
  ronja: hund('ronja'),
  ronjaWeste: hund('weste'),
  sprites: {
    waschmaschine: s('geraete.json'),
    waschmaschine_ko: s('geraete.json'),
    tumbler: s('tumbler.json'),
    checkpoint: s('m.json'),
    checkpoint_berge: s('m_berge.json'),
    hund_hera: s('hera.json'),
    hund_yuki: s('yuki.json'),
    decke: s('decke.json'),
    deko_garten: s('deko_garten.json'),
    deko_bach: s('deko_bach.json'),
  },
  worlds: { garten: welt('garten'), bach: welt('bach') },
  ui: { herz: 'ui/herz.webp', ton_an: 'ui/ton.webp' },
} as unknown as ManifestTeil

test('lädt nur Welt, Gast und Objekte dieses Levels', () => {
  const b = bedarf(manifest, minilevel)
  expect(b.atlanten.sort()).toEqual(
    ['deko_garten.json', 'geraete.json', 'hera.json', 'm.json', 'ronja_0.json', 'ronja_1.json'].sort(),
  )
  expect(b.bilder.sort()).toEqual(
    [
      'garten/1.webp',
      'garten/2.webp',
      'garten/3.webp',
      'garten/boden.webp',
      'garten/rl.webp',
      'ui/herz.webp',
    ].sort(),
  )
})

test('Mittelbilder, Abgrund und Senke kommen nur für die Welt dieses Levels dazu', () => {
  const mit = structuredClone(manifest)
  for (const w of ['garten', 'bach'] as const)
    Object.assign(mit.worlds![w]!, {
      mitte: [`${w}/m0.webp`, `${w}/m1.webp`],
      abgrund: `${w}/ab.webp`,
      senke: `${w}/se.webp`,
    })
  const { bilder } = bedarf(mit, minilevel)
  expect(bilder).toEqual(
    expect.arrayContaining(['garten/m0.webp', 'garten/m1.webp', 'garten/ab.webp', 'garten/se.webp']),
  )
  expect(bilder.filter((b) => b.startsWith('bach'))).toEqual([])
})

test('im Bach die Weste statt der normalen Ronja, dazu Yuki', () => {
  const b = bedarf(manifest, { ...minilevel, id: 3, world: 'bach' })
  expect(b.atlanten).toContain('weste_0.json')
  expect(b.atlanten).toContain('yuki.json')
  expect(b.atlanten).not.toContain('ronja_0.json')
  expect(b.atlanten).not.toContain('hera.json')
})

test('Variante der Welt geht vor, die Decke kommt nur im letzten Level', () => {
  expect(variante(manifest.sprites, 'checkpoint', 'berge')).toBe('checkpoint_berge')
  expect(variante(manifest.sprites, 'checkpoint', 'wald')).toBe('checkpoint')
  const b = bedarf(manifest, { ...minilevel, id: 5, world: 'berge' })
  expect(b.atlanten).toContain('m_berge.json')
  expect(b.atlanten).not.toContain('m.json')
  expect(b.atlanten).toContain('decke.json')
})

test('leeres Manifest braucht nichts', () => {
  expect(bedarf({}, minilevel)).toEqual({ atlanten: [], bilder: [] })
})

test('der Schneeball bringt sein Häufchen mit, der Lehrerhund sein Bild, der Aufwind braucht keines', () => {
  const namen = spriteNamen(ausbaulevel('berge'))
  expect(namen).toEqual(expect.arrayContaining(['schneeball', 'schneeball_ko', 'hund_ivy', 'hund_tschiggi']))
  expect(namen).not.toContain('wind')
  expect(spriteNamen(minilevel)).toEqual(expect.not.arrayContaining(['schneeball_ko', 'hund_ivy']))
})

test('beide Atlasseiten von Ronja gehören dazu, auch mit Weste', () => {
  expect(bedarf(manifest, ausbaulevel('garten')).atlanten).toEqual(
    expect.arrayContaining(['ronja_0.json', 'ronja_1.json']),
  )
  expect(bedarf(manifest, ausbaulevel('bach')).atlanten).toEqual(
    expect.arrayContaining(['weste_0.json', 'weste_1.json']),
  )
})
