import { describe, expect, it } from 'vitest'
import { erkenne, type Geraet, type Merkmale } from '../../src/gemeinsam/geraet'
import { schritteFuer } from '../../src/gemeinsam/schritte'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)'

const faelle: [name: string, userAgent: string, soll: Partial<Geraet>, mehr?: Partial<Merkmale>][] = [
  [
    'iPhone Safari 17',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    { art: 'iphone', browser: 'safari', fassung: 17 },
  ],
  // Seit iOS 26 bleibt die Systemnummer stehen, nur «Version» zählt weiter.
  [
    'iPhone Safari 26',
    `${IPHONE} Version/26.1 Mobile/15E148 Safari/604.1`,
    { art: 'iphone', browser: 'safari', fassung: 26 },
  ],
  [
    'iPhone Chrome',
    `${IPHONE} CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1`,
    { art: 'iphone', browser: 'chrome' },
  ],
  [
    'iPhone Firefox',
    `${IPHONE} FxiOS/146.0 Mobile/15E148 Safari/605.1.15`,
    { art: 'iphone', browser: 'andere' },
  ],
  [
    'iPhone Edge',
    `${IPHONE} Version/18.0 EdgiOS/143.0.0.0 Mobile/15E148 Safari/604.1`,
    { art: 'iphone', browser: 'andere' },
  ],
  [
    'iPhone Instagram',
    `${IPHONE} Mobile/15E148 Instagram 361.0.0.35.82 (iPhone15,2; iOS 18_7; de_CH; de; scale=3.00; 1179x2556)`,
    { art: 'iphone', browser: 'eingebaut' },
  ],
  [
    'iPhone Facebook',
    `${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.0;FBDV/iPhone15,2]`,
    { art: 'iphone', browser: 'eingebaut' },
  ],
  ['iPhone, unbekannte App', `${IPHONE} Mobile/15E148`, { art: 'iphone', browser: 'eingebaut' }],
  [
    'iPhone Google-App',
    `${IPHONE} GSA/390.0 Mobile/15E148 Safari/604.1`,
    { art: 'iphone', browser: 'eingebaut' },
  ],
  ['iPad Safari', `${MAC} Version/18.5 Safari/605.1.15`, { art: 'ipad', browser: 'safari', fassung: 18 }],
  [
    'iPad Chrome',
    'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1',
    { art: 'ipad', browser: 'chrome' },
  ],
  [
    'iPad Chrome als Computer',
    `${MAC} CriOS/143 Version/18.5 Safari/605.1.15`,
    { art: 'ipad', browser: 'chrome' },
  ],
  [
    'Android Chrome',
    `${ANDROID} Chrome/143.0.0.0 Mobile Safari/537.36`,
    { art: 'android', browser: 'chrome' },
  ],
  [
    'Android Samsung',
    `${ANDROID} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`,
    { art: 'android', browser: 'samsung' },
  ],
  [
    'Android Firefox',
    'Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0',
    { art: 'android', browser: 'andere' },
  ],
  [
    'Android Instagram',
    'Mozilla/5.0 (Linux; Android 15; Pixel 9 Build/AP4A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 361.0.0.46.88 Android',
    { art: 'android', browser: 'eingebaut' },
  ],
  [
    'Android-Tablet, das sich als Computer meldet',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    { art: 'android', browser: 'chrome' },
  ],
  [
    'iPhone mit «Desktop-Website»',
    `${MAC} Version/26.1 Safari/605.1.15`,
    { art: 'iphone', browser: 'safari', fassung: 26 },
    { kurz: 390 },
  ],
  ['Mac Safari', `${MAC} Version/26.1 Safari/605.1.15`, { art: 'computer' }, { touch: 0, grob: false }],
  [
    'Windows mit Touch',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    { art: 'computer' },
    { touch: 10, grob: false },
  ],
  [
    'Linux mit Touch und Maus',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    { art: 'computer' },
    { touch: 10, grob: false },
  ],
]

const merkmale = (userAgent: string, mehr?: Partial<Merkmale>): Merkmale => ({
  userAgent,
  touch: 5,
  grob: true,
  kurz: 820,
  installiert: false,
  ...mehr,
})

describe('Gerät und Browser', () => {
  it.each(faelle)('%s', (_, userAgent, soll, mehr) => {
    const g = erkenne(merkmale(userAgent, mehr))
    expect(g).toMatchObject(soll)
    expect(g.anleitung).toBe(soll.art !== 'computer')
  })

  it.each(faelle)('%s, vom Startbildschirm geöffnet: keine Anleitung', (_, userAgent, __, mehr) => {
    expect(erkenne(merkmale(userAgent, { ...mehr, installiert: true })).anleitung).toBe(false)
  })
})

describe('Schritte', () => {
  const text = (userAgent: string) =>
    schritteFuer(erkenne(merkmale(userAgent)))
      .map((s) => `${s.text} ${s.hilfe ?? ''}`)
      .join('\n')
  const safari = (v: string) => text(`${IPHONE} Version/${v} Mobile/15E148 Safari/604.1`)

  it('sind immer drei', () => {
    for (const [, userAgent] of faelle) expect(schritteFuer(erkenne(merkmale(userAgent)))).toHaveLength(3)
  })
  it('führen in Safari je nach Fassung über einen anderen Knopf zum Teilen', () => {
    expect(safari('18.5')).not.toMatch(/\{(mehr|seite)\}/)
    expect(safari('26.1')).toContain('{mehr}')
    expect(safari('27.0')).toContain('{seite}')
    for (const v of ['18.5', '26.1', '27.0']) {
      expect(safari(v)).toContain('{teilen}')
      expect(safari(v)).toContain('«Zum Home-Bildschirm»')
      expect(safari(v)).toContain('«Hinzufügen»')
    }
  })
  it('schicken im Teilen-Menü nicht mit einer Wischgeste weiter, die es schliesst', () => {
    expect(safari('26.1')).not.toMatch(/[Ww]isch/)
    expect(safari('26.1')).toContain('weiter unten in der Liste')
    expect(safari('26.1')).toContain('«Zu Home-Bildschirm hinzufügen»')
  })
  it('nennen in Chrome am iPhone die Adressleiste', () => {
    expect(text(`${IPHONE} CriOS/143 Mobile/15E148 Safari/604.1`)).toContain('Adressleiste')
  })
  it('schicken aus eingebauten Browsern zuerst in den richtigen', () => {
    expect(text(`${IPHONE} Mobile/15E148 Instagram 361.0`)).toContain('«Im Browser öffnen»')
    expect(text(`${ANDROID} Chrome/143 Mobile Safari/537.36 Instagram 361.0`)).toContain('{menue}')
  })
  it('kennen das Menü von Samsung', () => {
    expect(text(`${ANDROID} SamsungBrowser/29.0 Chrome/136 Mobile Safari/537.36`)).toContain(
      '«Seite hinzufügen zu»',
    )
  })
})
