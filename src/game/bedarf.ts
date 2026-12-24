// Welche Bilddateien ein Level braucht. Das Manifest darf unvollständig sein.
import {
  GAST,
  LETZTES_LEVEL,
  type DogAtlas,
  type EntityKind,
  type LevelDef,
  type SpriteDef,
  type UiArt,
  type WorldArt,
  type WorldId,
} from '../shared/types'

export interface ManifestTeil {
  ronja?: DogAtlas
  ronjaWeste?: DogAtlas
  sprites?: Record<string, SpriteDef>
  worlds?: Partial<Record<WorldId, Partial<WorldArt>>>
  ui?: Partial<Record<UiArt, string>>
}

/** Bilder je Objekt über den Grundnamen hinaus. */
const ZUSATZ: Partial<Record<EntityKind, readonly string[]>> = {
  waschmaschine: ['_ko'],
  tumbler: ['_ko'],
  geschirrspueler: ['_ko', '_aktiv'],
  backofen: ['_ko', '_warnung', '_aktiv'],
  checkpoint: ['_umarmt'],
  ziel: ['_umarmt'],
  schneeball: ['_ko'],
}
export const HUD_BILDER = [
  'herz',
  'herz_leer',
  'knochen',
  'kissen',
  'kissen_leer',
  'pause',
] as const satisfies readonly UiArt[]

/** `<name>_<welt>` geht vor, wenn es das gibt. */
export function variante(sprites: ManifestTeil['sprites'], name: string, welt: WorldId): string {
  const eigen = `${name}_${welt}`
  return sprites?.[eigen] ? eigen : name
}

/** Alle Figuren und Dinge, die in diesem Level vorkommen. */
export function spriteNamen(level: LevelDef): string[] {
  const namen = new Set<string>([`hund_${GAST[level.id]}`])
  if (level.lehrer) namen.add(`hund_${level.lehrer.name}`)
  for (const e of level.entities) {
    // Den Aufwind zeichnet aufwind.ts selbst.
    if (e.kind === 'wind') continue
    namen.add(e.kind)
    for (const z of ZUSATZ[e.kind] ?? []) namen.add(e.kind + z)
  }
  if (level.id === LETZTES_LEVEL) namen.add('decke')
  return [...namen]
}

export const hundAtlas = (m: ManifestTeil, welt: WorldId): DogAtlas | undefined =>
  welt === 'bach' ? (m.ronjaWeste ?? m.ronja) : m.ronja

export function bedarf(m: ManifestTeil, level: LevelDef): { atlanten: string[]; bilder: string[] } {
  const welt = m.worlds?.[level.world]
  const atlanten = new Set(hundAtlas(m, level.world)?.atlas ?? [])
  const namen = spriteNamen(level).map((n) => variante(m.sprites, n, level.world))
  for (const n of [...namen, ...(welt?.deko ?? [])]) {
    const s = m.sprites?.[n]
    if (s) atlanten.add(s.atlas)
  }
  const bilder = new Set<string>([
    ...(welt?.layers ?? []),
    ...(welt?.mitte ?? []),
    ...Object.values(welt?.tiles ?? {}),
    ...(welt?.abgrund ? [welt.abgrund] : []),
    ...(welt?.senke ? [welt.senke] : []),
  ])
  for (const u of HUD_BILDER) {
    const datei = m.ui?.[u]
    if (datei) bilder.add(datei)
  }
  return { atlanten: [...atlanten], bilder: [...bilder] }
}
