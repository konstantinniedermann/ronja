// Bildschirmfotos von allem, was man im Spiel sieht, zum Durchsehen von Hand.
//   node tools/schau.mjs <Zielordner> [Filter ...]
// Filter: Teile von Namen, z. B. menue, level3, notch, 844. Ohne Filter kommt alles ausser den Bildfolgen;
// die gibt es mit `bewegung`.
// `ausbau` zeigt das Testlevel mit allen Elementen aus docs/spec.md §13, einzeln z. B. `ausbau-folge-wand`.
// Je Gruppe entsteht ein Kontaktbogen `bogen-*.png`. RONJA_URL nimmt eine laufende Seite statt eines neuen Baus.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'
import { build, preview, runnerImport } from 'vite'

const GROESSEN = [
  [667, 375],
  [844, 390],
  [915, 412],
]
/** Ein Bild je so viele Weltpixel, damit jeder Levelabschnitt vorkommt. */
const STRECKE = 1200
const GLEICHZEITIG = 8

const lade = async (datei) => (await runnerImport(`./${datei}`, { logLevel: 'error' })).module
const { bandFuer } = await lade('tests/e2e/baender.ts')
const { LEVELS } = await lade('src/levels/index.ts')
const { spieleBand } = await lade('src/sim/bot.ts')
const { ALLES, ausbaulevel, fuehreVor, rettungslevel } = await lade('tests/fixtures/ausbau.ts')

// Kindprozess: nur ein Band rechnen, damit die sechs Levels gleichzeitig laufen.
if (process.argv[2] === '--band') {
  bandFuer(Number(process.argv[3]))
  process.exit(0)
}
const [ordner, ...filter] = process.argv.slice(2)
if (!ordner) {
  console.error('Aufruf: node tools/schau.mjs <Zielordner> [Filter ...]')
  process.exit(1)
}
const ziel = resolve(ordner)
mkdirSync(ziel, { recursive: true })

const start = Date.now()
const baender = Promise.all(
  // Das Testlevel des Ausbaus bringt seine Tastenfolge selbst mit.
  (filter.some((f) => f.startsWith('ausbau')) ? [] : [0, 1, 2, 3, 4, 5]).map(
    (id) =>
      new Promise((ok) =>
        spawn(process.execPath, [import.meta.filename, '--band', id], { stdio: 'inherit' }).on('close', ok),
      ),
  ),
)

