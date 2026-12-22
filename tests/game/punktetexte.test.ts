import { expect, test } from 'vitest'
import { haltUnter } from '../../src/game/punktetexte'

const text = (x: number, y: number) => ({ x, y, width: 80, height: 40 })

test('was tiefer steht, bleibt unverändert, auch wenn es sich überschneidet', () => {
  expect(haltUnter([text(0, 200), text(10, 210)], 60)).toEqual([200, 210])
})

test('was höher steigen will, bleibt ganz unter der Anzeige', () => {
  expect(haltUnter([text(0, 10)], 60)).toEqual([80])
})

test('zwei gehaltene Texte stehen untereinander statt aufeinander, in ihrer Reihenfolge', () => {
  expect(haltUnter([text(0, 30), text(5, -10)], 60)).toEqual([120, 80])
  expect(haltUnter([text(0, 30), text(300, -10)], 60)).toEqual([80, 80])
})
