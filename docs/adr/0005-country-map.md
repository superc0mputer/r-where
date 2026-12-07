# 0005. The atlas is a country map: subs are countries, regions are continents
Status: accepted (2026-12-03, architect; issue #26)
## Context
The v0 atlas drew each region as an ellipse with dots, which didn't read as a map. Players should see a world: one country per sub, sized by its audience, with related subs next to each other and topics as continents.
## Decision
- Hand-written source `scripts/atlas-source.json`: regions (name, centre, stretch, angle), subs (region, `members` in millions, `near` links). `make atlas` (`scripts/build-atlas.ts`) turns it into `src/shared/atlas.json`. The script is deterministic, and a test checks the committed file matches its output.
- Geometry is a hex grid (`src/shared/hexgrid.ts`, about 7,700 cells). Corners and edge midpoints are jittered by a hash of their lattice position, so neighbours share exactly the same border line. The JSON holds only the cell owners (run-length encoded, about 23 KB), and client and server build the outlines from them at load.
- Country area ∝ √members, with a 6-cell minimum. Linear area would make a 0.3M sub invisible next to a 66M one, so we trade strict proportionality for tappable small countries.
- Continents grow from their centres with noise and keep at least two cells of sea between them. Inside a continent, seeds start from a force layout that pulls `near` subs together, then a hill-climb swaps seeds to maximise touching `near` pairs, minus size error and border length.
- `members` are subscriber counts measured from the Reddit API (issue #28: mod menu "measure atlas", then `scripts/apply-members.ts`), in millions with 2 significant figures, a snapshot from the day measured. They are never shown as numbers.
- Scoring: a pin inside the true country gets full points; otherwise points fall off with distance to the country's label point (same decay, but no exact-hit radius, so a pin in a neighbouring country never scores the maximum). `nearest` in the contract now means the country under the pin, or the nearest one at sea. Types are unchanged.
- Look: Reddit colours replace the paper-atlas look (see DESIGN.md).
## Consequences
Adding subs (#9) is only a source edit plus `make atlas`. Sizes are relative within a continent and only approximate (bigger ≥ smaller at 2×, strictly bigger at 3×, tested). The map file holds no third-party data (ADR 0002).
