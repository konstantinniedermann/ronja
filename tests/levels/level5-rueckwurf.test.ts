import { expect, it } from 'vitest'
import { level5 } from '../../src/levels/level5'
import { haengendeWaende, rueckwurf } from './rueckwurf'

const waende = haengendeWaende(level5)

it('hat an Föhnwand, Eiskamin und Gipfelgrat zusammen fünf hängende Wände', () => {
  expect(waende).toHaveLength(5)
})

it.each(waende)(
  'wirft an der Wand in Spalte %i niemanden in eine Gefahr',
  (c) => {
    const { geworfen, schaden } = rueckwurf(level5, c)
    expect(geworfen).toBeGreaterThan(100)
    expect(schaden).toEqual([])
  },
  60_000,
)
