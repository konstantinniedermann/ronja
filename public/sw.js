// Service Worker: Nach dem ersten Laden ist das ganze Spiel offline spielbar. Version und Dateiliste
// samt Inhalts-Hash trägt der Build ein (tools/offline-plugin.ts).
//
// Jede Fassung hat ihren eigenen Cache. Eine neue gilt ab dem nächsten Laden der Seite; offene Seiten
// behalten ihre Dateien, damit sich Alt und Neu nie mischen. Neu geladen wird nie von selbst.
//
// Grundsatz: Kein Fehler im Cache oder in der Buchführung darf je eine Antwort verhindern.
const STAND = { version: '', dateien: [] }

// Auf derselben Domain liegen andere Projekte: Angefasst wird nur, was so beginnt.
const PRAEFIX = 'ronja-jr-offline-'
const CACHE = PRAEFIX + STAND.version
/** Merkt, welche offene Seite zu welcher Fassung gehört. */
const SEITEN = PRAEFIX + 'seiten'
/**
 * So hiessen die Caches zuerst, unter dieser Adresse und unter /ronja/. Offene Seiten von damals
 * behalten ihre Fassung. Gelöscht werden nur Einträge der eigenen Adresse, der Rest gehört /ronja/.
 */
const FRUEHER = 'ronja-offline-'
const SEITEN_FRUEHER = FRUEHER + 'seiten'
/** So viele Dateien werden gleichzeitig geholt, damit das Spiel nebenher Platz hat. */
const GLEICHZEITIG = 4
/** So oft wird eine Datei bei der Installation verlangt, mit kurzer Pause dazwischen (ms). */
const VERSUCHE = 3
const PAUSE = 500
const HASHES = new Map(STAND.dateien)

const adresse = (pfad) => new URL(pfad, self.registration.scope).href
const schluessel = (pfad, hash) => adresse(pfad) + '?h=' + hash
/** Ein Cache, der nicht antwortet, gilt wie einer ohne die Datei. */
const suche = (cache, url, genau = false) =>
  self.caches.match(url, { cacheName: cache, ignoreSearch: !genau, ignoreVary: true }).catch(() => undefined)
const fenster = async () =>
  (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) =>
    c.url.startsWith(self.registration.scope),
  )

/** Einträge eines Caches, die unter der eigenen Adresse liegen. */
const eigene = (eintraege) => eintraege.filter((e) => e.url.startsWith(self.registration.scope))

/** Namen aller Caches dieses Spiels, auch der von früher. */
async function eigeneCaches() {
  const namen = []
  for (const name of await self.caches.keys()) {
    if (name.startsWith(PRAEFIX)) namen.push(name)
    else if (name.startsWith(FRUEHER)) {
      // Lässt er sich nicht lesen, bleibt er liegen und hält das übrige Aufräumen nicht auf.
      const eintraege = await self.caches
        .open(name)
        .then((c) => c.keys())
        .catch(() => [])
      if (eigene(eintraege).length) namen.push(name)
    }
  }
  return namen
}
async function loesche(name) {
  if (name.startsWith(FRUEHER)) {
    const cache = await self.caches.open(name)
    const alle = await cache.keys()
    const weg = eigene(alle)
    if (weg.length < alle.length) {
      for (const eintrag of weg) await cache.delete(eintrag, { ignoreVary: true })
      return
    }
  }
  await self.caches.delete(name)
}

async function merke(seite, cache) {
  try {
    const seiten = await self.caches.open(SEITEN)
    await seiten.put(adresse('seite/' + seite), new Response(cache))
  } catch {
    // Speicher voll: Die Seite bekommt dann die aktive Fassung.
  }
}
async function fassungVon(seite) {
  const url = adresse('seite/' + seite)
  const antwort = (await suche(SEITEN, url, true)) ?? (await suche(SEITEN_FRUEHER, url, true))
  return antwort?.text()
}

