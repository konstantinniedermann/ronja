// Vertrag zwischen Spiel und Menüs.
import type { LevelId, RunResult, SimEvent } from '../shared/types'

export interface GameCallbacks {
  onPause(grund: 'knopf' | 'app' | 'hochformat'): void
  onFinish(r: RunResult): void
  onEmpty(): void
  onEvent(e: SimEvent): void
}

export interface GameHandle {
  play(id: LevelId): void
  pause(): void
  resume(): void
  continueRun(): void
  destroy(): void
}
