# Ronja Jump'n'Run – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das in `docs/spec.md` beschriebene Handyspiel vollständig bauen, prüfen und veröffentlichen. Fertiges Spiel, kein Prototyp (Spec §12).

**Architecture:** Eine reine TypeScript-Simulation (fester 60-Hz-Takt) enthält die ganze Spiellogik. Phaser zeichnet nur ihren Zustand, HTML-Overlays bilden die Menüs. Blender-Skripte erzeugen alle Bilder. Kein Server: statische Dateien, Bestenliste auf dem Gerät.

**Tech Stack:** TypeScript 6.0.x, Vite, Phaser 4, Vitest, Playwright, Blender 5.2.5 (`bpy`), GitHub Pages.

**Spec:** `docs/spec.md`. Zahlen stehen dort und gelten wörtlich.

## Global Constraints
- Nur die Pakete in `package.json`, installiert mit `npm ci`. Schlägt `dep-guard` an: nicht umgehen, sondern ohne das Paket lösen.
- Alle Pfade relativ (`base: './'`), das Spiel läuft unter `/ronja/`.
- `src/sim/`, `src/shared/`, `src/levels/` ohne Phaser, DOM, `Date`, `Math.random`.
- Texte Hochdeutsch mit «ss», nur in `src/ui/texte.ts`. Keine Emojis im Spiel.
- `fotos/` nie committen, ausliefern oder hochladen. Zum Ansehen HEIC mit `sips -s format jpeg -Z 1400` ins Scratchpad umwandeln (braucht einen Lauf ohne Sandbox). Worktrees enthalten den Ordner nicht: `~/projekte/hobby/ronja/fotos/` direkt lesen.
- Titelbild ≤ 4 MB, gesamt ≤ 15 MB. Texturen höchstens 2048 × 2048.
- Commit-Präfixe `feat:` `fix:` `docs:` `refactor:` `test:`. Push und Veröffentlichung erst in Task 10, dort freigegeben.
- Langsame Prüfungen in unabhängige Teile zerlegen und gleichzeitig laufen lassen.

## Review Focus
1. **Zweiter Finger, während der erste hält:** zählt als neuer Tipp, Loslassen zählt erst ohne Finger. → Task 4
2. **Anruf oder App-Wechsel mitten im Sprung:** Spiel pausiert, kein Zeitsprung beim Zurückkommen. → Task 4
3. **Speicher gesperrt oder voll (privater Modus):** Spiel läuft, Fortschritt gilt für die Sitzung. → Task 3
4. **Resultat doppelt gemeldet oder schlechter als zuvor:** genau ein Bestwert pro Level und Name. → Task 3
5. **Treffer im selben Tick wie Checkpoint oder Ziel:** Checkpoint und Ziel gewinnen, kein Herzverlust. → Task 1

## Ablauf für den Orchestrator
Der Orchestrator schreibt Task 0 selbst, verteilt danach und behält die Zusammenführung. Jeder Subagent arbeitet in einem eigenen Worktree unter `.claude/worktrees/` und ändert nur Dateien seiner Task. In jedem Worktree zuerst `npm ci`.

| Welle | Gleichzeitig | Voraussetzung |
|---|---|---|
| A | Task 0 | – |
| B | 1 Simulation · 3 Bestenliste und Pages · 6 Ronja · 7 Welt und Geräte · 8 Ton | Task 0 |
| C | 2 Levels · 4 Darstellung · 5 Menüs | Task 1. Task 4 nutzt `tests/fixtures/minilevel.ts`, Task 5 eine Attrappe von `GameHandle` |
| D | 9 Zusammenbau und Nachweise | alle |
| E | 10 Veröffentlichen | Task 9 vollständig grün |

Höchstens ein Blender-Lauf gleichzeitig. Das Fotomaterial ist vollständig und ausgewertet, Ergebnis in Spec §8. Trotzdem vor dem Modellieren selbst ansehen. Galopp im Video bei 6.4 bis 8.0 s, Sprung auf den Liegestuhl bei 10.3 bis 11.7 s, Rute und Rücken bei 13 bis 14 s. Bilder daraus: `swiftc -O docs/referenz/videobilder.swift -o <scratchpad>/frames`, dann `frames <video|gif> <ziel.jpg> [von] [bis]`, ohne Sandbox.

