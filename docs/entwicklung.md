# Entwicklung
`make help` zeigt alle Befehle.

- **Playwright** startet nur ohne Bash-Sandbox. Die Browser (Chromium, WebKit) sind installiert. In parallelen Worktrees je einen eigenen Port setzen: `RONJA_PORT=4181 npm run e2e`. Die veröffentlichte Seite prüft `RONJA_URL=https://… npx playwright test`.
- **Blender** startet nur ohne Bash-Sandbox, immer über `grafik/blender.sh <skript>`. Eine Sperre lässt über alle Worktrees höchstens einen Lauf gleichzeitig zu, weitere warten.
- **Testzugang:** Mit `?test` in der Adresse gibt es `window.__ronja` (Vertrag `TestApi` in `src/shared/types.ts`).
- **Massstab:** 2 Bildpixel = 1 Weltpixel, Standlinie 16 Bildpixel über dem unteren Bildrand. Einzelheiten in `src/shared/types.ts`.
