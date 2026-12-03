# Binaries by path: the folder name "r:where" contains ':' which breaks npm's PATH.
BIN := ./node_modules/.bin
BASE_URL ?= http://localhost:5174

.PHONY: install dev preview check test eval deploy smoke atlas

install:          ## install dependencies
	npm install --no-fund

dev:              ## live playtest on Reddit (needs `npm run login` once)
	$(BIN)/devvit playtest

preview:          ## local webview + API with fake clues, no Reddit needed
	$(BIN)/vite build && $(BIN)/tsx scripts/preview.ts

atlas:            ## rebuild src/shared/atlas.json from scripts/atlas-source.json
	$(BIN)/tsx scripts/build-atlas.ts

check:            ## types, lint, tests (CLUE_MODE=fake), build
	npm run check

test:
	npm test

eval:             ## placeholder until evals/ has a runner (phase 4)
	@echo "No eval runner yet. See evals/README.md." && exit 1

deploy: check     ## upload a new app version to Reddit
	$(BIN)/devvit upload

smoke:            ## one full day against a running preview or BASE_URL
	scripts/smoke.sh $(BASE_URL)
