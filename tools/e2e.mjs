// Baut einmal, startet einen Server und prüft Chromium und WebKit gleichzeitig.
// Die Leistungsprüfung läuft danach allein: Neben acht anderen Browsern mässe sie nur deren Last.
// Weitere Argumente gehen an Playwright, z. B. node tools/e2e.mjs menue.spec.ts
// Mit eigenen Argumenten entfällt die getrennte Messung; leistung.spec.ts dann nur mit --workers 1 aufrufen.
// RONJA_URL prüft eine veröffentlichte Seite, ohne Bau und eigenen Server. Prüfungen, die nur den lokalen Stand
// ansehen, überspringen sich dann selbst (`nurLokal` in tests/e2e/fremd.ts) und erscheinen als «skipped».
import { spawn, spawnSync } from 'node:child_process'
import { preview } from 'vite'
import { rechneBaender } from './baender.mjs'

// Ohne Schrägstrich am Ende führte «./» eine Ebene zu hoch.
let url = process.env.RONJA_URL?.replace(/\/*$/, '/')
let server
if (!url) {
  if (spawnSync('npm', ['run', 'build', '--silent'], { stdio: 'inherit' }).status !== 0) process.exit(1)
  const port = Number(process.env.RONJA_PORT ?? 4173)
  server = await preview({ base: '/ronja-jr/', logLevel: 'error', preview: { port, strictPort: true } })
  url = `http://localhost:${port}/ronja-jr/`
}

await rechneBaender()

const eigene = process.argv.slice(2)
const LEISTUNG = '@leistung'

function laufe(name, browser, weitere) {
  const argumente = ['playwright', 'test', '--project', browser, '--output', `test-results/${name}`]
  const p = spawn('npx', [...argumente, ...weitere], {
    env: { ...process.env, ...(server && { RONJA_SERVER: '1' }) },
  })
  let text = ''
  p.stdout.on('data', (d) => (text += d))
  p.stderr.on('data', (d) => (text += d))
  return new Promise((fertig) =>
    p.on('close', (code) => {
      const kurz = text.match(/\d+ (passed|skipped|flaky)[^\n]*/g)?.join(', ')
      console.log(`${name}: ${code === 0 && kurz ? kurz : text}`)
      const weg = [...text.matchAll(/^ +- +\d+ (.*)$/gm)].map((m) => `  übersprungen: ${m[1]}`)
      if (code === 0 && weg.length) console.log(weg.join('\n'))
      // Was die Leistungsprüfung gemessen hat, auch wenn sie bestanden ist.
      const werte = code === 0 && text.match(/^(.*Median .*|Speicher: .*)$/gm)
      if (werte) console.log(werte.map((w) => `  ${w}`).join('\n'))
      fertig(code === 0)
    }),
  )
}

const parallel = eigene.length ? eigene : ['--grep-invert', LEISTUNG]
console.log(`Geprüft wird ${url}`)
const ergebnisse = await Promise.all(['chromium', 'webkit'].map((b) => laufe(b, b, parallel)))
if (!eigene.length)
  ergebnisse.push(await laufe('leistung', 'chromium', ['--grep', LEISTUNG, '--workers', '1']))
const gut = ergebnisse.every(Boolean)
await server?.close()
process.exit(gut ? 0 : 1)
