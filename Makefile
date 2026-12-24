.DEFAULT_GOAL := help
.PHONY: help dev build test e2e schau lint format gemeinsam grafik handy

BLENDER := grafik/blender.sh
ORDNER ?= test-results/schau

help: ## Alle Befehle anzeigen
	@grep -E '^[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-10s\033[0m %s\n", $$1, $$2}'

dev: ## Entwicklungsserver starten
	npm run dev

build: ## Spiel nach dist/ bauen
	npm run build

test: ## Schnelle Tests (Simulation, Levels, Logik)
	npm test

e2e: ## Spiel im Browser prüfen (Chromium und WebKit, ohne Bash-Sandbox)
	npm run e2e

schau: ## Bildschirmfotos zum Durchsehen (ORDNER=…, FILTER="level3 844", ohne Bash-Sandbox)
	node tools/schau.mjs $(ORDNER) $(FILTER)

lint: ## Typen, ESLint und Formatierung prüfen
	npm run lint

format: ## Code formatieren
	npm run format

gemeinsam: ## src/gemeinsam in ronja-td angleichen (NACH=<Ordner>) oder nur vergleichen (VERGLEICHE=<Ordner>)
	node tools/gemeinsam.mjs $(if $(VERGLEICHE),--vergleiche $(VERGLEICHE),$(if $(NACH),--nach $(NACH)))

grafik: ## Alle Bilder neu rendern und packen (dauert, ohne Bash-Sandbox)
	$(BLENDER) grafik/hund.py alle
	$(BLENDER) grafik/geraete.py
	$(BLENDER) grafik/menschen.py
	$(BLENDER) grafik/welten.py
	$(BLENDER) grafik/symbole.py
	$(BLENDER) grafik/geschichte.py
	$(BLENDER) grafik/kapitel.py
	$(BLENDER) grafik/karte.py
	uv run --no-project --python 3.13 --with pillow python grafik/packen.py
	uv run --no-project --python 3.13 --with pillow python grafik/pruefen.py
	uv run --no-project --python 3.13 --with pillow python grafik/montage.py

handy: ## Spiel bauen und im WLAN zeigen (Adresse «Network» am Handy öffnen)
	npm run build
	npx vite preview --base /ronja-jr/ --host
