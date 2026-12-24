// Ton des Spiels, vollständig mit WebAudio erzeugt. Fehlt WebAudio, bleibt alles stumm.
import type { SimEvent, WorldId } from '../shared/types'
import { klang } from './klaenge'
import { ACHTEL, LIEDER, type Lied } from './lieder'
import { Stimmen, type Ton } from './stimmen'

/** So weit im Voraus wird Musik geplant (s), und so oft (ms). */
const VORAUS = 0.25
const TAKTGEBER = 25
const BLENDE = 0.4
const MUSIKPEGEL = 0.22
/** Knochen innert dieser Zeit (s) steigen in der Tonhöhe. */
const SERIE = 0.8
/** So lange (ms) gelten Geräusche noch, während der Kontext aufwacht. */
const WECKFRIST = 500

export interface Audio {
  /** Aus jeder Berührung heraus aufrufen (iOS), auch nach einem App-Wechsel. */
  unlock(): void
  play(e: SimEvent['type']): void
  music(w: WorldId | null): void
  /** Musik und Geräusche sind getrennt schaltbar. */
  setMusik(an: boolean): void
  setGeraeusche(an: boolean): void
}

interface Buehne {
  ctx: AudioContext
  stimmen: Stimmen
  ausgang: AudioNode
}

interface Laeuft {
  welt: WorldId
  regler: GainNode
  /** Beginn der Einblende */
  ab: number
  schritt: number
  zeit: number
}

const webAudio = (): AudioContext => {
  const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  const Klasse = g.AudioContext ?? g.webkitAudioContext
  if (!Klasse) throw new Error('kein WebAudio')
  return new Klasse()
}

