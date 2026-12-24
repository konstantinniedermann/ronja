import { describe } from 'vitest'
import { pruefeLevel } from './pruefung'
import {
  pruefeAbgang,
  pruefeHoheWege,
  pruefeSegelKissen,
  pruefeSichereStrecken,
  pruefeZeiten,
} from './segelwege'

pruefeLevel(1)

describe('Garten: Segeln', () => {
  pruefeZeiten(1)
  pruefeHoheWege(1, [
    { name: 'Wäscheleine', von: 186, bis: 193, zeile: 4, ab: { spalte: 173, zeile: 4 }, ueberAbsprung: true },
  ])
  pruefeSegelKissen(1, 3, { spalte: 278, zeile: 5 })
  pruefeAbgang(1, [
    { name: 'Vordach', von: 172, zeile: 4 },
    { name: 'Wäscheleine', von: 186, zeile: 4 },
  ])
  pruefeSichereStrecken(1, [
    { name: 'Heras Wiese', von: 95, bis: 121 },
    { name: 'Wäscheleine', von: 167, bis: 195 },
    { name: 'Kirschbaum', von: 274, bis: 297 },
  ])
})
