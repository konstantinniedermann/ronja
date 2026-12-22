// Schreibt beim Build eine Content-Security-Policy in die Seite. Nur dort: Der Entwicklungsserver braucht
// eingebettete Skripte und WebSockets. Kein fremder Server, kein eingebettetes Skript.
import type { Plugin } from 'vite'

const REGELN = {
  'default-src': "'none'",
  'script-src': "'self'",
  'style-src': "'self'",
  // blob: Bilder der Levels, data: Phasers eingebaute Texturen
  'img-src': "'self' blob: data:",
  'connect-src': "'self'",
  'manifest-src': "'self'",
  'worker-src': "'self'",
  'base-uri': "'none'",
  'form-action': "'none'",
}

export const csp = (): Plugin => ({
  name: 'ronja-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: Object.entries(REGELN)
          .map(([name, wert]) => `${name} ${wert}`)
          .join('; '),
      },
      injectTo: 'head-prepend',
    },
  ],
})