/** Limiter am Ausgang, damit sich nichts übersteuert. */
function ausgang(ctx: AudioContext): AudioNode {
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -8
  limiter.knee.value = 4
  limiter.ratio.value = 16
  limiter.attack.value = 0.003
  limiter.release.value = 0.2
  const pegel = ctx.createGain()
  pegel.gain.value = 0.8
  limiter.connect(pegel).connect(ctx.destination)
  return limiter
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
/** Tonstufe der Dur-Tonleiter als Frequenz, auch über die Oktave hinaus. */
const stufe = (lied: Lied, n: number, oktave = 0) =>
  hz(lied.grundton + [0, 2, 4, 5, 7, 9, 11][((n % 7) + 7) % 7] + 12 * (Math.floor(n / 7) + oktave))

/** Alle Töne eines Achtels: Melodie, Bass, Begleitung, Schlagwerk (höchstens 5 zugleich). */
function achtel(lied: Lied, schritt: number, t: number): Ton[] {
  const laenge = 30 / lied.tempo
  const nr = schritt % ACHTEL
  const { akkord, melodie } = lied.takte[Math.floor(schritt / ACHTEL)]
  const toene: Ton[] = []

  const note = melodie[nr]
  if (note !== '.' && note !== '-') {
    let achtelzahl = 1
    while (melodie[nr + achtelzahl] === '-') achtelzahl++
    toene.push({
      t,
      dauer: achtelzahl * laenge * lied.bindung,
      welle: lied.welle,
      f: stufe(lied, Number(note)),
      // Rechteck und Sägezahn klingen lauter als Sinus und Dreieck.
      pegel: lied.welle === 'square' || lied.welle === 'sawtooth' ? 0.17 : lied.anschlag > 0.01 ? 0.23 : 0.32,
      anschlag: lied.anschlag,
      halten: lied.anschlag > 0.01,
      filter: { art: 'lowpass', f: lied.filter },
    })
  }

  // Bass: Grundton und Quinte im Wechsel
  if (nr % 2 === 0) {
    toene.push({
      t,
      dauer: laenge * 1.6,
      // Der Grundton liegt unter dem, was Handylautsprecher wiedergeben: Die Obertöne tragen ihn.
      welle: 'sawtooth',
      f: stufe(lied, akkord + (nr % 4 === 0 ? 0 : 4), -1),
      pegel: nr % 4 === 0 ? 0.18 : 0.13,
      filter: { art: 'lowpass', f: 900 },
    })
  }

  const begleite = (n: number, pegel: number) =>
    toene.push({ t, dauer: laenge * 0.8, welle: 'sine', f: stufe(lied, akkord + n), pegel, anschlag: 0.015 })
  if (lied.begleitung === 'arpeggio') begleite([0, 2, 4, 2][nr % 4], 0.13)
  else if (nr % 2 === 1) {
    begleite(2, 0.1)
    begleite(4, 0.1)
  }

  // leichtes Schlagwerk: Bumm, Tschick, dazwischen ein Hauch Besen
  if (nr % 4 === 0) toene.push({ t, dauer: 0.11, welle: 'sine', f: 200, gleit: [90], pegel: 0.4 })
  else if (nr % 4 === 2) toene.push({ t, dauer: 0.09, pegel: 0.14, filter: { art: 'bandpass', f: 2200 } })
  else if (nr % 2 === 1) toene.push({ t, dauer: 0.04, pegel: 0.07, filter: { art: 'highpass', f: 7000 } })
  return toene
}

export function erzeugeAudio(neuerKontext: () => AudioContext = webAudio): Audio {
  let buehne: Buehne | null = null
  let ohne = false
  let musikAn = true
  let geraeuscheAn = true
  let weckt = false
  /** Ein resume() ist unterwegs. Es darf für immer hängen. */
  let offen = false
  let weckfrist: ReturnType<typeof setTimeout> | undefined
  let wunsch: WorldId | null = null
  let laeuft: Laeuft | null = null
  let takt: ReturnType<typeof setInterval> | undefined
  let knochen = { t: -Infinity, stufe: 0 }

  function oeffnen(): Buehne | null {
    if (buehne && buehne.ctx.state !== 'closed') return buehne
    if (ohne) return null
    try {
      const ctx = neuerKontext()
      buehne = { ctx, stimmen: new Stimmen(ctx), ausgang: ausgang(ctx) }
      laeuft = null
      // Im Hintergrund schweigen; kommt das Fortsetzen nicht durch, holt es der nächste unlock().
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) void ctx.suspend().catch(() => {})
          else void ctx.resume().catch(() => {})
        })
      }
    } catch {
      ohne = true
      buehne = null
    }
    return buehne
  }

  function planen() {
    if (!buehne || !laeuft) return
    const { ctx, stimmen } = buehne
    const lied = LIEDER[laeuft.welt]
    const laenge = 30 / lied.tempo
    while (laeuft.zeit < ctx.currentTime + VORAUS) {
      // Verpasstes (gedrosselter Zeitgeber) überspringen statt gehäuft nachholen.
      if (laeuft.zeit >= ctx.currentTime - 0.02) {
        for (const ton of achtel(lied, laeuft.schritt, laeuft.zeit)) stimmen.spiele(ton, laeuft.regler, true)
      }
      laeuft.zeit += laenge
      laeuft.schritt = (laeuft.schritt + 1) % (lied.takte.length * ACHTEL)
    }
  }

  function ausblenden() {
    if (!buehne || !laeuft) return
    const { regler } = laeuft
    const t = buehne.ctx.currentTime
    regler.gain.cancelScheduledValues(t)
    // mitten in der Einblende vom erreichten Pegel aus, sonst knackt es
    regler.gain.setValueAtTime(MUSIKPEGEL * Math.min(1, (t - laeuft.ab) / BLENDE), t)
    regler.gain.linearRampToValueAtTime(0, t + BLENDE)
    buehne.stimmen.beendeMusik(t + BLENDE)
    setTimeout(() => regler.disconnect(), (BLENDE + 0.5) * 1000)
    laeuft = null
    clearInterval(takt)
  }

  /** Bringt die laufende Musik mit Wunsch und Schalter in Einklang. */
  function abgleichen() {
    const soll = musikAn ? wunsch : null
    if (!buehne || (laeuft?.welt ?? null) === soll) return
    ausblenden()
    if (!soll) return
    const { ctx } = buehne
    const t = ctx.currentTime
    const regler = ctx.createGain()
    regler.gain.value = 0
    regler.gain.setValueAtTime(0, t)
    regler.gain.linearRampToValueAtTime(MUSIKPEGEL, t + BLENDE)
    regler.connect(buehne.ausgang)
    laeuft = { welt: soll, regler, ab: t, schritt: 0, zeit: t + 0.05 }
    planen()
    takt = setInterval(planen, TAKTGEBER)
  }

  return {
    unlock() {
      const b = oeffnen()
      if (!b) return
      const { ctx } = b
      if (ctx.state !== 'running') {
        // Die Frist läuft einmal: Weitere Tipps verlängern sie nicht, solange resume() hängt.
        if (!offen) {
          offen = weckt = true
          weckfrist = setTimeout(() => (weckt = false), WECKFRIST)
        }
        // ältere iOS brauchen zusätzlich eine in der Berührung gestartete Quelle
        const stille = ctx.createBufferSource()
        stille.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
        stille.connect(ctx.destination)
        stille.start()
        const fertig = () => {
          offen = weckt = false
          clearTimeout(weckfrist)
        }
        ctx.resume().then(fertig, fertig)
      }
      abgleichen()
    },

    play(e) {
      if (!geraeuscheAn || !buehne) return
      const { ctx, stimmen, ausgang } = buehne
      // Schläft der Kontext, würde sich alles stauen und beim Aufwachen auf einmal erklingen.
      if (ctx.state !== 'running' && !weckt) return
      const t = ctx.currentTime
      if (e === 'knochen') {
        knochen = { t, stufe: t - knochen.t < SERIE ? Math.min(knochen.stufe + 1, 12) : 0 }
      }
      for (const ton of klang(e, t, knochen.stufe)) stimmen.spiele(ton, ausgang, false)
    },

    music(w) {
      wunsch = w
      abgleichen()
    },

    setMusik(an) {
      musikAn = an
      abgleichen()
    },

    setGeraeusche(an) {
      geraeuscheAn = an
      if (!an && buehne) buehne.stimmen.stoppeGeraeusche(buehne.ctx.currentTime)
    },
  }
}

export const audio: Audio = erzeugeAudio()
