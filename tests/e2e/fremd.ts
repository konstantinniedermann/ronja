/** Für `test.skip(...nurLokal)`: Diese Prüfung sieht nur den lokalen Stand an, nicht die Seite unter RONJA_URL. */
export const nurLokal: [boolean, string] = [Boolean(process.env.RONJA_FREMD), 'prüft nur den lokalen Stand']
