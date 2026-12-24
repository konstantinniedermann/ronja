// Der gemeinsame Baustein von ronja-jr und ronja-td. Quelle ist ronja-jr.
// node tools/gemeinsam.mjs --nach <Ordner>        schreibt die Prüfsummen neu, kopiert ihn samt Tests in das andere Repo
//                                                und tauscht die App-Symbole
// node tools/gemeinsam.mjs --vergleiche <Ordner>  meldet Unterschiede zum anderen Repo, ändert nichts
// node tools/gemeinsam.mjs                        schreibt nur die Prüfsummen neu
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
if (schalter && (!['--nach', '--vergleiche'].includes(schalter) || !ordner))
  abbruch('Aufruf: node tools/gemeinsam.mjs [--nach <Ordner> | --vergleiche <Ordner>]')
const ziel = ordner && resolve(ordner)
if (ziel) {
  if (ziel === resolve('.')) abbruch('Das Ziel ist dieses Repo.')
  for (const datei of ['package.json', SYMBOL])
    if (!existsSync(join(ziel, datei))) abbruch(`${ordner} ist nicht das andere Spiel (${datei} fehlt).`)
}

if (schalter === '--vergleiche') {
  const inhalt = (repo, teil) => {
    const pfad = join(repo, teil)
    const namen = existsSync(pfad) ? readdirSync(pfad).filter((d) => !d.startsWith('.')) : []
    return new Map(namen.map((d) => [`${teil}/${d}`, readFileSync(join(pfad, d), 'latin1')]))
  }
  const alle = (repo) => new Map([BAUSTEIN, TESTS].flatMap((teil) => [...inhalt(repo, teil)]))
  const [hier, dort] = [alle('.'), alle(ziel)]
  const anders = [...new Set([...hier.keys(), ...dort.keys()])].filter((d) => hier.get(d) !== dort.get(d))
  if (anders.length)
    abbruch(
      `${anders.length} Unterschiede zu ${ordner}\n- ${anders.join('\n- ')}\nAngleichen: make gemeinsam NACH=${ordner}`,
    )
  console.log(`gemeinsam: gleich wie in ${ordner}`)
  process.exit(0)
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
} else
  console.warn(
    'gemeinsam: ACHTUNG, das andere Spiel hat noch die alte Fassung. Mitziehen: make gemeinsam NACH=<Ordner von ronja-td>',
  )