**Selbständigkeit:** Keine Rückfragen. Offene Details im Sinn der Spec entscheiden und in `docs/entscheide.md` je mit einer Zeile festhalten. Hängt etwas nach drei Versuchen, einen anderen Weg wählen. Spielumfang nie stillschweigend kürzen.
**Stand sichern:** Nach jeder Task `docs/stand.md` nachführen (fertig, offen, nächster Schritt) und committen, damit auch nach einer Kontext-Zusammenfassung oder einem Abbruch nahtlos weitergearbeitet wird.
**Blick von aussen:** Nach Welle D spielt ein frischer Subagent ohne Vorwissen das Spiel über Screenshots durch und nennt die zehn Dinge, die noch nach Prototyp aussehen. Alle beheben, einmal wiederholen.

## Dateien
```
src/shared/  types.ts · score.ts
src/sim/     constants.ts · sim.ts · player.ts · entities.ts · bot.ts
src/levels/  parse.ts · index.ts · level0.ts … level5.ts
src/game/    main.ts · assets.ts · platzhalter.ts · PlayScene.ts · input.ts · hud.ts
src/ui/      app.ts · screens/*.ts · texte.ts · style.css · storage.ts · bestenliste.ts · teilen.ts
src/audio/   audio.ts
tools/       pages-check.mjs
grafik/      stil.py · hund.py · hunde/*.json · menschen.py · geraete.py · welten.py · symbole.py · packen.py · pruefen.py
public/      assets/ (erzeugt) · manifest.webmanifest · sw.js
tests/       sim/ · levels/ · ui/ · e2e/
```

---

### Task 0: Gerüst und Verträge
**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `.prettierrc`, `Makefile`, `index.html`, `playwright.config.ts`, `src/shared/*`, `src/sim/constants.ts`, `src/ui/texte.ts`, `grafik/{stil,packen}.py`, `tests/fixtures/minilevel.ts`; Test `tests/shared/score.test.ts`

