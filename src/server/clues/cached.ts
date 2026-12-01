import type { ClueSource } from '../ports';
import type { Clue } from '../../shared/clue';
import demo from '../../shared/fixtures/demo-day.json';

type Entry = {
  sub: string;
  title: string;
  body?: string | null;
  permalink?: string | null;
};

/** Real posts curated by hand, bundled with the app (no network needed). */
export const cachedSource = (
  entries: Entry[] = demo.clues as Entry[],
): ClueSource => ({
  mode: 'cached',
  candidates: async () =>
    entries.map((e, i): Clue => ({
      id: `cached-${i}`,
      sub: e.sub,
      title: e.title,
      body: e.body ?? null,
      permalink: e.permalink ?? null,
      mode: 'cached',
    })),
});
