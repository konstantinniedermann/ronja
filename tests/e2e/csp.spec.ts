// Die Content-Security-Policy gilt im gebauten Spiel und stört nichts.
import { expect, test } from '@playwright/test'
import { erwartet, lausche, spieleImBrowser, standVor, tippeInsLevel } from './menueweg'

declare global {
  interface Window {
    __verstoesse: string[]
  }
}

test('ein ganzes Level mit Menüs, Service Worker und Webmanifest ohne CSP-Verstoss', async ({ browser }) => {
  test.setTimeout(120_000)
  const context = await browser.newContext({
    serviceWorkers: 'allow',
    baseURL: test.info().project.use.baseURL,
  })
  const page = await context.newPage()
  const meldungen = lausche(page)
  await page.addInitScript(() => {
    window.__verstoesse = []
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__verstoesse.push(`${e.violatedDirective}: ${e.blockedURI}`),
    )
  })
  await tippeInsLevel(page, 1, standVor(1, {}))
  await spieleImBrowser(page, 1, 12)
  await page.waitForFunction((t) => (window.__ronja!.zustand()?.tick ?? 0) >= t, erwartet(1).ende.tick - 5)
  await expect(page.locator('.resultat')).toHaveClass(/fertig/, { timeout: 30_000 })
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  expect(await page.evaluate(() => fetch('manifest.webmanifest').then((a) => a.ok))).toBe(true)
  expect(await page.evaluate(() => window.__verstoesse)).toEqual([])
  expect(meldungen).toEqual([])

  // Gegenprobe: Die Regel greift wirklich, auch für eingebettete Skripte.
  await page.evaluate(() => {
    const s = document.createElement('script')
    s.textContent = 'window.__eingeschleust = true'
    document.head.append(s)
  })
  await expect.poll(() => page.evaluate(() => window.__verstoesse.join())).toContain('script-src')
  expect(await page.evaluate(() => '__eingeschleust' in window)).toBe(false)
  await context.close()
})
