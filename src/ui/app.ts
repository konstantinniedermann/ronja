// Ablauf der Menüs: welcher Bildschirm wann kommt, wer spielt, was gespeichert wird.
import { audio } from '../audio/audio'
import {
  anleitungFaellig,
  anleitungMoeglich,
  hoereAufInstallation,
  zeigeAnleitung,
} from '../gemeinsam/anleitung'
import { spielende } from '../gemeinsam/spielende'
import type { GameHandle, StartGame } from '../game/vertrag'
import { stars } from '../shared/score'
import { LETZTES_LEVEL, type LevelDef, type LevelId, type RunResult } from '../shared/types'
import { LEVEL_VORGABEN } from '../sim/constants'
import { benenne, bilanz, eintragen, pruefeNick } from './bestenliste'
import { ladeKapitelBild, ladeSchluss, ladeVor, wenigBewegung } from './bilder'
import { h, knopf, spaeter, zahl } from './dom'
import { bestenliste } from './screens/bestenliste'
import { ANFANG, SCHLUSS, geschichte, kapitel } from './screens/geschichte'
import { levelauswahl } from './screens/levelauswahl'
import { resultat, type ResultatDaten } from './screens/resultat'
import { spielerwahl, spitzname } from './screens/spieler'
import { ladefehler, laden, nochmal, pause } from './screens/spielende'
import { titel } from './screens/titel'
import { storage, type Profil } from './storage'
import './style.css'
import { symbol } from './symbole'
import { teilen } from './teilen'
import { MENUE, NACHBAR } from './texte'

export type Levels = Record<LevelId, LevelDef>
export interface Anschluesse {
  ladeSpiel(): Promise<StartGame>
  ladeLevels(): Promise<Levels>
  /** Das Spiel gleich beim Start aufbauen statt erst beim ersten Level. */
  sofort?: boolean
}

// Erst beim Spielen geladen: So bleibt Phaser ausserhalb des Pakets für das Titelbild.
const STANDARD: Anschluesse = {
  ladeSpiel: async () => (await import('../game/main')).startGame,
  ladeLevels: async () => (await import('../levels/index')).LEVELS,
}

const UEBERGANG_MS = 450
const LADEN_MIN_MS = 700
/** «Überspringen» im Tutorial: erst wenn die Blende offen ist, dann nur kurz. Später geht es über die Pause. */
const UEBERSPRINGEN_AB_MS = 500
const UEBERSPRINGEN_BIS_MS = 5500
/** Ein Doppeltipp darf nicht auf dem Knopf landen, der gerade erst darunter erscheint. */
const TIPPSPERRE_MS = 400
/** Nach dem Spiel etwas länger: Da wird noch gesprungen. */
const TIPPSPERRE_NACH_LAUF_MS = 600
/** So lange darf das Laden stillstehen, bis es als gescheitert gilt. */
const STILLSTAND_MS = 20_000

