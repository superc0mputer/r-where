# Evals (from phase 4)

Planned per hack-build part C. Nothing measured yet; no numbers from here are public until they are in CLAIMS.md.

- `scenarios/*.yaml`: clue sets (easy/medium/hard, generic titles, acronym-heavy, image-only) and simulated players (region-right, random, centre-pinner).
- Runner: `make eval MODE=cached|live N=<n>` writes `results/<date>-<commit>.json`.
- Baseline: the obvious version (pick 5 random top posts, no filters, no redaction) on the same days.
- Metrics: share of clues where a region-right guess scores more than a random pin (fairness), share of clues leaking the sub name after redaction, pins in the right region from playtests.
