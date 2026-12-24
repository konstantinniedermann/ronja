import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { erzeugeAudio, type Audio } from '../../src/audio/audio'
import { LIEDER } from '../../src/audio/lieder'
import type { SimEvent, WorldId } from '../../src/shared/types'

const EREIGNISSE: SimEvent['type'][] = [
  'sprung',
  'pirouette',
  'landung',
  'knochen',
  'kissen',
  'ko',
  'treffer',
  'checkpoint',
  'ziel',
  'sofa',
  'sturz',
  'leer',
  'segeln',
  'wandsprung',
  'schneeball',
  'blase',
  'gerettet',
]
const WELTEN: WorldId[] = ['haus', 'garten', 'wald', 'bach', 'dorf', 'berge']

class Param {
  value = 0
  werte: number[] = []
  private merke(v: number) {
    this.werte.push(v)
    return this
  }
  setValueAtTime = (v: number) => this.merke(v)
  linearRampToValueAtTime = (v: number) => this.merke(v)
  exponentialRampToValueAtTime = (v: number) => this.merke(v)
  cancelScheduledValues = () => this
}

class Knoten {
  gain = new Param()
  frequency = new Param()
  Q = new Param()
  threshold = new Param()
  knee = new Param()
  ratio = new Param()
  attack = new Param()
  release = new Param()
  type = ''
  buffer: unknown = null
  loop = false
  getrennt = false
  onended: (() => void) | null = null
  connect = (ziel: unknown) => ziel
  disconnect = () => {
    this.getrennt = true
  }
}

class Quelle extends Knoten {
  start_ = Infinity
  stop_ = Infinity
  start = (t = 0) => {
    this.start_ = t
    // Puffer ohne Schleife enden von selbst.
    const puffer = this.buffer as { dauer: number } | null
    if (puffer && !this.loop) this.stop_ = t + puffer.dauer
  }
  stop = (t = 0) => {
    this.stop_ = t
  }
}

class Kontext {
  static alle: Kontext[] = []
  currentTime = 0
  sampleRate = 44100
  state = 'suspended'
  destination = new Knoten()
  quellen: Quelle[] = []
  resumes = 0
  constructor() {
    Kontext.alle.push(this)
  }
  resume = () => {
    this.resumes++
    this.state = 'running'
    return Promise.resolve()
  }
  suspend = () => {
    this.state = 'suspended'
    return Promise.resolve()
  }
  private quelle = () => {
    const q = new Quelle()
    this.quellen.push(q)
    return q
  }
  createOscillator = () => this.quelle()
  createBufferSource = () => this.quelle()
  createGain = () => new Knoten()
  createBiquadFilter = () => new Knoten()
  createDynamicsCompressor = () => new Knoten()
  createBuffer = (_k: number, laenge: number, rate: number) => ({
    dauer: laenge / rate,
    getChannelData: () => new Float32Array(laenge),
  })
}

const neu = () => erzeugeAudio(() => new Kontext() as unknown as AudioContext)
const schalte = (a: Audio, an: boolean) => {
  a.setMusik(an)
  a.setGeraeusche(an)
}
const ctx = () => Kontext.alle.at(-1)!
/** Uhr des Kontexts und Zeitgeber gemeinsam vorstellen. */
function vor(sekunden: number) {
  for (let i = 0; i < Math.round(sekunden / 0.025); i++) {
    ctx().currentTime += 0.025
    vi.advanceTimersByTime(25)
  }
}
/** Höchste Zahl gleichzeitig klingender Quellen; das 12-ms-Ausblenden verdrängter Stimmen zählt nicht. */
function gleichzeitig(quellen: Quelle[]) {
  const da = quellen.filter((q) => q.stop_ - q.start_ > 0.013)
  return Math.max(
    0,
    ...da.map((a) => da.filter((b) => b.start_ <= a.start_ && b.stop_ - 0.013 > a.start_).length),
  )
}

