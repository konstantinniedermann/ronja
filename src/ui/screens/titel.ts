import { ANLEITUNG } from '../../gemeinsam/texte'
import { titelBild, titelRonja } from '../bilder'
import { h, knopf, zeichnung } from '../dom'
import { LOGO, STUBE } from '../szenen'
import { MENUE } from '../texte'

export function titel(o: {
  ton: HTMLElement
  spielen(): void
  bestenliste(): void
  geschichte?: () => void
  /** Öffnet die Anleitung für den Startbildschirm, wo es sie gibt. */
  installieren?: () => void
}): HTMLElement {
  const buehne = titelBild(() => zeichnung(STUBE))
  buehne.append(titelRonja('am-fenster'))
  return h(
    'section',
    { class: 'schirm titel', 'aria-label': MENUE.titel },
    buehne,
    h(
      'div',
      { class: 'titel-links' },
      h(
        'h1',
        {},
        zeichnung(LOGO, 'logo'),
        h('span', { class: 'nur-vorlesen' }, `${MENUE.titel} `),
        h('span', { class: 'band' }, MENUE.untertitel),
      ),
      knopf(MENUE.spielen, o.spielen, { symbol: 'spielen', art: 'haupt', klasse: 'riesig' }),
      h(
        'div',
        { class: 'reihe' },
        knopf(MENUE.bestenliste, o.bestenliste, { symbol: 'pokal' }),
        o.geschichte && knopf(MENUE.geschichte, o.geschichte, { symbol: 'buch' }),
      ),
    ),
    h('div', { class: 'ecke-rechts' }, o.ton),
    o.installieren &&
      knopf(ANLEITUNG.knopf, o.installieren, { symbol: 'handy', art: 'still', klasse: 'installieren' }),
  )
}
