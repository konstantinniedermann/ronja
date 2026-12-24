// Prüft den Build vor dem Veröffentlichen: node tools/pages-check.mjs dist
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'

const MAX_BYTES = 15_000_000
/** Formate, in denen die Originalaufnahmen vorliegen; im Spiel kommen sie nicht vor. */
const FOTOFORMATE = ['.heic', '.heif', '.mov', '.dng']

// Ziele, die nicht relativ sind: fremder Host (mit Protokoll oder //) oder absoluter Pfad.
const nichtRelativ = (ziel) => /^\s*(\/|(https?|wss?|ftp):)/i.test(ziel)

// Adressen, die nichts laden: XML-Namensräume und was Phaser in Banner und Spielkonfiguration trägt.
const ERLAUBT = new Set([
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xhtml',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/XML/1998/namespace',
  'http://www.w3.org/2000/xmlns/',
  'http://www.w3.org/1998/Math/MathML',
  'https://phaser.io',
  'https://phaser.io/',
  // Der Link zum anderen Spiel, nur genau diese Adresse
  'https://konstantinniedermann.github.io/ronja-td/',
])
const EIGENE_SEITE = /^https:\/\/konstantinniedermann\.github\.io\/ronja-jr\//
const fremd = (ziel) => nichtRelativ(ziel) && !ERLAUBT.has(ziel) && !EIGENE_SEITE.test(ziel)

const HTML_ATTRIBUT =
  /\s(?:src|href|xlink:href|srcset|poster|action|formaction|data|content|background)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi
