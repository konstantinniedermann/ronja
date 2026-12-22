// Sechs Fassungen desselben Themas: Tonstufen der Dur-Tonleiter, je Welt Tonart, Klang und Tempo.
import type { WorldId } from '../shared/types'

/** Achtel je Takt. */
export const ACHTEL = 8

export interface Takt {
  /** Grundstufe des Akkords (0 = I, 3 = IV, 4 = V, 5 = vi). */
  akkord: number
  /** 8 Achtel: Tonstufe, `-` hält den Ton, `.` Pause. */
  melodie: string[]
}

export interface Lied {
  /** MIDI-Nummer der Tonstufe 0 */
  grundton: number
  /** Viertel je Minute */
  tempo: number
  welle: OscillatorType
  /** Tiefpass der Melodie in Hz */
  filter: number
  /** Einschwingzeit der Melodie in s */
  anschlag: number
  /** Anteil der Notenlänge, der klingt */
  bindung: number
  begleitung: 'nachschlag' | 'arpeggio'
  takte: Takt[]
}

const takt = (akkord: number, noten: string): Takt => ({ akkord, melodie: noten.split(' ') })

const THEMA: Takt[] = [
  // A
  takt(0, '4 - 2 4 7 - 4 .'),
  takt(5, '5 - 4 2 0 - 2 .'),
  takt(3, '3 - 5 7 5 - 3 .'),
  takt(4, '4 - 1 4 6 5 4 .'),
  takt(0, '4 - 2 4 7 - 4 .'),
  takt(5, '5 - 7 9 7 - 5 .'),
  takt(4, '8 6 4 6 8 - 6 .'),
  takt(0, '7 - 4 2 0 - . .'),
  // B
  takt(3, '5 5 . 5 7 - 5 .'),
  takt(3, '3 - 5 - 7 6 5 .'),
  takt(0, '4 4 . 4 7 - 4 .'),
  takt(0, '2 - 4 - 9 - 7 .'),
  takt(1, '8 - 5 3 1 - 3 5'),
  takt(4, '6 - 4 1 4 - 6 8'),
  takt(5, '9 - 7 - 5 7 9 .'),
  takt(4, '8 7 6 5 4 - . .'),
]

const fassung = (klang: Omit<Lied, 'takte'>): Lied => ({ ...klang, takte: THEMA })

export const LIEDER: Record<WorldId, Lied> = {
  // C-Dur, warm
  haus: fassung({
    grundton: 60,
    tempo: 104,
    welle: 'triangle',
    filter: 3000,
    anschlag: 0.02,
    bindung: 0.9,
    begleitung: 'nachschlag',
  }),
  // D-Dur, verspielt
  garten: fassung({
    grundton: 62,
    tempo: 112,
    welle: 'square',
    filter: 2000,
    anschlag: 0.01,
    bindung: 0.7,
    begleitung: 'nachschlag',
  }),
  // A-Dur, wie eine Flöte
  wald: fassung({
    grundton: 57,
    tempo: 120,
    welle: 'sine',
    filter: 4000,
    anschlag: 0.045,
    bindung: 0.95,
    begleitung: 'arpeggio',
  }),
  // F-Dur, gezupft und perlend
  bach: fassung({
    grundton: 65,
    tempo: 128,
    welle: 'triangle',
    filter: 5000,
    anschlag: 0.006,
    bindung: 0.55,
    begleitung: 'arpeggio',
  }),
  // G-Dur, wie eine Handorgel
  dorf: fassung({
    grundton: 55,
    tempo: 136,
    welle: 'sawtooth',
    filter: 1700,
    anschlag: 0.025,
    bindung: 0.85,
    begleitung: 'nachschlag',
  }),
  // E-Dur, strahlend
  berge: fassung({
    grundton: 64,
    tempo: 144,
    welle: 'square',
    filter: 3200,
    anschlag: 0.015,
    bindung: 0.85,
    begleitung: 'arpeggio',
  }),
}
