# ADR 0001: Techstack
Status: vorgeschlagen, gilt mit Freigabe der Spezifikation

**Entscheidung:** Browser-Spiel mit TypeScript, Vite und Phaser 4. Blender (`bpy`) rendert die 3D-Modelle vorab zu Einzelbildern. Server mit Node-Bordmitteln (`node:http`, `node:sqlite`) auf Fly.io.

**Alternativen**
- *Echtzeit-3D (Three.js):* freie Kamera, aber mehr Last auf einfachen Handys, und der Comic-Look mit Kontur ist schwerer stabil zu halten. Die Kamera ist hier ohnehin fest.
- *Native App:* braucht App Store und Installation, ein Link genügt nicht.
- *GitHub Pages:* gratis und einfach, liefert aber nur feste Dateien aus. Die gemeinsame Bestenliste braucht einen Dienst, der Resultate annimmt und prüft. Pages plus separater Server wären zwei Orte statt einem.
- *Phaser-Physik:* nicht bildgenau wiederholbar. Eine eigene kleine Simulation lässt sich per Bot auf Schaffbarkeit prüfen.

**Folgen:** Neue Hundeposen brauchen einen Render-Lauf. Der Server hat keine Laufzeit-Abhängigkeiten.
