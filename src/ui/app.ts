// Ablauf der Menüs: welcher Bildschirm wann kommt, wer spielt, was gespeichert wird.
import { audio } from '../audio/audio'
import type { GameHandle, StartGame } from '../game/vertrag'
import type { LevelDef, LevelId, RunResult } from '../shared/types'
import { LEVEL_VORGABEN } from '../sim/constants'
import { benenne, eintragen, pruefeNick } from './bestenliste'
import { ladeSymbole } from './bilder'
import { h, knopf, spaeter, zahl } from './dom'
import { hoereAufInstallation } from './homescreen'
import { bestenliste } from './screens/bestenliste'
import { ANFANG, SCHLUSS, geschichte } from './screens/geschichte'
import { levelauswahl } from './screens/levelauswahl'
import { resultat, type ResultatDaten } from './screens/resultat'
import { spielerwahl, spitzname } from './screens/spieler'
import { ladefehler, laden, nochmal, pause } from './screens/spielende'
import { titel } from './screens/titel'
import { storage, type Profil } from './storage'
import './style.css'
import { symbol } from './symbole'
import { teilen } from './teilen'
import { MENUE } from './texte'

export type Levels = Record<LevelId, LevelDef>
export interface Anschluesse {
  ladeSpiel(): Promise<StartGame>
  ladeLevels(): Promise<Levels>
}

// VERDRAHTUNG (Task 9): `import.meta.glob` baut auch, solange die Dateien fehlen, und findet sie von
// selbst, sobald es sie gibt. Phaser bleibt so ausserhalb des Titelbild-Pakets.
const SPIEL = import.meta.glob<{ startGame: StartGame }>('../game/main.ts')
const LEVELS = import.meta.glob<{ LEVELS: Levels }>('../levels/index.ts')
async function modul<T>(fund: Record<string, () => Promise<T>>): Promise<T> {
  const lade = Object.values(fund)[0]
  if (!lade) throw new Error('Modul fehlt')
  return lade()
}
const STANDARD: Anschluesse = {
  ladeSpiel: async () => (await modul(SPIEL)).startGame,
  ladeLevels: async () => (await modul(LEVELS)).LEVELS,
}

const UEBERGANG_MS = 450
const LADEN_MIN_MS = 700
/** Der letzte Sprungtipp darf nicht auf einem Knopf landen, der gerade erst erscheint. */
const TIPPSPERRE_MS = 600
const LETZTES_LEVEL: LevelId = 5

