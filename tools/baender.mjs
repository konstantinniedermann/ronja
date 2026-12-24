// Rechnet die fehlerfreien Tastenfolgen aller Levels vor, je Level ein Prozess. Sie landen in der Ablage von
// tests/e2e/baender.ts: Ein Browsertest, der zuerst rechnen müsste, liefe in seine Zeitgrenze.
import { spawn } from 'node:child_process'
import { runnerImport } from 'vite'

const LEVELS = [0, 1, 2, 3, 4, 5]

export async function rechneBaender() {
  const codes = await Promise.all(
    LEVELS.map(
      (id) =>
        new Promise((ok) =>
          spawn(process.execPath, [import.meta.filename, String(id)], { stdio: 'inherit' }).on('close', ok),
        ),
    ),
  )
  if (codes.some((code) => code !== 0)) throw new Error('Nicht jedes Level hat eine fehlerfreie Tastenfolge')
}

if (process.argv[1] === import.meta.filename) {
  const { module } = await runnerImport('./tests/e2e/baender.ts', { logLevel: 'error' })
  module.bandFuer(Number(process.argv[2]))
}