let url = process.env.RONJA_URL?.replace(/\/*$/, '/')
let server
if (!url) {
  await build({ logLevel: 'error' })
  const port = Number(process.env.RONJA_PORT ?? 4173)
  server = await preview({ base: '/ronja-jr/', logLevel: 'error', preview: { port, strictPort: true } })
  url = `http://localhost:${port}/ronja-jr/`
}

await baender

// --- Was gezeigt wird ----------------------------------------------------------------------------

const sterne = (n) => [true, n > 1, n > 2]
const profil = (nick, unlocked, punkte) => ({
  nick,
  unlocked,
  wertung: 2,
  kapitel: [1, 2, 3, 4, 5],
  stars: Object.fromEntries(punkte.map((_, i) => [i, sterne(1 + ((i + nick.length) % 3))])),
  best: Object.fromEntries(punkte.map((p, i) => [i, { score: p, at: i + 1 }]).slice(1)),
})
const NEU = null
const MITTE = stand([profil('Mia', 3, [0, 2406, 2890])])
const VIELE = stand([
  profil('Mia', 5, [0, 2406, 2890, 3120, 4015, 5230]),
  profil('Tom', 5, [0, 2210, 2960, 2980, 3890]),
  profil('Grossmami', 3, [0, 1840, 2100]),
  profil('Maximilian12', 4, [0, 1990, 2330, 2510]),
  profil('Zoë', 2, [0, 1205]),
  profil('Papa', 5, [0, 2300, 2700, 3000, 3700, 4900]),
  profil('Lia', 2, [0, 900]),
  profil('Ben', 3, [0, 1500, 1600]),
  profil('Nina', 3, [0, 1700, 1750]),
  profil('Onkel Fritz', 2, [0, 1100]),
])
const OHNE = stand([profil('', 1, [0])])
function stand(profile) {
  return { version: 1, aktiv: 0, musik: true, geraeusche: true, storySeen: true, profile }
}

const knopf = (page, name) => page.getByRole('button', { name, exact: true }).last()
const ruhe = (page, ms = 700) => page.waitForTimeout(ms)
const zuLevels = async (page) => {
  await knopf(page, 'Spielen').click()
  await ruhe(page, 900)
}
const insLevel = async (page, id) => {
  await zuLevels(page)
  await page.locator(`.schirm:not(.geht) [data-level="${id}"]`).click()
  await page.waitForFunction(() => window.__ronja.zustand()?.tick > 30, null, { timeout: 30_000 })
}
/** Menüwege: Speicherstand und Folge von Schritten; `foto(name)` nimmt auf. */
const MENUES = {
  start: [
    NEU,
    async (page, foto) => {
      await foto('titel-neu')
      await knopf(page, 'Spielen').click()
      for (const nr of [1, 2, 3]) {
        await ruhe(page, 900)
        await foto(`geschichte-${nr}`)
        await knopf(page, 'Weiter').click()
      }
      await page.waitForTimeout(350)
      await foto('laden')
      await page.waitForFunction(() => window.__ronja.zustand()?.tick > 40)
      await foto('tutorial-start')
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      await ruhe(page)
      await foto('pause-tutorial')
    },
  ],
  auswahl: [
    MITTE,
    async (page, foto) => {
      await foto('titel')
      await zuLevels(page)
      await foto('levelauswahl')
      await page.locator('.schirm:not(.geht) [data-level="5"]').click({ force: true })
      await page.waitForTimeout(400)
      await foto('levelauswahl-gesperrt')
      await page.getByRole('button', { name: /Spieler wechseln/ }).click()
      await ruhe(page)
      await foto('spielerwahl-einer')
    },
  ],
  bestenliste: [
    VIELE,
    async (page, foto) => {
      await knopf(page, 'Bestenliste').click()
      await ruhe(page, 900)
      await foto('bestenliste-gesamt')
      await page.getByRole('tab', { name: 'Bach' }).click()
      await foto('bestenliste-bach')
      await knopf(page, 'Zurück').click()
      await ruhe(page)
      await zuLevels(page)
      await foto('levelauswahl-alles')
      await page.getByRole('button', { name: /Spieler wechseln/ }).click()
      await ruhe(page)
      await foto('spielerwahl')
      await knopf(page, 'Neuer Name').click()
      await ruhe(page)
      await foto('spitzname')
    },
  ],
  kapitel: [
    {
      ...MITTE,
      profile: [{ ...MITTE.profile[0], unlocked: 5, stars: { 5: [true, false, false] }, kapitel: [] }],
    },
    async (page, foto) => {
      await zuLevels(page)
      for (const id of [1, 2, 3, 4, 5]) {
        await page.locator(`.schirm:not(.geht) [data-level="${id}"]`).click()
        await ruhe(page, 1000)
        await foto(`kapitel-${id}`)
        await knopf(page, 'Weiter').click()
        await page.locator('.laden').waitFor()
        await ruhe(page)
        await page.goto(`${url}?test`)
        await ruhe(page, 1000)
        await zuLevels(page)
      }
      await knopf(page, 'Zurück').click()
      await ruhe(page, 900)
      await knopf(page, 'Geschichte').click()
      for (let nr = 1; nr <= 9; nr++) {
        await ruhe(page, 900)
        if ([3, 4, 8, 9].includes(nr)) await foto(`rueckblick-${nr}`)
        if (nr < 9) await knopf(page, 'Weiter').click()
      }
    },
  ],
  leer: [
    OHNE,
    async (page, foto) => {
      await knopf(page, 'Bestenliste').click()
      await ruhe(page, 900)
      await foto('bestenliste-leer')
      await knopf(page, 'Zurück').click()
      await ruhe(page)
      await insLevel(page, 1)
      await page.evaluate(() => {
        window.__ronja.spieleBand(1, [])
        window.__ronja.tempo(5)
      })
      await page.getByRole('dialog', { name: 'Autsch!' }).waitFor({ timeout: 40_000 })
      await ruhe(page, 1200)
      await foto('nochmal')
    },
  ],
  resultat: [OHNE, resultate([1])],
  tutorialfertig: [stand([profil('', 0, [])]), resultate([0])],
  schluss: [VIELE, resultate([5])],
  hochformat: [
    MITTE,
    async (page, foto) => {
      const { width, height } = page.viewportSize()
      await page.setViewportSize({ width: height, height: width })
      await ruhe(page)
      await foto('drehen')
    },
  ],
}
function resultate(ids) {
  return async (page, foto) => {
    for (const id of ids) {
      await insLevel(page, id)
      await page.evaluate(
        ([i, b]) => {
          window.__ronja.spieleBand(i, b)
          window.__ronja.tempo(20)
        },
        [id, bandFuer(id)],
      )
      if (id === 5) {
        await page.locator('.geschichte').waitFor({ timeout: 60_000 })
        await ruhe(page, 1000)
        await foto('schlussbild')
        await knopf(page, 'Weiter').click()
      }
      await page.locator('.resultat').waitFor({ timeout: 60_000 })
      await ruhe(page, 900)
      await foto(`resultat-${id}-anfang`)
      await ruhe(page, 4500)
      await foto(`resultat-${id}`)
      if (id !== 1) return
      await knopf(page, 'Weiter').click()
      await ruhe(page)
      await foto('namensfrage')
    }
  }
}

/** Alle Haltepunkte eines Levels: Name und Tick. */
function haltepunkte(id, jedeStrecke) {
  const band = bandFuer(id)
  const punkte = []
  const gesehen = new Set()
  const nach = { sprung: 12, pirouette: 9, ko: 10, checkpoint: 32, sofa: 14, kissen: 12 }
  let naechste = 300
  spieleBand(LEVELS[id], band, undefined, (s) => {
    for (const e of s.events)
      if (jedeStrecke && nach[e.type] && !gesehen.has(e.type)) {
        gesehen.add(e.type)
        punkte.push([e.type, s.tick + nach[e.type]])
      }
    const abstand = jedeStrecke ? STRECKE : (LEVELS[id].width * 48) / 4
    if (s.player.x >= naechste) {
      punkte.push([`x${Math.round(s.player.x / 48)}`, s.tick])
      naechste += abstand
    }
    if (s.status === 'ziel' && !gesehen.has('ziel')) {
      gesehen.add('ziel')
      punkte.push(['ziel', s.tick])
    }
  })
  punkte.sort((a, b) => a[1] - b[1])
  return { band, punkte: punkte.filter((p, i) => i === 0 || p[1] - punkte[i - 1][1] > 6 || p[0] === 'ziel') }
}
/** Ein Band, das zu früh aufhört, bis es kracht oder nicht weitergeht: Treffer, Sturz oder Stufe. */
const unfaelle = new Map()
function unfall(id, art) {
  const name = `${id}-${art}`
  if (!unfaelle.has(name)) unfaelle.set(name, sucheUnfall(id, art))
  return unfaelle.get(name)
}
function sucheUnfall(id, art) {
  const band = bandFuer(id)
  for (let n = 120; n < band.length; n += 40) {
    const kurz = [...band.slice(0, n), ...Array(200).fill(false)]
    let tick = 0
    let erstes = ''
    let steht = 0
    spieleBand(LEVELS[id], kurz, undefined, (s) => {
      // Lange an einer Stufe: Dann hilft das Spiel mit einem Hinweis.
      steht = s.status === 'laeuft' && s.player.onGround && s.player.vx === 0 ? steht + 1 : 0
      if (!erstes && steht > 145) [erstes, tick] = ['stufe', s.tick]
      for (const e of s.events)
        if (!erstes && (e.type === 'treffer' || e.type === 'sturz')) [erstes, tick] = [e.type, s.tick]
    })
    if (erstes === art) return { band: kurz, tick }
  }
  return null
}

const spieleBis = (page, tick) =>
  page.evaluate(
    (t) =>
      new Promise((ok) => {
        const los = performance.now()
        const bild = () => {
          const s = window.__ronja.zustand()
          const fehlt = t - (s?.tick ?? 0)
          if (s && fehlt <= 0) {
            window.__ronja.tempo(0.05)
            requestAnimationFrame(() => requestAnimationFrame(() => ok(s.tick)))
            return
          }
          if (performance.now() - los > 60_000) return ok(-1)
          window.__ronja.tempo(Math.min(24, Math.max(0.4, fehlt / 6)))
          requestAnimationFrame(bild)
        }
        bild()
      }),
    tick,
  )
const spieleAb = (page, id, band) =>
  page.evaluate(
    ([i, b]) => {
      window.__ronja.tempo(1)
      window.__ronja.spieleBand(i, b)
      // Erst wenn das alte Level weg ist, gelten die Ticks.
      return new Promise((ok) => {
        const bild = () => (window.__ronja.zustand() ? requestAnimationFrame(bild) : ok())
        bild()
      })
    },
    [id, band],
  )

const auftraege = []
const passt = (name) => filter.every((f) => name.includes(f))
for (const [b, h] of GROESSEN) {
  for (const [name, [speicher, tun]] of Object.entries(MENUES)) {
    // Hochformat für sich, sonst wird der Bogen der Menüs riesig.
    const gruppe = name === 'hochformat' ? `hochformat-${b}` : `menue-${b}`
    if (passt(`${gruppe}-${name}`))
      auftraege.push({ gruppe, b, h, speicher, tun, zuerst: name === 'schluss' })
  }
  for (const id of [0, 1, 2, 3, 4, 5]) {
    const gruppe = `level${id}-${b}`
    if (!passt(gruppe)) continue
    auftraege.push({
      gruppe,
      b,
      h,
      speicher: VIELE,
      zuerst: b === 844,
      async tun(page, foto) {
        const { band, punkte } = haltepunkte(id, b === 844)
        await insLevel(page, id)
        await spieleAb(page, id, band)
        for (const [name, tick] of punkte) {
          if (name === 'ziel') {
            await page.evaluate(() => window.__ronja.tempo(1))
            await page.waitForFunction(() => window.__ronja.zustand().status === 'ziel')
            await page.evaluate(() => window.__ronja.tempo(0.1))
          } else await spieleBis(page, tick)
          await foto(name)
        }
        // Treffer und Sturz sehen in jeder Grösse gleich aus.
        for (const art of b === 844 ? ['treffer', 'sturz', 'stufe'] : ['stufe']) {
          const u = unfall(id, art)
          if (!u) continue
          await insLevelWieder(page, id)
          await spieleAb(page, id, u.band)
          await spieleBis(page, u.tick)
          await page.evaluate(() => window.__ronja.tempo(0.3))
          await page.waitForTimeout(250)
          await foto(art)
        }
      },
    })
  }
}
/** Nach dem Ziel zeigt die App das Resultat; für den nächsten Lauf muss sie wieder im Spiel sein. */
async function insLevelWieder(page, id) {
  await page.goto(`${url}?test`)
  await insLevel(page, id)
}

/** Bildfolgen: alle zwei Ticks ein Ausschnitt um Ronja. */
const FOLGEN = [
  ['lauf', 1, null, 40, 14, 1],
  ['sprung', 1, 'sprung', -2, 24, 2],
  ['pirouette', 0, 'pirouette', -2, 18, 2],
  ['ko', 1, 'ko', -3, 16, 2],
  ['umarmung', 1, 'checkpoint', -4, 36, 2],
  ['umarmung-berge', 5, 'checkpoint', -4, 36, 2],
  ['ziel', 0, 'ziel', -8, 24, 3],
  ['ziel-berge', 5, 'ziel', -8, 24, 3],
  ['finale', 5, 'ziel', -2, 34, 3],
  ['finale-flucht', 5, 'ziel', -2, 24, 3],
  ['finale-ruhig-flucht', 5, 'ziel', -2, 24, 3],
  ['umarmung-luft', 1, 'checkpoint', -8, 36, 2],
  ['ziel-luft', 1, 'ziel', -8, 20, 3],
  ['weste', 3, 'sprung', -2, 24, 2],
]
/** Ein Band, mit dem Ronja den Menschen mitten im Sprung erreicht. */
function ausDerLuft(id, ereignis) {
  const band = bandFuer(id)
  let tick = 0
  spieleBand(LEVELS[id], band, undefined, (s) => {
    if (!tick && s.events.some((e) => e.type === ereignis)) tick = s.tick
  })
  const vorher = band.slice(0, tick - 60)
  for (let warte = 60; warte > 0; warte--) {
    const neu = [...vorher, ...Array(60 - warte).fill(false), ...Array(22).fill(true)]
    let hoch = false
    spieleBand(LEVELS[id], [...neu, ...Array(60).fill(false)], undefined, (s) => {
      const e = s.events.find((e) => e.type === ereignis)
      if (e) hoch = LEVELS[id].entities.find((x) => x.id === e.id).y - e.y > 110
    })
    if (hoch) return [...neu, ...Array(200).fill(false)]
  }
  throw new Error(`Kein Sprung zum ${ereignis} in Level ${id}`)
}
/** Ein Band, bei dem am Ziel noch ein Gerät in Sicht steht: Kurz vorher hört Ronja auf zu springen. */
function mitGeraet(id) {
  const band = bandFuer(id)
  const ziel = LEVELS[id].entities.find((e) => e.kind === 'ziel')
  const geraete = ['waschmaschine', 'tumbler', 'geschirrspueler', 'backofen']
  for (let ab = 30; ab < 700; ab += 5) {
    const neu = [...band.slice(0, band.length - ab), ...Array(900).fill(false)]
    let gut = false
    spieleBand(LEVELS[id], neu, undefined, (s) => {
      if (s.events.some((e) => e.type === 'ziel'))
        gut = s.entities.some((e) => geraete.includes(e.kind) && e.alive && Math.abs(e.x - ziel.x) < 700)
    })
    if (gut) return neu
  }
  throw new Error(`Kein Lauf mit Gerät am Ziel in Level ${id}`)
}
for (const [name, id, ereignis, ab, n, schritt] of FOLGEN) {
  // Im Finale fährt die Kamera: Da zählt jede Grösse.
  for (const [b, h] of name === 'finale' ? GROESSEN : [[844, 390]]) {
    const gruppe = `bewegung-${name}${b === 844 ? '' : `-${b}`}`
    if (!filter.length || !passt(`${gruppe}-844`)) continue
    auftraege.push({
      gruppe,
      b,
      h,
      ruhig: name.includes('ruhig'),
      speicher: VIELE,
      schmal: true,
      async tun(page, foto) {
        const band = name.endsWith('-luft')
          ? ausDerLuft(id, ereignis)
          : name.endsWith('-flucht')
            ? mitGeraet(id)
            : bandFuer(id)
        let tick = 0
        spieleBand(LEVELS[id], band, undefined, (s) => {
          if (!tick && (!ereignis || s.events.some((e) => e.type === ereignis))) tick = s.tick
        })
        await insLevel(page, id)
        await spieleAb(page, id, band)
        for (let i = 0; i < n; i++) {
          const t = tick + ab + i * schritt
          if (ereignis === 'ziel' && t >= tick) {
            await page.evaluate(() => window.__ronja.tempo(1))
            await page.waitForTimeout(50)
            await page.evaluate(() => window.__ronja.tempo(0.05))
          } else await spieleBis(page, t)
          // Am Levelende steht die Kamera, Ronja läuft nach rechts zum Ziel.
          const x = ereignis === 'ziel' ? 510 : 90
          const ganz = name.startsWith('finale')
          await foto(String(i).padStart(2, '0'), ganz ? undefined : { x, y: 60, width: 330, height: 330 })
        }
      },
    })
  }
}
// --- Ausbau: Testlevel mit allen neuen Elementen ---------------------------------------------------
const spieleNeu = async (page, level, band) => {
  await insLevel(page, 1)
  await spieleAb(page, level, band)
}
/** Wie `spieleBis`, tippt aber «Nochmal!», sobald die Herzen leer sind. */
const spieleMitNochmal = async (page, v, tick) => {
  const leer = v.verlauf.find((s) => s.status === 'leer')?.tick
  const da = await page.evaluate(() => window.__ronja.zustand()?.tick ?? 0)
  if (leer && da < leer && tick > leer) {
    await spieleBis(page, leer)
    await page.evaluate(() => window.__ronja.tempo(2))
    await page.getByRole('button', { name: 'Nochmal!' }).click()
  }
  return spieleBis(page, tick)
}
/** Name, Level, Beginn als Tick, Bilder, Ticks dazwischen, linke Kante des Ausschnitts */
const wo = (v, tut) => v.verlauf.find(tut).tick
const zweites = (v, tut) => wo(v, (s) => s.richtung === -1 && tut(s))
const AUSBAU_FOLGEN = [
  ['strom', 'bach', false, (v) => wo(v, (s) => s.schub > 1) - 14, 18, 4],
  ['gegenstrom', 'bach', false, (v) => wo(v, (s) => s.schub < 1) - 14, 18, 4],
  ['segeln', 'wald', false, (v) => v.tick('pirouette') + 18, 24, 3],
  ['segeln-schnee', 'berge', false, (v) => v.tick('pirouette') + 18, 24, 3],
  ['wand', 'dorf', false, (v) => v.tick('wandsprung') - 10, 30, 2],
  ['wand-weste', 'bach', false, (v) => zweites(v, () => true) - 4, 18, 2],
  ['schneeball', 'berge', false, (v) => v.tick('schneeball') - 4, 24, 5, 0],
  ['schneeball-trifft', 'berge', true, (v) => v.tick('treffer') - 14, 30, 3, 0],
  ['blase', 'berge', true, (v) => v.tick('leer') + 2, 24, 3],
  ['gerettet', 'bach', true, (v) => v.tick('gerettet') - 8, 30, 3],
  ['platzt', 'wald', true, (v) => v.tick('checkpoint', 2) - 8, 12, 2],
]
for (const ruhig of [false, true])
  for (const [name, welt, rettung, ab, n, schritt, x = 90] of AUSBAU_FOLGEN) {
    const gruppe = `ausbau-folge-${name}${ruhig ? '-ruhig' : ''}`
    if (!filter.length || !passt(gruppe)) continue
    auftraege.push({
      gruppe,
      b: 844,
      h: 390,
      ruhig,
      speicher: VIELE,
      schmal: true,
      async tun(page, foto) {
        const level = (rettung ? rettungslevel : ausbaulevel)(welt)
        const v = fuehreVor(level, rettung ? [] : ALLES)
        await spieleNeu(page, level, v.band)
        for (let i = 0; i < n; i++) {
          await spieleMitNochmal(page, v, ab(v) + i * schritt)
          await foto(String(i).padStart(2, '0'), { x, y: 0, width: 390, height: 390 })
        }
      },
    })
  }
for (const [b, h] of GROESSEN.slice(0, 2))
  for (const welt of ['wald', 'bach', 'dorf', 'berge'])
    for (const ruhig of [false, true]) {
      const gruppe = `ausbau-bild-${welt}-${b}${ruhig ? '-ruhig' : ''}`
      if (!filter.length || !passt(gruppe)) continue
      auftraege.push({
        gruppe,
        b,
        h,
        ruhig,
        speicher: VIELE,
        async tun(page, foto) {
          const v = fuehreVor(ausbaulevel(welt), ALLES)
          await spieleNeu(page, ausbaulevel(welt), v.band)
          const punkte = {
            lehrer: 20,
            strom: wo(v, (s) => s.schub > 1) + 20,
            gegenstrom: wo(v, (s) => s.schub < 1) + 20,
            wind: v.tick('pirouette'),
            segeln: v.tick('segeln') + 24,
            wand: v.tick('wandsprung') - 2,
            links: v.tick('wandsprung') + 10,
            schneeball: v.tick('schneeball') + 40,
          }
          for (const [name, tick] of Object.entries(punkte)) {
            await spieleBis(page, tick)
            await foto(name)
          }
          await insLevelWieder(page, 1)
          const r = fuehreVor(rettungslevel(welt), [])
          await spieleAb(page, rettungslevel(welt), r.band)
          for (const [name, tick] of [
            ['blase', r.tick('leer') + 30],
            ['gerettet', r.tick('gerettet') + 16],
            ['treffer', r.tick('treffer') + 14],
          ]) {
            await spieleMitNochmal(page, r, tick)
            await foto(name)
          }
        },
      })
    }
if (passt('notch-844'))
  for (const [name, seiten] of [
    ['links', { left: 47, right: 47, bottom: 21, top: 0 }],
    ['pixel', { left: 36, right: 0, bottom: 16, top: 0 }],
  ])
    auftraege.push({
      gruppe: 'notch-844',
      b: 844,
      h: 390,
      speicher: VIELE,
      notch: seiten,
      async tun(page, foto) {
        await foto(`${name}-titel`)
        await zuLevels(page)
        await foto(`${name}-auswahl`)
        await page.locator('.schirm:not(.geht) [data-level="1"]').click()
        await page.waitForFunction(() => window.__ronja.zustand()?.tick > 100)
        await foto(`${name}-spiel`)
        await page.evaluate(() => window.dispatchEvent(new Event('blur')))
        await ruhe(page)
        await foto(`${name}-pause`)
        await page.evaluate((b) => window.__ronja.spieleBand(1, b), bandFuer(1))
        await knopf(page, 'Weiterspielen').click()
        await page.evaluate(() => window.__ronja.tempo(20))
        await page.locator('.resultat').waitFor({ timeout: 60_000 })
        await ruhe(page, 5000)
        await foto(`${name}-resultat`)
        await knopf(page, 'Bestenliste').click()
        await ruhe(page, 900)
        await foto(`${name}-bestenliste`)
      },
    })

// --- Aufnehmen -----------------------------------------------------------------------------------

const boegen = new Map()
const meldungen = []
async function nimmAuf(a) {
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist'] })
  const dichte = a.schmal ? 1 : 1.5
  const page = await browser.newPage({
    viewport: { width: a.b, height: a.h },
    deviceScaleFactor: dichte,
    hasTouch: true,
    reducedMotion: a.ruhig ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(30_000)
  const melde = (text) => meldungen.push(`${a.gruppe}: ${text}`)
  page.on('pageerror', (e) => melde(e.message))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && melde(m.text()))
  if (a.notch) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: a.notch })
  }
  await page.addInitScript(() => localStorage.setItem('ronja-anleitung', '1'))
  if (a.speicher)
    await page.addInitScript((s) => {
      if (!localStorage.getItem('ronja')) localStorage.setItem('ronja', JSON.stringify(s))
    }, a.speicher)
  await page.goto(`${url}?test`)
  await page.waitForFunction(() => window.__ronja)
  await ruhe(page, 1000)
  const foto = async (name, clip) => {
    const datei = join(ziel, `${a.gruppe}-${name}.png`)
    await page.screenshot({ path: datei, clip })
    if (!boegen.has(a.gruppe)) boegen.set(a.gruppe, { schmal: a.schmal, bilder: [] })
    boegen.get(a.gruppe).bilder.push([name, datei])
  }
  try {
    await a.tun(page, foto)
  } catch (e) {
    melde(`abgebrochen: ${String(e).split('\n')[0]}`)
  }
  await browser.close()
}
const schlange = [...auftraege.filter((a) => a.zuerst), ...auftraege.filter((a) => !a.zuerst)]
await Promise.all(
  Array.from({ length: GLEICHZEITIG }, async () => {
    while (schlange.length) await nimmAuf(schlange.shift())
  }),
)

