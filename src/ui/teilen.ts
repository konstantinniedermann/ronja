/** Öffnet das Teilen-Menü des Handys, sonst landet der Text samt Link in der Zwischenablage. */
export async function teilen(
  text: string,
  url: string,
): Promise<'geteilt' | 'kopiert' | 'abgebrochen' | 'fehler'> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ text, url })
      return 'geteilt'
    }
  } catch (e) {
    const name = (e as Error | undefined)?.name
    // InvalidStateError: Das Menü ist schon offen.
    if (name === 'AbortError' || name === 'InvalidStateError') return 'abgebrochen'
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`)
    return 'kopiert'
  } catch {
    return 'fehler'
  }
}
