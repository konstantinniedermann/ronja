// Was über dem laufenden Spiel liegt: Laden, Pause, «Nochmal!», Ladefehler.
import type { LevelId } from '../../shared/types'
import { LEVEL_VORGABEN } from '../../sim/constants'
import { ronja } from '../bilder'
import { h, knopf, zeichnung } from '../dom'
import { symbol } from '../symbole'
import { ort } from '../szenen'
import { MENUE } from '../texte'

export function laden(id: LevelId): HTMLElement {
  const welt = LEVEL_VORGABEN[id]!.world
  return h(
    'section',
    { class: 'schirm laden', 'data-welt': welt, role: 'status' },
    h('div', { class: 'strahlen' }),
    h('div', { class: 'medaillon' }, zeichnung(ort(welt)), ronja('lauf')),
    h('h2', {}, MENUE.orte[welt].name),
    h('div', { class: 'laden-pfoten' }, ...[0, 1, 2, 3, 4].map(() => symbol('pfote'))),
    h('p', { class: 'nur-vorlesen' }, MENUE.laedt(MENUE.orte[welt].im)),
  )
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
    h('div', { class: 'herzen' }, ...[0, 1, 2].map(() => symbol('herz'))),
    h('p', {}, MENUE.leerText),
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
