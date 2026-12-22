// Service Worker: Nach dem ersten Laden ist das ganze Spiel offline spielbar. Version und Dateiliste
// samt Inhalts-Hash trägt der Build ein (tools/offline-plugin.ts).
//
// Jede Fassung hat ihren eigenen Cache. Eine neue gilt ab dem nächsten Laden der Seite; offene Seiten
// behalten ihre Dateien, damit sich Alt und Neu nie mischen. Neu geladen wird nie von selbst.
const STAND = { version: '', dateien: [] }

// Auf derselben Domain liegen andere Projekte: Angefasst wird nur, was so beginnt.
const PRAEFIX = 'ronja-offline-'
const CACHE = PRAEFIX + STAND.version
/** Merkt, welche offene Seite zu welcher Fassung gehört. */
const SEITEN = PRAEFIX + 'seiten'
/** So viele Dateien werden gleichzeitig geholt, damit das Spiel nebenher Platz hat. */
const GLEICHZEITIG = 4

const adresse = (pfad) => new URL(pfad, self.registration.scope).href
const suche = (cache, url, genau = false) =>
  self.caches.match(url, { cacheName: cache, ignoreSearch: !genau, ignoreVary: true })
const fenster = async () =>
  (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) =>
    c.url.startsWith(self.registration.scope),
  )

async function merke(seite, cache) {
  const seiten = await self.caches.open(SEITEN)
  await seiten.put(adresse('seite/' + seite), new Response(cache))
}
async function fassungVon(seite) {
  const antwort = await suche(SEITEN, adresse('seite/' + seite), true)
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

/** Legt eine Datei in den neuen Cache: aus einem früheren, wenn unverändert, sonst vom Server. */
async function sichere(cache, fruehere, pfad, hash) {
  const schluessel = adresse(pfad) + '?h=' + hash
  for (const name of fruehere) {
    const da = await suche(name, schluessel, true)
    if (da) return cache.put(schluessel, da)
  }
  // Zuerst dieselbe Adresse wie das Spiel (meist reicht eine Rückfrage), sonst an allem vorbei.
  let geholt = await hole(adresse(pfad), 'no-cache')
  if (geholt.hash !== hash) geholt = await hole(schluessel, 'reload')
  // Passt es immer noch nicht, ist die Veröffentlichung halb: Die bisherige Fassung bleibt.
  if (geholt.hash !== hash) throw new Error(pfad + ' passt nicht zur Version')
  await cache.put(schluessel, geholt.antwort)
}

async function installiere() {
  const cache = await self.caches.open(CACHE)
  // Der eigene Cache zählt mit: So geht ein abgebrochener Versuch dort weiter, wo er war.
  const fruehere = (await self.caches.keys()).filter((n) => n.startsWith(PRAEFIX) && n !== SEITEN)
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
  const seiten = await self.caches.open(SEITEN)
  const namen = (await self.caches.keys()).filter((n) => n.startsWith(PRAEFIX))
  for (const eintrag of await seiten.keys()) {
    const seite = eintrag.url.slice(eintrag.url.lastIndexOf('/') + 1)
    if (seite === 'aktiv') continue
    const fassung = await fassungVon(seite)
    if (offen.includes(seite)) gebraucht.add(fassung)
    // Einträge geschlossener Seiten fallen weg. Nur solche, die ohne Eintrag dasselbe bekämen.
    else if (fassung === CACHE || !namen.includes(fassung)) await seiten.delete(eintrag)
  }
  for (const name of namen) if (!gebraucht.has(name)) await self.caches.delete(name)
}

async function uebernimm() {
  // Offene Seiten ohne Eintrag stammen von der bisherigen Fassung, beim ersten Mal von dieser.
  const bisher = (await fassungVon('aktiv')) ?? CACHE
  for (const seite of await fenster()) if (!(await fassungVon(seite.id))) await merke(seite.id, bisher)
  await merke('aktiv', CACHE)
  // Die bisherige bleibt: Eine Seite, die gerade lädt, ist noch nicht in der Liste.
  await raeume([bisher])
  await self.clients.claim()
}

async function zeigeSeite(ereignis) {
  if (ereignis.resultingClientId) await merke(ereignis.resultingClientId, CACHE)
  return (await suche(CACHE, adresse('index.html'))) ?? fetch(ereignis.request)
}

async function liefere(ereignis, pfad) {
  const cache = (ereignis.clientId && (await fassungVon(ereignis.clientId))) || CACHE
  return (await suche(cache, adresse(pfad))) ?? fetch(ereignis.request)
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
  if (!self.registration.installing && !self.registration.waiting) e.waitUntil(raeume())
})
