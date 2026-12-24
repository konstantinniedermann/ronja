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
  klappe: 'Achtung, Klappe! Spring oben aufs Gerät.',
  surfbrett: 'Das Surfbrett trägt dich übers Wasser.',
  backofen: 'Der Ofen glüht? Gleich wird es heiss!',
  eis: 'Auf Eis: Spring vor der Kante!',
  stufe: 'Tippen: Ronja springt hoch!',
  segeln: 'Pirouette, dann halten: Ronja segelt!',
  aufwind: 'Segle in den Wind, er trägt dich hoch!',
  strom: 'Mit der Strömung springst du weiter.',
  gegenstrom: 'Gegen den Strom: Spring früher ab!',
  wandsprung: 'An der Wand tippen: Ronja stösst sich ab!',
  schneeball: 'Ein Schneeball! Nicht stehen bleiben!',
  blase: 'Die Rettungsblase hilft dir bis zum nächsten Menschen!',
}

/** Anzeige während des Spiels. */
export const SPIEL = {
  pause: 'Pause',
  laden: 'Ronja kommt gleich …',
  serie: 'Serie',
  ladefehler: 'Das Level liess sich nicht laden.',
  /** Nach einer Pause, zusammen rund eine Sekunde */
  countdown: ['3', '2', '1'],
}

/** Menüs. */
export const MENUE = {
  titel: 'Ronja J&R',
  untertitel: 'und die geklaute Kuscheldecke',
  spielen: 'Spielen',
  weiter: 'Weiter',
  zurueck: 'Zurück',
  schliessen: 'Schliessen',
  ueberspringen: 'Überspringen',
  geschichte: 'Geschichte',
  bestenliste: 'Bestenliste',
  levelauswahl: 'Levelauswahl',
  musik: { an: 'Musik ist an', aus: 'Musik ist aus' },
  geraeusche: { an: 'Geräusche sind an', aus: 'Geräusche sind aus' },
  drehen: 'Bitte Handy drehen',
  drehenHilfe: 'Dreht sich nichts? Ausrichtungssperre ausschalten.',

  orte: {
    haus: { name: 'Haus', im: 'im Haus' },
    garten: { name: 'Garten', im: 'im Garten' },
    wald: { name: 'Wald', im: 'im Wald' },
    bach: { name: 'Bach', im: 'am Bach' },
    dorf: { name: 'Dorf', im: 'im Dorf' },
    berge: { name: 'Berge', im: 'in den Bergen' },
  },

  /** Drei Bilder am Anfang, eines am Schluss. */
  bilder: [
    'Ronja sitzt auf dem Sofa und schaut hinaus.',
    'Da hauen die Geräte mit ihrer Kuscheldecke ab!',
    'Na wartet, Ronja saust hinterher!',
    'Die Decke ist zurück, und die ganze Familie feiert mit!',
  ],
  /** Vor dem ersten Start eines Levels, siehe docs/spec.md §13. */
  kapitel: {
    1: 'Im Garten wartet Hera: «Halt die Ohren in den Wind, dann segelst du!»',
    2: 'Im Wald kennt Gaius den Aufwind: «Er trägt dich hoch hinaus!»',
    3: 'Platsch! Yuki bringt die Schwimmweste: «Lauf mit der Strömung!»',
    4: 'Über die Dächer! Tschiggi zeigt, wie man von Wand zu Wand springt.',
    5: 'Fast eingeholt! Ivy ruft: «Lauf, der Schneeball kommt!»',
  },
  bildNr: (n: number, von: number) => `Bild ${n} von ${von}`,

  wohin: 'Wohin gehts?',
  level: (nr: number, ort: string) => (nr === 0 ? `Tutorial, ${ort}` : `Level ${nr}, ${ort}`),
  sterneVon3: (n: number) => `${n} von 3 Sternen`,
  gesperrt: 'noch gesperrt',
  zuerst: (ort: string) => `Zuerst kommt: ${ort}`,

  laedt: (im: string) => `Ronja flitzt los ${im}`,
  ladefehler: 'Das hat nicht geklappt',
  ladefehlerText: 'Das Spiel lässt sich gerade nicht laden. Ist das Handy online?',
  nochmalVersuchen: 'Nochmal versuchen',

  pause: 'Pause',
  weiterspielen: 'Weiterspielen',
  neustart: 'Neustart',
  tutorialUeberspringen: 'Tutorial überspringen',
  leer: 'Autsch!',
  leerText: 'Ronja schüttelt sich und hat wieder drei Herzen.',
  leerBonus:
    'Alles Gesammelte bleibt! Nur die Extrapunkte für Herzen und «Fehlerfrei» gibt es diesmal nicht.',
  nochmal: 'Nochmal!',

  geschafft: 'Geschafft!',
  perfekt: 'Perfekt!',
  finale: 'Decke gerettet!',
  gastFreut: (name: string) => `${name} wedelt dir zu`,
  stern: { ziel: 'Am Ziel', fehlerfrei: 'Fehlerfrei', kissen: 'Alle Kissen' },
  kissenGefunden: (n: number) => `${n} von 3 Kissen gefunden`,
  punkte: 'Punkte',
  teile: {
    knochen: 'Knochen',
    kissen: 'Kissen',
    ko: 'Geräte',
    serie: 'Serie',
    herzen: 'Herzen',
    fehlerfrei: 'Fehlerfrei',
    zeit: 'Tempo',
  },
  neuerBestwert: 'Neuer Bestwert!',
  bestwert: (punkte: string) => `Bestwert: ${punkte}`,
  tutorialFertig: 'Du kannst es! Jetzt gehts in den Garten.',
  nochmalSpielen: 'Nochmal',
  teilen: 'Resultat teilen',
  teilenText: (im: string, punkte: string, sterne: number) =>
    `Ich habe mit Ronja J&R ${im} ${punkte} Punkte und ${sterne} von 3 Sternen geholt. Schaffst du mehr?`,
  kopiert: 'Kopiert! Jetzt einfügen und verschicken.',
  teilenFehler: 'Teilen geht auf diesem Gerät leider nicht.',

  gesamt: 'Gesamt',
  leereListe: 'Hier ist noch Platz für deinen Namen!',
  leereListeKnopf: 'Los gehts',
  namenEintragen: 'Namen eintragen',
  rang: (n: number) => `Rang ${n}`,
  nochFrei: 'noch frei',

  werSpielt: 'Wer spielt?',
  ohneNamen: 'Ohne Namen',
  neuerName: 'Neuer Name',
  spielerWechseln: (name: string) => `${name}, Spieler wechseln`,
  wieHeisst: 'Wie heisst du?',
  nameFertig: 'Fertig',
  spaeter: 'Später',
  nameHinweis: 'Für die Bestenliste. Der Name bleibt auf diesem Gerät.',
  nameFehler: {
    kurz: 'Etwas zu kurz: Nimm mindestens 2 Zeichen.',
    lang: 'Etwas zu lang: Höchstens 12 Zeichen haben Platz.',
    vergeben: 'Diesen Namen gibt es hier schon. Nimm einen anderen.',
    zeichen: 'Das geht nicht: Nimm nur Buchstaben und Zahlen.',
  },

  dank: 'Danke fürs Mitrennen! Ronja kuschelt wieder in ihrer Decke.',
}

/** Das andere Spiel mit Ronja, am Schluss empfohlen */
export const NACHBAR = {
  name: 'Ronja TD',
  satz: 'Verteidige mit Ronja und ihrem Rudel das Tal.',
  adresse: 'https://konstantinniedermann.github.io/ronja-td/',
  bild: 'icons/ronja-td.png',
}
