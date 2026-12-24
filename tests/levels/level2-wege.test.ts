import { describe } from 'vitest'
import { pruefeAbgang, pruefeDeckeltreppe, pruefeHoheWege, pruefePflichtluecken } from './segelwege'

const KRONE = { name: 'Krone nach der Deckeltreppe', von: 378, bis: 380, zeile: 4 }

describe('Wald: Deckeltreppe', () => {
  pruefeHoheWege(2, [KRONE])
  pruefeDeckeltreppe(2, { name: 'Baumstamm', von: 358, bis: 361 }, KRONE)
})
describe('Wald: hohe Flächen', () => pruefeAbgang(2))
describe('Wald: Pflichtweg', () => pruefePflichtluecken(2, 8, 18))
