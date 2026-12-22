import { h, knopf } from '../dom'
import { NICK_MAX } from '../bestenliste'
import type { Save } from '../storage'
import { symbol } from '../symbole'
import { MENUE } from '../texte'

const FARBEN = ['#ffc93c', '#f4607f', '#7ccf62', '#6cb8f0', '#ff9a4d', '#b892e8']

/** Runde Marke mit Anfangsbuchstaben; die Farbe hängt am Namen. */
export function avatar(nick: string, platz: number): HTMLElement {
  const summe = [...nick].reduce((s, z) => s + z.codePointAt(0)!, platz)
  const farbe = FARBEN[summe % FARBEN.length]!
  const erster = [...new Intl.Segmenter('de').segment(nick)][0]?.segment.toLocaleUpperCase('de')
  return h(
    'span',
    { class: 'avatar', style: `--farbe:${farbe}`, 'aria-hidden': 'true' },
    erster ?? symbol('pfote'),
  )
}

export function spielerwahl(o: {
  stand: Save
  waehle(nr: number): void
  neu(): void
  schliessen(): void
}): HTMLElement {
  const karten = o.stand.profile.map((p, nr) => {
    const sterne = Object.values(p.stars).flat().filter(Boolean).length
    const karte = h(
      'button',
      { type: 'button', class: 'spieler-karte', 'aria-pressed': String(nr === o.stand.aktiv) },
      avatar(p.nick, 0),
      h('span', { class: 'nick' }, p.nick || MENUE.ohneNamen),
      h('span', { class: 'spieler-sterne' }, symbol('stern'), String(sterne)),
    )
    karte.addEventListener('click', () => o.waehle(nr))
    return karte
  })
  const namenlos = o.stand.profile.some((p) => p.nick === '')
  return h(
    'div',
    { class: 'decke spielerwahl', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'spieler-titel' },
    h('h2', { id: 'spieler-titel' }, MENUE.werSpielt),
    h('div', { class: 'spieler-liste' }, ...karten),
    knopf(namenlos ? MENUE.namenEintragen : MENUE.neuerName, o.neu, { symbol: 'plus', art: 'haupt' }),
    h(
      'div',
      { class: 'zu-ecke' },
      knopf(MENUE.schliessen, o.schliessen, { symbol: 'schliessen', rund: true }),
    ),
  )
}

/** `pruefe` gibt einen Hinweis zurück, wenn der Name nicht geht, sonst wird er übernommen. */
export function spitzname(o: {
  pruefe(nick: string): string | null
  fertig(nick: string): void
  spaeter(): void
}): HTMLElement {
  const feld = h('input', {
    type: 'text',
    id: 'spitzname',
    maxlength: NICK_MAX * 3,
    autocomplete: 'off',
    autocapitalize: 'words',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    'aria-describedby': 'name-hinweis',
  })
  const hinweis = h('p', { id: 'name-hinweis', class: 'name-hinweis', role: 'status' }, MENUE.nameHinweis)
  const zettel = h(
    'form',
    { class: 'namensschild', novalidate: true },
    feld,
    h('button', { type: 'submit', class: 'knopf haupt' }, MENUE.nameFertig),
  )
  zettel.addEventListener('submit', (e) => {
    e.preventDefault()
    const fehler = o.pruefe(feld.value)
    if (!fehler) {
      feld.blur()
      return o.fertig(feld.value)
    }
    hinweis.textContent = fehler
    hinweis.classList.add('fehler')
    feld.setAttribute('aria-invalid', 'true')
    feld.focus()
  })
  feld.addEventListener('input', () => {
    hinweis.textContent = MENUE.nameHinweis
    hinweis.classList.remove('fehler')
    feld.removeAttribute('aria-invalid')
  })
  // iOS schiebt die Seite für die Tastatur hoch und lässt sie manchmal dort.
  feld.addEventListener('blur', () => scrollTo(0, 0))
  return h(
    'div',
    { class: 'decke spitzname', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'name-titel' },
    h(
      'div',
      { class: 'name-kopf' },
      h('h2', {}, h('label', { for: 'spitzname', id: 'name-titel' }, MENUE.wieHeisst)),
      knopf(MENUE.spaeter, o.spaeter, { klasse: 'klein' }),
    ),
    zettel,
    hinweis,
  )
}