**Produces:** die folgenden Verträge, wörtlich in `src/shared/types.ts`:
```ts
export type LevelId = 0 | 1 | 2 | 3 | 4 | 5
export type WorldId = 'haus' | 'garten' | 'wald' | 'bach' | 'dorf' | 'berge'
export type EnemyKind = 'waschmaschine' | 'tumbler' | 'geschirrspueler' | 'backofen'
export type TileKind = 'leer' | 'boden' | 'einweg' | 'wasser' | 'eis'
export type EntityKind = EnemyKind | 'knochen' | 'kissen' | 'checkpoint' | 'ziel' | 'sofa' | 'plattform'
export interface EntityDef { id: number; kind: EntityKind; x: number; y: number } // px, unten Mitte
export interface Hint { fromX: number; textKey: string; waitForTap: boolean }
export interface LevelDef { id: LevelId; world: WorldId; speed: number; width: number; height: 11
  tiles: TileKind[][]; start: { x: number; y: number }; entities: EntityDef[]; hints: Hint[] } // tiles[row][col]
export interface Input { down: boolean; pressed: boolean } // pressed: neuer Tipp in diesem Tick
export type PlayerAnim = 'lauf'|'sprung'|'fall'|'pirouette'|'sitz'|'schmusen'|'treffer'|'fenster'
export type SimEvent = { type: 'sprung'|'pirouette'|'landung'|'knochen'|'kissen'|'ko'|'treffer'|'checkpoint'|'ziel'|'sofa'|'sturz'|'leer'; x: number; y: number; id?: number }
export interface EntityState { id: number; kind: EntityKind; x: number; y: number; alive: boolean; vx: number; vy: number; timer: number; phase: 'ruhe'|'warnung'|'aktiv' }
export interface SimState { tick: number; timeMs: number; status: 'laeuft'|'wartet'|'schmust'|'leer'|'ziel'
  player: { x: number; y: number; vx: number; vy: number; onGround: boolean; anim: PlayerAnim; animTick: number; invulnerable: number }
  entities: EntityState[]; hearts: number; bones: number; pillows: number; kos: number; chain: number; serie: number; noHit: boolean; helped: boolean; events: SimEvent[]
  spinUsed: boolean; spinTicks: number; coyote: number; buffer: number; ownJump: boolean; hugTicks: number
  checkpointId: number | null; hintsDone: number[] }
export interface RunResult { level: LevelId; timeMs: number; bones: number; pillows: number; kos: number; serie: number; hearts: number; noHit: boolean; helped: boolean }
```
`score.ts`: `parTimeMs(level: LevelDef): number`, `computeScore(r: RunResult, level: LevelDef): number`, `stars(r: RunResult): { ziel: true; fehlerfrei: boolean; kissen: boolean }`
In `types.ts` ausserdem `export const GAST: Record<LevelId, string> = { 0:'ava', 1:'hera', 2:'gaius', 3:'yuki', 4:'tschiggi', 5:'ivy' }`; Darstellung 80 px rechts vom Ziel, Sprite `hund_<name>`.
Sprite-Varianten: Gibt es `<name>_<welt>`, gilt es in dieser Welt statt `<name>`.
Grafik-Vertrag `public/assets/manifest.json`:
```ts
interface DogAtlas { atlas: string[]; frameSize: 256; anims: Record<PlayerAnim, { frames: string[]; fps: number; loop: boolean }> }
interface Manifest { ronja: DogAtlas; ronjaWeste: DogAtlas // Weste nur in Welt 'bach', erst dort laden
  sprites: Record<string, { atlas: string; frames: string[]; fps: number }>
  worlds: Record<WorldId, { layers: [string, string, string]; tiles: Record<'boden'|'boden_oben'|'einweg'|'wasser'|'eis', string>; deko: string[] }>
  story: [string, string, string, string]; ui: Record<'herz'|'herz_leer'|'knochen'|'kissen'|'kissen_leer'|'stern'|'stern_leer'|'pause'|'ton_an'|'ton_aus', string> }
```

`constants.ts` enthält alle Zahlen aus Spec §3 und §4 und diese Masse (Breite × Höhe in px, gelten für Simulation, Levels und Grafik):
```ts
export const SIZE = { ronja:[60,44], waschmaschine:[56,64], tumbler:[56,56], geschirrspueler:[56,60], backofen:[60,64],
  knochen:[28,28], kissen:[40,32], checkpoint:[48,96], ziel:[144,96], sofa:[120,48], plattform:[144,24] } as const
export const WASCHMASCHINE_HUEPFT = 48 // px hoch, 30 Ticks Flug
```
`stil.py`: `toon(name, rgb)`, `kontur(obj, dicke)`, `kamera(breite)`, `rendern(pfad, groesse)`, aus `docs/referenz/blender-machbarkeit.py` abgeleitet. `packen.py` fügt `public/assets/teile/{ronja,welt}.json` zu `manifest.json` zusammen. Tasks 6 und 7 schreiben nur ihren Teil.

- [ ] **Step 1:** `npm ci` (Pakete stehen in `package.json`), Skripte `dev build test lint format e2e`. `tsconfig` strict. Makefile: `help dev build test e2e lint grafik handy`. `make handy` baut und zeigt das Spiel im WLAN mit Adresse.
- [ ] **Step 2: Test** `tests/shared/score.test.ts`
```ts
// Level: speed 240, width 200 → Richtzeit 50 000 ms
expect(parTimeMs(level)).toBe(50_000)
expect(computeScore({level:1,timeMs:45_000,bones:10,pillows:3,kos:2,serie:1,hearts:3,noHit:true,helped:false}, level)).toBe(100+750+100+50+300+500+100)
expect(computeScore({level:1,timeMs:60_000,bones:0,pillows:0,kos:0,serie:0,hearts:2,noHit:false,helped:true}, level)).toBe(0) // helped: kein Herzbonus, Zeit nie negativ
```
- [ ] **Step 3:** Test rot, implementieren, `npm test && npm run lint && npm run build` grün.
- [ ] **Step 4:** `docs/entwicklung.md` anlegen: Playwright startet nur ohne Bash-Sandbox, die Browser sind installiert. Commit `feat: Gerüst und Verträge`.

