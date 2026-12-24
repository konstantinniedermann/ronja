// Anleitung beim Öffnen des Links: das Spiel zuerst auf den Startbildschirm legen.
import { el, knopf, satz } from './dom'
import { diesesGeraet } from './geraet'
import { schritteFuer } from './schritte'
import { ANLEITUNG } from './texte'

export interface AnleitungOptionen {
  /** Name des Spiels, wie er unter dem App-Symbol steht */
  spiel: string
  /** Adresse des App-Symbols */
  bild: string
  /** Gemerkt wird unter `<praefix>-anleitung`. */
  praefix: string
  /** Geräusch beim Tippen */
  tipp?: () => void
  /** Die Anleitung ist weg, das Spiel ist wieder dran. */
  fertig?: () => void
}

interface Installationsfrage extends Event {
  prompt(): Promise<unknown>
  userChoice?: Promise<{ outcome: string }>
}
let frage: Installationsfrage | undefined
let installiert = false
let beiAenderung: (() => void) | undefined
/** Gilt für diese Sitzung, auch ohne Speicher. */
let gesehen = false

/** Früh aufrufen: Der Browser meldet sich nur einmal. */
export function hoereAufInstallation(): void {
  addEventListener('beforeinstallprompt', (e) => {
    if (!diesesGeraet().anleitung) return
    e.preventDefault()
    frage = e as Installationsfrage
    beiAenderung?.()
  })
  addEventListener('appinstalled', () => {
    installiert = true
    frage = undefined
    beiAenderung?.()
  })
}

/** Auf Handy und Tablet im Browser. Sonst braucht es weder die Anleitung noch einen Knopf dafür. */
export const anleitungMoeglich = (): boolean => !installiert && diesesGeraet().anleitung

/** Soll sie von selbst erscheinen? */
export function anleitungFaellig(praefix: string): boolean {
  if (gesehen || !anleitungMoeglich()) return false
  try {
    return localStorage.getItem(`${praefix}-anleitung`) === null
  } catch {
    return true
  }
}

function merke(praefix: string) {
  gesehen = true
  try {
    localStorage.setItem(`${praefix}-anleitung`, '1')
  } catch {
    // Ohne Speicher gilt es für diese Sitzung.
  }
}

/**
 * Legt die Anleitung über alles in `wurzel` und sperrt, was darunter liegt.
 * Zurück kommt, was sie schliesst: für Escape und die Zurück-Taste des Spiels.
 */
export function zeigeAnleitung(wurzel: HTMLElement, o: AnleitungOptionen): () => void {
  const geraet = diesesGeraet()
  const apple = geraet.art === 'iphone' || geraet.art === 'ipad'
  const eingebaut = geraet.browser === 'eingebaut'

  const schritte = el(
    'div',
    { class: 'gb-weg' },
    eingebaut && el('p', { class: 'gb-vorab' }, ANLEITUNG.eingebaut),
    el(
      'ol',
      { class: 'gb-schritte' },
      ...schritteFuer(geraet).map(({ text, hilfe }) =>
        el(
          'li',
          {},
          el(
            'div',
            {},
            el('p', {}, ...satz(text)),
            !!hilfe && el('p', { class: 'gb-hilfe' }, ...satz(hilfe)),
          ),
        ),
      ),
    ),
    !eingebaut && el('p', { class: 'gb-danach' }, ANLEITUNG.danach(o.spiel)),
  )

  const installieren = knopf('gb-knopf gb-haupt', frageBrowser, o.tipp, ANLEITUNG.installieren)
  const direkt = el('div', { class: 'gb-weg gb-direkt' }, installieren)
  const geschafft = el(
    'div',
    { class: 'gb-weg gb-direkt gb-geschafft' },
    el('p', {}, ANLEITUNG.geschafft(o.spiel)),
  )
  /** Steht von Anfang an leer da: Vorleser melden nur, was sich in einem bekannten Bereich ändert. */
  const meldung = el('p', { class: 'gb-vorlesen', role: 'status' })
  const weiter = knopf('gb-knopf gb-still', schliesse, o.tipp, ANLEITUNG.ohne)

  const ebene = el(
    'div',
    {
      class: 'gb gb-anleitung',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'gb-anleitung-titel',
      tabindex: '-1',
    },
    el(
      'div',
      { class: 'gb-innen' },
      el(
        'header',
        { class: 'gb-kopf' },
        el('img', { class: 'gb-bild', src: o.bild, alt: '' }),
        el('h1', { id: 'gb-anleitung-titel' }, ANLEITUNG.titel(o.spiel)),
        el(
          'p',
          { class: 'gb-warum' },
          ANLEITUNG.warum,
          apple && ' ',
          apple && el('b', {}, ANLEITUNG.warumApple),
        ),
      ),
      // Alle Wege teilen sich denselben Platz: Taucht der Knopf erst später auf, springt nichts.
      el('div', { class: 'gb-wege' }, schritte, direkt, geschafft),
      el('footer', { class: 'gb-fuss' }, weiter),
    ),
    meldung,
  )

  function zeichne() {
    const dran = installiert ? geschafft : frage ? direkt : schritte
    for (const weg of [schritte, direkt, geschafft]) {
      weg.classList.toggle('gb-weg-zu', weg !== dran)
      weg.inert = weg !== dran
    }
    if (!installiert || weiter.textContent === ANLEITUNG.weiter) return
    weiter.textContent = ANLEITUNG.weiter
    merke(o.praefix)
    if (!ebene.isConnected) return
    weiter.focus({ preventScroll: true })
    // Nach dem Fokus, sonst schneidet dessen Ansage die Meldung ab.
    setTimeout(() => (meldung.textContent = ANLEITUNG.geschafft(o.spiel)), 300)
  }

  async function frageBrowser() {
    const f = frage
    if (!f) return
    installieren.disabled = true
    let ja = false
    try {
      await f.prompt()
      ja = (await f.userChoice)?.outcome === 'accepted'
    } catch {
      // Dann bleiben die Schritte von Hand.
    }
    // Jede Frage gilt nur einmal. Bei Ja meldet sich `appinstalled`, sobald das Symbol liegt.
    if (frage === f) frage = undefined
    if (ja && !installiert) {
      installieren.textContent = ANLEITUNG.laeuft
      return
    }
    installieren.disabled = false
    zeichne()
    if (ebene.isConnected && !installiert) ebene.focus({ preventScroll: true })
  }

  const vorher = document.activeElement as HTMLElement | null
  const darunter = ([...wurzel.children] as HTMLElement[]).filter((e) => !e.inert)
  function schliesse() {
    if (!ebene.isConnected) return
    merke(o.praefix)
    beiAenderung = undefined
    ebene.remove()
    for (const e of darunter) e.inert = false
    if (vorher?.isConnected) vorher.focus({ preventScroll: true })
    o.fertig?.()
  }

  for (const e of darunter) e.inert = true
  // Tipps erreichen das Spiel darunter nicht.
  for (const art of ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'keydown'])
    ebene.addEventListener(art, (e) => e.stopPropagation(), { passive: true })
  beiAenderung = zeichne
  zeichne()
  wurzel.append(ebene)
  ebene.focus({ preventScroll: true })
  return schliesse
}