beforeEach(() => {
  Kontext.alle = []
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('vor unlock passiert nichts und nichts wirft', () => {
  const a = neu()
  a.play('sprung')
  a.music('haus')
  schalte(a, false)
  schalte(a, true)
  vi.advanceTimersByTime(1000)
  expect(Kontext.alle).toHaveLength(0)
})

it('merkt die Musik vor unlock und startet sie danach', () => {
  const a = neu()
  a.music('haus')
  a.unlock()
  vor(1)
  expect(ctx().quellen.length).toBeGreaterThan(3)
})

it('ohne WebAudio stumm statt Absturz', () => {
  vi.stubGlobal('AudioContext', undefined)
  const kaputt = erzeugeAudio(() => {
    throw new Error('nein')
  })
  for (const a of [erzeugeAudio(), kaputt]) {
    expect(() => {
      a.unlock()
      a.music('wald')
      a.play('ziel')
      schalte(a, false)
      schalte(a, true)
      a.music(null)
    }).not.toThrow()
  }
})

it('erholt sich nach App-Wechsel beim nächsten unlock', () => {
  const a = neu()
  a.unlock()
  for (const zustand of ['interrupted', 'suspended']) {
    ctx().state = zustand
    const vorher = ctx().resumes
    a.unlock()
    expect(ctx().resumes).toBe(vorher + 1)
    expect(ctx().state).toBe('running')
  }
  expect(Kontext.alle).toHaveLength(1)
})

it('beide aus stoppt alles, wieder an setzt die gewünschte Musik fort', () => {
  const a = neu()
  a.unlock()
  a.music('garten')
  vor(1)
  a.play('ziel')
  schalte(a, false)
  const jetzt = ctx().currentTime
  for (const q of ctx().quellen) expect(q.stop_).toBeLessThanOrEqual(jetzt + 0.45)
  const anzahl = ctx().quellen.length
  a.play('sprung')
  a.music('wald')
  vor(1)
  expect(ctx().quellen).toHaveLength(anzahl)
  schalte(a, true)
  vor(0.5)
  expect(ctx().quellen.length).toBeGreaterThan(anzahl)
})

it('Musik aus: Geräusche klingen weiter, auch die laufenden', () => {
  const a = neu()
  a.unlock()
  a.music('garten')
  vor(1)
  const vorher = ctx().quellen.length
  a.play('sturz')
  const sturz = ctx().quellen[vorher]!
  a.setMusik(false)
  const jetzt = ctx().currentTime
  expect(sturz.stop_).toBeGreaterThan(jetzt + 0.5)
  for (const q of ctx().quellen.slice(0, vorher)) expect(q.stop_).toBeLessThanOrEqual(jetzt + 0.45)
  const anzahl = ctx().quellen.length
  vor(1)
  expect(ctx().quellen).toHaveLength(anzahl)
  a.play('sprung')
  expect(ctx().quellen.length).toBeGreaterThan(anzahl)
})

it('Geräusche aus: Laufende verstummen, die Musik spielt ohne Neustart weiter', () => {
  const a = neu()
  a.unlock()
  a.music('garten')
  vor(1)
  const vorher = ctx().quellen.length
  a.play('sturz')
  const sturz = ctx().quellen[vorher]!
  const musik = ctx()
    .quellen.slice(0, vorher)
    .map((q) => q.stop_)
  a.setGeraeusche(false)
  const jetzt = ctx().currentTime
  expect(sturz.stop_).toBeLessThan(jetzt + 0.05)
  expect(
    ctx()
      .quellen.slice(0, vorher)
      .map((q) => q.stop_),
  ).toEqual(musik)
  const anzahl = ctx().quellen.length
  a.play('sprung')
  expect(ctx().quellen).toHaveLength(anzahl)
  vor(1)
  expect(ctx().quellen.length).toBeGreaterThan(anzahl)
})

it('höchstens 8 Stimmen, Geräusche und Musik zusammen', () => {
  const a = neu()
  a.unlock()
  a.music('berge')
  for (let i = 0; i < 200; i++) {
    a.play(EREIGNISSE[i % EREIGNISSE.length])
    vor(i % 5 === 0 ? 0.1 : 0)
  }
  vor(3)
  expect(gleichzeitig(ctx().quellen)).toBeLessThanOrEqual(8)
})

it('bei voller Besetzung weicht das älteste Geräusch', () => {
  const a = neu()
  a.unlock()
  const vorher = ctx().quellen.length // die stille Quelle für iOS
  for (let i = 0; i < 9; i++) a.play('sturz')
  const q = ctx().quellen.slice(vorher)
  expect(q[0].stop_).toBeLessThan(0.02)
  expect(q[1].stop_).toBeGreaterThan(0.3)
  expect(q.at(-1)!.stop_).toBeGreaterThan(0.3)
})

it('jedes Ereignis hat ein Geräusch', () => {
  const a = neu()
  a.unlock()
  for (const e of EREIGNISSE) {
    const vorher = ctx().quellen.length
    a.play(e)
    expect(ctx().quellen.length, e).toBeGreaterThan(vorher)
    vor(2)
  }
})

it('Knochen in schneller Folge steigen, nach einer Pause von vorn', () => {
  const a = neu()
  a.unlock()
  const hoehe = () => {
    const vorher = ctx().quellen.length
    a.play('knochen')
    return ctx().quellen[vorher].frequency.werte[0]
  }
  const erste = hoehe()
  vor(0.2)
  const zweite = hoehe()
  vor(0.2)
  const dritte = hoehe()
  vor(2)
  expect(zweite).toBeGreaterThan(erste)
  expect(dritte).toBeGreaterThan(zweite)
  expect(hoehe()).toBe(erste)
})

it('gleiche Welt startet nicht neu, andere Welt löst ab', () => {
  const a = neu()
  a.unlock()
  a.music('haus')
  vor(1)
  const anzahl = ctx().quellen.length
  a.music('haus')
  expect(ctx().quellen).toHaveLength(anzahl)
  a.music('dorf')
  const jetzt = ctx().currentTime
  for (const q of ctx().quellen.slice(0, anzahl)) expect(q.stop_).toBeLessThanOrEqual(jetzt + 0.45)
  a.music(null)
  const ende = ctx().quellen.length
  vor(1)
  expect(ctx().quellen).toHaveLength(ende)
})

it('plant nur kurz voraus und holt nach einem Aussetzer nichts nach', () => {
  const a = neu()
  a.unlock()
  a.music('haus')
  vor(1)
  for (const q of ctx().quellen) expect(q.start_).toBeLessThanOrEqual(ctx().currentTime + 0.3)
  const anzahl = ctx().quellen.length
  ctx().currentTime += 30
  vi.advanceTimersByTime(25)
  const neue = ctx().quellen.slice(anzahl)
  expect(neue.length).toBeLessThanOrEqual(10)
  for (const q of neue) expect(q.start_).toBeGreaterThanOrEqual(ctx().currentTime - 0.05)
})

it('trennt die Knoten nach dem Ende', () => {
  const a = neu()
  a.unlock()
  a.play('sprung')
  const q = ctx().quellen.at(-1)!
  q.onended!()
  expect(q.getrennt).toBe(true)
})

it('sechs Schleifen: A und B, mindestens 16 Takte, eigene Tonart, steigendes Tempo', () => {
  const lieder = WELTEN.map((w) => LIEDER[w])
  expect(new Set(lieder.map((l) => l.grundton)).size).toBe(6)
  for (let i = 1; i < 6; i++) expect(lieder[i].tempo).toBeGreaterThan(lieder[i - 1].tempo)
  for (const l of lieder) {
    expect(l.takte.length).toBeGreaterThanOrEqual(16)
    for (const t of l.takte) expect(t.melodie).toHaveLength(8)
    expect(l.takte.slice(0, 8)).not.toEqual(l.takte.slice(8, 16))
  }
})

it('ein hängendes resume() lässt Geräusche nicht dauerhaft stauen', () => {
  const a = neu()
  a.unlock()
  ctx().state = 'suspended'
  ctx().resume = () => new Promise<void>(() => {})
  a.unlock()
  // Kurz nach der Berührung klingt der Tipp noch: resume() braucht einen Moment.
  const vorher = ctx().quellen.length
  a.play('sprung')
  expect(ctx().quellen.length).toBeGreaterThan(vorher)
  // Weitere Berührungen verlängern die Gnadenfrist nicht.
  for (let i = 0; i < 4; i++) {
    vi.advanceTimersByTime(400)
    a.unlock()
  }
  vi.advanceTimersByTime(400)
  const danach = ctx().quellen.length
  a.play('sprung')
  expect(ctx().quellen).toHaveLength(danach)
})

it('der Bass hat Obertöne, die ein Handylautsprecher wiedergibt', () => {
  for (const welt of WELTEN) {
    const a = neu()
    a.unlock()
    a.music(welt)
    vor(8)
    const tief = ctx().quellen.filter((q) => q.frequency.werte.length === 1 && q.frequency.werte[0]! < 200)
    expect(tief.length, welt).toBeGreaterThan(0)
    for (const q of tief) expect(q.type, welt).toBe('sawtooth')
    a.music(null)
  }
})

it('ein Weltwechsel startet neue Quellen in der neuen Tonart', () => {
  const a = neu()
  a.unlock()
  a.music('haus')
  vor(1)
  const anzahl = ctx().quellen.length
  const wechsel = ctx().currentTime
  a.music('berge')
  vor(1)
  const neue = ctx().quellen.slice(anzahl)
  expect(neue.length).toBeGreaterThan(3)
  for (const q of neue) expect(q.start_).toBeGreaterThanOrEqual(wechsel)
  // Die neue Musik klingt weiter, die alte Blende kappt sie nicht.
  expect(neue.some((q) => q.stop_ > wechsel + 0.45)).toBe(true)
})

it('im Hintergrund wird der Ton angehalten, danach fortgesetzt', () => {
  let sichtbar = () => {}
  const seite = {
    hidden: false,
    addEventListener: (art: string, tu: () => void) => {
      if (art === 'visibilitychange') sichtbar = tu
    },
  }
  vi.stubGlobal('document', seite)
  const a = neu()
  a.unlock()
  a.music('haus')
  seite.hidden = true
  sichtbar()
  expect(ctx().state).toBe('suspended')
  seite.hidden = false
  sichtbar()
  expect(ctx().state).toBe('running')
})

it('am Stimmenlimit weicht mit laufender Musik zuerst das älteste Geräusch', () => {
  const a = neu()
  a.unlock()
  a.music('haus')
  vor(1)
  const musik = ctx().quellen.filter((q) => q.stop_ > ctx().currentTime)
  const bis = musik.map((q) => q.stop_)
  const anzahl = ctx().quellen.length
  for (let i = 0; i < 9; i++) a.play('sturz')
  const geraeusche = ctx().quellen.slice(anzahl)
  expect(geraeusche[0]!.stop_).toBeLessThan(ctx().currentTime + 0.02)
  expect(geraeusche.at(-1)!.stop_).toBeGreaterThan(ctx().currentTime + 0.3)
  expect(musik.map((q) => q.stop_)).toEqual(bis)
})