### Task 1: Simulation
**Files:** Create `src/sim/{sim,player,entities}.ts`; Test `tests/sim/*.test.ts`
**Consumes:** `types.ts`, `constants.ts`
**Produces:** `createSim(level: LevelDef): SimState` · `step(s: SimState, level: LevelDef, input: Input): SimState` (neuer Zustand, Eingabe unverändert) · `continueRun(s: SimState, level: LevelDef): SimState` · `toResult(s: SimState, level: LevelDef): RunResult`

- [ ] **Step 1: Tests**, je ein `it`, mit kleinen handgebauten Levels:
  - gehaltener Sprung erreicht 145 bis 155 px, nach 3 Ticks losgelassen unter 80 px
  - Tipp 6 Ticks nach der Kante springt, nach 7 nicht; auf Eis schon nach 1 nicht
  - Tipp 6 Ticks vor der Landung löst beim Aufsetzen einen Sprung von mindestens 48 px aus, keine Pirouette
  - Pirouette genau einmal pro Sprung, danach vy ≤ −396 (−420 plus ein Tick Schwerkraft), dauert 27 Ticks
  - Wand: `vx` wirksam 0, kein Herzverlust, Sprung aus dem Stand kommt über 2 Kacheln
  - Gerät von oben: k.o., vy ≤ −580, auch ohne gehaltenen Finger; seitlich: −1 Herz und 90 Ticks unverwundbar; in Pirouette: k.o.
  - offene Geschirrspülerklappe trifft von oben; Backofen trifft nur in Phase `aktiv`, davor 20 Ticks `warnung`
  - Einweg-Plattform von unten durchlässig, von oben fest; bewegte Plattform trägt Ronja mit
  - Sofa ohne gehaltenen Finger: Sprunghöhe über 200 px
  - drei k.o. ohne Bodenkontakt: `serie` 3; mit Landung dazwischen 0
  - Sturz: −1 Herz, `noHit` false, am letzten Checkpoint, Gesammeltes bleibt, besiegte Geräte bleiben weg, übrige am Startplatz
  - Checkpoint: 60 Ticks `schmust`, `timeMs` steht still, höchstens 3 Herzen, nur einmal
  - 0 Herzen: `leer`; `continueRun` → 3 Herzen, `helped` und `noHit === false`
  - Treffer und Checkpoint bzw. Ziel im selben Tick: Herzen unverändert (Review Focus 5)
  - `waitForTap`: Status `wartet`, bis `pressed`
  - 3000 Ticks mit gleicher Eingabefolge ergeben zweimal identischen Zustand
- [ ] **Step 2:** Rot, implementieren, grün. Zusatzprobe: im Mittel höchstens 10 µs pro `step` bei 80 Objekten (nur Objekte nahe bei Ronja bewegen).
- [ ] **Step 3:** Commit `feat: Spielsimulation`.

### Task 2: Levels und Bot
**Files:** Create `src/levels/*`, `src/sim/bot.ts`; Test `tests/levels/levelN.test.ts` (eine Datei je Level, damit Vitest sie gleichzeitig rechnet)
**Consumes:** `createSim`, `step`, `toResult`
**Produces:** `LEVELS: Record<LevelId, LevelDef>` · `parseLevel(meta, chunks: string[][]): LevelDef` · `solve(level: LevelDef, goal: { pillowId?: number; fromCheckpoint?: number; noHit: boolean; slack: number }): boolean[] | null` (Taste je Tick)

Levels sind ASCII-Abschnitte zu 11 Zeilen, aneinandergehängt. Zeichen: `#` Boden, `=` Einweg, `~` Wasser, `I` Eis, `S` Start, `o` Knochen, `K` Kissen, `C` Checkpoint, `Z` Ziel, `^` Sofa, `M` bewegte Plattform (±96 px waagrecht, 180 Ticks), `W` `T` `G` `B` Geräte, `.` leer.

