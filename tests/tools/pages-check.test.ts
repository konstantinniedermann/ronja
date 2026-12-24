import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { crc32 } from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const CHECK = resolve('tools/pages-check.mjs')
let wurzel = ''

beforeAll(() => {
  wurzel = mkdtempSync(join(tmpdir(), 'pages-check-'))
})
afterAll(() => {
  rmSync(wurzel, { recursive: true, force: true })
})

type Datei = [pfad: string, inhalt: string | Buffer]

function lauf(dateien: Datei[]) {
  const ordner = mkdtempSync(join(wurzel, 'dist-'))
  for (const [pfad, inhalt] of dateien) {
    mkdirSync(dirname(join(ordner, pfad)), { recursive: true })
    writeFileSync(join(ordner, pfad), inhalt)
  }
  const r = spawnSync('node', [CHECK, ordner], { encoding: 'utf8' })
  return { code: r.status, verstoesse: r.stderr.trim().split('\n').slice(1) }
}

function webp(art?: string): Buffer {
  const stueck = (name: string) => {
    const laenge = Buffer.alloc(4)
    laenge.writeUInt32LE(4)
    return Buffer.concat([Buffer.from(name), laenge, Buffer.from('abcd')])
  }
  const rumpf = Buffer.concat([Buffer.from('WEBP'), stueck('VP8 '), ...(art ? [stueck(art)] : [])])
  const laenge = Buffer.alloc(4)
  laenge.writeUInt32LE(rumpf.length)
  return Buffer.concat([Buffer.from('RIFF'), laenge, rumpf])
}

function png(art?: string, daten = 'File\0/pfad/szene.blend'): Buffer {
  const stueck = (name: string, inhalt: string) => {
    const rumpf = Buffer.from(name + inhalt, 'latin1')
    const laenge = Buffer.alloc(4)
    const summe = Buffer.alloc(4)
    laenge.writeUInt32BE(rumpf.length - 4)
    summe.writeUInt32BE(crc32(rumpf))
    return Buffer.concat([laenge, rumpf, summe])
  }
  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    stueck('IHDR', '0'.repeat(13)),
    ...(art ? [stueck(art, daten)] : []),
    stueck('IEND', ''),
  ])
}

function jpg(mitExif: boolean): Buffer {
  const exif = mitExif ? '\xff\xe1\x00\x08Exif\x00\x00' : ''
  return Buffer.from(`\xff\xd8\xff\xe0\x00\x02${exif}\xff\xda\x00\x02\xff\xd9`, 'latin1')
}

const SEITE =
  '<!-- https://kommentar.example --><link href="./a.css"><img src="data:image/png;base64,AA">' +
  '<a href="https://konstantinniedermann.github.io/ronja-jr/">Ronja</a>' +
  '<script type="module" src="./a.js"></script>'