async function hole(url, zwischenspeicher) {
  const antwort = await fetch(url, { cache: zwischenspeicher })
  if (!antwort.ok) throw new Error(url + ': ' + antwort.status)
  const inhalt = await antwort.arrayBuffer()
  const summe = new Uint8Array(await self.crypto.subtle.digest('SHA-256', inhalt))
  const hash = Array.from(summe.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('')
  return { hash, antwort: new Response(inhalt, { headers: antwort.headers }) }
}

/** Holt eine Datei, die genau zum Hash passt, oder scheitert. */
async function holePassend(pfad, hash) {
  // Zuerst dieselbe Adresse wie das Spiel (meist reicht eine Rückfrage), sonst an allem vorbei.
  let geholt = await hole(adresse(pfad), 'no-cache')
  if (geholt.hash !== hash) geholt = await hole(schluessel(pfad, hash), 'reload')
  // Passt es immer noch nicht, ist die Veröffentlichung halb.
  if (geholt.hash !== hash) throw new Error(pfad + ' passt nicht zur Version')
  return geholt.antwort
}

/** Legt eine Datei in den neuen Cache: aus einem früheren, wenn unverändert, sonst vom Server. */
async function sichere(cache, fruehere, pfad, hash) {
  const ziel = schluessel(pfad, hash)
  for (const name of fruehere) {
    const da = await suche(name, ziel, true)
    if (da) return cache.put(ziel, da)
  }
  for (let versuch = 1; ; versuch++) {
    try {
      return await cache.put(ziel, await holePassend(pfad, hash))
    } catch (fehler) {
      // Scheitert auch der letzte Versuch, bleibt die bisherige Fassung.
      if (versuch === VERSUCHE) throw fehler
      await new Promise((weiter) => setTimeout(weiter, versuch * PAUSE))
    }
  }
}

async function installiere() {
  const cache = await self.caches.open(CACHE)
  // Der eigene Cache zählt mit: Was ein abgebrochener Versuch hinterlassen hat, wird nicht nochmals
  // geladen. Zugesichert ist das nicht:
  // Beim Update kann `raeume` den Rest vorher löschen, und WebKit leert nach einer gescheiterten
  // ersten Installation den Cache selbst.
  // Gesucht wird mit der ganzen Adresse, darum passt aus Caches von /ronja/ nie etwas.
  const fruehere = (await self.caches.keys()).filter(
    (n) => (n.startsWith(PRAEFIX) && n !== SEITEN) || n.startsWith(FRUEHER),
  )
  const offen = [...STAND.dateien]
  const arbeite = async () => {
    for (let datei; (datei = offen.shift());) await sichere(cache, fruehere, ...datei)
  }
  await Promise.all(Array.from({ length: GLEICHZEITIG }, arbeite))
  await self.skipWaiting()
}

/** Löscht Caches, die keine offene Seite mehr braucht. `behalten` zusätzlich stehen lassen. */
async function raeume(behalten = []) {
  const offen = (await fenster()).map((c) => c.id)
  const gebraucht = new Set([CACHE, SEITEN, ...behalten])
  const namen = await eigeneCaches()
  for (const verzeichnis of [SEITEN, SEITEN_FRUEHER].filter((n) => namen.includes(n))) {
    const seiten = await self.caches.open(verzeichnis)
    for (const eintrag of eigene(await seiten.keys())) {
      const seite = eintrag.url.slice(eintrag.url.lastIndexOf('/') + 1)
      if (seite === 'aktiv') continue
      const fassung = await fassungVon(seite)
      if (offen.includes(seite)) gebraucht.add(fassung)
      // Einträge geschlossener Seiten fallen weg. Nur solche, die ohne Eintrag dasselbe bekämen.
      else if (fassung === CACHE || !namen.includes(fassung)) await seiten.delete(eintrag)
    }
  }
  // Das frühere Verzeichnis bleibt, solange eine Fassung von damals gebraucht wird.
  if ([...gebraucht].some((n) => n?.startsWith(FRUEHER))) gebraucht.add(SEITEN_FRUEHER)
  for (const name of namen) {
    if (gebraucht.has(name)) continue
    // Inzwischen kann eine Installation begonnen haben: Ihr Cache steht noch in keiner Liste.
    if (self.registration.installing || self.registration.waiting) return
    await loesche(name)
  }
}

async function ordne() {
  // Offene Seiten ohne Eintrag stammen von der bisherigen Fassung, beim ersten Mal von dieser.
  const bisher = (await fassungVon('aktiv')) ?? CACHE
  for (const seite of await fenster()) if (!(await fassungVon(seite.id))) await merke(seite.id, bisher)
  await merke('aktiv', CACHE)
  // Die bisherige bleibt: Eine Seite, die gerade lädt, ist noch nicht in der Liste.
  await raeume([bisher])
}

async function uebernimm() {
  await ordne().catch(() => {})
  await self.clients.claim()
}

/** Fehlt im Cache der aktiven Fassung etwas, wird es geholt und wieder gesichert. */
async function ausDemNetz(anfrage, cache, pfad) {
  const hash = HASHES.get(pfad)
  if (cache === CACHE && hash) {
    try {
      const antwort = await holePassend(pfad, hash)
      const kopie = antwort.clone()
      await self.caches
        .open(CACHE)
        .then((c) => c.put(schluessel(pfad, hash), kopie))
        .catch(() => {})
      return antwort
    } catch {
      // Passt nicht oder kein Netz: wie ohne Service Worker.
    }
  }
  return fetch(anfrage)
}

async function zeigeSeite(ereignis) {
  if (ereignis.resultingClientId) await merke(ereignis.resultingClientId, CACHE)
  return (await suche(CACHE, adresse('index.html'))) ?? ausDemNetz(ereignis.request, CACHE, 'index.html')
}

async function liefere(ereignis, pfad) {
  const eigene = ereignis.clientId && (await fassungVon(ereignis.clientId).catch(() => undefined))
  const cache = eigene || CACHE
  return (await suche(cache, adresse(pfad))) ?? ausDemNetz(ereignis.request, cache, pfad)
}

self.addEventListener('install', (e) => e.waitUntil(installiere()))
self.addEventListener('activate', (e) => e.waitUntil(uebernimm()))
self.addEventListener('fetch', (e) => {
  const { method, url, mode } = e.request
  if (method !== 'GET' || !url.startsWith(self.registration.scope)) return
  const pfad = url.slice(self.registration.scope.length).split(/[?#]/)[0]
  if (mode !== 'navigate') return e.respondWith(liefere(e, pfad))
  if (pfad !== '' && pfad !== 'index.html') return
  e.respondWith(zeigeSeite(e))
  // Aufräumen nur, solange keine neue Fassung unterwegs ist: Ihr Cache wäre sonst weg.
  if (!self.registration.installing && !self.registration.waiting) e.waitUntil(raeume().catch(() => {}))
})