- [ ] **Step 1: Tests für den Parser:** falsche Zeilenzahl, ungleiche Breite, unbekanntes Zeichen werfen Fehler mit Abschnitt und Zeile.
- [ ] **Step 2: Tests je Level:** Breite, Tempo und Checkpoint-Zahl nach Spec §5; genau 3 `K`, 1 `S`, 1 `Z`; `solve` mit `noHit: true` und `slack` 4 (Level 0 und 1) bzw. 2 (ab Level 2) findet eine Lösung; ebenso ab jedem Checkpoint. Jedes Kissen ist mit `slack: 0` erreichbar, gesucht nur im Abschnitt zwischen den Checkpoints.
- [ ] **Step 3:** Bot als Beam Search über `step`: Entscheid alle 4 Ticks, Zustände nach (x/8, y/8, vy/60, Pirouette frei, Kissen geholt) zusammenfassen, Breite 120. `slack` heisst: Jeder Weg wird dreifach mitgerechnet, Tipps um −slack, 0 und +slack Ticks verschoben, und gilt nur, wenn alle drei überleben. Ziel je Level unter 60 s, Vitest-Timeout 120 s.
- [ ] **Step 4:** Levels bauen. Rhythmus: Lehrstelle → Übung → Kombination → Ruhe mit Checkpoint. Knochen zeichnen die ideale Sprungkurve vor.
- [ ] **Step 5:** Grün, Commit je Level `feat: Level N …`.

### Task 3: Bestenliste, Speicher und Veröffentlichung
**Files:** Create `src/ui/{storage,bestenliste,teilen}.ts`, `.github/workflows/pages.yml`, `tools/pages-check.mjs`; Test `tests/ui/{storage,bestenliste,teilen}.test.ts`
**Consumes:** `types.ts`, `score.ts`
**Produces:**
```ts
export interface Profil { nick: string; unlocked: LevelId; stars: Partial<Record<LevelId, [boolean, boolean, boolean]>>; best: Partial<Record<LevelId, { score: number; at: number }>> }
export interface Save { version: 1; profile: Profil[]; aktiv: number; sound: boolean; storySeen: boolean }
export const storage: { get(): Save; update(p: Partial<Save>): void }
export function eintragen(p: Profil, r: RunResult, level: LevelDef, now: number): { profil: Profil; score: number; neuerBestwert: boolean }
export function rangliste(s: Save, ansicht: LevelId | 'gesamt'): { rang: number; nick: string; score: number; aktiv: boolean }[]
export function pruefeNick(nick: string, s: Save): 'ok' | 'kurz' | 'lang' | 'vergeben' | 'zeichen'
export function teilen(text: string, url: string): Promise<'geteilt' | 'kopiert' | 'abgebrochen' | 'fehler'>
```
Bis ein Name eingegeben ist, läuft das erste Profil mit leerem `nick`; es wird beim Benennen übernommen.

- [ ] **Step 1: Tests:** schlechteres und gleiches Resultat ändern den Bestwert nicht, auch bei doppeltem Aufruf (Review Focus 4); `gesamt` summiert Bestwerte; Gleichstand: früheres `at` vorn; Profile bleiben getrennt; Name in anderer Schreibweise → `vergeben`; `localStorage` wirft → Speicher bleibt für die Sitzung im RAM (Review Focus 3); beschädigtes JSON oder unbekannte Version → Standardwerte; Teilen abgebrochen ist kein Fehler.
- [ ] **Step 2:** Rot, implementieren, grün.
- [ ] **Step 3:** `pages.yml`: bei Push auf `main` `npm ci`, Lint, Tests ausser E2E, Build, `pages-check.mjs`, Deploy. Aufbau und Action-Versionen wie `~/projekte/hobby/anno-clone/.github/workflows/pages.yml` (nur lesen). `pages-check.mjs`: keine absoluten Pfade in `dist/`, kein Verweis auf fremde Hosts, Grösse ≤ 15 MB, keine Datei aus `fotos/`, keine EXIF-Daten.
- [ ] **Step 4:** Commit `feat: Bestenliste und Veröffentlichung`.

