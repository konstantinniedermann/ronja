// Einstieg ins Spiel. Wird von den Menüs dynamisch geladen: `const { startGame } = await import('./game/main')`.
import Phaser from 'phaser'
import type { LevelDef, LevelId } from '../shared/types'
import { TapInput, bindeEingabe } from './eingabe'
import type { Notch } from './masse'
import { ladeLevel as ladeLevelStandard, type LadeLevel } from './levelquelle'
import { Messung } from './messung'
import { familie } from './schrift'
import { SpielSzene, type Auftrag, type Umgebung } from './spiel'
import type { GameCallbacks, GameHandle, StartOptionen } from './vertrag'

export type { GameCallbacks, GameHandle, StartGame } from './vertrag'

export interface Optionen extends StartOptionen {
  ladeLevel?: LadeLevel
}
type Grund = Parameters<GameCallbacks['onPause']>[0] | null

const hochkant = () => window.innerHeight > window.innerWidth

export function startGame(parent: HTMLElement, cb: GameCallbacks, optionen: Optionen = {}): GameHandle {
  const ladeLevel = optionen.ladeLevel ?? ladeLevelStandard
  const imTest = new URLSearchParams(location.search).has('test')
  const ab = new AbortController()

  const feld = document.createElement('div')
  feld.style.cssText =
    'position:absolute;inset:0;overflow:hidden;background:#2b2233;touch-action:none;user-select:none;' +
    '-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent'
  // Misst die Aussparung am Bildschirmrand.
  const notchMesser = document.createElement('div')
  notchMesser.style.cssText =
    'position:absolute;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) ' +
    'env(safe-area-inset-right) 0 env(safe-area-inset-left)'
  feld.append(notchMesser)
  parent.append(feld)

  const tap = new TapInput()
  const messung = new Messung(!imTest)
  const wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)')

  const umgebung: Umgebung = {
    cb,
    tap,
    feld,
    schriftart: familie(parent),
    messung,
    tempo: 1,
    notch(): Notch {
      const s = getComputedStyle(notchMesser)
      return {
        oben: parseFloat(s.paddingTop) || 0,
        rechts: parseFloat(s.paddingRight) || 0,
        links: parseFloat(s.paddingLeft) || 0,
      }
    },
    ruhig: () => wenigBewegung.matches,
    onLaden: (anteil) => optionen.onLaden?.(anteil),
    bereit() {
      const w = wunsch
      wunsch = null
      // Wer das Handy inzwischen wieder gedreht hat, will spielen.
      if (w && !(w.grund === 'hochformat' && !hochkant())) pausiere(w.grund)
      else if (document.hidden) pausiere('app')
      else if (hochkant()) pausiere('hochformat')
    },
  }
  const szene = new SpielSzene(umgebung)

  const spiel = new Phaser.Game({
    type: Phaser.AUTO,
    parent: feld,
    width: 960,
    height: 540,
    backgroundColor: '#2b2233',
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.NONE },
    render: { antialiasGL: false, powerPreference: 'high-performance' },
    fps: { smoothStep: false },
  })

  let bereit = false
  let zerstoert = false
  let wartend: Auftrag | null = null
  let verlangt = false
  /** Pause, die vor dem Levelstart gewünscht wurde. Er löst sie ein, sobald das Level steht. */
  let wunsch: { grund: Grund } | null = null
  spiel.events.once(Phaser.Core.Events.READY, () => {
    bereit = true
    spiel.scene.add('spiel', szene, false)
    if (wartend) los(wartend)
  })
  // Pause und Resultat zeigen ein stehendes Bild: Dann ruht auch das Handy.
  spiel.events.on(Phaser.Core.Events.POST_RENDER, () => {
    if (szene.schlaeft && !zerstoert) spiel.loop.sleep()
  })
  const wecke = () => {
    if (!bereit || zerstoert) return
    szene.wecke()
    spiel.loop.wake()
  }

  function starte(auftrag: Auftrag): void {
    if (zerstoert) return
    verlangt = true
    if (bereit) los(auftrag)
    else wartend = auftrag
  }

  function los(auftrag: Auftrag): void {
    wartend = null
    tap.cancelAll()
    szene.erwarte()
    spiel.scene.start('spiel', auftrag)
    wecke()
  }

  function pausiere(grund: Grund): void {
    if (szene.laedt) {
      if (!wunsch || wunsch.grund === 'hochformat') wunsch = { grund }
      return
    }
    if (!szene.haltbar) return
    szene.halteAn()
    if (grund) cb.onPause(grund)
  }

  const loese = bindeEingabe(feld, tap, {
    aktiv: () => szene.spielt,
    aufPause: (x, y) => szene.aufPause(x, y),
    pause: () => pausiere('knopf'),
  })

  const opt = { signal: ab.signal }
  document.addEventListener('visibilitychange', () => document.hidden && pausiere('app'), opt)
  window.addEventListener('blur', () => pausiere('app'), opt)
  window.addEventListener('pagehide', () => pausiere('app'), opt)
  // Wer zurückkommt, bevor er ein Level gewählt hat, will nicht mit einer Pause beginnen.
  const zurueck = () => {
    if (!verlangt) wunsch = null
  }
  window.addEventListener('focus', zurueck, opt)
  document.addEventListener('visibilitychange', () => !document.hidden && zurueck(), opt)
  const groesse = () => {
    if (hochkant()) pausiere('hochformat')
    szene.groesseGeaendert()
    wecke()
  }
  window.addEventListener('resize', groesse, opt)
  // Das Handy darf dem Spiel die Grafik wegnehmen. Bis sie zurück ist, sieht man nichts, also Pause.
  spiel.events.once(Phaser.Core.Events.READY, () => {
    spiel.canvas.addEventListener('webglcontextlost', () => pausiere('app'), opt)
    spiel.canvas.addEventListener('webglcontextrestored', wecke, opt)
  })
  const beobachter = new ResizeObserver(groesse)
  beobachter.observe(feld)

  if (imTest)
    window.__ronja = {
      spieleBand(level: LevelId | LevelDef, band: boolean[]) {
        starte({
          lade: async () => (typeof level === 'object' ? level : ladeLevel(level)),
          band,
          gefunden: [],
        })
      },
      tempo(faktor) {
        umgebung.tempo = Math.max(0.05, faktor)
      },
      zustand: () => szene.zustand(),
      bildzeiten: () => messung.liste(),
    }

  return {
    play: (id, { gefunden = [] } = {}) => starte({ lade: () => ladeLevel(id), band: null, gefunden }),
    // Die Menüs pausieren vorsorglich. Vor dem ersten Level gilt das nicht, sonst begänne es stumm im Stillstand.
    pause: () => verlangt && pausiere(null),
    resume() {
      wunsch = null
      if (zerstoert || !szene.pausiert) return
      if (hochkant()) return cb.onPause('hochformat')
      szene.setzeFort()
      wecke()
    },
    continueRun() {
      if (zerstoert) return
      szene.nochmal()
      wecke()
      if (hochkant()) pausiere('hochformat')
    },
    destroy() {
      if (zerstoert) return
      zerstoert = true
      loese()
      ab.abort()
      beobachter.disconnect()
      if (imTest) delete window.__ronja
      spiel.loop.wake()
      spiel.destroy(true)
      feld.remove()
    },
  }
}
