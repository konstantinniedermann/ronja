// Zeichen der Anleitung, nachgezeichnet nach denen von Apple und Android, dazu Stern und Pokal.
import type { ZEICHEN } from './texte'

export type Zeichen = keyof typeof ZEICHEN | 'stern' | 'pokal' | 'pfeil'

const punkte = (...orte: [number, number][]) =>
  orte.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="currentColor" stroke="none"/>`).join('')

const FORMEN: Record<Zeichen, string> = {
  teilen:
    '<path d="M8.5 9H6.8A1.8 1.8 0 0 0 5 10.8v8.4A1.8 1.8 0 0 0 6.8 21h10.4a1.8 1.8 0 0 0 1.8-1.8v-8.4A1.8 1.8 0 0 0 17.2 9h-1.7M12 15V2.5M8.5 5.8 12 2.5l3.5 3.3"/>',
  mehr: `<circle cx="12" cy="12" r="10"/>${punkte([7.3, 12], [12, 12], [16.7, 12])}`,
  seite: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  menue: punkte([12, 5], [12, 12], [12, 19]),
  linien: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  kasten: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
  handy:
    '<path d="M17 14v5.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2h4M17 2.5v8M13.7 7.3l3.3 3.3 3.3-3.3M10 18.5h3"/>',
  plus: '<path d="M12 4.5v15M4.5 12h15"/>',
  stern:
    '<path fill="currentColor" d="m12 2.8 2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/>',
  pokal:
    '<path fill="currentColor" d="M7 3.5h10v6a5 5 0 0 1-10 0z"/><path d="M7 5H3.5v1.5A3.5 3.5 0 0 0 7 10M17 5h3.5v1.5A3.5 3.5 0 0 1 17 10M12 14.5V18M8 20.5h8M9.5 18h5"/>',
  pfeil: '<path d="M8 5h11v11M19 5 5 19"/>',
}

/** Ohne `name` ist das Zeichen nur Zierde und wird nicht vorgelesen. */
export function zeichen(form: Zeichen, name?: string): HTMLElement {
  const el = document.createElement('span')
  el.className = `gb-zeichen gb-zeichen-${form}`
  if (name) {
    el.setAttribute('role', 'img')
    el.setAttribute('aria-label', name)
  } else el.setAttribute('aria-hidden', 'true')
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FORMEN[form]}</svg>`
  return el
}
