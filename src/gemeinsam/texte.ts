// Alle Texte des gemeinsamen Bausteins. Was nur ein Spiel betrifft, kommt als Parameter herein.
// {name} steht für ein Zeichen aus symbole.ts, «…» wird hervorgehoben.

export interface Schritt {
  text: string
  hilfe?: string
}
type DreiSchritte = readonly [Schritt, Schritt, Schritt]

const HINZUFUEGEN: readonly [Schritt, Schritt] = [
  {
    text: 'Tippe auf {kasten} «Zum Home-Bildschirm».',
    hilfe:
      'Oder «Zu Home-Bildschirm hinzufügen». Nicht da? Schau weiter unten in der Liste oder tippe auf «Mehr anzeigen».',
  },
  { text: 'Tippe oben auf «Hinzufügen».', hilfe: 'Siehst du «Als Web-App öffnen»? Lass es an.' },
]
const apple = (text: string, hilfe?: string): DreiSchritte => [{ text, hilfe }, ...HINZUFUEGEN]
const SCHON_DA = 'Siehst du {teilen} schon? Dann tippe gleich darauf.'
const CHROME: readonly [Schritt, Schritt] = [
  {
    text: 'Tippe auf {handy} «Zum Startbildschirm hinzufügen».',
    hilfe: 'Es kann auch «App installieren» oder «Installieren und Verknüpfung erstellen» heissen.',
  },
  { text: 'Tippe auf «Installieren».', hilfe: 'Oder auf «Hinzufügen».' },
]
const raus = (menue: string, browser: string): DreiSchritte => [
  { text: `Tippe auf ${menue}.`, hilfe: 'Meist ist das oben rechts.' },
  { text: 'Tippe auf «Im Browser öffnen».', hilfe: `Es kann auch «In ${browser} öffnen» heissen.` },
  { text: 'Dort zeigen wir dir, wie es weitergeht.' },
]

export const SCHRITTE = {
  safari: apple('Tippe in der Leiste auf {teilen} «Teilen».'),
  safariMehr: apple('Tippe neben der Adresse auf {mehr} und dann auf {teilen} «Teilen».', SCHON_DA),
  safariSeite: apple('Tippe neben der Adresse auf {seite} und dann auf {teilen} «Teilen».', SCHON_DA),
  ipad: apple('Tippe oben rechts auf {teilen} «Teilen».'),
  chromeApple: apple('Tippe rechts in der Adressleiste auf {teilen} «Teilen».'),
  andereApple: apple(
    'Öffne das Menü und tippe auf {teilen} «Teilen».',
    'Findest du es nicht? Öffne das Spiel in Safari.',
  ),
  eingebautApple: raus('{mehr}', 'Safari'),
  chrome: [{ text: 'Tippe neben der Adresse auf {menue}.' }, ...CHROME],
  andere: [{ text: 'Öffne das Menü des Browsers, meist {menue}.' }, ...CHROME],
  samsung: [
    { text: 'Tippe unten rechts auf {linien}.' },
    { text: 'Tippe auf {plus} «Seite hinzufügen zu».' },
    { text: 'Tippe auf «Startbildschirm», dann auf «Hinzufügen».' },
  ],
  eingebaut: raus('{menue}', 'Chrome'),
} as const satisfies Record<string, DreiSchritte>

export const ANLEITUNG = {
  titel: (spiel: string) => `Hol dir ${spiel.replaceAll(' ', '\u00a0')} auf den Startbildschirm!`,
  warum: 'Dann füllt es den ganzen Bildschirm und läuft auch ohne Internet.',
  warumApple: 'Mach es vor dem Spielen: Dein Spielstand zieht später nicht mit um.',
  eingebaut: 'Du bist noch in einer anderen App. Öffne das Spiel zuerst im Browser:',
  danach: (spiel: string) => `Öffne ${spiel} danach vom Startbildschirm.`,
  installieren: 'Installieren',
  laeuft: 'Wird installiert …',
  geschafft: (spiel: string) => `Geschafft! Öffne ${spiel} jetzt vom Startbildschirm.`,
  ohne: 'Ohne Installieren spielen',
  weiter: 'Hier weiterspielen',
  /** Kleiner Knopf im Titelbild, der die Anleitung wieder öffnet */
  knopf: 'Auf den Startbildschirm',
}

export const SPIELENDE = {
  titel: 'Das Spiel ist zu Ende!',
  weiter: 'Und jetzt?',
  sterne: 'Mehr Sterne sammeln',
  sterneStand: (hat: number, von: number) => `Du hast ${hat} von ${von}.`,
  alleSterne: 'Alle Sterne gesammelt!',
  alleSterneStand: (von: number) => `${von} von ${von}, grossartig!`,
  highscore: 'Highscore verbessern',
  highscoreStand: (punkte: string) => `Du hast ${punkte} Punkte.`,
  anderes: (spiel: string) => `${spiel} ausprobieren`,
  neuerTab: 'öffnet ein neues Fenster',
}

/** Vorgelesene Namen der Zeichen */
export const ZEICHEN = {
  teilen: 'das Kästchen mit dem Pfeil nach oben',
  mehr: 'die drei Punkte',
  seite: 'die drei Striche',
  menue: 'die drei Punkte',
  linien: 'die drei Striche',
  kasten: 'das Kästchen mit dem Plus',
  handy: 'das Handy mit dem Pfeil',
  plus: 'das Plus',
} as const
