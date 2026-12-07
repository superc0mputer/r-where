/**
 * Writes measured subscriber counts into scripts/atlas-source.json (issue #28).
 *
 * 1. On Reddit, in the demo sub's mod menu: "r/wheredaily: measure atlas".
 * 2. Save the log: `devvit logs wheredaily > measure.log` (the line starts with ATLAS_MEMBERS).
 * 3. `./node_modules/.bin/tsx scripts/apply-members.ts measure.log`, then `make atlas`.
 *
 * members = subscribers in millions, 2 significant figures. Subs without a
 * count keep their hand estimate and are listed. Edits the lines in place so
 * the hand formatting stays.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { MEMBERS_LOG_PREFIX } from '../src/server/measure';
import type { MembersMeasurement } from '../src/server/measure';

const SOURCE = 'scripts/atlas-source.json';

export const toMillions = (subscribers: number): number =>
  Number((subscribers / 1e6).toPrecision(2));

export const parseLog = (log: string): MembersMeasurement => {
  const lines = log.split('\n').filter((l) => l.includes(MEMBERS_LOG_PREFIX));
  const last = lines.at(-1);
  if (!last) throw new Error(`no line with ${MEMBERS_LOG_PREFIX.trim()} found`);
  const json = last.slice(
    last.indexOf(MEMBERS_LOG_PREFIX) + MEMBERS_LOG_PREFIX.length,
  );
  const parsed: MembersMeasurement = JSON.parse(json);
  return parsed;
};

export const applyMembers = (
  source: string,
  m: MembersMeasurement,
): { text: string; updated: number; missing: string[] } => {
  const counts = new Map(
    Object.entries(m.counts).map(([k, v]) => [k.toLowerCase(), v]),
  );
  let updated = 0;
  const missing: string[] = [];
  const text = source
    .split('\n')
    .map((line) => {
      const sub = /"sub": "([^"]+)"/.exec(line)?.[1];
      if (!sub) return line;
      const n = counts.get(sub.toLowerCase());
      // 0 means Reddit hid the count (private or quarantined): keep the estimate.
      if (typeof n !== 'number' || n <= 0) {
        missing.push(sub);
        return line;
      }
      updated++;
      return line.replace(/"members": [0-9.eE+-]+/, `"members": ${toMillions(n)}`);
    })
    .join('\n')
    .replace(
      /"note": "[^"]*"/,
      `"note": "Our own hand-made atlas source (ADR 0002, ADR 0005). members = subscriber count in millions (2 significant figures), measured from the Reddit API on ${m.measuredAt.slice(0, 10)} by scripts/apply-members.ts (issue #28). near = subs that should share a border, picked by hand. Continent x/y place the continents on the 1000 x 700 map; stretch/angle shape them."`,
    );
  return { text, updated, missing };
};

const main = () => {
  const logFile = process.argv[2];
  if (!logFile) throw new Error('usage: apply-members.ts <devvit log file>');
  const m = parseLog(readFileSync(logFile, 'utf8'));
  const { text, updated, missing } = applyMembers(
    readFileSync(SOURCE, 'utf8'),
    m,
  );
  writeFileSync(SOURCE, text);
  console.log(`updated ${updated} subs from ${m.measuredAt}`);
  if (missing.length) console.log(`kept hand estimate: ${missing.join(', ')}`);
};

if (process.argv[1]?.endsWith('apply-members.ts')) main();
