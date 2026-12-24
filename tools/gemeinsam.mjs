// Der gemeinsame Baustein von ronja-jr und ronja-td. Quelle ist ronja-jr.
// node tools/gemeinsam.mjs                  schreibt src/gemeinsam/pruefsumme.json neu
// node tools/gemeinsam.mjs --nach <Ordner>  kopiert ihn danach samt Tests in das andere Repo und tauscht die App-Symbole
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const BAUSTEIN = 'src/gemeinsam'
const TESTS = 'tests/gemeinsam'
const SUMMEN = 'pruefsumme.json'
const SYMBOL = 'public/icons/icon-192.png'

function abbruch(text) {
  console.error(`gemeinsam: ${text}`)
  process.exit(1)
}

const [schalter, ordner] = process.argv.slice(2)
if (schalter && (schalter !== '--nach' || !ordner))
  abbruch('Aufruf: node tools/gemeinsam.mjs [--nach <Ordner>]')
const ziel = ordner && resolve(ordner)
if (ziel) {
  if (ziel === resolve('.')) abbruch('Das Ziel ist dieses Repo.')
  for (const datei of ['package.json', SYMBOL])
    if (!existsSync(join(ziel, datei))) abbruch(`${ordner} ist nicht das andere Spiel (${datei} fehlt).`)
}

const dateien = readdirSync(BAUSTEIN)
  .filter((d) => d !== SUMMEN && !d.startsWith('.'))
  .sort()
const summen = Object.fromEntries(
  dateien.map((d) => [
    d,
    createHash('sha256')
      .update(readFileSync(join(BAUSTEIN, d)))
      .digest('hex'),
  ]),
)
writeFileSync(join(BAUSTEIN, SUMMEN), `${JSON.stringify(summen, null, 2)}\n`)
console.log(`gemeinsam: Prüfsummen für ${dateien.length} Dateien geschrieben`)

if (ziel) {
  const name = (repo) => JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).name
  for (const teil of [BAUSTEIN, TESTS]) {
    rmSync(join(ziel, teil), { recursive: true, force: true })
    cpSync(teil, join(ziel, teil), { recursive: true })
  }
  copyFileSync(SYMBOL, join(ziel, 'public/icons', `${name('.')}.png`))
  copyFileSync(join(ziel, SYMBOL), join('public/icons', `${name(ziel)}.png`))
  console.log(`gemeinsam: nach ${ziel} kopiert, App-Symbole getauscht`)
}
