import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'

const WERKZEUG = resolve('tools/gemeinsam.mjs')
let wurzel = ''
beforeEach(() => {
  wurzel = mkdtempSync(join(tmpdir(), 'gemeinsam-'))
})
afterEach(() => rmSync(wurzel, { recursive: true, force: true }))

function schreibe(pfad: string, inhalt: string) {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), inhalt)
}
const lies = (pfad: string) => readFileSync(join(wurzel, pfad), 'utf8')
const lauf = (...argumente: string[]) =>
  spawnSync('node', [WERKZEUG, ...argumente], { cwd: join(wurzel, 'jr'), encoding: 'utf8' })

function zweiRepos() {
  for (const spiel of ['jr', 'td']) {
    schreibe(`${spiel}/package.json`, JSON.stringify({ name: `ronja-${spiel}` }))
    schreibe(`${spiel}/public/icons/icon-192.png`, `Bild ${spiel}`)
  }
  schreibe('jr/src/gemeinsam/a.ts', 'export const a = 1\n')
  schreibe('jr/tests/gemeinsam/a.test.ts', '// Test\n')
}

it('schreibt die Prüfsummen neu', () => {
  zweiRepos()
  const r = lauf()
  expect(r.status).toBe(0)
  expect(r.stderr).toContain('noch die alte Fassung')
  const summen = JSON.parse(lies('jr/src/gemeinsam/pruefsumme.json'))
  expect(Object.keys(summen)).toEqual(['a.ts'])
  expect(summen['a.ts']).toMatch(/^[0-9a-f]{64}$/)
  expect(existsSync(join(wurzel, 'td/src'))).toBe(false)
})

it('--nach kopiert Baustein und Tests, räumt Veraltetes weg und tauscht die App-Symbole', () => {
  zweiRepos()
  schreibe('td/src/gemeinsam/alt.ts', '')
  schreibe('td/src/ui/app.ts', 'bleibt')
  const r = lauf('--nach', '../td')
  expect(r.status).toBe(0)
  expect(r.stderr).toBe('')
  for (const d of ['src/gemeinsam/a.ts', 'src/gemeinsam/pruefsumme.json', 'tests/gemeinsam/a.test.ts'])
    expect(lies(`td/${d}`)).toBe(lies(`jr/${d}`))
  expect(existsSync(join(wurzel, 'td/src/gemeinsam/alt.ts'))).toBe(false)
  expect(lies('td/src/ui/app.ts')).toBe('bleibt')
  expect(lies('td/public/icons/ronja-jr.png')).toBe('Bild jr')
  expect(lies('jr/public/icons/ronja-td.png')).toBe('Bild td')
})

it('fasst einen Ordner ohne Repo nicht an', () => {
  zweiRepos()
  mkdirSync(join(wurzel, 'leer'))
  for (const ziel of ['../leer', '.', '../fehlt']) expect(lauf('--nach', ziel).status).toBe(1)
  expect(lauf('--nach').status).toBe(1)
  expect(existsSync(join(wurzel, 'leer/src'))).toBe(false)
})

it('--vergleiche meldet Unterschiede, endet mit Fehler und ändert nichts', () => {
  zweiRepos()
  lauf('--nach', '../td')
  expect(lauf('--vergleiche', '../td').status).toBe(0)
  schreibe('td/src/gemeinsam/a.ts', 'export const a = 2\n')
  schreibe('td/src/gemeinsam/neu.ts', '')
  rmSync(join(wurzel, 'td/tests/gemeinsam/a.test.ts'))
  const r = lauf('--vergleiche', '../td')
  expect(r.status).toBe(1)
  for (const d of ['src/gemeinsam/a.ts', 'src/gemeinsam/neu.ts', 'tests/gemeinsam/a.test.ts'])
    expect(r.stderr).toContain(d)
  expect(lies('td/src/gemeinsam/a.ts')).toContain('2')
  expect(lauf('--vergleiche').status).toBe(1)
})
