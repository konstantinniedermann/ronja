// Vertrag zwischen Menüs (src/ui/app.ts) und Spieldarstellung (src/game/main.ts). Ohne Phaser.
import type { LevelId, RunResult, SimEvent } from '../shared/types'

export interface GameCallbacks {
  /** Kommt es statt `onLaden(1)`, liess sich das Level nicht laden. */
  onPause(grund: 'knopf' | 'app' | 'hochformat'): void
  /** Genau einmal je Lauf, sobald Ronja das Ziel berührt: Das Resultat steht fest und soll jetzt gespeichert werden. */
  onZiel(r: RunResult): void
  /** Dasselbe Resultat nach der Feier: jetzt zeigen. Bleibt aus, wer vorher geht. */
  onFinish(r: RunResult): void
  onEmpty(): void
  /** Die Menüs spielen dazu den Ton ab. */
  onEvent(e: SimEvent): void
}

export interface GameHandle {
  /** Startet das Level von vorn und läuft sofort, auch aus der Pause heraus. `gefunden`: Kissen früherer Läufe. */
  play(id: LevelId, optionen?: { gefunden?: readonly number[] }): void
  /** Hält an, ohne `onPause` zu melden. Mehrfach aufrufbar. Während des Ladens gilt es, sobald geladen ist. */
  pause(): void
  /** Mitten im Lauf geht es erst nach einem kurzen Countdown weiter. */
  resume(): void
  /** Nach `onEmpty`: weiter am letzten Checkpoint mit vollen Herzen. */
  continueRun(): void
  destroy(): void
}

export interface StartOptionen {
  /** Ladefortschritt 0..1 nach jedem `play`. 1 kommt immer vor einem `onPause` und heisst: Das Level beginnt. */
  onLaden?(anteil: number): void
}

export type StartGame = (parent: HTMLElement, cb: GameCallbacks, optionen?: StartOptionen) => GameHandle
