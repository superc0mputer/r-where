import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  liveReport,
  liveSource,
  rejectReason,
} from '../src/server/clues/live';
import type { PostLike } from '../src/server/clues/live';
import {
  LAST_LIVE_KEY,
  lastLiveSource,
  rememberLive,
} from '../src/server/clues/last-live';
import { sourcesFor } from '../src/server/sources';
import { createGame } from '../src/server/game';
import { memoryStore } from '../src/server/store/memory';
import { pickPlaylist } from '../src/shared/playlist';

// Fake Reddit: every sub returns the same shape of posts. Never calls the API.
const post = (sub: string, i: number, over: Partial<PostLike> = {}): PostLike => ({
  id: `${sub}-${i}`,
  title: `A long enough title about something number ${i} in ${sub}`,
  permalink: `/r/${sub}/comments/${i}`,
  nsfw: false,
  spoiler: false,
  stickied: false,
  removed: false,
  ...over,
});
const topPosts = async (sub: string): Promise<PostLike[]> => [
  post(sub, 1),
  post(sub, 2, { nsfw: true }),
  post(sub, 3, { title: 'too short' }),
  post(sub, 4, { stickied: true }),
];
const failing = async (): Promise<PostLike[]> => {
  throw new Error('reddit down');
};

void test('live: rejectReason names the first rule a post breaks', () => {
  assert.equal(rejectReason(post('x', 1)), null);
  assert.equal(rejectReason(post('x', 1, { nsfw: true, spoiler: true })), 'nsfw');
  assert.equal(rejectReason(post('x', 1, { distinguishedBy: 'moderator' })), 'mod');
  assert.equal(rejectReason(post('x', 1, { title: 'five words is too short' })), 'short');
});

void test('live report: counts rejects, picks 5, redacts the sub name, saves nothing', async () => {
  let t = 1000;
  const report = await liveReport(topPosts, 'test-1', pickPlaylist, () => (t += 250));
  assert.equal(report.subs.length, 15);
  assert.equal(report.raw, 60);
  assert.deepEqual(report.rejected, { nsfw: 15, short: 15, stickied: 15 });
  assert.equal(report.usable, 15);
  assert.equal(report.picks.length, 5);
  assert.equal(report.ms, 250);
  for (const p of report.picks) assert.ok(!p.title.includes(` ${p.sub}`), p.title);
});

void test('last live: a good live pool is kept and fills the next day when live fails', async () => {
  const store = memoryStore();
  const good = createGame(
    store,
    sourcesFor('live', rememberLive(liveSource(topPosts), store), lastLiveSource(store)),
  );
  const day1 = await good.ensureDay('2026-12-08');
  assert.equal(day1.mode, 'live');
  assert.ok(await store.get(LAST_LIVE_KEY));

  const down = createGame(
    store,
    sourcesFor('live', rememberLive(liveSource(failing), store), lastLiveSource(store)),
  );
  const day2 = await down.ensureDay('2026-12-09');
  assert.equal(day2.mode, 'live');
  assert.equal(day2.clues.length, 5);
  const used = new Set(day1.clues.map((c) => c.id));
  for (const c of day2.clues) assert.ok(!used.has(c.id), `reused ${c.id}`);
});

void test('last live: with no saved pool the chain still falls back to sample clues', async () => {
  const store = memoryStore();
  const game = createGame(
    store,
    sourcesFor('live', rememberLive(liveSource(failing), store), lastLiveSource(store)),
  );
  const day = await game.ensureDay('2026-12-08');
  assert.equal(day.mode, 'fake');
  assert.equal(await store.get(LAST_LIVE_KEY), undefined);
});

void test('redact: split and alias names, leading tags, markdown in bodies', async () => {
  const { redact, stripMarkdown, subNames } = await import('../src/shared/redact');
  assert.equal(redact('If only life was Stardew Valley...', 'StardewValley'), 'If only life was …...');
  assert.equal(redact('[OT] I was told I was going to be a F1 driver', 'formula1'), 'I was told I was going to be a … driver');
  assert.equal(redact('Buffet workers of Reddit, what did you see?', 'AskReddit'), 'Buffet workers …, what did you see?');
  assert.equal(redact('Best home-improvement tip ever', 'HomeImprovement'), 'Best … tip ever');
  assert.equal(redact('A plain title stays the same', 'golf'), 'A plain title stays the same');
  assert.deepEqual(subNames('StardewValley'), ['Stardew Valley', 'StardewValley']);
  assert.equal(stripMarkdown('# The Demo Is Live\n\n**Free** on [Steam](https://x.y)'), 'The Demo Is Live Free on Steam');
});

