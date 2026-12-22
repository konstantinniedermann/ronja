import type { WorldId } from '../../shared/types'
import { geschichtsBild, schlussBild } from '../bilder'
import { h, knopf } from '../dom'
import { symbol } from '../symbole'
import { MENUE } from '../texte'

/** Farbwelt je Bild. */
const STIMMUNG: readonly WorldId[] = ['haus', 'garten', 'wald', 'dorf']
export const ANFANG = [0, 1, 2]
export const SCHLUSS = [3]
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
export function geschichte(nummern: readonly number[], fertig: () => void): HTMLElement {
  let i = 0
  let zu = false
  const schluss = nummern === SCHLUSS
  const beenden = () => {
    if (zu) return
    zu = true
    fertig()
  }
  const weiter = () => {
    if (i + 1 >= nummern.length) return beenden()
    i++
    zeige()
  }
  const rahmen = h('div', { class: 'comic' })
  const text = h('p', { class: 'comic-text', 'aria-live': 'polite' })
  const punkte = h('div', { class: 'comic-punkte', role: 'img' }, ...nummern.map(() => symbol('pfote')))
  const el = h(
    'section',
    { class: `schirm geschichte ${schluss ? 'schluss' : ''}`, 'aria-label': MENUE.geschichte },
    rahmen,
    h(
      'div',
      { class: 'comic-fuss' },
      nummern.length > 1 && punkte,
      text,
      knopf(MENUE.weiter, weiter, { symbol: 'weiter', art: 'haupt', rund: true, klasse: 'gross' }),
    ),
    nummern.length > 1 &&
      h('div', { class: 'ecke-rechts' }, knopf(MENUE.ueberspringen, beenden, { klasse: 'klein' })),
  )
  rahmen.addEventListener('click', weiter)

  function zeige() {
    const nr = nummern[i]!
    el.dataset.welt = STIMMUNG[nr]
    rahmen.replaceChildren(...(schluss ? [schlussBild(nr), feier()] : [geschichtsBild(nr)]))
    text.textContent = MENUE.bilder[nr]!
    punkte.setAttribute('aria-label', MENUE.bildNr(i + 1, nummern.length))
    for (const [k, p] of [...punkte.children].entries()) p.classList.toggle('an', k <= i)
  }
  zeige()
  return el
}