export function startApp(root: HTMLElement, ersatz: Partial<Anschluesse> = {}): void {
  const anschluesse = { ...STANDARD, ...ersatz }

  const spielfeld = h('div', { class: 'spielfeld' })
  const spielknoepfe = h('div', { class: 'spielknoepfe' })
  const schirme = h('div', { class: 'schirme' })
  const dialoge = h('div', { class: 'dialoge' })
  const meldung = h('div', { class: 'meldung', role: 'status' })
  const drehen = h('div', { class: 'drehen', role: 'alert' }, symbol('handy'), h('p', {}, MENUE.drehen))
  root.replaceChildren(spielfeld, spielknoepfe, schirme, dialoge, meldung, drehen)

  let spiel: GameHandle | undefined
  let levels: Levels | undefined
  /** Nur in diesem Zustand gelten Meldungen aus dem Spiel. */
  let imLauf = false
  let aktuell: LevelId = 0
  let ladevorgang = 0
  let nachNameGefragt = false

  // --- Bildschirme und Zurück-Taste ---------------------------------------------------------------
  let schirm: HTMLElement | undefined
  let schirmZurueck: (() => void) | undefined
  let dialogZurueck: (() => void) | undefined

  function entferne(el: HTMLElement) {
    el.inert = true
    el.setAttribute('aria-hidden', 'true')
    el.classList.add('geht')
    setTimeout(() => el.remove(), UEBERGANG_MS)
  }

  function zeige(el: HTMLElement, zurueck?: () => void) {
    schliesseDialog()
    imLauf = false
    spielknoepfe.replaceChildren()
    const alt = schirm
    schirm = el
    schirmZurueck = zurueck
    el.tabIndex = -1
    if (alt) entferne(alt)
    if (alt || spiel) el.classList.add('kommt')
    schirme.append(el)
    el.focus({ preventScroll: true })
    sichereZurueck()
  }

  function zeigeDialog(el: HTMLElement, zurueck: () => void) {
    schliesseDialog()
    dialogZurueck = zurueck
    schirme.inert = true
    spielknoepfe.inert = true
    el.tabIndex = -1
    dialoge.replaceChildren(el)
    el.focus({ preventScroll: true })
    sichereZurueck()
  }

  function schliesseDialog() {
    dialogZurueck = undefined
    schirme.inert = false
    spielknoepfe.inert = false
    dialoge.replaceChildren()
  }

  function sperreTipps(el: HTMLElement) {
    el.classList.add('gesperrt')
    spaeter(el, TIPPSPERRE_MS, () => el.classList.remove('gesperrt'))
  }

  const kannZurueck = () => dialogZurueck ?? schirmZurueck
  /** Ein Eintrag im Verlauf fängt die Zurück-Taste ab; auf dem Titelbild führt sie hinaus. */
  function sichereZurueck() {
    if (kannZurueck() && history.state?.ronja !== true) history.pushState({ ronja: true }, '')
  }
  addEventListener('popstate', () => {
    const zurueck = kannZurueck()
    if (!zurueck) return history.state?.ronja === true ? undefined : history.back()
    zurueck()
    sichereZurueck()
  })

  function melde(text: string) {
    const el = h('p', {}, text)
    meldung.replaceChildren(el)
    spaeter(el, 3200, () => el.remove())
  }

  // --- Ton ----------------------------------------------------------------------------------------
  audio.setEnabled(storage.get().sound)
  const zeichneTon = (k: HTMLElement) => {
    const an = storage.get().sound
    k.setAttribute('aria-label', an ? MENUE.tonAn : MENUE.tonAus)
    k.setAttribute('aria-pressed', String(an))
    k.replaceChildren(symbol(an ? 'ton_an' : 'ton_aus'))
  }
  function tonKnopf(): HTMLElement {
    const k = knopf(
      MENUE.ton,
      () => {
        const sound = !storage.get().sound
        storage.update({ sound })
        audio.setEnabled(sound)
        zeichneTon(k)
      },
      { symbol: 'ton_an', rund: true },
    )
    zeichneTon(k)
    return k
  }

  // --- Spielstand ---------------------------------------------------------------------------------
  const aktiv = (): Profil => {
    const s = storage.get()
    return s.profile[s.aktiv]!
  }
  function aendere(profil: Profil) {
    const s = storage.get()
    storage.update({ profile: s.profile.map((p, i) => (i === s.aktiv ? profil : p)) })
  }

  // --- Menüs --------------------------------------------------------------------------------------
  function zeigeTitel() {
    audio.music('haus')
    const { storySeen } = storage.get()
    zeige(
      titel({
        ton: tonKnopf(),
        spielen: () => (storySeen ? zeigeLevels() : ersterStart()),
        bestenliste: () => zeigeBestenliste(zeigeTitel),
        geschichte: storySeen ? () => zeige(geschichte(ANFANG, zeigeTitel), zeigeTitel) : undefined,
      }),
    )
  }

  function ersterStart() {
    zeige(
      geschichte(ANFANG, () => {
        storage.update({ storySeen: true })
        void starte(aktiv().unlocked === 0 ? 0 : 1)
      }),
      zeigeTitel,
    )
  }

  function zeigeLevels() {
    verlasseSpiel()
    zeige(
      levelauswahl({
        profil: aktiv(),
        ton: tonKnopf(),
        zurueck: zeigeTitel,
        bestenliste: () => zeigeBestenliste(zeigeLevels),
        spieler: zeigeSpieler,
        waehle: (id) => void starte(id),
        gesperrt: melde,
      }),
      zeigeTitel,
    )
  }

  function zeigeSpieler() {
    const stand = storage.get()
    if (stand.profile.length === 1 && !stand.profile[0]!.nick) return frageName(zeigeLevels, schliesseDialog)
    zeigeDialog(
      spielerwahl({
        stand,
        waehle: (nr) => {
          storage.update({ aktiv: nr })
          zeigeLevels()
        },
        neu: () => frageName(zeigeLevels, zeigeSpieler),
        schliessen: schliesseDialog,
      }),
      schliesseDialog,
    )
  }

  function frageName(fertig: () => void, spaeterTun: () => void) {
    const el = spitzname({
      pruefe: (nick) => {
        const urteil = pruefeNick(nick, storage.get())
        return urteil === 'ok' ? null : MENUE.nameFehler[urteil]
      },
      fertig: (nick) => {
        storage.update(benenne(storage.get(), nick))
        schliesseDialog()
        fertig()
      },
      spaeter: () => {
        schliesseDialog()
        spaeterTun()
      },
    })
    zeigeDialog(el, () => {
      schliesseDialog()
      spaeterTun()
    })
    el.querySelector('input')?.focus({ preventScroll: true })
  }

  function zeigeBestenliste(zurueck: () => void, ansicht: LevelId | 'gesamt' = 'gesamt') {
    const p = aktiv()
    zeige(
      bestenliste({
        stand: storage.get(),
        ansicht,
        zurueck,
        spielen: () => (storage.get().storySeen ? zeigeLevels() : ersterStart()),
        benennen:
          !p.nick && Object.keys(p.best).length > 0
            ? () => frageName(() => zeigeBestenliste(zurueck, ansicht), schliesseDialog)
            : undefined,
      }),
      zurueck,
    )
  }

  // --- Spiel --------------------------------------------------------------------------------------
  async function starte(id: LevelId) {
    const nr = ++ladevorgang
    aktuell = id
    zeige(laden(id), zeigeLevels)
    try {
      const [startGame, geladen] = await Promise.all([
        anschluesse.ladeSpiel(),
        anschluesse.ladeLevels(),
        new Promise((r) => setTimeout(r, spiel ? UEBERGANG_MS : LADEN_MIN_MS)),
      ])
      if (nr !== ladevorgang) return
      levels = geladen
      spiel ??= startGame(spielfeld, {
        onPause: () => imLauf && zeigePause(),
        onFinish: beendet,
        onEmpty: () => imLauf && zeigeNochmal(),
        onEvent: (e) => audio.play(e.type),
      })
    } catch (e) {
      console.error(e)
      if (nr !== ladevorgang) return
      // Neu laden, weil Browser einen gescheiterten Import nicht wiederholen.
      return zeigeDialog(ladefehler({ nochmal: () => location.reload(), levels: zeigeLevels }), zeigeLevels)
    }
    spieleLos(id)
  }

  function spieleLos(id: LevelId) {
    if (schirm) entferne(schirm)
    schirm = undefined
    schirmZurueck = () => {
      spiel?.pause()
      zeigePause()
    }
    schliesseDialog()
    ;(document.activeElement as HTMLElement | null)?.blur()
    root.classList.add('spielt')
    spielknoepfe.replaceChildren()
    if (id === 0)
      spielknoepfe.append(
        knopf(MENUE.ueberspringen, ueberspringeTutorial, { symbol: 'weiter', klasse: 'klein' }),
      )
    aktuell = id
    imLauf = true
    audio.music(LEVEL_VORGABEN[id]!.world)
    spiel?.play(id)
    sichereZurueck()
  }

  function verlasseSpiel() {
    ladevorgang++
    spiel?.pause()
    root.classList.remove('spielt')
    audio.music('haus')
  }

  function ueberspringeTutorial() {
    const p = aktiv()
    if (p.unlocked === 0) aendere({ ...p, unlocked: 1 })
    zeigeLevels()
  }

  function zeigePause() {
    if (dialogZurueck) return
    audio.music(null)
    zeigeDialog(
      pause({
        ton: tonKnopf(),
        weiter: () => {
          schliesseDialog()
          audio.music(LEVEL_VORGABEN[aktuell]!.world)
          spiel?.resume()
        },
        neustart: () => spieleLos(aktuell),
        levels: zeigeLevels,
        ueberspringen: aktuell === 0 ? ueberspringeTutorial : undefined,
      }),
      zeigeLevels,
    )
  }

  function zeigeNochmal() {
    const el = nochmal({
      weiter: () => {
        schliesseDialog()
        spiel?.continueRun()
      },
      levels: zeigeLevels,
    })
    zeigeDialog(el, zeigeLevels)
    sperreTipps(el)
  }

  function beendet(lauf: RunResult) {
    if (!imLauf || !levels) return
    imLauf = false
    spiel?.pause()
    root.classList.remove('spielt')
    const level = levels[lauf.level]
    const { profil, score, neuerBestwert } = eintragen(aktiv(), lauf, level, Date.now())
    aendere(profil)
    const daten = { lauf, level, score, neuerBestwert, bestwert: profil.best[lauf.level]?.score }
    if (lauf.level < LETZTES_LEVEL) return zeigeResultat(daten)
    const schluss = geschichte(SCHLUSS, () => zeigeResultat(daten))
    zeige(schluss, () => zeigeResultat(daten))
    sperreTipps(schluss)
  }

  function zeigeResultat(daten: ResultatDaten, ruhig = false) {
    const { lauf, level, score } = daten
    /** Die Namensfrage kommt einmal pro Sitzung, vor dem nächsten Schritt. */
    const mitName = (dann: () => void) => () => {
      if (nachNameGefragt || lauf.level === 0 || aktiv().nick) return dann()
      nachNameGefragt = true
      frageName(dann, dann)
    }
    const el = resultat({
      daten,
      ruhig,
      weiter: mitName(() => {
        if (lauf.level === 0 || lauf.level === LETZTES_LEVEL) zeigeLevels()
        else void starte((lauf.level + 1) as LevelId)
      }),
      nochmal: mitName(() => void starte(lauf.level)),
      bestenliste: mitName(() => zeigeBestenliste(() => zeigeResultat(daten, true), lauf.level)),
      levels: mitName(zeigeLevels),
      teilen: () => {
        const sterne = [true, lauf.noHit && !lauf.helped, lauf.pillows >= 3].filter(Boolean).length
        const text = MENUE.teilenText(MENUE.orte[level.world].im, zahl(score), sterne)
        void teilen(text, location.origin + location.pathname).then((wie) => {
          if (wie === 'kopiert') melde(MENUE.kopiert)
          if (wie === 'fehler') melde(MENUE.teilenFehler)
        })
      },
    })
    zeige(el, zeigeLevels)
    if (!ruhig) sperreTipps(el)
  }

  // --- Eingabe auf der ganzen Seite ---------------------------------------------------------------
  // iOS gibt den Ton nur aus einer Berührung heraus frei, je nach Fassung beim Drücken oder Loslassen.
  for (const art of ['pointerdown', 'pointerup', 'click', 'keydown'])
    document.addEventListener(art, () => audio.unlock(), { capture: true, passive: true })
  // Zwei-Finger-Zoom und Kontextmenü stören beim Spielen.
  document.addEventListener('gesturestart', (e) => e.preventDefault())
  root.addEventListener('contextmenu', (e) => e.preventDefault())
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !e.repeat) kannZurueck()?.()
    },
    { capture: true },
  )
  // Tipps auf Menüs erreichen das Spiel darunter nicht.
  for (const ebene of [spielknoepfe, schirme, dialoge, drehen])
    for (const art of ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'keydown'])
      ebene.addEventListener(art, (e) => e.stopPropagation(), { passive: true })

  hoereAufInstallation()
  void ladeSymbole()
  zeigeTitel()
}
