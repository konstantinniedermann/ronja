# ADR 0001: Techstack
Status: angenommen

**Entscheidung:** Browser-Spiel mit TypeScript, Vite und Phaser 4. Blender (`bpy`) rendert die 3D-Modelle vorab zu Einzelbildern. Ausgeliefert wird statisch über GitHub Pages, die Bestenliste liegt auf dem Gerät.

**Alternativen**
- *Echtzeit-3D (Three.js):* freie Kamera, aber mehr Last auf einfachen Handys, und der Comic-Look mit Kontur ist schwerer stabil zu halten. Die Kamera ist hier ohnehin fest.
- *Native App:* braucht App Store und Installation, ein Link genügt nicht.
- *Eigener Server auf Fly.io:* gäbe eine gemeinsame Online-Bestenliste, kostet aber laufend und braucht Wartung. Vom Auftraggeber zugunsten von GitHub Pages verworfen.
- *Phaser-Physik:* nicht bildgenau wiederholbar. Eine eigene kleine Simulation lässt sich per Bot auf Schaffbarkeit prüfen.

**Folgen:** Neue Hundeposen brauchen einen Render-Lauf. Vergleiche zwischen Geräten gehen nur über «Resultat teilen». Eine Online-Bestenliste liesse sich später ergänzen.