const CSS_VERWEIS = /(?:url\(\s*|@import\s+)(?:"([^"]*)"|'([^']*)'|([^\s"');]+))/gi
// In JavaScript zählt jede ausgeschriebene Adresse, egal wie sie später verwendet wird.
const JS_ADRESSE =
  /(?:(?:https?|wss?|ftp):\/\/[\w[$]|(?<=["'`]|(?:href|src)=)\/\/[\w-]+\.[\w-])[^\s"'`<>()\\]*/gi
// Absolute Pfade dagegen nur dort, wo geladen wird: «/» allein ist meist kein Pfad.
const JS_PFAD = [
  /(?<![\w$])(?:fetch|import|importScripts|sendBeacon|Worker|SharedWorker|Request)\s*\(\s*(["'`])(\/(?!\/)(?:(?!\1).)*)\1/g,
  /(?<![\w$.])(?:from|import)\s*(["'])(\/(?!\/)(?:(?!\1)[^\n])*)\1/g,
  /\.open\(\s*(["'`])(?:GET|POST|HEAD)\1\s*,\s*(["'`])(\/(?!\/)(?:(?!\2).)*)\2/gi,
  /\.(?:src|href)\s*=\s*(["'`])(\/(?!\/)(?:(?!\1).)*)\1/g,
  // Dateipfade, die erst später geladen werden, etwa load.image(key, pfad).
  /(["'`])(\/[\w@.-]+(?:\/[\w@.-]+)*\.(?:png|jpe?g|webp|gif|svg|json|m?js|css|woff2?|ttf|mp3|ogg|m4a|wav|webmanifest))\1/gi,
]

function alleDateien(ordner) {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? alleDateien(join(ordner, e.name)) : [join(ordner, e.name)],
  )
}

function htmlZiele(text) {
  const ohneKommentare = text.replace(/<!--[\s\S]*?-->/g, '')
  const attribute = [...ohneKommentare.matchAll(HTML_ATTRIBUT)].flatMap((m) => {
    const wert = m[1] ?? m[2] ?? m[3]
    if (/^\s*data:/i.test(wert)) return []
    // srcset: mehrere Ziele; content: auch «0; url=…» bei Weiterleitungen.
    return wert.split(/,\s*|;\s*url=/i).map((ziel) => ziel.trim().split(/\s+/)[0])
  })
  // JavaScript steckt auch in on*-Attributen und javascript:-Zielen, darum der ganze Text.
  return [...attribute, ...cssZiele(ohneKommentare), ...jsZiele(ohneKommentare)]
}

function cssZiele(text) {
  return [...text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(CSS_VERWEIS)].map((m) => m[1] ?? m[2] ?? m[3])
}

function jsZiele(text) {
  // Nur Kommentare am Zeilenanfang (JSDoc, Lizenz): mitten in der Zeile könnte es eine Zeichenkette sein.
  const code = text
    .replace(/^\s*\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')
    // Maskierte Schrägstriche, wie in «https:\/\/».
    .replace(/:\\\/\\\//g, '://')
  return [
    ...[...code.matchAll(JS_ADRESSE)].map((m) => m[0]),
    ...JS_PFAD.flatMap((muster) => [...code.matchAll(muster)].map((m) => m.at(-1))),
  ]
}

/** Alle Zeichenketten in JSON (Manifest, Atlanten, Webmanifest). */
function jsonZiele(wert) {
  if (typeof wert === 'string') return [wert]
  if (typeof wert !== 'object' || wert === null) return []
  return Object.values(wert).flatMap(jsonZiele)
}

const ZIELE = {
  '.html': htmlZiele,
  '.svg': htmlZiele,
  '.css': cssZiele,
  '.js': jsZiele,
  '.mjs': jsZiele,
  '.json': (text) => jsonZiele(JSON.parse(text)),
  '.webmanifest': (text) => jsonZiele(JSON.parse(text)),
}

/** Metadaten in Bildern, am Inhalt erkannt und nicht an der Endung. */
function metadaten(daten) {
  const funde = []
  if (daten.toString('latin1', 0, 4) === 'RIFF' && daten.toString('latin1', 8, 12) === 'WEBP') {
    for (let i = 12; i + 8 <= daten.length;) {
      const art = daten.toString('latin1', i, i + 4)
      const laenge = daten.readUInt32LE(i + 4)
      if (art === 'EXIF' || art === 'XMP ') funde.push(art.trim())
      i += 8 + laenge + (laenge % 2)
    }
  } else if (daten.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n') {
    for (let i = 8; i + 8 <= daten.length;) {
      const laenge = daten.readUInt32BE(i)
      const art = daten.toString('latin1', i + 4, i + 8)
      // Textblöcke: Blender schreibt dort Dateipfade hinein.
      if (['eXIf', 'tEXt', 'iTXt', 'zTXt'].includes(art)) funde.push(art)
      i += 12 + laenge
    }
  } else if (daten[0] === 0xff && daten[1] === 0xd8) {
    // Segmente bis zum Beginn der Bilddaten (SOS).
    for (let i = 2; i + 4 <= daten.length && daten[i] === 0xff && daten[i + 1] !== 0xda;) {
      if (daten[i + 1] === 0xff) {
        i += 1
        continue
      }
      if (daten[i + 1] === 0xe1) funde.push('APP1 (EXIF/XMP)')
      i += 2 + daten.readUInt16BE(i + 2)
    }
  }
  return funde
}

function pruefe(dist) {
  const dateien = alleDateien(dist)
  const verstoesse = []
  if (!dateien.includes(join(dist, 'index.html'))) verstoesse.push('index.html fehlt')
  let bytes = 0
  for (const datei of dateien) {
    const name = relative(dist, datei).split(sep).join('/')
    const endung = extname(datei).toLowerCase()
    bytes += statSync(datei).size
    if (/(^|\/)fotos\//i.test(name) || FOTOFORMATE.includes(endung) || /(^|\/)IMG_\d+/i.test(name))
      verstoesse.push(`${name}: Datei aus fotos/`)
    const daten = readFileSync(datei)
    for (const fund of metadaten(daten)) verstoesse.push(`${name}: Metadaten ${fund}`)
    if (!ZIELE[endung]) continue
    try {
      for (const ziel of new Set(ZIELE[endung](daten.toString('utf8')).filter(fremd)))
        verstoesse.push(`${name}: absoluter Pfad oder fremder Host «${ziel}»`)
    } catch (e) {
      verstoesse.push(`${name}: nicht lesbar (${e.message})`)
    }
  }
  if (bytes > MAX_BYTES)
    verstoesse.push(`Grösse ${(bytes / 1e6).toFixed(1)} MB, erlaubt sind ${MAX_BYTES / 1e6} MB`)
  return { verstoesse, bytes, anzahl: dateien.length }
}

const dist = process.argv[2]
if (!dist) {
  console.error('Aufruf: node tools/pages-check.mjs <dist>')
  process.exit(1)
}
let ergebnis
try {
  ergebnis = pruefe(join(dist, '.'))
} catch (e) {
  console.error(`pages-check: ${dist} nicht lesbar (${e.message})`)
  process.exit(1)
}
const { verstoesse, bytes, anzahl } = ergebnis
if (verstoesse.length) {
  console.error(`pages-check: ${verstoesse.length} Verstösse\n- ${verstoesse.join('\n- ')}`)
  process.exit(1)
}
console.log(`pages-check: in Ordnung (${anzahl} Dateien, ${(bytes / 1e6).toFixed(2)} MB)`)
