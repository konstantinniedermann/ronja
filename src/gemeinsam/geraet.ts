// Woran die Anleitung erkennt, auf welchem Gerät und in welchem Browser sie läuft.

export interface Merkmale {
  userAgent: string
  /** navigator.maxTouchPoints */
  touch: number
  /** Der Finger ist das Hauptzeigegerät. */
  grob: boolean
  /** Kürzere Seite des Bildschirms in CSS-Pixeln */
  kurz: number
  /** Läuft vom Startbildschirm. */
  installiert: boolean
}
export interface Geraet {
  art: 'iphone' | 'ipad' | 'android' | 'computer'
  /** `eingebaut`: der Browser in einer anderen App, etwa Instagram. Dort lässt sich nichts installieren. */
  browser: 'safari' | 'chrome' | 'samsung' | 'andere' | 'eingebaut'
  /** Fassung von Safari, sonst 0 */
  fassung: number
  /** Handy oder Tablet, und noch nicht vom Startbildschirm geöffnet */
  anleitung: boolean
}

const EINGEBAUT =
  /Instagram|FBAN|FBAV|FB_IAB|Messenger|Snapchat|TikTok|musical_ly|Bytedance|Pinterest|LinkedInApp|Twitter|WhatsApp|Telegram|\bLine\/|GSA\/|; wv\)/i
const ANDERE_IOS = /FxiOS|EdgiOS|OPT\/|OPiOS|DuckDuckGo|YaBrowser/

/** Das grösste iPhone misst 440, das kleinste iPad 744. */
const IPAD_AB = 600

function artVon({ userAgent, touch, grob, kurz }: Merkmale): Geraet['art'] {
  if (/iPhone|iPod/.test(userAgent)) return 'iphone'
  if (/iPad/.test(userAgent)) return 'ipad'
  // iPads melden sich als Mac, iPhones mit «Desktop-Website» auch. Einen Mac mit Touch gibt es nicht.
  if (/Macintosh/.test(userAgent) && touch > 1) return kurz < IPAD_AB ? 'iphone' : 'ipad'
  if (/Android/.test(userAgent)) return 'android'
  // Chrome und Samsung Internet geben sich auf grossen Tablets als Linux-Computer aus.
  if (/X11; Linux/.test(userAgent) && touch > 1 && grob) return 'android'
  return 'computer'
}

function browserVon(ua: string, apple: boolean): Geraet['browser'] {
  // Am iPhone und iPad nennen nur richtige Browser «Safari/», eingebettete Ansichten nicht.
  if (EINGEBAUT.test(ua) || (apple && !/Safari\//.test(ua))) return 'eingebaut'
  if (apple) return /CriOS/.test(ua) ? 'chrome' : ANDERE_IOS.test(ua) ? 'andere' : 'safari'
  if (/SamsungBrowser/.test(ua)) return 'samsung'
  return /Chrome\//.test(ua) && !/EdgA|OPR\/|YaBrowser|DuckDuckGo|Vivaldi/.test(ua) ? 'chrome' : 'andere'
}

export function erkenne(m: Merkmale): Geraet {
  const art = artVon(m)
  const browser = browserVon(m.userAgent, art === 'iphone' || art === 'ipad')
  const fassung = browser === 'safari' ? Number(/Version\/(\d+)/.exec(m.userAgent)?.[1] ?? 0) : 0
  return { art, browser, fassung, anleitung: art !== 'computer' && !m.installiert }
}

export function diesesGeraet(): Geraet {
  return erkenne({
    userAgent: navigator.userAgent,
    touch: navigator.maxTouchPoints,
    grob: matchMedia('(pointer: coarse)').matches,
    kurz: Math.min(screen.width, screen.height),
    installiert:
      matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
      (navigator as { standalone?: boolean }).standalone === true,
  })
}
