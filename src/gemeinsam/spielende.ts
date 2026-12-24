// «Das Spiel ist zu Ende» nach dem letzten Level: was man noch tun kann.
import { el, knopf } from './dom'
import { zeichen } from './symbole'
import { SPIELENDE } from './texte'

export interface AnderesSpiel {
  name: string
  satz: string
  adresse: string
  /** App-Symbol, vom eigenen Spiel ausgeliefert */
  bild: string
}
export interface SpielendeOptionen {
  /** Dank oder Glückwunsch in einem Satz */
  dank: string
  sterne: { hat: number; von: number }
  /** Fertig formatiert. Ohne Angabe steht nur die Aufforderung. */
  punkte?: string
  anderes: AnderesSpiel
  zuLevels(): void
  zurBestenliste(): void
  /** Geräusch beim Tippen */
  tipp?: () => void
}

const inhalt = (titel: string, text: string | undefined) =>
  el(
    'span',
    { class: 'gb-karte-text' },
    el('span', { class: 'gb-karte-titel' }, titel),
    !!text && ' ',
    !!text && el('span', { class: 'gb-karte-stand' }, text),
  )

/** Das Spiel hängt den Schirm selbst ein und setzt den Fokus darauf. */
export function spielende(o: SpielendeOptionen): HTMLElement {
  const { hat, von } = o.sterne
  const alle = hat >= von
  const { name, satz, adresse, bild } = o.anderes
  const link = el(
    'a',
    { class: 'gb-karte gb-karte-spiel', href: adresse, target: '_blank', rel: 'noopener' },
    el('img', { class: 'gb-bild', src: bild, alt: '' }),
    inhalt(SPIELENDE.anderes(name), satz),
    zeichen('pfeil', SPIELENDE.neuerTab),
  )
  link.addEventListener('click', () => o.tipp?.())
  return el(
    'section',
    { class: 'gb gb-ende', 'aria-labelledby': 'gb-ende-titel' },
    el(
      'div',
      { class: 'gb-innen' },
      el(
        'header',
        { class: 'gb-kopf' },
        el('h1', { id: 'gb-ende-titel' }, SPIELENDE.titel),
        el('p', { class: 'gb-warum' }, o.dank),
      ),
      el(
        'nav',
        { class: 'gb-karten', 'aria-label': SPIELENDE.weiter },
        knopf(
          'gb-karte gb-karte-sterne',
          () => o.zuLevels(),
          o.tipp,
          zeichen('stern'),
          alle
            ? inhalt(SPIELENDE.alleSterne, SPIELENDE.alleSterneStand(von))
            : inhalt(SPIELENDE.sterne, SPIELENDE.sterneStand(hat, von)),
        ),
        knopf(
          'gb-karte gb-karte-punkte',
          () => o.zurBestenliste(),
          o.tipp,
          zeichen('pokal'),
          inhalt(SPIELENDE.highscore, o.punkte && SPIELENDE.highscoreStand(o.punkte)),
        ),
        link,
      ),
    ),
  )
}
