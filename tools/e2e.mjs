// Baut einmal, startet einen Server und prüft Chromium und WebKit gleichzeitig.
// Die Leistungsprüfung läuft danach allein: Neben acht anderen Browsern mässe sie nur deren Last.
// Weitere Argumente gehen an Playwright, z. B. node tools/e2e.mjs menue.spec.ts
import { spawn, spawnSync } from 'node:child_process'
import { preview } from 'vite'

let url = process.env.RONJA_URL
let server
if (!url) {
  if (spawnSync('npm', ['run', 'build', '--silent'], { stdio: 'inherit' }).status !== 0) process.exit(1)
  const port = Number(process.env.RONJA_PORT ?? 4173)
  server = await preview({ base: '/ronja/', logLevel: 'error', preview: { port, strictPort: true } })
  url = `http://localhost:${port}/ronja/`
}

const eigene = process.argv.slice(2)
const LEISTUNG = 'auf einem langsamen Handy'

function laufe(name, browser, weitere) {
  const argumente = ['playwright', 'test', '--project', browser, '--output', `test-results/${name}`]
  const p = spawn('npx', [...argumente, ...weitere], {
    env: { ...process.env, RONJA_URL: url },
  })
  let text = ''
  p.stdout.on('data', (d) => (text += d))
  p.stderr.on('data', (d) => (text += d))
  return new Promise((fertig) =>
    p.on('close', (code) => {
      const kurz = text.match(/\d+ (passed|skipped|flaky)[^\n]*/g)?.join(', ')
      console.log(`${name}: ${code === 0 && kurz ? kurz : text}`)
      fertig(code === 0)
    }),
  )
}

const parallel = eigene.length ? eigene : ['--grep-invert', LEISTUNG]
const ergebnisse = await Promise.all(['chromium', 'webkit'].map((b) => laufe(b, b, parallel)))
if (!eigene.length)
  ergebnisse.push(await laufe('leistung', 'chromium', ['leistung.spec.ts', '--workers', '1']))
const gut = ergebnisse.every(Boolean)
await server?.close()
process.exit(gut ? 0 : 1)
