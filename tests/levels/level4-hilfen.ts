// Gemeinsames für die Tests des Dorfs. Aufgeteilt sind sie, damit Vitest sie gleichzeitig laufen lässt.
import { level4 as level } from '../../src/levels/level4'
import type { LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint, solve, spieleBand } from '../../src/sim/bot'
import { ROWS, TILE } from '../../src/sim/constants'
import { fest, kachel } from '../../src/sim/entities'
import { createSim, step } from '../../src/sim/sim'

export const LANGE = 400_000
export const checkpoints = level.entities.filter((e) => e.kind === 'checkpoint')
export const kissen = level.entities.filter((e) => e.kind === 'kissen')

/** Wände, die höher als eine Stufe sind: Spalte und oberste bis unterste Zeile, links davon ist frei. */
export function hoheWaende(): { c: number; oben: number; unten: number }[] {
  const waende: { c: number; oben: number; unten: number }[] = []
  for (let c = 1; c < level.width; c++)
    for (let r = 0; r < ROWS; r++) {
      if (!fest(kachel(level, r, c)) || fest(kachel(level, r, c - 1))) continue
      const oben = r
      while (r + 1 < ROWS && fest(kachel(level, r + 1, c)) && !fest(kachel(level, r + 1, c - 1))) r++
      if (r - oben >= 3 && r < ROWS - 1) waende.push({ c, oben, unten: r })
    }
  return waende
}

/** Nur die Etappe mit diesem Kissen: Ein vergeblicher Suchlauf dauert so lange, wie das Level breit ist. */
export function etappe(kissenId: number, kann: LevelDef['kann']): LevelDef {
  const x = level.entities.find((e) => e.id === kissenId)!.x
  const start = checkpoints.filter((c) => c.x < x).at(-1)!
  const ende = checkpoints.find((c) => c.x > x)!
  // Am Rand des Ausschnitts steht eine Wand: Er beginnt so früh, dass kein Wurf nach links sie erreicht.
  const von = Math.floor(start.x / TILE) - 40
  const bis = Math.ceil(ende.x / TILE) + 3
  return {
    ...level,
    kann,
    hints: [],
    width: bis - von,
    tiles: level.tiles.map((zeile) => zeile.slice(von, bis)),
    start: { x: start.x - von * TILE, y: start.y },
    entities: level.entities
      .filter((e) => e.x > start.x && e.x < bis * TILE)
      .map((e) => ({ ...e, x: e.x - von * TILE })),
  }
}

const traegt = (r: number, c: number, l = level) => fest(kachel(l, r, c)) || kachel(l, r, c) === 'einweg'
/** Zeilen in Spalte c, auf denen Ronja stehen kann, von oben nach unten. */
export const flaechen = (c: number, l = level) =>
  Array.from({ length: ROWS }, (_, r) => r).filter((r) => traegt(r, c, l) && !fest(kachel(l, r - 1, c)))

/** Alle Balken, Dächer und Wandkronen, unter denen ein Weg durchführt: Zeile, erste und letzte Spalte. */
export function hoheFlaechen(): { r: number; von: number; bis: number }[] {
  const gefunden: { r: number; von: number; bis: number }[] = []
  for (let r = 0; r <= 7; r++)
    for (let c = 0; c < level.width; c++) {
      // Was bis zum Rand hinunterreicht, ist Boden. Tiefe Balken über einer Lücke sind selbst der Pflichtweg.
      const hoch = (k: number) =>
        flaechen(k).includes(r) && (r <= 4 || (flaechen(k).at(-1)! > r && !traegt(r + 1, k)))
      if (!hoch(c)) continue
      const von = c
      while (hoch(c + 1)) c++
      gefunden.push({ r, von, bis: c })
    }
  return gefunden
}

/** Hält ab `t` die Taste `h` Ticks lang. */
export type Tipp = readonly [t: number, h: number]

/** Spielt Tipps ab dem Menschen vor dem Kissen. Liefert, ob Ronja das Kissen ohne Fehler holt. */
export function holt(l: LevelDef, id: number, tipps: readonly Tipp[]): boolean {
  const i = l.entities.findIndex((e) => e.id === id)
  let s = createSim(l)
  for (let t = 0, k = 0; t < tipps.at(-1)![0] + 400; t++) {
    while (k + 1 < tipps.length && tipps[k + 1]![0] <= t) k++
    const seit = t - tipps[k]![0]
    s = step(s, l, { down: seit >= 0 && seit < tipps[k]![1], pressed: seit === 0 })
    if (!s.noHit || s.status !== 'laeuft') return false
    if (!s.entities[i]!.alive) return true
  }
  return false
}

/** Zwischen zwei Tipps muss die Taste einmal los sein. */
const gekuerzt = (tipps: readonly Tipp[]) =>
  tipps.map(([t, h], k): Tipp => [t, k + 1 < tipps.length ? Math.min(h, tipps[k + 1]![0] - t - 1) : h])

/** Wie weit lässt sich etwas ab 0 in beide Richtungen ändern, höchstens 8? Zählt die 0 mit. */
function spielraum(geht: (um: number) => boolean): number {
  if (!geht(0)) return 0
  let ab = 0
  let auf = 0
  while (ab < 8 && geht(-ab - 1)) ab++
  while (auf < 8 && geht(auf + 1)) auf++
  return ab + auf + 1
}

