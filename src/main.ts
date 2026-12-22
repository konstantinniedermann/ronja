import { startApp, type Anschluesse } from './ui/app'
import { MENUE } from './ui/texte'

declare global {
  interface Window {
    /** Nur mit `?test` in der Adresse: Tests hängen hier ein Ersatzspiel ein. */
    __ronjaAnschluesse?: Partial<Anschluesse>
  }
}

document.title = MENUE.titel
const test = new URLSearchParams(location.search).has('test')
// Mit `?test` startet das Spiel sofort mit, damit `window.__ronja` von Anfang an da ist.
startApp(document.getElementById('app')!, test ? { ...window.__ronjaAnschluesse, sofort: true } : undefined)
