// Holt Dateien aus public/assets/, auch über kurze Aussetzer im Netz hinweg. Menüs und Spiel teilen sich das Manifest.
import type { Manifest } from './types'

export const ORDNER = 'assets/'

/** Pausen vor dem zweiten und dritten Versuch. */
const PAUSEN_MS = [600, 2000]
const FRIST_MS = 25_000
/** Drei Versuche samt Pausen enden vor dem Wächter der Menüs (20 s ohne Fortschritt). */
const FRIST_MANIFEST_MS = 5000

/** Wiederholt `tun` mit Pausen; der letzte Fehler kommt durch. Nach `abbruch` gibt es keinen Versuch mehr. */
export async function mehrmals<T>(tun: () => Promise<T>, abbruch?: AbortSignal): Promise<T> {
  for (const pause of PAUSEN_MS) {
    try {
      return await tun()
    } catch (fehler) {
      if (abbruch?.aborted) throw fehler
    }
    await new Promise((weiter) => setTimeout(weiter, pause))
    abbruch?.throwIfAborted()
  }
  return tun()
}

/** Ein Versuch. Die Frist gilt, bis `lies` fertig ist. */
export async function hole<T>(
  url: string,
  lies: (r: Response) => Promise<T>,
  abbruch?: AbortSignal,
  fristMs = FRIST_MS,
): Promise<T> {
  const ab = new AbortController()
  const stopp = () => ab.abort()
  const frist = setTimeout(stopp, fristMs)
  abbruch?.addEventListener('abort', stopp)
  try {
    const r = await fetch(url, { signal: ab.signal })
    if (!r.ok) throw new Error(`${url}: ${r.status}`)
    return await lies(r)
  } finally {
    clearTimeout(frist)
    abbruch?.removeEventListener('abort', stopp)
  }
}

let manifest: Promise<Partial<Manifest>> | undefined

/** Einmal für alle. Scheitert es, beginnt der nächste Aufruf von vorn. */
export function holeManifest(): Promise<Partial<Manifest>> {
  if (!manifest) {
    const dies = mehrmals(() =>
      hole(
        `${ORDNER}manifest.json`,
        (r) => r.json() as Promise<Partial<Manifest>>,
        undefined,
        FRIST_MANIFEST_MS,
      ),
    )
    manifest = dies
    dies.catch(() => (manifest = undefined))
  }
  return manifest
}