### Task 4: Darstellung und Eingabe
**Files:** Create `src/game/*`; Test `tests/ui/input.test.ts`, `tests/e2e/spiel.spec.ts`
**Consumes:** Simulation, `Manifest`
**Produces:** `startGame(parent: HTMLElement, cb: { onPause(grund: 'knopf'|'app'|'hochformat'): void; onFinish(r: RunResult): void; onEmpty(): void; onEvent(e: SimEvent): void }): GameHandle` mit `{ play(id: LevelId): void; pause(): void; resume(): void; continueRun(): void; destroy(): void }` · `class TapInput { down(id: number): void; up(id: number): void; cancelAll(): void; read(): Input }`

- [ ] **Step 1: Test `TapInput`:** zwei Finger → zweimal `pressed`, `down` bleibt bis beide oben sind; `cancelAll` löst; Tipp und Loslassen zwischen zwei Ticks geht nicht verloren.
- [ ] **Step 2:** `PlayScene`: Zeit ansammeln, feste Schritte, höchstens 5 pro Bild, Position dazwischen interpolieren. Bei `visibilitychange`, `blur` und Hochformat pausieren und Restzeit verwerfen (Review Focus 2).
- [ ] **Step 3:** `platzhalter.ts` zeichnet farbige Formen für alles, was im Manifest fehlt. So läuft das Spiel vor der Grafik.
- [ ] **Step 4:** `hud.ts`: Herzen, Knochen, Kissen, Serie, Pause-Knopf (sein Tipp löst keinen Sprung aus). Kamera: Ronja bei 30 % der Breite, senkrecht ruhig. Effekte: Staub, Herzchen, Punkte, leichtes Wackeln (aus bei `prefers-reduced-motion`). Entfernte Objekte wiederverwenden statt neu anlegen.
- [ ] **Step 5: E2E** (844 × 390, chromium und webkit): `window.__ronja` nur im Testmodus, spielt eine Tastenfolge ab. Prüfen: das Minilevel endet mit `ziel`; App-Wechsel mitten im Sprung ändert `tick` nicht; keine Konsolenfehler. Commit `feat: Spieldarstellung`.

### Task 5: Menüs
**Files:** Create `src/ui/{app.ts,style.css,screens/*.ts}`; Test `tests/e2e/menue.spec.ts`
**Consumes:** `GameHandle`, `stars`, alles aus Task 3
**Produces:** `startApp(root: HTMLElement): void`

- [ ] **Step 1:** Gestaltung festlegen: eigene Comic-Optik passend zur Blender-Grafik, Schrift und Farben als CSS-Variablen, Schrift lokal eingebunden oder Systemschrift.
- [ ] **Step 2:** Bildschirme nach Spec §9, dazu die Geschichte als HTML-Bildfolge (`screens/geschichte.ts`). Spitznamen immer über `textContent`. Texte höchstens zwei kurze Sätze.
- [ ] **Step 3: E2E mit Attrappe:** erster Start → Geschichte überspringen → Tutorial → Level 1 frei; Spitzname vergeben → verständlicher Hinweis; Name wechseln zeigt dessen Fortschritt; Teilen-Knopf; Hochformat → Dreh-Hinweis; alle Tippflächen ≥ 48 px auf 667 × 375. Commit `feat: Menüs und Bestenliste`.

### Task 6: Ronja in Blender
**Files:** Create `grafik/hund.py`, `grafik/hunde/{ronja,yuki,gaius,hera,ivy,tschiggi,ava}.json`, `public/assets/ronja*.webp`; `docs/referenz/ronja-blatt.png`
**Consumes:** `stil.py`, `packen.py`
**Produces:** `public/assets/teile/ronja.json`

Aufruf, ausserhalb der Bash-Sandbox (in ihr: Absturz beim Import):
`uv run --no-project --python 3.13 --with bpy==5.2.5 python grafik/hund.py ronja`
`docs/referenz/blender-machbarkeit.py` zeigt funktionierende Toon- und Kontur-Materialien. Cycles, 16 Samples, rund 0.2 s pro Bild bei 512 px.

