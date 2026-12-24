// Kleine Helfer. Texte landen immer als Textknoten im DOM.
import './gemeinsam.css'
import { zeichen } from './symbole'
import { ZEICHEN } from './texte'

type Kind = Node | string | false | undefined

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attribute: Record<string, string> = {},
  ...kinder: Kind[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  for (const [name, wert] of Object.entries(attribute)) e.setAttribute(name, wert)
  for (const kind of kinder) if (kind) e.append(kind)
  return e
}

export function knopf(
  klasse: string,
  tun: () => void,
  tipp?: () => void,
  ...kinder: Kind[]
): HTMLButtonElement {
  const k = el('button', { type: 'button', class: klasse }, ...kinder)
  k.addEventListener('click', () => {
    tipp?.()
    tun()
  })
  return k
}

/** Satz mit Zeichen in {…} und hervorgehobenen Beschriftungen in «…». */
export function satz(text: string): Node[] {
  return text.split(/(\{\w+\}|«[^»]*»)/).map((teil) => {
    if (teil.startsWith('«')) return el('b', {}, teil)
    if (!teil.startsWith('{')) return document.createTextNode(teil)
    const form = teil.slice(1, -1) as keyof typeof ZEICHEN
    return zeichen(form, ZEICHEN[form])
  })
}