export function startApp(root: HTMLElement, ersatz: Partial<Anschluesse> = {}): void {
  const anschluesse = { ...STANDARD, ...ersatz }

  const spielfeld = h('div', { class: 'spielfeld' })
  const spielknoepfe = h('div', { class: 'spielknoepfe' })
  const schirme = h('div', { class: 'schirme' })
  const dialoge = h('div', { class: 'dialoge' })
  const meldung = h('div', { class: 'meldung', role: 'status' })
  const drehen = h(
    'div',
    { class: 'drehen', role: 'alert' },
    symbol('handy'),
    h('p', {}, MENUE.drehen),
    h('p', { class: 'drehen-hilfe' }, MENUE.drehenHilfe),
  )
  root.replaceChildren(spielfeld, spielknoepfe, schirme, dialoge, meldung, drehen)

  let spiel: GameHandle | undefined
  let levels: Levels | undefined
  let module: Promise<[StartGame, Levels]> | undefined
  /** Das Spiel hat das verlangte Level fertig geladen. */
  let bereit = true
  /** Gesetzt, solange ein Level hinter dem Ladeschirm lädt. */
  let ladend: { fortschritt(anteil: number): void; gescheitert(e: Error): void } | undefined
  /** Nur in diesem Zustand gelten Meldungen aus dem Spiel. */
  let imLauf = false
  /** Resultat dieses Laufs, sobald es gespeichert ist */
  let gespeichert: ResultatDaten | undefined
  let aktuell: LevelId = 0
  let ladevorgang = 0
  let nachNameGefragt = false

  // --- Bildschirme und Zurück-Taste ---------------------------------------------------------------
  let schirm: HTMLElement | undefined
  let schirmZurueck: (() => void) | undefined
  let dialogZurueck: (() => void) | undefined
  let dialogEscape: (() => void) | undefined
  /** Schliesst die Anleitung für den Startbildschirm; sie liegt über allem. */
  let anleitungZu: (() => void) | undefined
  /** Was vor dem Dialog den Fokus hatte. */
  let ausloeser: HTMLElement | null = null

  function entferne(el: HTMLElement) {
    el.inert = true
    el.setAttribute('aria-hidden', 'true')
    el.classList.add('geht')
    if (wenigBewegung()) return el.remove()
    setTimeout(() => el.remove(), UEBERGANG_MS)
  }

  function zeige(el: HTMLElement, zurueck?: () => void, sperre = TIPPSPERRE_MS) {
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
    sperreTipps(el, sperre)
    el.focus({ preventScroll: true })
    sichereZurueck()
  }

  function zeigeDialog(
    el: HTMLElement,
    zurueck: () => void,
    { escape = zurueck, sperre = TIPPSPERRE_MS } = {},
  ) {
    schliesseDialog()
    ausloeser = document.activeElement as HTMLElement | null
    dialogZurueck = zurueck
    dialogEscape = escape
    schirme.inert = true
    spielknoepfe.inert = true
    el.tabIndex = -1
    dialoge.replaceChildren(el)
    sperreTipps(el, sperre)
    el.focus({ preventScroll: true })
    sichereZurueck()
  }

  function schliesseDialog() {
    if (!dialogZurueck) return
    dialogZurueck = dialogEscape = undefined
    schirme.inert = false
    spielknoepfe.inert = false
    dialoge.replaceChildren()
    ausloeser?.focus({ preventScroll: true })
    ausloeser = null
    if (schirm) sperreTipps(schirm, TIPPSPERRE_MS)
  }

  function sperreTipps(el: HTMLElement, ms: number) {
    el.classList.add('gesperrt')
    spaeter(el, ms, () => el.classList.remove('gesperrt'))
  }

  const kannZurueck = () => anleitungZu ?? dialogZurueck ?? schirmZurueck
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
  const TON = {
    musik: { schalte: audio.setMusik, an: 'musik_an', aus: 'musik_aus' },
    geraeusche: { schalte: audio.setGeraeusche, an: 'ton_an', aus: 'ton_aus' },
  } as const
  function tonKnopf(art: keyof typeof TON): HTMLElement {
    const { schalte, an, aus } = TON[art]
    const k = knopf(
      '',
      () => {
        storage.update({ [art]: !storage.get()[art] })
        zeichne()
      },
      { rund: true },
    )
    const zeichne = () => {
      const ist = storage.get()[art]
      // Ein anderer Tab kann ihn umgestellt haben: Knopf und Ton stimmen immer überein.
      schalte(ist)
      k.setAttribute('aria-label', MENUE[art][ist ? 'an' : 'aus'])
      k.replaceChildren(symbol(ist ? an : aus))
    }
    zeichne()
    return k
  }
  const tonKnoepfe = () => h('div', { class: 'reihe' }, tonKnopf('musik'), tonKnopf('geraeusche'))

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
    void ladeVor()
    audio.music('haus')
    const { storySeen } = storage.get()
    zeige(
      titel({
        ton: tonKnoepfe(),
        spielen: () => (storySeen ? zeigeLevels() : ersterStart()),
        bestenliste: () => zeigeBestenliste(zeigeTitel),
        geschichte: storySeen ? zeigeRueckblick : undefined,
        installieren: anleitungMoeglich()
          ? () => {
              oeffneAnleitung()
              sichereZurueck()
            }
          : undefined,
      }),
    )
  }

  const tippton = () => audio.play('landung')
  function oeffneAnleitung() {
    anleitungZu = zeigeAnleitung(root, {
      spiel: MENUE.titel,
      bild: 'icons/icon-192.png',
      praefix: 'ronja',
      tipp: tippton,
      fertig: () => {
        anleitungZu = undefined
        if (schirm) sperreTipps(schirm, TIPPSPERRE_MS)
      },
    })
  }

  /** Alles, was dieses Profil von der Geschichte schon kennt. */
  function zeigeRueckblick() {
    const p = aktiv()
    const seiten = [
      ...ANFANG,
      ...p.kapitel.flatMap((id) => kapitel(id) ?? []),
      ...(p.stars[5] ? [SCHLUSS] : []),
    ]
    zeige(geschichte(seiten, zeigeTitel), zeigeTitel)
  }

  function ersterStart() {
    zeige(
      geschichte(ANFANG, () => {
        storage.update({ storySeen: true })
        beginne(aktiv().unlocked === 0 ? 0 : 1)
      }),
      zeigeTitel,
    )
  }

  function zeigeLevels() {
    void ladeVor()
    verlasseSpiel()
    zeige(
      levelauswahl({
        profil: aktiv(),
        ton: tonKnoepfe(),
        zurueck: zeigeTitel,
        bestenliste: () => zeigeBestenliste(zeigeLevels),
        spieler: zeigeSpieler,
        waehle: beginne,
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
  /** Lädt Programm und Levels einmal; nach einem Fehlschlag beginnt der nächste Aufruf von vorn. */
  async function holeSpiel(gilt: () => boolean = () => true): Promise<void> {
    const dies = (module ??= Promise.all([anschluesse.ladeSpiel(), anschluesse.ladeLevels()]))
    try {
      const [startGame, geladen] = await dies
      levels = geladen
      if (!gilt()) return
      spiel ??= startGame(
        spielfeld,
        {
          onPause: () => {
            if (ladend) ladend.gescheitert(new Error('Level nicht geladen'))
            else if (imLauf) zeigePause()
          },
          onZiel: amZiel,
          onFinish: beendet,
          onEmpty: () => imLauf && zeigeNochmal(),
          onEvent: (e) => {
            if (!imLauf) return
            // Über der Blende soll nichts stehen.
            if (e.type === 'sturz') spielknoepfe.replaceChildren()
            audio.play(e.type)
          },
        },
        { onLaden: ladefortschritt },
      )
    } catch (e) {
      if (module === dies) module = undefined
      throw e
    }
  }

  function verwirfSpiel() {
    spiel?.destroy()
    spiel = undefined
    bereit = true
  }

  function ladefortschritt(anteil: number) {
    if (anteil >= 1) bereit = true
    ladend?.fortschritt(anteil)
  }

  function spiele(id: LevelId) {
    gespeichert = undefined
    bereit = false
    spiel?.play(id, { gefunden: aktiv().kissen[id] ?? [] })
  }

  /** Vor dem ersten Start eines Levels kommt je Profil sein Kapitelbild. */
  function beginne(id: LevelId) {
    const seite = aktiv().kapitel.includes(id) ? undefined : kapitel(id)
    if (!seite) return void starte(id)
    zeige(
      geschichte([seite], () => void starte(id), { ueberspringen: true, zurueck: zeigeLevels }),
      zeigeLevels,
    )
  }

  /** Erst wenn das Level beginnt: Nach Abbruch oder Ladefehler kommt das Bild beim nächsten Start nochmals. */
  function merkeKapitel(id: LevelId) {
    const p = aktiv()
    if (kapitel(id) && !p.kapitel.includes(id)) aendere({ ...p, kapitel: [...p.kapitel, id] })
  }

  async function starte(id: LevelId, wiederholt = false) {
    const nr = ++ladevorgang
    const gilt = () => nr === ladevorgang
    aktuell = id
    const schirmHier = laden(id, zeigeLevels)
    zeige(schirmHier.el, zeigeLevels)
    const mindestens = new Promise((r) => setTimeout(r, spiel ? UEBERGANG_MS : LADEN_MIN_MS))
    let stillstand: ReturnType<typeof setTimeout> | undefined
    let programmDa = false
    try {
      await new Promise<void>((fertig, gescheitert) => {
        const wache = () => {
          clearTimeout(stillstand)
          stillstand = setTimeout(() => gescheitert(new Error('Laden steht still')), STILLSTAND_MS)
        }
        wache()
        Promise.all([holeSpiel(gilt), mindestens]).then(() => {
          // Abgebrochen: Niemand wartet mehr.
          if (!gilt()) return fertig()
          programmDa = true
          wache()
          let hoechster = 0
          ladend = {
            fortschritt(anteil) {
              schirmHier.fortschritt(anteil)
              if (anteil > hoechster) wache()
              hoechster = Math.max(hoechster, anteil)
              if (anteil < 1) return
              // Sofort freigeben: Gleich danach kann das Spiel schon eine Pause melden.
              ladend = undefined
              spieleLos()
              fertig()
            },
            gescheitert,
          }
          spiele(id)
        }, gescheitert)
      })
    } catch (e) {
      if (!gilt()) return
      console.error(e)
      // Der gescheiterte Versuch gilt nie wieder, auch wenn sein Import doch noch ankommt.
      const fehlerNr = ++ladevorgang
      ladend = undefined
      if (programmDa) verwirfSpiel()
      // Ein hängender Import darf den nächsten Versuch nicht mitreissen.
      else module = undefined
      if (wiederholt && !programmDa && (await erreichbar())) {
        if (fehlerNr === ladevorgang) location.reload()
        return
      }
      if (fehlerNr !== ladevorgang) return
      zeigeDialog(ladefehler({ nochmal: () => void starte(id, true), levels: zeigeLevels }), zeigeLevels)
    } finally {
      clearTimeout(stillstand)
    }
  }

  /**
   * Manche Browser merken sich einen gescheiterten Import bis zum Neuladen der Seite. Neu geladen wird
   * aber nur, wenn der Server antwortet, sonst stünde man vor der Fehlerseite des Browsers.
   */
  const erreichbar = () =>
    fetch(location.href, { method: 'HEAD', cache: 'no-store' }).then(
      (a) => a.ok,
      () => false,
    )

  /** Gibt das Bild frei für das Level `aktuell`. */
  function spieleLos() {
    schliesseDialog()
    if (schirm) entferne(schirm)
    schirm = undefined
    schirmZurueck = () => {
      spiel?.pause()
      zeigePause()
    }
    ;(document.activeElement as HTMLElement | null)?.blur()
    root.classList.add('spielt')
    spielknoepfe.replaceChildren()
    if (aktuell === 0) bieteUeberspringenAn()
    imLauf = true
    merkeKapitel(aktuell)
    audio.music(LEVEL_VORGABEN[aktuell]!.world)
    sichereZurueck()
  }

  function bieteUeberspringenAn() {
    const k = knopf(MENUE.ueberspringen, ueberspringeTutorial, { symbol: 'weiter', klasse: 'klein' })
    k.inert = true
    spielknoepfe.append(k)
    spaeter(k, UEBERSPRINGEN_AB_MS, () => {
      k.classList.add('da')
      k.inert = false
    })
    spaeter(k, UEBERSPRINGEN_BIS_MS, blendeKnoepfeAus)
  }
  function blendeKnoepfeAus() {
    for (const k of spielknoepfe.children as Iterable<HTMLElement>) {
      k.classList.remove('da')
      k.inert = true
      spaeter(k, UEBERGANG_MS, () => k.remove())
    }
  }

  function verlasseSpiel() {
    ladevorgang++
    ladend = undefined
    // Mitten im Laden lässt sich das Spiel nicht anhalten; es liefe sonst hinter dem Menü los.
    if (bereit) spiel?.pause()
    else verwirfSpiel()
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
    const weiter = () => {
      schliesseDialog()
      audio.music(LEVEL_VORGABEN[aktuell]!.world)
      spiel?.resume()
    }
    zeigeDialog(
      pause({
        ton: tonKnoepfe(),
        weiter,
        neustart: () => {
          spieleLos()
          spiele(aktuell)
        },
        levels: zeigeLevels,
        ueberspringen: aktuell === 0 ? ueberspringeTutorial : undefined,
      }),
      zeigeLevels,
      { escape: weiter },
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
    zeigeDialog(el, zeigeLevels, { sperre: TIPPSPERRE_NACH_LAUF_MS })
  }

  /** Speichert den Lauf bei der Berührung des Ziels; gezeigt wird das Resultat erst nach der Feier. */
  function amZiel(lauf: RunResult): ResultatDaten | undefined {
    if (!imLauf || !levels) return undefined
    if (gespeichert) return gespeichert
    const level = levels[lauf.level]
    const { profil, score, neuerBestwert } = eintragen(aktiv(), lauf, level, Date.now())
    aendere(profil)
    if (lauf.level === LETZTES_LEVEL) ladeSchluss().catch(() => {})
    else ladeKapitelBild((lauf.level + 1) as LevelId).catch(() => {})
    return (gespeichert = {
      lauf,
      level,
      score,
      neuerBestwert,
      bestwert: profil.best[lauf.level]?.score,
      kissen: profil.kissen[lauf.level] ?? [],
    })
  }

  function beendet(lauf: RunResult) {
    const daten = amZiel(lauf)
    if (!daten) return
    imLauf = false
    spiel?.pause()
    root.classList.remove('spielt')
    if (lauf.level < LETZTES_LEVEL) return zeigeResultat(daten)
    const schluss = geschichte([SCHLUSS], () => zeigeResultat(daten))
    zeige(schluss, () => zeigeResultat(daten), TIPPSPERRE_NACH_LAUF_MS)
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
        if (lauf.level === LETZTES_LEVEL) zeigeSpielende()
        else if (lauf.level === 0) zeigeLevels()
        else beginne((lauf.level + 1) as LevelId)
      }),
      nochmal: mitName(() => void starte(lauf.level)),
      bestenliste: mitName(() => zeigeBestenliste(() => zeigeResultat(daten, true), lauf.level)),
      levels: mitName(zeigeLevels),
      teilen: () => {
        const sterne = Object.values(stars(lauf, daten.kissen)).filter(Boolean).length
        const text = MENUE.teilenText(MENUE.orte[level.world].im, zahl(score), sterne)
        void teilen(text, location.origin + location.pathname).then((wie) => {
          if (wie === 'kopiert') melde(MENUE.kopiert)
          if (wie === 'fehler') melde(MENUE.teilenFehler)
        })
      },
    })
    zeige(el, zeigeLevels, ruhig ? TIPPSPERRE_MS : TIPPSPERRE_NACH_LAUF_MS)
  }

  function zeigeSpielende() {
    const { sterne, punkte } = bilanz(aktiv())
    const el = spielende({
      dank: MENUE.dank,
      sterne,
      punkte: punkte ? zahl(punkte) : undefined,
      anderes: NACHBAR,
      zuLevels: zeigeLevels,
      zurBestenliste: () => zeigeBestenliste(zeigeSpielende),
      tipp: tippton,
    })
    el.classList.add('schirm')
    zeige(el, zeigeLevels)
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
      if (e.key !== 'Escape' || e.repeat) return
      const zurueck = anleitungZu ?? dialogEscape ?? kannZurueck()
      if (!zurueck) return
      // Das Spiel hört selbst auf Escape und würde sonst gleich wieder pausieren.
      e.stopPropagation()
      zurueck()
    },
    { capture: true },
  )
  // Tipps auf Menüs erreichen das Spiel darunter nicht.
  for (const ebene of [spielknoepfe, schirme, dialoge, drehen])
    for (const art of ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'keydown'])
      ebene.addEventListener(art, (e) => e.stopPropagation(), { passive: true })

  hoereAufInstallation()
  zeigeTitel()
  if (anleitungFaellig('ronja')) {
    oeffneAnleitung()
    // Browser überspringen Einträge im Verlauf, die ohne Tipp entstanden sind. Vorher verlässt Zurück die Seite.
    root.addEventListener('click', sichereZurueck, { once: true })
  }
  // Scheitert es hier, meldet es der erste Levelstart.
  if (anschluesse.sofort) holeSpiel().catch(() => {})
}
