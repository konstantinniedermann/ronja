import { describe } from 'vitest'
import {
  pruefeAbgang,
  pruefeHoheWege,
  pruefePflichtluecken,
  pruefeSegelKissen,
  pruefeSichereStrecken,
  pruefeStufen,
  pruefeZeiten,
} from './segelwege'

describe('Garten: Segeln', () => {
  pruefeZeiten(1)
  pruefeHoheWege(1, [
    { name: 'Wäscheleine', von: 186, bis: 191, zeile: 4, ab: { spalte: 173, zeile: 4 }, ueberAbsprung: true },
  ])
  pruefeSegelKissen(1, 3, { spalte: 278, zeile: 5 })
  pruefeSichereStrecken(1, [
    { name: 'Heras Wiese', von: 95, bis: 121 },
    { name: 'Wäscheleine', von: 167, bis: 195 },
    { name: 'Kirschbaum', von: 274, bis: 297 },
  ])
})
describe('Garten: hohe Flächen', () => pruefeAbgang(1))
describe('Garten: Pflichtweg', () => {
  pruefePflichtluecken(1, 12, 12)
  pruefeStufen(1, 274, 282)
})
