import type { WorldId } from '../../shared/types'
import { bildMitErsatz } from '../bilder'
import { h, knopf, zeichnung } from '../dom'
import { symbol } from '../symbole'
import { ortBreit } from '../szenen'
import { MENUE } from '../texte'

/** Farbwelt je Bild, und was steht, bis das gerenderte Bild da ist. */
const STIMMUNG: readonly WorldId[] = ['haus', 'garten', 'wald', 'dorf']
export const ANFANG = [0, 1, 2]
export const SCHLUSS = [3]

/** Bildfolge: Tippen blättert weiter, nach dem letzten Bild oder beim Überspringen folgt `fertig`. */
export function geschichte(nummern: readonly number[], fertig: () => void): HTMLElement {
  let i = 0
  let zu = false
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
    { class: 'schirm geschichte', 'aria-label': MENUE.geschichte },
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
    const bild = bildMitErsatz((m) => m.story?.[nr], zeichnung(ortBreit(STIMMUNG[nr]!)))
    bild.classList.add('comic-bild')
    rahmen.replaceChildren(bild)
    text.textContent = MENUE.bilder[nr]!
    punkte.setAttribute('aria-label', MENUE.bildNr(i + 1, nummern.length))
    for (const [k, p] of [...punkte.children].entries()) p.classList.toggle('an', k <= i)
  }
  zeige()
  return el
}