// --- Kontaktbögen --------------------------------------------------------------------------------

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [gruppe, { schmal, bilder }] of boegen) {
  const spalten = schmal ? 6 : 2
  const breite = schmal ? 300 : 800
  const jeBogen = schmal ? 36 : 8
  for (let i = 0; i < bilder.length; i += jeBogen) {
    const teil = bilder.slice(i, i + jeBogen)
    const html = teil
      .map(([n, d]) => `<figure><img src="${pathToFileURL(d)}"><figcaption>${n}</figcaption></figure>`)
      .join('')
    const seite = join(ziel, 'bogen.html')
    writeFileSync(
      seite,
      `<meta charset=utf-8><style>body{margin:0;background:#222;display:grid;gap:4px;grid-template-columns:repeat(${spalten},${breite}px)}
      figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;bottom:0;left:0;background:#000c;color:#fff;font:14px sans-serif;padding:2px 6px}</style>${html}`,
    )
    await page.setViewportSize({ width: spalten * (breite + 4) - 4, height: 100 })
    await page.goto(pathToFileURL(seite).href)
    await page.screenshot({ path: join(ziel, `bogen-${gruppe}-${i / jeBogen + 1}.png`), fullPage: true })
  }
}
await browser.close()
rmSync(join(ziel, 'bogen.html'), { force: true })
await server?.close()

const anzahl = [...boegen.values()].reduce((n, b) => n + b.bilder.length, 0)
console.log(`${anzahl} Bilder in ${Math.round((Date.now() - start) / 1000)} s: ${ziel}`)
for (const m of new Set(meldungen)) console.log(m)
process.exit(meldungen.length ? 1 : 0)
