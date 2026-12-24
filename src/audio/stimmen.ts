// Stimmenverwaltung und Tonerzeugung. Eine Stimme = eine Klangquelle; Musik und Geräusche teilen sich 8.

export const MAX_STIMMEN = 8
/** Ausblenden einer verdrängten Stimme in s, damit es nicht knackt. */
const ABBLENDEN = 0.01

export interface Ton {
  /** Startzeit auf der Uhr des Kontexts */
  t: number
  dauer: number
  /** Spitzenpegel */
  pegel: number
  /** Ohne Welle: Rauschen. */
  welle?: OscillatorType
  /** Hz */
  f?: number
  /** Gleitet bis zum Ende nach: Hz-Werte in gleichen Abständen. */
  gleit?: number[]
  anschlag?: number
  /** Hält den Pegel bis kurz vor Schluss, sonst klingt der Ton von Anfang an aus. */
  halten?: boolean
  filter?: { art: BiquadFilterType; f: number }
}

interface Stimme {
  musik: boolean
  start: number
  ende: number
  quelle: AudioScheduledSourceNode
  /** eigener Regler nur zum Verdrängen und Stoppen */
  aus: GainNode
}

export class Stimmen {
  /** in Reihenfolge des Anlegens, die älteste zuerst */
  private liste: Stimme[] = []
  private rauschen: AudioBuffer | null = null

  constructor(private ctx: BaseAudioContext) {}

  spiele(ton: Ton, ziel: AudioNode, musik: boolean): void {
    const { ctx } = this
    const { t, dauer, pegel } = ton
    const ende = t + dauer
    this.platzSchaffen(t, ende)

    let quelle: AudioScheduledSourceNode
    if (ton.welle) {
      const o = ctx.createOscillator()
      o.type = ton.welle
      const f = ton.f ?? 440
      o.frequency.setValueAtTime(f, t)
      ton.gleit?.forEach((ziel, i) =>
        o.frequency.exponentialRampToValueAtTime(ziel, t + (dauer * (i + 1)) / ton.gleit!.length),
      )
      quelle = o
    } else {
      const b = ctx.createBufferSource()
      b.buffer = this.rauschpuffer()
      b.loop = true
      quelle = b
    }

    const huelle = ctx.createGain()
    const anschlag = Math.min(ton.anschlag ?? 0.008, dauer / 3)
    const ausklang = Math.min(0.04, dauer / 3)
    huelle.gain.value = 0
    huelle.gain.setValueAtTime(0, t)
    huelle.gain.linearRampToValueAtTime(pegel, t + anschlag)
    if (ton.halten) huelle.gain.setValueAtTime(pegel, ende - ausklang)
    else huelle.gain.exponentialRampToValueAtTime(pegel * 0.15, ende - ausklang)
    huelle.gain.linearRampToValueAtTime(0, ende)

    const aus = ctx.createGain()
    const knoten: AudioNode[] = [quelle]
    if (ton.filter) {
      const filter = ctx.createBiquadFilter()
      filter.type = ton.filter.art
      filter.frequency.value = ton.filter.f
      knoten.push(filter)
    }
    knoten.push(huelle, aus)
    knoten.reduce((von, nach) => von.connect(nach)).connect(ziel)

    const stimme: Stimme = { musik, start: t, ende, quelle, aus }
    quelle.onended = () => {
      for (const k of knoten) k.disconnect()
      this.liste = this.liste.filter((s) => s !== stimme)
    }
    quelle.start(t)
    quelle.stop(ende + 0.005)
    this.liste.push(stimme)
  }

  /** Geräusche sofort beenden, die Musik läuft weiter. */
  stoppeGeraeusche(t: number): void {
    for (const s of this.liste) if (!s.musik && s.ende > t) this.kappe(s, t)
    this.liste = this.liste.filter((s) => s.musik)
  }

  /** Musik endet spätestens bei `t`; die Blende selbst macht der Regler des Lieds. */
  beendeMusik(t: number): void {
    for (const s of this.liste) {
      if (!s.musik || s.ende <= t) continue
      s.ende = Math.max(t, s.start)
      s.quelle.stop(t)
    }
    this.liste = this.liste.filter((s) => s.ende > s.start)
  }

  /** Sorgt dafür, dass zwischen `von` und `bis` höchstens 7 Stimmen klingen. */
  private platzSchaffen(von: number, bis: number): void {
    const jetzt = this.ctx.currentTime
    this.liste = this.liste.filter((s) => s.ende > jetzt && s.ende > s.start)
    for (;;) {
      const dabei = this.liste.filter((s) => s.start < bis && s.ende > von)
      const voll = [von, ...dabei.map((s) => s.start).filter((t) => t > von)]
        .map((t) => ({ t, aktive: dabei.filter((s) => s.start <= t && s.ende > t) }))
        .find((p) => p.aktive.length >= MAX_STIMMEN)
      if (!voll) return
      // Das älteste Geräusch weicht zuerst, erst danach Musik.
      const opfer = voll.aktive.find((s) => !s.musik) ?? voll.aktive[0]
      this.kappe(opfer, von)
    }
  }

  /** Die Stimme bleibt in der Liste: Liegt `t` in der Zukunft, klingt sie bis dahin und zählt mit. */
  private kappe(s: Stimme, t: number): void {
    // Noch nicht begonnen: gar nicht erst erklingen lassen.
    if (s.start >= t) {
      s.ende = s.start
      s.quelle.stop(t)
      return
    }
    s.ende = t
    s.aus.gain.setValueAtTime(1, t)
    s.aus.gain.linearRampToValueAtTime(0, t + ABBLENDEN)
    s.quelle.stop(t + ABBLENDEN + 0.002)
  }

  private rauschpuffer(): AudioBuffer {
    if (!this.rauschen) {
      const rate = this.ctx.sampleRate
      this.rauschen = this.ctx.createBuffer(1, rate, rate)
      const daten = this.rauschen.getChannelData(0)
      for (let i = 0; i < daten.length; i++) daten[i] = Math.random() * 2 - 1
    }
    return this.rauschen
  }
}
