import type { LevelId } from '../../shared/types'
import { LEVEL_VORGABEN } from '../../sim/constants'
import { rangliste } from '../bestenliste'
import { ortBild, ronja } from '../bilder'
import { h, knopf, zahl } from '../dom'
import type { Save } from '../storage'
import { symbol } from '../symbole'
import { MENUE } from '../texte'
import { avatar } from './spieler'

type Ansicht = LevelId | 'gesamt'
const ANSICHTEN: readonly Ansicht[] = ['gesamt', 1, 2, 3, 4, 5]

export function bestenliste(o: {
  stand: Save
  ansicht: Ansicht
  zurueck(): void
  spielen(): void
  /** Gesetzt, wenn das namenlose Profil schon Punkte hat. */
  benennen?: () => void
}): HTMLElement {
  const inhalt = h('div', { class: 'rangliste', id: 'rangliste', role: 'tabpanel' })
  const reiter = ANSICHTEN.map((a) => {
    const welt = a === 'gesamt' ? undefined : LEVEL_VORGABEN[a]!.world
    const el = h(
      'button',
      { type: 'button', class: 'reiter', role: 'tab', 'aria-controls': 'rangliste' },
      welt ? h('span', { class: 'reiter-bild' }, ortBild(welt)) : symbol('pokal', 'reiter-bild'),
      h('span', {}, welt ? MENUE.orte[welt].name : MENUE.gesamt),
    )
    el.addEventListener('click', () => zeige(a))
    return el
  })
  const leiste = h(
    'div',
    { class: 'reiter-leiste', role: 'tablist', 'aria-label': MENUE.bestenliste },
    ...reiter,
  )
  leiste.addEventListener('keydown', (e) => {
    const schritt = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!schritt) return
    const nr = reiter.findIndex((r) => r.ariaSelected === 'true')
    const neu = (nr + schritt + reiter.length) % reiter.length
    zeige(ANSICHTEN[neu]!)
    reiter[neu]!.focus()
  })

  const el = h(
    'section',
    { class: 'schirm bestenliste', 'aria-label': MENUE.bestenliste },
    h('div', { class: 'strahlen' }),
    h(
      'header',
      { class: 'kopf' },
      knopf(MENUE.zurueck, o.zurueck, { symbol: 'zurueck', rund: true }),
      leiste,
    ),
    inhalt,
    o.benennen &&
      h(
        'div',
        { class: 'benennen' },
        knopf(MENUE.namenEintragen, o.benennen, { symbol: 'plus', art: 'haupt' }),
      ),
  )

  const freierPlatz = (rang: number) =>
    h(
      'li',
      { class: 'treppchen frei', 'aria-label': `${MENUE.rang(rang)}: ${MENUE.nochFrei}` },
      h('span', { class: 'rang' }, String(rang)),
    )

  function zeige(ansicht: Ansicht) {
    for (const [i, a] of ANSICHTEN.entries()) {
      reiter[i]!.setAttribute('aria-selected', String(a === ansicht))
      reiter[i]!.tabIndex = a === ansicht ? 0 : -1
    }
    el.dataset.welt = ansicht === 'gesamt' ? 'haus' : LEVEL_VORGABEN[ansicht]!.world
    const raenge = rangliste(o.stand, ansicht)
    if (!raenge.length) {
      inhalt.replaceChildren(
        h(
          'div',
          { class: 'decke leere-liste' },
          symbol('pokal'),
          h('p', {}, MENUE.leereListe),
          !o.benennen && knopf(MENUE.leereListeKnopf, o.spielen, { symbol: 'spielen', art: 'haupt' }),
        ),
      )
      return
    }
    const platz = (r: (typeof raenge)[number], klasse: string) =>
      h(
        'li',
        {
          class: `${klasse} ${r.aktiv ? 'ich' : ''}`,
          'aria-label': `${MENUE.rang(r.rang)}: ${r.nick}, ${zahl(r.score)}`,
        },
        klasse === 'treppchen' && avatar(r.nick, 0),
        h('span', { class: 'rang' }, String(r.rang)),
        h('span', { class: 'nick' }, r.nick),
        h('b', {}, zahl(r.score)),
      )
    inhalt.replaceChildren(
      h(
        'ol',
        { class: 'podest' },
        ...raenge.slice(0, 3).map((r) => platz(r, 'treppchen')),
        ...[1, 2, 3].slice(raenge.length).map(freierPlatz),
      ),
      ...(raenge.length < 3 ? [ronja('sitz', 'podest-ronja')] : []),
      ...(raenge.length > 3
        ? [h('ol', { class: 'decke restliste', start: 4 }, ...raenge.slice(3).map((r) => platz(r, 'zeile')))]
        : []),
    )
  }
  zeige(o.ansicht)
  return el
}
