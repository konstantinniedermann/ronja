// Geräusche je Ereignis. Alles über 150 Hz, damit Handylautsprecher es wiedergeben.
import type { SimEvent } from '../shared/types'
import type { Ton } from './stimmen'

/** `stufe`: wie viele Knochen kurz hintereinander kamen. */
export function klang(art: SimEvent['type'], t: number, stufe: number): Ton[] {
  // kleine Abweichung, damit Wiederholtes nicht gleich klingt
  const v = 0.97 + Math.random() * 0.06
  const ton = (
    ab: number,
    dauer: number,
    welle: OscillatorType,
    f: number,
    pegel: number,
    mehr: Partial<Ton> = {},
  ): Ton => ({ t: t + ab, dauer, welle, f, pegel, ...mehr })
  const rauschen = (ab: number, dauer: number, art: BiquadFilterType, f: number, pegel: number): Ton => ({
    t: t + ab,
    dauer,
    pegel,
    filter: { art, f },
  })

  switch (art) {
    case 'sprung':
      return [ton(0, 0.16, 'triangle', 330 * v, 0.4, { gleit: [700 * v] })]
    case 'pirouette':
      // wirbelt auf und ab
      return [
        ton(0, 0.36, 'sine', 500 * v, 0.35, {
          gleit: [900, 620, 1150, 800, 1400].map((f) => f * v),
          halten: true,
        }),
      ]
    case 'landung':
      return [
        ton(0, 0.09, 'triangle', 240 * v, 0.35, { gleit: [160] }),
        rauschen(0, 0.06, 'lowpass', 900, 0.2),
      ]
    case 'knochen': {
      const f = 880 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][stufe] / 12)
      return [ton(0, 0.07, 'square', f, 0.25), ton(0.055, 0.15, 'square', f * 1.5, 0.25)]
    }
    case 'kissen':
      return [523, 659, 784, 1047].map((f, i) => ton(i * 0.08, 0.22, 'triangle', f, 0.35))
    case 'ko':
      // Plopp und Boing
      return [
        rauschen(0, 0.07, 'bandpass', 1200, 0.45),
        ton(0.02, 0.24, 'sine', 300 * v, 0.45, { gleit: [950 * v, 600 * v] }),
      ]
    case 'treffer':
      // «wah-wah-wuuu» wie im Trickfilm
      return [
        ton(0, 0.13, 'triangle', 520, 0.4, { gleit: [430], halten: true }),
        ton(0.15, 0.13, 'triangle', 440, 0.4, { gleit: [360], halten: true }),
        ton(0.3, 0.36, 'triangle', 370, 0.4, { gleit: [300, 350, 270, 320, 220], halten: true }),
      ]
    case 'checkpoint':
      return [ton(0, 0.16, 'triangle', 660, 0.35), ton(0.12, 0.35, 'triangle', 988, 0.35)]
    case 'ziel':
      return [
        ...[523, 659, 784].map((f, i) => ton(i * 0.12, 0.12, 'square', f, 0.2, { halten: true })),
        ton(0.36, 0.6, 'square', 1047, 0.2, { halten: true }),
        ton(0.36, 0.6, 'triangle', 659, 0.3, { halten: true }),
      ]
    case 'sofa':
      return [ton(0, 0.42, 'sine', 200 * v, 0.5, { gleit: [800, 520, 760, 620] })]
    case 'sturz':
      // Pfeife nach unten
      return [ton(0, 0.6, 'sine', 1300 * v, 0.35, { gleit: [250], halten: true })]
    case 'segeln':
      return [
        rauschen(0, 0.4, 'bandpass', 700, 0.18),
        ton(0, 0.4, 'sine', 440 * v, 0.18, { gleit: [620 * v] }),
      ]
    case 'wandsprung':
      return [
        rauschen(0, 0.05, 'highpass', 1500, 0.25),
        ton(0.02, 0.18, 'triangle', 420 * v, 0.4, { gleit: [880 * v] }),
      ]
    case 'schneeball':
      return [rauschen(0, 0.7, 'lowpass', 500, 0.4), ton(0, 0.7, 'triangle', 170, 0.35, { gleit: [240] })]
    case 'blase':
      return [587, 740, 880].map((f, i) => ton(i * 0.1, 0.3, 'sine', f, 0.35))
    case 'gerettet':
      return [ton(0, 0.4, 'sine', 260 * v, 0.45, { gleit: [1000 * v] })]
    case 'leer':
      return [
        ton(0, 0.25, 'triangle', 392, 0.35, { halten: true }),
        ton(0.28, 0.25, 'triangle', 330, 0.35, { halten: true }),
        ton(0.56, 0.55, 'triangle', 262, 0.35, { gleit: [247], halten: true }),
      ]
  }
}
