// Homescreen und Offline-Betrieb am gebauten Spiel. Ein eigener kleiner Server liefert eine Kopie von
// dist/ aus: Er lässt sich abschalten (das ist «offline», und zwar in beiden Browsern gleich;
// `setOffline` sperrt in Playwright-WebKit auch Antworten aus dem Service Worker) und auf eine neue
// Fassung umstellen.
import { cp, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { expect, test as basis, type Page } from '@playwright/test'
import { LEVELS } from '../../src/levels'
import { vollesBand } from '../../src/sim/bot'
import { schreibeServiceWorker } from '../../tools/offline-plugin.ts'
import { nurLokal } from './fremd'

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
  /** Andere Spiele derselben Domain: Pfad → Ordner */
  nachbarn: Record<string, string>
  /** Kopie von dist/, die sich ändern lässt */
  kopie(): Promise<string>
  anfragen: string[]
  /** `cache-control` der Antworten */
  zwischenspeicher: string
  /** Datei → so oft antwortet der Server noch mit 503 */
  ausfall: Record<string, number>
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
    const ablage = {
      ordner: await kopie(),
      nachbarn: {},
      kopie,
      anfragen: [] as string[],
      // Wie GitHub Pages: zehn Minuten im Zwischenspeicher des Browsers.
      zwischenspeicher: 'max-age=600',
      ausfall: {},
    } as unknown as Ablage
    const server: Server = createServer((anfrage, antwort) => {
      const [, spiel = '', rest] = /^\/([^/]*)\/(.*)/.exec(new URL(anfrage.url!, 'http://x').pathname) ?? []
      const pfad = rest || 'index.html'
      const nachbar = ablage.nachbarn[spiel]
      if (!nachbar && spiel !== 'ronja-jr') return void antwort.writeHead(404).end()
      if (!nachbar) ablage.anfragen.push(pfad)
      if (!nachbar && ablage.ausfall[pfad]) {
        ablage.ausfall[pfad]--
        return void antwort.writeHead(503).end()
      }
      readFile(join(nachbar ?? ablage.ordner, pfad)).then(
        (inhalt) => {
          antwort.writeHead(200, {
            'content-type': ARTEN[extname(pfad)] ?? 'application/octet-stream',
            'cache-control': ablage.zwischenspeicher,
          })
          antwort.end(inhalt)
        },
        () => antwort.writeHead(404).end(),
      )
    })
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
    ablage.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/ronja-jr/`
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
  // Der eigene Server hat eine andere Adresse als in playwright.config.ts: Anleitung schon gesehen.
  page: async ({ page }, use) => {
    await page.addInitScript(() => localStorage.setItem('ronja-anleitung', '1'))
    await use(page)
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
const installationVorbei = (page: Page) =>
  expect
    .poll(
      () =>
        page.evaluate(async () => {
          const r = await navigator.serviceWorker.getRegistration()
          return Boolean(r?.installing ?? r?.waiting)
        }),
      { timeout: 30_000 },
    )
    .toBe(false)
const mitStand = (page: Page) =>
  page.addInitScript(() => {
    if (localStorage.getItem('ronja')) return
    const profil = { nick: 'Mia', unlocked: 5, stars: {}, best: {}, wertung: 2, kapitel: [1, 2, 3, 4, 5] }
    localStorage.setItem(
      'ronja',
      JSON.stringify({ version: 1, aktiv: 0, sound: true, storySeen: true, profile: [profil] }),
    )
  })
async function spieleLevel1(page: Page) {
  await page.getByRole('button', { name: 'Spielen', exact: true }).click()
  await page.locator('.schirm:not(.geht) [data-level="1"]').click()
  // Grosszügig: Unter Last dauert es, bis Phaser und die Bilder ausgepackt sind.
  await expect(page.locator('#app.spielt canvas').first()).toBeVisible({ timeout: 30_000 })
}
const version = async (ordner: string) =>
  /"version":"(\w+)"/.exec(await readFile(join(ordner, 'sw.js'), 'utf8'))![1]!
const aktiveVersion = (page: Page) =>
  page.evaluate(async () => {
    const a = await caches.match(new URL('seite/aktiv', location.href).href, {
      cacheName: 'ronja-jr-offline-seiten',
    })
    return (await a?.text())?.replace('ronja-jr-offline-', '')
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
    t.replace('"short_name": "Ronja J&R"', `"short_name": "Ronja J&R ${nr}"`),
  )
  schreibeServiceWorker(ordner, 'public/sw.js')
  return ordner
}

/** Neue Fassung, in der das Level-Paket anders heisst: Das alte gibt es auf dem Server nicht mehr. */
async function mitNeuemLevelPaket(ablage: Ablage): Promise<string> {
  const ordner = await neueFassung(ablage, 2)
  const pakete = await readdir(join(ordner, 'assets'))
  const alt = pakete.find((n) => /^levels-.*\.js$/.test(n))!
  await rename(join(ordner, 'assets', alt), join(ordner, 'assets', 'levels-neu.js'))
  for (const datei of ['index.html', ...pakete.filter((n) => n.endsWith('.js')).map((n) => `assets/${n}`)]) {
    const pfad = join(ordner, datei === `assets/${alt}` ? 'assets/levels-neu.js' : datei)
    await writeFile(pfad, (await readFile(pfad, 'utf8')).replaceAll(alt, 'levels-neu.js'))
  }
  schreibeServiceWorker(ordner, 'public/sw.js')
  return ordner
}

test.skip(...nurLokal)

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
  // Die Kennung nach der Regel des Webmanifests: `id` gilt ab der Domainwurzel, sonst start_url.
  // Auf der Domain liegen andere Projekte, sie darf also nicht die Wurzel sein.
  const start = new URL(m.start_url, new URL('manifest.webmanifest', ablage.url))
  expect((m.id === undefined ? start : new URL(m.id, start.origin)).href).toBe(ablage.url)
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
  // Ohne Zwischenspeicher des Browsers: Was danach noch kommt, kommt sicher aus dem Service Worker.
  ablage.zwischenspeicher = 'no-store'
  await mitStand(page)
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
  // Sonst bricht das Neuladen die Bilder des Resultats ab, und sie gälten als ausgefallen.
  await expect(page.locator('.resultat')).toHaveClass(/fertig/, { timeout: 15_000 })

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
  expect(await appName(page)).toBe('Ronja J&R')
  expect([...new Set(ablage.anfragen)].sort()).toEqual(['index.html', 'manifest.webmanifest', 'sw.js'])

  await page.reload()
  expect(await fassung(page)).toBe('2')
  expect(await appName(page)).toBe('Ronja J&R 2')
  // Alte Caches verschwinden, fremde bleiben.
  await expect
    .poll(async () => {
      await page.reload()
      return (await page.evaluate(() => caches.keys())).sort()
    })
    .toEqual(['anderes-projekt', `ronja-jr-offline-${v2}`, 'ronja-jr-offline-seiten'].sort())

  // Passt eine Datei nicht zur Liste (halb veröffentlicht), bleibt die bisherige Fassung ganz.
  const drei = await neueFassung(ablage, 3)
  await writeFile(join(drei, 'manifest.webmanifest'), '{"short_name": "halb"}')
  ablage.ordner = drei
  ablage.anfragen.length = 0
  await page.reload()
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()))
  await expect.poll(() => ablage.anfragen).toContain('manifest.webmanifest')
  await installationVorbei(page)
  await page.reload()
  expect(await fassung(page)).toBe('2')
  expect(await appName(page)).toBe('Ronja J&R 2')

  // Die nächste vollständige Fassung kommt wieder an.
  const vier = await neueFassung(ablage, 4)
  ablage.ordner = vier
  await page.reload()
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()))
  await expect.poll(() => aktiveVersion(page), { timeout: 30_000 }).toBe(await version(vier))
  await page.reload()
  expect(await fassung(page)).toBe('4')
  expect(await appName(page)).toBe('Ronja J&R 4')
})

test('die alte Adresse /ronja/, Ronja TD und dieses Spiel lassen sich gegenseitig die Caches', async ({
  page,
  ablage,
  konsole,
}) => {
  test.setTimeout(120_000)
  void konsole
  const vorlage = await readFile('public/sw.js', 'utf8')
  const spiele = { ronja: 'ronja-offline-', 'ronja-td': 'ronja-td-offline-', 'ronja-jr': 'ronja-jr-offline-' }
  // Dasselbe Spiel mit dem Präfix des Nachbarn: Es zählt nur, was dessen Service Worker anfasst.
  const veroeffentliche = async (spiel: string, praefix: string, nr: number) => {
    const ordner = await neueFassung(ablage, nr)
    if (spiel === 'ronja-jr') return void (ablage.ordner = ordner)
    const eigene = join(ordner, 'vorlage.txt')
    await writeFile(eigene, vorlage.replace(/^const PRAEFIX = .*$/m, `const PRAEFIX = '${praefix}'`))
    schreibeServiceWorker(ordner, eigene)
    ablage.nachbarn[spiel] = ordner
  }
  const namen = async () => (await page.evaluate(() => caches.keys())).sort()
  const adresse = (spiel: string) => new URL(`/${spiel}/`, ablage.url).href

  for (const [spiel, praefix] of Object.entries(spiele)) {
    await veroeffentliche(spiel, praefix, 1)
    await page.goto(adresse(spiel))
    await bereit(page)
  }
  let vorher = await namen()
  expect(vorher).toHaveLength(6)

  // Bei jedem Update räumt ein Spiel auf: Nur seine eigene Fassung wechselt.
  for (const [spiel, praefix] of Object.entries(spiele)) {
    const fremde = vorher.filter((n) => !n.startsWith(praefix))
    const alte = vorher.find((n) => n.startsWith(praefix) && !n.endsWith('seiten'))
    expect(fremde).toHaveLength(4)
    await veroeffentliche(spiel, praefix, 2)
    await page.goto(adresse(spiel))
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()))
    await expect
      .poll(
        async () => {
          await page.reload()
          const jetzt = await namen()
          return jetzt.length === 6 && !jetzt.includes(alte!)
        },
        { timeout: 30_000 },
      )
      .toBe(true)
    vorher = await namen()
    expect(vorher).toEqual(expect.arrayContaining(fremde))
  }
})

test('nach einem Update lädt die offene Seite ihre alten Teilpakete nach', async ({
  page,
  ablage,
  konsole,
}) => {
  test.setTimeout(90_000)
  void konsole
  const ausgefallen: string[] = []
  page.on('requestfailed', (r) => ausgefallen.push(r.url()))
  await mitStand(page)
  // Ohne ?test: Levels und Phaser sind noch nicht geladen.
  await page.goto(ablage.url)
  await bereit(page)

  const zwei = await mitNeuemLevelPaket(ablage)
  ablage.ordner = zwei
  ablage.zwischenspeicher = 'no-store'
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()))
  await expect.poll(() => aktiveVersion(page), { timeout: 30_000 }).toBe(await version(zwei))
  ablage.anfragen.length = 0

  await spieleLevel1(page)
  expect(ablage.anfragen).toEqual([])
  // Nach dem Neuladen gilt das neue Paket.
  await page.reload()
  await spieleLevel1(page)
  expect(ausgefallen).toEqual([])
})

test('Update von der ersten Fassung mit den Caches «ronja-offline-»', async ({ page, ablage, konsole }) => {
  test.setTimeout(150_000)
  void konsole
  // So lag das Spiel zuerst unter dieser Adresse: derselbe Service Worker, anderer Präfix.
  schreibeServiceWorker(ablage.ordner, 'tests/fixtures/sw-ronja-offline.js')
  const alt = `ronja-offline-${await version(ablage.ordner)}`
  await mitStand(page)
  await page.goto(ablage.url)
  await bereit(page)
  const zweite = await page.context().newPage()
  await zweite.addInitScript(() => localStorage.setItem('ronja-anleitung', '1'))
  await zweite.goto(ablage.url)
  await bereit(zweite)
  await page.evaluate(async (alt) => {
    const stand = JSON.parse(localStorage.getItem('ronja')!)
    stand.profile[0].nick = 'Lio'
    localStorage.setItem('ronja', JSON.stringify(stand))
    const lege = async (name: string, pfad: string, inhalt = 'x') =>
      (await caches.open(name)).put(new URL(pfad, location.origin).href, new Response(inhalt))
    // Von den zwei offenen Seiten steht genau eine im Verzeichnis: Beide Fälle kommen vor.
    const seiten = await caches.open('ronja-offline-seiten')
    const eintraege = (await seiten.keys()).filter((e) => !e.url.endsWith('/aktiv'))
    if (!eintraege.length) throw new Error('Keine Seite im Verzeichnis')
    for (const eintrag of eintraege.slice(1)) await seiten.delete(eintrag)
    // Die alte Installation unter /ronja/ benutzt dieselben Namen, bei gleicher Fassung denselben Cache.
    await lege('ronja-offline-seiten', '/ronja/seite/aktiv', 'ronja-offline-fremd')
    await lege('ronja-offline-fremd', '/ronja/index.html?h=1')
    await lege('ronja-offline-geteilt', '/ronja/index.html?h=1')
    await lege('ronja-offline-geteilt', '/ronja-jr/index.html?h=1')
    await lege('ronja-offline-rest', '/ronja-jr/index.html?h=1')
    if (!(await caches.has(alt))) throw new Error(`${alt} fehlt`)
  }, alt)

  const neu = await mitNeuemLevelPaket(ablage)
  ablage.ordner = neu
  ablage.zwischenspeicher = 'no-store'
  ablage.anfragen.length = 0
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()))
  await expect.poll(() => aktiveVersion(page), { timeout: 30_000 }).toBe(await version(neu))
  await installationVorbei(page)
  const geholt = [...ablage.anfragen]

  // Beide offenen Seiten laden ihre alten Teilpakete, ohne den Server zu fragen.
  ablage.anfragen.length = 0
  for (const seite of [page, zweite]) {
    await seite.bringToFront()
    expect(await appName(seite)).toBe('Ronja J&R')
    await spieleLevel1(seite)
  }
  // Nach sw.js fragt der Browser von sich aus.
  expect(ablage.anfragen.filter((a) => a !== 'sw.js')).toEqual([])
  await zweite.close()
  // Unverändertes kam beim Update aus dem alten Cache.
  expect(geholt).toContain('assets/levels-neu.js')
  expect(geholt.filter((a) => a.startsWith('assets/boden/'))).toEqual([])

  await page.bringToFront()
  await page.reload()
  expect(await fassung(page)).toBe('2')
  expect(await appName(page)).toBe('Ronja J&R 2')
  const inhalt = () =>
    page.evaluate(async () => {
      const alle: Record<string, string[]> = {}
      for (const name of await caches.keys())
        if (name.startsWith('ronja-offline-'))
          alle[name] = (await (await caches.open(name)).keys()).map((e) => new URL(e.url).pathname)
      return alle
    })
  // Eigenes ist weg, die alte Installation unter /ronja/ behält alles.
  await expect
    .poll(
      async () => {
        await page.reload()
        return inhalt()
      },
      { timeout: 30_000 },
    )
    .toEqual({
      'ronja-offline-seiten': ['/ronja/seite/aktiv'],
      'ronja-offline-fremd': ['/ronja/index.html'],
      'ronja-offline-geteilt': ['/ronja/index.html'],
    })
  const nick = () => page.evaluate(() => JSON.parse(localStorage.getItem('ronja')!).profile[0].nick)
  expect(await nick()).toBe('Lio')
  await spieleLevel1(page)
})

test('voller Speicher verhindert keine Antwort', async ({ page, ablage, konsole, browserName }) => {
  test.skip(browserName !== 'chromium', 'Die Speichergrenze lässt sich nur über CDP setzen.')
  void konsole
  await page.goto(`${ablage.url}?test`)
  await bereit(page)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(ablage.url).origin, quotaSize: 1000 })
  // Die Grenze greift wirklich.
  expect(
    await page.evaluate(async () => {
      const c = await caches.open('probe')
      return c.put('x', new Response('x'.repeat(10_000))).then(
        () => 'passt',
        () => 'voll',
      )
    }),
  ).toBe('voll')

  await page.reload()
  await page.waitForFunction(() => window.__ronja)
  expect(await appName(page)).toBe('Ronja J&R')
  await ablage.stoppe()
  await page.reload()
  await page.waitForFunction(() => window.__ronja)
})

/** So oft hat der Server die Datei gesehen. */
const gefragt = (ablage: Ablage, pfad: string) => ablage.anfragen.filter((a) => a === pfad).length
const DATEI = 'assets/manifest.json'

test('ein kurzer Aussetzer beim ersten Laden stört nicht', async ({ page, ablage, konsole }) => {
  void konsole
  ablage.ausfall['icons/icon-maskable-512.png'] = 2
  await page.goto(ablage.url)
  await bereit(page)
  expect(gefragt(ablage, 'icons/icon-maskable-512.png')).toBe(3)
})

test('nach einem Ausfall geht die Installation beim nächsten Laden weiter', async ({
  page,
  ablage,
  browserName,
}) => {
  const datei = 'icons/icon-maskable-512.png'
  ablage.ausfall[datei] = 99
  // Kein Zwischenspeicher: Was nicht nochmals verlangt wird, liegt im Cache des Service Workers.
  ablage.zwischenspeicher = 'no-store'
  await page.goto(ablage.url)
  await expect.poll(() => gefragt(ablage, datei), { timeout: 30_000 }).toBe(3)
  await installationVorbei(page)
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull()

  ablage.ausfall = {}
  ablage.anfragen.length = 0
  await page.reload()
  await bereit(page)
  expect(gefragt(ablage, datei)).toBe(1)
  // Was der erste Versuch gesichert hat, wird nicht nochmals geholt. Nicht in WebKit: Es leert den
  // Cache, wenn die erste Installation scheitert, und lädt dann alles neu.
  if (browserName === 'chromium') expect(gefragt(ablage, 'assets/boden/bach.webp')).toBe(0)
})

test('eine verlorene Datei wird geholt und wieder gesichert', async ({ page, ablage, konsole }) => {
  void konsole
  ablage.zwischenspeicher = 'no-store'
  await page.goto(ablage.url)
  await bereit(page)
  const hole = () => page.evaluate(async (d) => (await (await fetch(d)).text()).length, DATEI)
  const laenge = await hole()
  await page.evaluate(async (d) => {
    for (const name of await caches.keys())
      await (await caches.open(name)).delete(new URL(d, location.href).href, { ignoreSearch: true })
  }, DATEI)
  ablage.anfragen.length = 0
  expect(await hole()).toBe(laenge)
  expect(gefragt(ablage, DATEI)).toBe(1)
  await ablage.stoppe()
  expect(await hole()).toBe(laenge)
})
