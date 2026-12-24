import { describe } from 'vitest'
import { pruefeHoheWege } from './segelwege'

describe('Wald: Kronen', () => {
  pruefeHoheWege(2, [
    { name: 'Erste Baumkrone', von: 87, bis: 92, zeile: 4, ab: { spalte: 74, zeile: 9 } },
    { name: 'Wipfel über der Schlucht', von: 205, bis: 211, zeile: 4, ab: { spalte: 192, zeile: 9 } },
  ])
})
