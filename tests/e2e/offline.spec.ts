// Homescreen und Offline-Betrieb am gebauten Spiel. Ein eigener kleiner Server liefert eine Kopie von
// dist/ aus: Er lässt sich abschalten (das ist «offline», und zwar in beiden Browsern gleich;
// `setOffline` sperrt in Playwright-WebKit auch Antworten aus dem Service Worker) und auf eine neue
// Fassung umstellen.
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { expect, test as basis, type Page } from '@playwright/test'
import { LEVELS } from '../../src/levels'
import { vollesBand } from '../../src/sim/bot'
import { schreibeServiceWorker } from '../../tools/offline-plugin.ts'

const ARTEN: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.png': 'image/png',
}

interface Ablage {
  url: string
  /** Ordner, aus dem gerade ausgeliefert wird */
  ordner: string
  /** Kopie von dist/, die sich ändern lässt */
  kopie(): Promise<string>
  anfragen: string[]
  stoppe(): Promise<void>
}

const test = basis.extend<{ ablage: Ablage; konsole: string[] }>({
  // eslint-disable-next-line no-empty-pattern
  ablage: async ({}, use) => {
    const kopien: string[] = []
    const kopie = async () => {
      const ziel = await mkdtemp(join(tmpdir(), 'ronja-offline-'))
      kopien.push(ziel)
      await cp('dist', ziel, { recursive: true })
      return ziel
    }
    const ablage = { ordner: await kopie(), kopie, anfragen: [] as string[] } as Ablage
    const server: Server = createServer((anfrage, antwort) => {
      const pfad = new URL(anfrage.url!, 'http://x').pathname.replace(/^\/ronja\//, '') || 'index.html'
      ablage.anfragen.push(pfad)
      readFile(join(ablage.ordner, pfad)).then(
        (inhalt) => {
          // Wie GitHub Pages: zehn Minuten im Zwischenspeicher des Browsers.
          antwort.writeHead(200, {
            'content-type': ARTEN[extname(pfad)] ?? 'application/octet-stream',
            'cache-control': 'max-age=600',
          })
          antwort.end(inhalt)
        },
        () => antwort.writeHead(404).end(),
      )
    })
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
    ablage.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/ronja/`
    ablage.stoppe = () =>
      new Promise<void>((ok) => {
        if (!server.listening) return ok()
        server.close(() => ok())
        server.closeAllConnections()
      })
    await use(ablage)
    await ablage.stoppe()
    await Promise.all(kopien.map((k) => rm(k, { recursive: true })))
  },
  konsole: async ({ page }, use) => {
    const fehler: string[] = []
    page.on('console', (m) => m.type() === 'error' && fehler.push(m.text()))
    page.on('pageerror', (e) => fehler.push(String(e)))
    await use(fehler)
    expect(fehler).toEqual([])
  },
})
test.use({ serviceWorkers: 'allow' })

/** Wartet, bis der Service Worker alles gesichert und die Seite übernommen hat. */
const bereit = (page: Page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 })
const version = async (ordner: string) =>
  /"version":"(\w+)"/.exec(await readFile(join(ordner, 'sw.js'), 'utf8'))![1]!
const aktiveVersion = (page: Page) =>
  page.evaluate(async () => {
    const a = await caches.match(new URL('seite/aktiv', location.href).href, {
      cacheName: 'ronja-offline-seiten',
    })
    return (await a?.text())?.replace('ronja-offline-', '')
  })
const appName = (page: Page) =>
  page.evaluate(async () => (await (await fetch('manifest.webmanifest')).json()).short_name as string)
const fassung = (page: Page) =>
  page.evaluate(() => document.querySelector('meta[name=fassung]')?.getAttribute('content') ?? '1')

/** Neue Fassung: index.html und Webmanifest geändert, alles andere gleich. */
async function neueFassung(ablage: Ablage, nr: number): Promise<string> {
  const ordner = await ablage.kopie()
  const aendere = async (datei: string, tu: (text: string) => string) =>
    writeFile(join(ordner, datei), tu(await readFile(join(ordner, datei), 'utf8')))
  await aendere('index.html', (t) => t.replace('</head>', `<meta name="fassung" content="${nr}" /></head>`))
  await aendere('manifest.webmanifest', (t) =>
    t.replace('"short_name": "Ronja"', `"short_name": "Ronja ${nr}"`),
  )
  schreibeServiceWorker(ordner, 'public/sw.js')
  return ordner
}

test('die Seite lässt sich auf den Startbildschirm legen', async ({ page, ablage, konsole }) => {
  void konsole
  await page.goto(ablage.url)
  const kopf = await page.evaluate(() => {
    const wert = (s: string, a: string) => document.querySelector(s)?.getAttribute(a)
    return {
      manifest: wert('link[rel=manifest]', 'href'),
      apple: wert('meta[name=apple-mobile-web-app-capable]', 'content'),
      mobil: wert('meta[name=mobile-web-app-capable]', 'content'),
      icon: wert('link[rel=apple-touch-icon]', 'href'),
      farbe: wert('meta[name=theme-color]', 'content'),
      robots: wert('meta[name=robots]', 'content'),
      text: wert('meta[name=description]', 'content'),
    }
  })
  expect(kopf).toMatchObject({ manifest: './manifest.webmanifest', apple: 'yes', mobil: 'yes' })
  expect(kopf.robots).toBe('noindex')
  expect(kopf.icon).toBeTruthy()
  expect(kopf.text).toBeTruthy()
  const m = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json())
  expect(m).toMatchObject({
    display: 'fullscreen',
    display_override: ['fullscreen', 'standalone'],
    orientation: 'landscape',
    start_url: './',
    scope: './',
    theme_color: kopf.farbe,
  })
  expect(m.icons.map((i: { purpose: string }) => i.purpose)).toContain('maskable')
  for (const icon of m.icons as { src: string; sizes: string }[]) {
    const breite = await page.evaluate(async (src) => {
      const bild = new Image()
      bild.src = src
      await bild.decode()
      return `${bild.naturalWidth}x${bild.naturalHeight}`
    }, icon.src)
    expect(breite).toBe(icon.sizes)
  }
})

test('nach dem ersten Laden ohne Netz: alle Levels spielbar, Level 1 speichert', async ({
  page,
  ablage,
  konsole,
}) => {
  test.setTimeout(120_000)
  void konsole
  const ausgefallen: string[] = []
  page.on('requestfailed', (r) => ausgefallen.push(r.url()))
  await page.addInitScript(() => {
    if (localStorage.getItem('ronja')) return
    const profil = { nick: 'Mia', unlocked: 5, stars: {}, best: {} }
    localStorage.setItem(
      'ronja',
      JSON.stringify({ version: 1, aktiv: 0, sound: true, storySeen: true, profile: [profil] }),
    )
  })
  await page.goto(`${ablage.url}?test`)
  await bereit(page)
  await ablage.stoppe()
  await page.reload()

  await page.getByRole('button', { name: 'Spielen', exact: true }).click()
  await page.locator('.schirm:not(.geht) [data-level="1"]').click()
  await page.waitForFunction(() => (window.__ronja!.zustand()?.tick ?? 0) > 5)
  await page.evaluate((band) => {
    window.__ronja!.tempo(8)
    window.__ronja!.spieleBand(1, band)
  }, vollesBand(LEVELS[1]))
  const gespeichert = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ronja')!).profile[0].best[1]?.score as number)
  await expect.poll(gespeichert, { timeout: 60_000 }).toBeGreaterThan(0)
  const punkte = await gespeichert()

  await page.reload()
  await page.waitForFunction(() => window.__ronja)
  expect(await gespeichert()).toBe(punkte)
  // Auch nie besuchte Levels sind da.
  for (const id of [0, 2, 3, 4, 5] as const) {
    await page.evaluate((l) => window.__ronja!.spieleBand(l, []), id)
    await page.waitForFunction(() => (window.__ronja!.zustand()?.tick ?? 0) > 5)
  }
  // Jede Datei des Spiels ist gesichert, auch die, die hier niemand verlangt hat.
  const dateien = (await readdir('dist', { recursive: true, withFileTypes: true }))
    .filter((d) => d.isFile() && d.name !== 'sw.js' && d.name !== '.DS_Store')
    .map((d) => join(d.parentPath, d.name).replace(/^.*?dist\//, ''))
  const fehlend = await page.evaluate(async (liste) => {
    const fehlt: string[] = []
    for (const d of liste)
      if (!(await caches.match(new URL(d, location.href).href, { ignoreSearch: true, ignoreVary: true })))
        fehlt.push(d)
    return fehlt
  }, dateien)
  expect(fehlend).toEqual([])
  expect(ausgefallen).toEqual([])
})

test('neue Version: erst nach Neuladen, nie gemischt, nur Geändertes geladen', async ({
  page,
  ablage,
  konsole,
}) => {
  test.setTimeout(90_000)
  void konsole
  await page.goto(`${ablage.url}?test`)
  await bereit(page)
  await page.evaluate(async () => {
    await (await caches.open('anderes-projekt')).put('x', new Response('bleibt'))
  })
  const v1 = await version(ablage.ordner)

  const zwei = await neueFassung(ablage, 2)
  const v2 = await version(zwei)
  expect(v2).not.toBe(v1)
  ablage.ordner = zwei
  ablage.anfragen.length = 0

  // Das Neuladen bringt noch die alte Fassung; währenddessen holt der Service Worker die neue.
  await page.reload()
  expect(await fassung(page)).toBe('1')
  await page.evaluate(() => (document.title = 'läuft'))
  await expect.poll(() => aktiveVersion(page), { timeout: 30_000 }).toBe(v2)
  // Die offene Seite wird nicht neu geladen und bekommt weiter ihre eigenen Dateien.
  await page.waitForTimeout(500)
  expect(await page.title()).toBe('läuft')
  expect(await appName(page)).toBe('Ronja')
  expect([...new Set(ablage.anfragen)].sort()).toEqual(['index.html', 'manifest.webmanifest', 'sw.js'])

  await page.reload()
  expect(await fassung(page)).toBe('2')
  expect(await appName(page)).toBe('Ronja 2')
  // Alte Caches verschwinden, fremde bleiben.
  await expect
    .poll(async () => {
      await page.reload()
      return (await page.evaluate(() => caches.keys())).sort()
    })
    .toEqual(['anderes-projekt', `ronja-offline-${v2}`, 'ronja-offline-seiten'].sort())

  // Passt eine Datei nicht zur Liste (halb veröffentlicht), bleibt die bisherige Fassung ganz.
  const drei = await neueFassung(ablage, 3)
  await writeFile(join(drei, 'manifest.webmanifest'), '{"short_name": "halb"}')
  ablage.ordner = drei
  ablage.anfragen.length = 0
  await page.reload()
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()))
  await expect.poll(() => ablage.anfragen).toContain('manifest.webmanifest')
  await page.waitForTimeout(1500)
  await page.reload()
  expect(await fassung(page)).toBe('2')
  expect(await appName(page)).toBe('Ronja 2')
})
