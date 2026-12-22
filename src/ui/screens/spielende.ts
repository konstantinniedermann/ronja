// Was über dem laufenden Spiel liegt: Laden, Pause, «Nochmal!», Ladefehler.
import type { LevelId } from '../../shared/types'
import { LEVEL_VORGABEN } from '../../sim/constants'
import { ortBild, ronja, ronjaSchuettelt } from '../bilder'
import { h, knopf } from '../dom'
import { symbol } from '../symbole'
import { MENUE } from '../texte'

export interface Ladeschirm {
  el: HTMLElement
  /** 0..1; bis zur ersten Meldung laufen die Pfoten einfach durch. */
  fortschritt(anteil: number): void
}

export function laden(id: LevelId, zurueck: () => void): Ladeschirm {
  const welt = LEVEL_VORGABEN[id]!.world
  const pfoten = h(
    'div',
    { class: 'laden-pfoten', role: 'progressbar', 'aria-label': MENUE.laedt(MENUE.orte[welt].im) },
    ...[0, 1, 2, 3, 4].map(() => symbol('pfote')),
  )
  const el = h(
    'section',
    { class: 'schirm laden', 'data-welt': welt, 'aria-label': MENUE.orte[welt].name },
    h('div', { class: 'strahlen' }),
    h('div', { class: 'medaillon' }, ortBild(welt), ronja('lauf')),
    h('h2', {}, MENUE.orte[welt].name),
    pfoten,
    h('div', { class: 'ecke-links' }, knopf(MENUE.zurueck, zurueck, { symbol: 'zurueck', rund: true })),
  )
  return {
    el,
    fortschritt(anteil) {
      pfoten.setAttribute('aria-valuenow', String(Math.round(anteil * 100)))
      pfoten.classList.add('zaehlt')
      for (const [i, p] of [...pfoten.children].entries())
        p.classList.toggle('an', anteil * pfoten.children.length >= i + 1)
    },
  }
}

const dialog = (klasse: string, titel: string, ...kinder: (Node | false)[]) =>
  h(
    'div',
    { class: `decke ${klasse}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': titel },
    h('h2', {}, titel),
    ...kinder,
  )

export function pause(o: {
  ton: HTMLElement
  weiter(): void
  neustart(): void
  levels(): void
  ueberspringen?: () => void
}): HTMLElement {
  return dialog(
    'pause',
    MENUE.pause,
    knopf(MENUE.weiterspielen, o.weiter, { symbol: 'spielen', art: 'haupt', klasse: 'riesig' }),
    h(
      'div',
      { class: 'reihe' },
      knopf(MENUE.neustart, o.neustart, { symbol: 'nochmal' }),
      knopf(MENUE.levelauswahl, o.levels, { symbol: 'karte' }),
      o.ton,
    ),
    !!o.ueberspringen &&
      knopf(MENUE.tutorialUeberspringen, o.ueberspringen, { symbol: 'weiter', art: 'still' }),
  )
}

export function nochmal(o: { weiter(): void; levels(): void }): HTMLElement {
  return dialog(
    'leer',
    MENUE.leer,
    h(
      'div',
      { class: 'leer-mitte' },
      ronjaSchuettelt(),
      h(
        'div',
        {},
        h('div', { class: 'herzen' }, ...[0, 1, 2].map(() => symbol('herz'))),
        h('p', {}, MENUE.leerText),
        h('p', { class: 'leer-bonus' }, MENUE.leerBonus),
      ),
    ),
    h(
      'div',
      { class: 'reihe' },
      knopf(MENUE.levelauswahl, o.levels, { symbol: 'karte' }),
      knopf(MENUE.nochmal, o.weiter, { symbol: 'nochmal', art: 'haupt', klasse: 'riesig' }),
    ),
  )
}

export function ladefehler(o: { nochmal(): void; levels(): void }): HTMLElement {
  return dialog(
    'ladefehler',
    MENUE.ladefehler,
    h('p', {}, MENUE.ladefehlerText),
    h(
      'div',
      { class: 'reihe' },
      knopf(MENUE.levelauswahl, o.levels, { symbol: 'karte' }),
      knopf(MENUE.nochmalVersuchen, o.nochmal, { symbol: 'nochmal', art: 'haupt' }),
    ),
  )
}
