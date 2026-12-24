import { describe } from 'vitest'
import {
  pruefeAbgang,
  pruefeHoheWege,
  pruefeSegelKissen,
  pruefeSichereStrecken,
  pruefeZeiten,
} from './segelwege'

describe('Wald: Aufwind', () => {
  pruefeZeiten(2)
  pruefeHoheWege(2, [
    { name: 'Erste Baumkrone', von: 87, bis: 92, zeile: 4, ab: { spalte: 74, zeile: 9 } },
    { name: 'Wipfel über der Schlucht', von: 205, bis: 211, zeile: 4, ab: { spalte: 192, zeile: 9 } },
    { name: 'Kronen nach dem Sprungbrett', von: 375, bis: 379, zeile: 4, slack: 2 },
  ])
  pruefeSegelKissen(2, 2, { spalte: 292, zeile: 9 })
  pruefeAbgang(2, [
    { name: 'Erste Baumkrone', von: 87, zeile: 4 },
    { name: 'Wipfel über der Schlucht', von: 205, zeile: 4 },
    { name: 'Krone mit dem Kissen', von: 310, zeile: 2 },
    { name: 'Kronen nach dem Sprungbrett', von: 375, zeile: 4 },
  ])
  pruefeSichereStrecken(2, [
    { name: 'Aufwind lernen', von: 72, bis: 100 },
    { name: 'Zwei Säulen', von: 291, bis: 320 },
  ])
})
