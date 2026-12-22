// Misst Bildzeiten. Ist das Handy zu langsam, wird gröber gezeichnet statt geruckelt.
const MERKT = 600
const FENSTER = 90
const STUFEN = [1, 0.8, 0.62]
/** Ab dieser mittleren Bildzeit (ms) fehlen spürbar Bilder. */
const ZU_LANGSAM = 21
/** So viel muss eine gröbere Stufe bringen, sonst liegt es nicht am Zeichnen (z. B. Stromsparmodus). */
const LOHNT = 0.88

export class Messung {
  private readonly zeiten = new Float64Array(MERKT)
  private n = 0
  private i = 0
  private summe = 0
  private bilder = -FENSTER
  private vorher = 0
  private fest = false

  /** `anpassen`: aus im Testmodus, damit Bildschirmfotos immer gleich fein sind. */
  constructor(private readonly anpassen: boolean) {}

  get stufe(): number {
    return STUFEN[this.i]!
  }

  leeren(): void {
    this.n = 0
    this.summe = 0
    this.bilder = -FENSTER
  }

  /** Ein Bild: eigene Rechenzeit und Abstand zum vorigen. true, wenn sich die Feinheit geändert hat. */
  bild(rechenzeit: number, abstand: number): boolean {
    this.zeiten[this.n++ % MERKT] = rechenzeit
    if (!this.anpassen || this.fest || ++this.bilder <= 0) return false
    this.summe += abstand
    if (this.bilder < FENSTER) return false
    const mittel = this.summe / FENSTER
    this.summe = 0
    this.bilder = 0
    if (this.vorher > 0 && mittel > this.vorher * LOHNT) {
      this.i--
      this.fest = true
      return true
    }
    this.vorher = 0
    if (mittel < ZU_LANGSAM || this.i === STUFEN.length - 1) return false
    this.vorher = mittel
    this.i++
    return true
  }

  /** Die letzten Rechenzeiten in ms, ohne Reihenfolge. */
  liste(): number[] {
    return Array.from(this.zeiten.subarray(0, Math.min(this.n, MERKT)))
  }
}