void test('live: grim posts are rejected even without an NSFW flag', () => {
  assert.equal(rejectReason(post('news', 1, { title: 'Firefighter arrested for alleged kidnapping, police say today' })), 'grim');
  assert.equal(rejectReason(post('news', 1, { title: 'Two people died in the outbreak, state reports' })), 'grim');
  assert.equal(rejectReason(post('news', 1, { body: 'he was killed' })), 'grim');
  assert.equal(rejectReason(post('golf', 1, { title: 'Deadline for the club championship entry is today' })), null);
});

void test('redact: no leading ellipsis after a removed acronym, no raw links', async () => {
  const { redact, stripMarkdown } = await import('../src/shared/redact');
  assert.equal(redact("LPT: If you damage a library book, bring it back", 'LifeProTips'), 'If you damage a library book, bring it back');
  assert.equal(redact('ELI5: How do they extract caffeine?', 'explainlikeimfive'), 'How do they extract caffeine?');
  assert.equal(stripMarkdown('Announcement on IG: https://www.instagram.com/p/abc then more'), 'Announcement on IG: then more');
});

void test('live: swearing is filtered and single-asterisk emphasis is stripped', async () => {
  const { stripMarkdown } = await import('../src/shared/redact');
  assert.equal(rejectReason(post('ChatGPT', 1, { title: 'HOLY SHIT my usage limits have been reverted today' })), 'grim');
  assert.equal(stripMarkdown("That's the tip. It smells *really* bad."), "That's the tip. It smells really bad.");
  assert.equal(stripMarkdown('2 * 3 * 4 is a sum'), '2 * 3 * 4 is a sum');
});

void test('grim: harmless titles with dark-sounding words pass; only the visible body counts', () => {
  for (const title of [
    'Dead Space remake is amazing and everyone should play',
    'Why Kill Bill vol 1 is a great movie to watch',
    'Cancer Research UK raises record funds this year again',
    'Moby Dick death scene is a classic of literature here',
  ])
    assert.equal(rejectReason(post('x', 1, { title })), null, title);
  const longBody = `${'harmless words '.repeat(20)} and at the very end he died`;
  assert.equal(rejectReason(post('x', 1, { body: longBody })), null);
});

void test('redact: hyphenated names keep their meaning, __init__.py survives', async () => {
  const { redact, stripMarkdown } = await import('../src/shared/redact');
  assert.equal(redact('Pokémon-based cards are back', 'pokemon'), '…-based cards are back');
  assert.equal(stripMarkdown('Edit __init__.py and __bold__ words'), 'Edit __init__.py and bold words');
});

void test('last live: a degraded live run never replaces a good saved pool', async () => {
  const store = memoryStore();
  await rememberLive(liveSource(topPosts), store).candidates('2026-12-08');
  const good = await store.get(LAST_LIVE_KEY);
  const answered = new Set<string>();
  const fewSubs = async (sub: string): Promise<PostLike[]> => {
    if (answered.size < 2) answered.add(sub);
    return answered.has(sub) ? [post(sub, 1), post(sub, 5), post(sub, 6)] : [];
  };
  await rememberLive(liveSource(fewSubs), store).candidates('2026-12-09');
  assert.equal(await store.get(LAST_LIVE_KEY), good);
});

void test('last live: a pool older than 3 days is not served', async () => {
  const store = memoryStore();
  await rememberLive(liveSource(topPosts), store, () => new Date('2026-12-01T00:00:00Z')).candidates('2026-12-01');
  const fresh = await lastLiveSource(store, () => new Date('2026-12-03T00:00:00Z')).candidates('2026-12-03');
  const stale = await lastLiveSource(store, () => new Date('2026-12-05T00:00:00Z')).candidates('2026-12-05');
  assert.ok(fresh.length >= 5);
  assert.equal(stale.length, 0);
});
