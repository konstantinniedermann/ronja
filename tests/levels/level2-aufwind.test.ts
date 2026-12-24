import { describe } from 'vitest'
import { pruefeSegelKissen, pruefeSichereStrecken, pruefeZeiten } from './segelwege'

describe('Wald: Aufwind', () => {
  pruefeZeiten(2)
  pruefeSegelKissen(2, 2, { spalte: 292, zeile: 9 })
  pruefeSichereStrecken(2, [
    { name: 'Aufwind lernen', von: 72, bis: 100 },
    { name: 'Zwei Säulen', von: 291, bis: 320 },
  ])
})
