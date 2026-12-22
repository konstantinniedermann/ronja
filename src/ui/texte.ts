// Alle Texte im Spiel. Hochdeutsch mit «ss», keine Emojis.
// Je Bereich ein Block, damit Levels, Darstellung und Menüs sich nicht in die Quere kommen.

/** Einblendungen im Level, Schlüssel = Hint.textKey. */
export const HINWEISE: Record<string, string> = {
  tippen: 'Tippen, um zu springen!',
  halten: 'Halte länger: Ronja springt höher.',
  springen: 'Spring los!',
  pirouette: 'Nochmals tippen: Pirouette!',
  mensch: 'Ein Mensch! Zeit zum Schmusen.',
  waschmaschine: 'Spring der Waschmaschine auf den Deckel!',
  tumbler: 'Der Tumbler rollt! Spring drauf.',
  sofa: 'Hüpf auf den Liegestuhl!',
  klappe: 'Achtung, Klappe! Spring drüber.',
  surfbrett: 'Das Surfbrett trägt dich übers Wasser.',
  backofen: 'Glüht der Ofen, kommt Hitze nach links!',
  eis: 'Eis ist rutschig: Spring vor der Kante.',
}

/** Anzeige während des Spiels. */
export const SPIEL = {
  pause: 'Pause',
}

/** Menüs. */
export const MENUE = {
  titel: 'Ronja',
}
