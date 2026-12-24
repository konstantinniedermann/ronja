import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { MENUE } from '../../src/ui/texte'

const NAME = 'Ronja J&R'

it('das Spiel heisst im Webmanifest, im Browser und im Menü gleich', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as Record<string, string>
  expect(manifest.short_name).toBe(NAME)
  expect(manifest.name).toBe(`${NAME}: Die geklaute Kuscheldecke`)
  const html = readFileSync('index.html', 'utf8')
  const alsHtml = NAME.replace('&', '&amp;')
  expect(html).toContain(`<title>${alsHtml}</title>`)
  expect(html).toContain(`name="apple-mobile-web-app-title" content="${alsHtml}"`)
  expect(MENUE.titel).toBe(NAME)
  expect(MENUE.tippInstallieren).toContain(NAME)
})

it('der Text beim Teilen nennt das Spiel', () => {
  expect(MENUE.teilenText('im Garten', '2406', 3)).toContain(`mit ${NAME} `)
})
