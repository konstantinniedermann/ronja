// Trägt beim Build alle Dateien mit Inhalts-Hash in den Service Worker ein. Die Bilder aus public/
// haben keinen Hash im Namen; erst diese Liste zeigt, was sich in einer neuen Fassung geändert hat.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

const STAND = /^const STAND = .*$/m
const hash = (inhalt: string | Buffer) => createHash('sha256').update(inhalt).digest('hex').slice(0, 16)

export function schreibeServiceWorker(ordner: string, vorlage: string): void {
  const sw = readFileSync(vorlage, 'utf8')
  if (!STAND.test(sw)) throw new Error(`${vorlage}: Zeile «const STAND = …» fehlt`)
  const dateien = readdirSync(ordner, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && d.name !== '.DS_Store')
    .map((d) => relative(ordner, join(d.parentPath, d.name)).split(sep).join('/'))
    .filter((pfad) => pfad !== 'sw.js')
    .sort()
    .map((pfad) => [pfad, hash(readFileSync(join(ordner, pfad)))])
  const stand = { version: hash(sw + JSON.stringify(dateien)), dateien }
  writeFileSync(
    join(ordner, 'sw.js'),
    sw.replace(STAND, () => `const STAND = ${JSON.stringify(stand)}`),
  )
}

export function offline(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'ronja-jr-offline',
    apply: 'build',
    configResolved(c) {
      config = c
    },
    closeBundle() {
      const ordner = join(config.root, config.build.outDir)
      // Nach einem gescheiterten Build gibt es nichts einzutragen.
      if (existsSync(join(ordner, 'index.html')))
        schreibeServiceWorker(ordner, join(config.publicDir, 'sw.js'))
    },
  }
}
