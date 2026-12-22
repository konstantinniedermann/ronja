import { vi } from 'vitest'

/** Nachbau von localStorage; `wirft` simuliert den gesperrten, `voll` den vollen Speicher. */
export function speicherAttrappe(inhalt?: string) {
  const daten = new Map<string, string>()
  if (inhalt !== undefined) daten.set('ronja', inhalt)
  const attrappe = {
    daten,
    wirft: false,
    voll: false,
    getItem(k: string): string | null {
      if (attrappe.wirft) throw new Error('SecurityError')
      return daten.get(k) ?? null
    },
    setItem(k: string, v: string): void {
      if (attrappe.wirft || attrappe.voll) throw new Error('QuotaExceededError')
      daten.set(k, v)
    },
  }
  vi.stubGlobal('localStorage', attrappe)
  return attrappe
}

/** Frisches Modul, wie nach dem Neuladen der Seite. */
export async function ladeStorage() {
  vi.resetModules()
  return (await import('../../src/ui/storage')).storage
}
