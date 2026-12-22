// Alle Texte im Spiel. Hochdeutsch mit «ss», keine Emojis.
// Je Bereich ein Block, damit Levels, Darstellung und Menüs sich nicht in die Quere kommen.

/** Einblendungen im Level, Schlüssel = Hint.textKey. */
export const HINWEISE: Record<string, string> = {
  tippen: 'Tippen, um zu springen!',
}

/** Anzeige während des Spiels. */
export const SPIEL = {
  pause: 'Pause',
  laden: 'Ronja kommt gleich …',
  serie: 'Serie',
  ladefehler: 'Das Level liess sich nicht laden.',
}

/** Menüs. */
export const MENUE = {
  titel: 'Ronja',
}