- [ ] **Step 1:** Alle Fotos ansehen, Merkmale nach Spec §8 in `hunde/*.json` festhalten: Fellfarben mit Flächen, Fell-Länge, Ohrform und -farbe, Rute, Schnauzenlänge, Beinlänge zu Körper, Grösse, Geschirr, Kleidung. Ein Modell, sieben Parametersätze. Keine Personen oder Orte beschreiben.
- [ ] **Step 2:** Modell: zusammenhängender Körper (Metaballs oder Remesh, geglättet), Fellbüschel für die struppige Silhouette, Farbflächen, grosse Augen, Skelett. Kopf leicht zur Kamera gedreht, damit beide Ohren und das Gesicht sichtbar sind. Blick nach rechts, Seitenansicht mit leichter Drehung zur Kamera.
- [ ] **Step 3:** Standbild neben Fotos vergleichen, höchstens 5 Runden, bis Merkmal für Merkmal aus `ronja.json` erkennbar ist. Probe: Neben Yuki gestellt muss Ronja sofort zu unterscheiden sein (Ohren). **Dann dem Auftraggeber das Bild mit `SendUserFile` zeigen** und mit den übrigen Tasks weiterarbeiten.
- [ ] **Step 4:** Alle Animationen nach Spec §8. Lauf ist ein nahtloser Galopp, Pirouette eine volle Drehung auf den Hinterbeinen, `fenster` zeigt sie von hinten auf dem Sofa.
- [ ] **Step 4b:** Ronja mit Schwimmweste (gleiche Animationen) und die sechs Familienhunde, je nur sitzend und wedelnd mit 8 Bildern: `hund_<name>`.
- [ ] **Step 5:** Mit `packen.py` WebP-Atlanten und Manifest-Teil bauen; Pfoten in allen Laufbildern auf ±2 px gleicher Höhe. Kontrollblatt ansehen. Commit `feat: Ronja als 3D-Figur`.

### Task 7: Welt, Geräte, Menschen, Symbole
**Files:** Create `grafik/{menschen,geraete,welten,symbole}.py`, `public/assets/*`; `docs/referenz/welten-blatt.png`
**Consumes:** `stil.py`, `packen.py`
**Produces:** `public/assets/teile/welt.json` mit `sprites`, `worlds`, `story`, `ui`. Sprite-Namen: `EntityKind`, dazu `<gerät>_ko`, `backofen_warnung`, `backofen_aktiv`, `geschirrspueler_aktiv`, `checkpoint_umarmt`, `ziel_umarmt`, `decke`, `sofa_garten` (Liegestuhl), `plattform_bach` (Surfbrett). `hund_<name>` liefert Task 6 in `teile/ronja.json`

- [ ] **Step 1:** Geräte mit Comic-Gesicht, je Phase eigene Bilder; auf 60 px Breite unterscheidbar.
- [ ] **Step 2:** Zwei Menschen (Checkpoint, Ziel) mit offenen Armen, danach mit Ronja im Arm (Modell aus Task 6; bis es da ist, mit dem Hund aus dem Machbarkeitsskript, in Task 9 neu rendern). Frei erfunden, keine echten Personen nachbilden.
- [ ] **Step 3:** Sechs Welten nach den Motiven in Spec §8: 3 nahtlose Ebenen, Bodenteile, Deko. Das Haus als eigenes Modell, sichtbar im Garten und in der Geschichte. Hintergrund heller und blasser als die Spielebene, damit Gefahren auffallen.
- [ ] **Step 4:** Geschichte (4 Bilder, alle sieben Hunde im Schlussbild; Endfassung in Task 9 mit dem fertigen Modell), Symbole, App-Icon 192 und 512 px.
- [ ] **Step 5:** Test `grafik/pruefen.py`: linke und rechte Bildkante jeder Ebene stimmen überein, Grössenbudget eingehalten. Kontrollblatt ansehen. Commit `feat: Spielwelt in Blender`.