/** So viele Ticks darf jeder Tipp allein früher oder später kommen, während die übrigen bleiben. */
export const fenster = (l: LevelDef, id: number, tipps: readonly Tipp[]): number[] =>
  tipps.map((_, i) =>
    spielraum((um) => {
      const n = tipps.map(([t, h], k): Tipp => [k === i ? t + um : t, h])
      return n.every(([t], k) => k === 0 || t > n[k - 1]![0] + 1) && holt(l, id, gekuerzt(n))
    }),
  )

/** So viele verschiedene Haltedauern verträgt jeder Tipp allein. */
export const haltefenster = (l: LevelDef, id: number, tipps: readonly Tipp[]): number[] =>
  tipps.map((_, i) =>
    spielraum((um) => {
      const n = tipps.map(([t, h], k): Tipp => [t, k === i ? h + um : h])
      const frei = i + 1 < n.length ? n[i + 1]![0] - n[i]![0] - 1 : Infinity
      return n[i]![1] >= 1 && n[i]![1] <= frei && holt(l, id, n)
    }),
  )

export const steht = (s: SimState, reihen: number) => s.player.onGround && s.player.y <= reihen * TILE

/**
 * Probiert Umwege: ab `ab` (Spalte, an der sie auf einer Fläche loslief, oder null) ein Lauf ohne Tipp, daraus in
 * jedem Tick ein Flug mit bis zu `tipps` Tipps, jeder in jedem Tick. Das ist eine Auswahl, nicht jede Folge: Der erste
 * Sprung ist immer voll gehalten, spätere Tipps kurz oder bis zum nächsten, und nach der Landung ist Schluss.
 * Abpraller zählen zum Flug. Fällt sie tiefer als `grenze` und ist nichts zum Abprallen nah, hört die Suche auf.
 */
export function probiere(
  l: LevelDef,
  ab: (r: number, von: number, bis: number) => number | null,
  ziel: (s: SimState) => boolean,
  tipps: number,
  grenze: number,
): { faelle: number; treffer: string[] } {
  let faelle = 0
  const federt = new Set(['sofa', 'waschmaschine', 'tumbler', 'geschirrspueler', 'backofen'])
  const vorbei = ({ player: { x, y, vy }, entities }: SimState) =>
    vy > 0 && y > grenze && !entities.some((e) => e.alive && federt.has(e.kind) && Math.abs(e.x - x) < 500)
  const treffer = new Set<string>()
  const fliege = (start: SimState, halten: boolean, rest: number, wo: string) => {
    let s = start
    for (let i = 0; i < 400; i++) {
      // Gleich nach dem Tipp davor kann keiner kommen: Dazwischen muss die Taste los sein.
      if (rest > 0 && i > 0 && (!s.spinUsed || s.wand))
        for (const h of [true, false]) {
          const n = step(s, l, { down: true, pressed: true })
          if (n.status === 'laeuft' && !n.player.onGround) fliege(n, h, rest - 1, wo)
        }
      s = step(s, l, { down: halten, pressed: false })
      if (ziel(s)) treffer.add(wo)
      if (s.player.onGround || s.status !== 'laeuft' || s.events.some((e) => e.type === 'sturz') || vorbei(s))
        break
    }
    faelle++
  }
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < l.width; c++) {
      const da = (k: number) => k < l.width && flaechen(k, l).includes(r)
      if (!da(c)) continue
      const von = c
      while (da(c + 1)) c++
      const start = ab(r, von, c)
      if (start === null) continue
      const s0 = createSim(l)
      let s: SimState = { ...s0, player: { ...s0.player, x: start * TILE + 30, y: r * TILE } }
      const wo = `Zeile ${r}, ab Spalte ${von}`
      for (let i = 0; i < 1500 && s.status === 'laeuft'; i++) {
        if (!s.player.onGround) {
          fliege(s, false, tipps - 1, wo)
          break
        }
        fliege(step(s, l, { down: true, pressed: true }), true, tipps - 1, wo)
        const x = s.player.x
        s = step(s, l, { down: false, pressed: false })
        if (s.player.x === x || !s.noHit) break
      }
    }
  return { faelle, treffer: [...treffer] }
}

/**
 * Der Bot holt Kissen `nr`, obwohl jeder Tipp 2 Ticks zu früh oder zu spät kommen darf. Gesucht wird in der Etappe,
 * abgespielt im ganzen Level. Liefert, wie oft er dabei welche Fähigkeit braucht, oder null.
 */
export function holtMitVersatz(nr: number): { wandsprung: number; segeln: number } | null {
  const { id, x } = kissen[nr]!
  const band = solve(etappe(id, level.kann), { noHit: true, slack: 2, pillowId: id })
  if (!band) return null
  const anzahl = { wandsprung: 0, segeln: 0 }
  let geholt = false
  const davor = checkpoints.filter((c) => c.x < x).at(-1)!
  const ende = spieleBand(level, band, amCheckpoint(level, davor.id), (s) => {
    for (const e of s.events) {
      if (e.type === 'wandsprung' || e.type === 'segeln') anzahl[e.type]++
      if (e.type === 'kissen' && e.id === id) geholt = true
    }
  })
  return geholt && ende.noHit ? anzahl : null
}

/** Hat Ronja dieses Kissen? */
export const hatKissen = (l: LevelDef, id: number) => {
  const i = l.entities.findIndex((e) => e.id === id)
  return (s: SimState) => !s.entities[i]!.alive
}
/** Bis zu dieser Zeile liegen Dächer, Wandkronen und Balken der hohen Wege. */
export const DACH = 4
/** So tief unter dem höchsten Ziel (Zeile 4) trägt keine Pirouette mehr hinauf: Sie bringt im Fallen 61 px. */
export const ZU_TIEF = DACH * TILE + 72
