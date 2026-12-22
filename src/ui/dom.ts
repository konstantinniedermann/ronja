// Kleine Helfer für die HTML-Bildschirme. Fremder Text (Spitznamen) landet immer als Textknoten im DOM.
import { audio } from '../audio/audio'
import { symbol, type SymbolName } from './symbole'

type Kind = Node | string | false | null | undefined
type Attribute = Record<string, string | number | boolean | undefined>

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attribute: Attribute = {},
  ...kinder: Kind[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [name, wert] of Object.entries(attribute)) {
    if (wert === undefined || wert === false) continue
    if (name === 'style') el.style.cssText = String(wert)
    else el.setAttribute(name, wert === true ? '' : String(wert))
  }
  for (const kind of kinder) if (kind || kind === '') el.append(kind)
  return el
}

/** Nur für eigene, feste Zeichnungen aus dem Quelltext. */
export function zeichnung(markup: string, klasse = ''): HTMLSpanElement {
  const el = h('span', { class: `zeichnung ${klasse}`, 'aria-hidden': 'true' })
  el.innerHTML = markup
  return el
}

export interface KnopfOptionen {
  symbol?: SymbolName
  /** Ohne sichtbaren Text: rund, der Text wird vorgelesen. */
  rund?: boolean
  art?: 'haupt' | 'neben' | 'still'
  klasse?: string
}

export function knopf(text: string, tun: () => void, o: KnopfOptionen = {}): HTMLButtonElement {
  const el = h(
    'button',
    {
      type: 'button',
      class: `knopf ${o.art ?? 'neben'} ${o.rund ? 'rund' : ''} ${o.klasse ?? ''}`,
      'aria-label': o.rund && text,
    },
    o.symbol && symbol(o.symbol),
    !o.rund && h('span', {}, text),
  )
  el.addEventListener('click', () => {
    audio.play('landung')
    tun()
  })
  return el
}

export const zahl = (n: number) => n.toLocaleString('de-CH')

/** Ruft `tun` nach `ms` auf, ausser das Element ist bis dahin verschwunden. */
export function spaeter(el: Element, ms: number, tun: () => void): void {
  setTimeout(() => el.isConnected && tun(), ms)
}