### Task 8: Ton
**Files:** Create `src/audio/audio.ts`; Test `tests/ui/audio.test.ts`
**Produces:** `audio: { unlock(): void; play(e: SimEvent['type']): void; music(w: WorldId | null): void; setEnabled(on: boolean): void }`

- [ ] **Step 1: Test** mit nachgebautem `AudioContext`: vor `unlock` kein Fehler; `setEnabled(false)` stoppt Musik; ohne WebAudio stumm statt Absturz; höchstens 8 Stimmen gleichzeitig.
- [ ] **Step 2:** Kurze erzeugte Geräusche je Ereignis, sechs einfache Musikschleifen (gleiches Thema, andere Tonart, Tempo steigt). Treffer klingt lustig statt hart. Commit `feat: Ton`.

### Task 9: Zusammenbau und Nachweise
**Files:** Modify `src/game/main.ts`; Create `public/{manifest.webmanifest,sw.js}`, `README.md`, `docs/entwicklung.md`, `tests/e2e/{komplett,offline}.spec.ts`

- [ ] **Step 1:** Alles verbinden, Umarmungen und Geschichte mit fertiger Ronja neu rendern. Test: jedes Manifest-Bild existiert, kein Platzhalter mehr aktiv.
- [ ] **Step 2: E2E komplett:** Bot spielt alle 6 Levels im gebauten Spiel unter dem Pfad `/ronja/`, danach stimmt die Gesamtwertung mit `computeScore` überein. Ein Test je Level, gleichzeitig.
- [ ] **Step 3: Offline:** Service Worker mit relativem Geltungsbereich, Assets versioniert. Test: nach erstem Laden Netz aus, Level 1 startet und speichert. Neue Version wird nach Neuladen aktiv.
- [ ] **Step 4: Sichtprüfung:** Screenshots aller Bildschirme und je 3 Stellen pro Level bei 667 × 375, 844 × 390, 915 × 412. Jedes ansehen: Ronja erkennbar, Gefahren lesbar, nichts unter der Notch, kein abgeschnittener Text. Mängel beheben.
- [ ] **Step 5: Leistung:** Grössenbudget als Test. Rechenzeit pro Bild (Simulation und Szenen-Update) bei vierfach gedrosselter CPU unter 8 ms im 95. Perzentil. Echte Bildrate lässt sich nur auf dem Handy prüfen, das gehört in den Schlussbericht (Task 10).
- [ ] **Step 6: Reviews gleichzeitig:** superpowers-Code-Review, `merge-reviewer`, `/security-review`. Befunde beheben, danach alle Tests, Lint und Build frisch.
- [ ] **Step 7:** Spec §12 Punkt für Punkt mit Nachweis abhaken. Was nicht erfüllt ist, wird behoben, nicht notiert.

### Task 10: Veröffentlichen (freigegeben, ohne Rückfrage)
- [ ] **Step 1:** Vorher prüfen: Spec §12 erfüllt, `git ls-files fotos` zeigt nur `README.md`, `git log -p` enthält weder Adresse, Artefakt-Link, Schlüssel noch private Mailadresse. Bei einem Fund nicht pushen, sondern bereinigen.
- [ ] **Step 2:** `gh repo create konstantinniedermann/ronja --public --source . --remote origin --push`, dann `gh api -X POST repos/konstantinniedermann/ronja/pages -f build_type=workflow`. Schlug der erste Lauf fehl, weil Pages noch aus war: neu starten. Lauf bis zum Ende verfolgen.
- [ ] **Step 3:** Gegen `https://konstantinniedermann.github.io/ronja/` prüfen, chromium und webkit gleichzeitig: Bot spielt Level 0 und 1, Bestwert nach Neuladen noch da, offline startbar, keine Konsolenfehler, keine fremden Anfragen.
- [ ] **Step 4:** Schlussbericht: Link, Homescreen-Anleitung für iPhone und Android, Nachweise, offene Punkte für die Probe auf dem Handy (flüssig? Tippen direkt? Ton? Schafft ein Kind Level 1?).
