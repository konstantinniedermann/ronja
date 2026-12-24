import { describe } from 'vitest'
import { pruefeAbgang, pruefePflichtluecken, pruefeSofatreppe } from './segelwege'

describe('Wald: Sofatreppe', () => {
  pruefeSofatreppe(2, { von: 356, bis: 359, zeile: 8 }, { von: 375, bis: 379, zeile: 4 })
})
describe('Wald: hohe Flächen', () => pruefeAbgang(2))
describe('Wald: Pflichtweg', () => pruefePflichtluecken(2, 8, 18))
