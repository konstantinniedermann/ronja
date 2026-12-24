import type { LevelId, WorldId } from '../../shared/types'
import { LEVEL_VORGABEN } from '../../sim/constants'
import {
  geschichtsBild,
  kapitelBild,
  ladeGeschichtsBild,
  ladeKapitelBild,
  ladeSchluss,
  ortBild,
  schlussBild,
} from '../bilder'
import { h, knopf } from '../dom'
import { symbol } from '../symbole'
import { MENUE } from '../texte'

export interface Seite {
  text: string
  /** Farbwelt */
  welt: WorldId
  bild(): Node[]
  ladeVor(): Promise<unknown>
  /** Das Schlussbild ist ganz zu sehen, der Text steht daneben. */
  schluss?: boolean
}

export const ANFANG: readonly Seite[] = (['haus', 'garten', 'wald'] as const).map((welt, nr) => ({
  text: MENUE.bilder[nr]!,
  welt,
  bild: () => [geschichtsBild(nr)],
  ladeVor: () => ladeGeschichtsBild(nr),
}))
export const SCHLUSS: Seite = {
  text: MENUE.bilder[3]!,
  welt: 'dorf',
  bild: () => [schlussBild(3), feier()],
  ladeVor: ladeSchluss,
  schluss: true,
}
/** Das Kapitelbild vor Level `id`; das Tutorial hat keines. */
export function kapitel(id: LevelId): Seite | undefined {
  if (id === 0) return undefined
  const { world: welt } = LEVEL_VORGABEN[id]!
  const ersatz = () =>
    h(
      'div',
      { class: 'comic-ersatz' },
      h('div', { class: 'strahlen' }),
      h('div', { class: 'medaillon' }, ortBild(welt)),
    )
  return {
    text: MENUE.kapitel[id],
    welt,
    bild: () => [kapitelBild(id, ersatz)],
    ladeVor: () => ladeKapitelBild(id),
  }
}
const KONFETTI = ['#ff5d73', '#ffd93d', '#5ec8f2', '#7ed36a', '#c58bf2']

/** Sanft steigende Herzen und fallende Schnipsel über dem Schlussbild. Ohne Bewegung bleiben ein paar Herzen stehen. */
function feier(): HTMLElement {
  // Gleichmässig verstreut, ohne Zufall: Vielfache des goldenen Schnitts.
  const streu = (i: number, s: number) => (i * 0.618 + s) % 1
  const herzen = Array.from({ length: 9 }, (_, i) => {
    const herz = symbol('herz', 'steigt')
    const dauer = 5 + streu(i, 0.3) * 3
    herz.style.cssText =
      `left:${4 + streu(i, 0.1) * 90}%;top:${8 + streu(i, 0.7) * 22}%;font-size:${0.55 + streu(i, 0.5) * 0.4}rem;` +
      `animation-duration:${dauer}s;animation-delay:${-streu(i, 0.9) * dauer}s`
    return herz
  })
  const schnipsel = Array.from({ length: 26 }, (_, i) => {
    const dauer = 4.5 + streu(i, 0.2) * 3.5
    return h('i', {
      class: 'schnipsel',
      style:
        `left:${streu(i, 0.4) * 100}%;background:${KONFETTI[i % KONFETTI.length]};` +
        `animation-duration:${dauer}s;animation-delay:${-streu(i * 3, 0.6) * dauer}s`,
    })
  })
  return h('div', { class: 'feier', 'aria-hidden': 'true' }, ...schnipsel, ...herzen)
}

/** Bildfolge: Tippen blättert weiter, nach dem letzten Bild oder beim Überspringen folgt `fertig`. */
export function geschichte(
  seiten: readonly Seite[],
  fertig: () => void,
  o: { ueberspringen?: boolean; zurueck?: () => void } = {},
): HTMLElement {
  const { ueberspringen = seiten.length > 1, zurueck } = o
  let i = 0
  let zu = false
  const beenden = () => {
    if (zu) return
    zu = true
    fertig()
  }
  const weiter = () => {
    if (i + 1 >= seiten.length) return beenden()
    i++
    zeige()
  }
  const rahmen = h('div', { class: 'comic' })
  const text = h('p', { class: 'comic-text', 'aria-live': 'polite' })
  const punkte = h('div', { class: 'comic-punkte', role: 'img' }, ...seiten.map(() => symbol('pfote')))
  const el = h(
    'section',
    { class: 'schirm geschichte', 'aria-label': MENUE.geschichte },
    rahmen,
    h(
      'div',
      { class: 'comic-fuss' },
      seiten.length > 1 && punkte,
      text,
      knopf(MENUE.weiter, weiter, { symbol: 'weiter', art: 'haupt', rund: true, klasse: 'gross' }),
    ),
    !!zurueck &&
      h('div', { class: 'ecke-links' }, knopf(MENUE.zurueck, zurueck, { symbol: 'zurueck', rund: true })),
    ueberspringen &&
      h('div', { class: 'ecke-rechts' }, knopf(MENUE.ueberspringen, beenden, { klasse: 'klein' })),
  )
  rahmen.addEventListener('click', weiter)

  function zeige() {
    const seite = seiten[i]!
    el.dataset.welt = seite.welt
    el.classList.toggle('schluss', !!seite.schluss)
    rahmen.replaceChildren(...seite.bild())
    text.textContent = seite.text
    punkte.setAttribute('aria-label', MENUE.bildNr(i + 1, seiten.length))
    for (const [k, p] of [...punkte.children].entries()) p.classList.toggle('an', k <= i)
    // Das nächste Bild lädt schon im Hintergrund; scheitert es, zeigt es seine Seite selbst.
    seiten[i + 1]?.ladeVor().catch(() => {})
  }
  zeige()
  return el
}