describe('pages-check', () => {
  it('lässt einen sauberen Build durch', () => {
    const js = [
      '/**\n * fetch("http://x.example/a.png")\n */',
      '// import("https://x.example")',
      'const ns=["http://www.w3.org/2000/svg","http://www.w3.org/1999/xhtml","http://www.w3.org/1999/xlink"]',
      'console.log("Phaser / https://phaser.io / ");const g="https://phaser.io/"+v',
      'const eigen="https://konstantinniedermann.github.io/ronja-jr/",nachbar="https://konstantinniedermann.github.io/ronja-td/"',
      'const muster=/^(?:data:|http:\\/\\/|https:\\/\\/|\\/\\/)/;fetch("./m.json");a.split("/")',
    ].join('\n')
    expect(
      lauf([
        ['index.html', SEITE],
        ['a.css', '/* url(http://x) */ a{background:url("./b.webp")} b{c:url(#f)}'],
        ['a.js', js],
        ['m.json', '{"a":"./b.webp"}'],
        ['b.webp', webp()],
        ['b.png', png()],
        ['b.jpg', jpg(false)],
        ['b.svg', '<svg xmlns="http://www.w3.org/2000/svg"><use href="#a"/></svg>'],
      ]),
    ).toEqual({ code: 0, verstoesse: [] })
  })

  it.each(['phaser.esm.min.js', 'phaser.min.js'])('schlägt bei %s nicht an', (name) => {
    const ordner = mkdtempSync(join(wurzel, 'phaser-'))
    writeFileSync(join(ordner, 'index.html'), '<html></html>')
    copyFileSync(resolve('node_modules/phaser/dist', name), join(ordner, 'a.js'))
    expect(spawnSync('node', [CHECK, ordner]).status).toBe(0)
  })

  it.each<[string, ...Datei]>([
    ['absoluter Pfad im HTML', 'index.html', '<script src="/assets/a.js"></script>'],
    ['fremdes Stylesheet', 'index.html', "<link href='https://fonts.example/a.css'>"],
    ['protokollrelativ', 'index.html', '<img src=//cdn.example/a.png>'],
    ['srcset', 'index.html', '<img srcset="./a.png 1x, https://x.example/b.png 2x">'],
    ['Weiterleitung', 'index.html', '<meta content="0; url=https://x.example">'],
    ['Inline-Stil', 'index.html', '<style>a{b:url(/a.png)}</style>'],
    ['Inline-Skript', 'index.html', '<script>window.open("https://x.example")</script>'],
    ['on-Attribut', 'index.html', `<button onclick="fetch('https://x.example/a')">x</button>`],
    ['javascript-Ziel', 'index.html', `<a href="javascript:window.open('https://x.example')">x</a>`],
    ['eigener Host, anderer Pfad', 'a.js', 'const u="https://konstantinniedermann.github.io/anderes/"'],
    ['CSS url()', 'a.css', 'a{b:url( https://x.example/a.png )}'],
    ['CSS @import', 'a.css', '@import "https://x.example/a.css";'],
    ['CSS absolut', 'a.css', 'a{b:url("/fonts/a.woff2")}'],
    ['fetch', 'a.js', 'fetch("https://api.example/x")'],
    ['Vorlage', 'a.js', 'fetch(`http://api.example/${a}`)'],
    ['import()', 'a.js', 'import("https://x.example/m")'],
    ['import from', 'a.js', 'import{a}from"https://x.example/m"'],
    ['XHR', 'a.js', 'x.open("GET","http://x.example/a")'],
    ['WebSocket', 'a.js', 'new WebSocket("wss://x.example")'],
    ['window.open', 'a.js', 'window.open("https://x.example")'],
    ['location.assign', 'a.js', 'location.assign("https://x.example")'],
    ['location.replace', 'a.js', "location.replace('https://x.example')"],
    ['Umweg über Konstante', 'a.js', 'const u="https://x.example";fetch(u)'],
    ['setAttribute', 'a.js', 'a.setAttribute("href","https://x.example")'],
    ['innerHTML', 'a.js', `e.innerHTML='<a href="https://x.example">x</a>'`],
    ['protokollrelative Zeichenkette', 'a.js', 'const u="//x.example/a";fetch(u)'],
    ['alte Adresse', 'a.js', 'const u="https://konstantinniedermann.github.io/ronja/"'],
    ['Datei beim Nachbarspiel', 'a.js', 'const u="https://konstantinniedermann.github.io/ronja-td/a.png"'],
    ['ähnlicher Host', 'a.js', 'const u="https://konstantinniedermann.github.io.x.example"'],
    ['anderes bei phaser.io', 'a.js', 'fetch("https://phaser.io/x")'],
    ['absoluter Ladepfad', 'a.js', 'load.image("a","/assets/a.webp")'],
    ['JSON', 'm.json', '{"a":["https://x.example/a"]}'],
    ['Webmanifest', 'm.webmanifest', '{"start_url":"/ronja-jr/"}'],
    ['kaputtes JSON', 'm.json', '{'],
    ['WebP EXIF', 'b.webp', webp('EXIF')],
    ['WebP XMP', 'b.webp', webp('XMP ')],
    ['PNG eXIf', 'b.png', png('eXIf')],
    ['PNG tEXt', 'b.png', png('tEXt')],
    ['PNG zTXt', 'b.png', png('zTXt')],
    ['PNG iTXt', 'b.png', png('iTXt')],
    ['PNG XMP', 'b.png', png('iTXt', 'XML:com.adobe.xmp\0x')],
    ['JPEG EXIF', 'b.jpg', jpg(true)],
    ['JPEG mit falscher Endung', 'b.webp', jpg(true)],
    ['Ordner fotos', 'fotos/a.txt', 'x'],
    ['HEIC', 'a.HEIC', 'x'],
    ['Kameraname', 'assets/IMG_1234.jpg', jpg(false)],
    ['zu gross', 'gross.bin', Buffer.alloc(15_000_001)],
  ])('meldet: %s', (_, pfad, inhalt) => {
    const dateien: Datei[] = [[pfad, inhalt]]
    if (pfad !== 'index.html') dateien.push(['index.html', SEITE])
    const { code, verstoesse } = lauf(dateien)
    expect(code).toBe(1)
    expect(verstoesse).toHaveLength(1)
  })

  it('verlangt index.html und einen lesbaren Ordner', () => {
    expect(lauf([['a.txt', 'x']]).code).toBe(1)
    expect(spawnSync('node', [CHECK, join(wurzel, 'gibtsnicht')]).status).toBe(1)
    expect(spawnSync('node', [CHECK]).status).toBe(1)
  })
})
