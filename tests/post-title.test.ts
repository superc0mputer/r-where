import assert from 'node:assert/strict';
import test from 'node:test';
import { TEASER_MAX, postTitle } from '../src/shared/post-title';

void test('post title teases the first live clue', () => {
  assert.equal(
    postTitle('2026-12-08', { title: 'My sourdough finally rose', mode: 'live' }),
    'Where was this posted? “My sourdough finally rose”',
  );
});

void test('post title never shows a sample clue', () => {
  const t = postTitle('2026-12-08', { title: 'Grinding noise', mode: 'fake' });
  assert.ok(!t.includes('Grinding'));
  assert.ok(t.includes('2026-12-08'));
  assert.ok(postTitle('2026-12-08', undefined).includes('2026-12-08'));
});

void test('post title clips long clues at a word, within Reddit’s limit', () => {
  const long = 'word '.repeat(80);
  const t = postTitle('2026-12-08', { title: long, mode: 'cached' });
  const teaser = t.slice(t.indexOf('“') + 1, t.indexOf('”'));
  assert.ok(teaser.length <= TEASER_MAX);
  assert.ok(teaser.endsWith('word…'));
  assert.ok(t.length <= 300);
});

void test('post title drops a leading ellipsis and never splits an emoji', () => {
  assert.equal(
    postTitle('2026-12-08', { title: '… crumb help', mode: 'live' }),
    'Where was this posted? “crumb help”',
  );
  const t = postTitle('2026-12-08', { title: '🍞'.repeat(200), mode: 'live' });
  assert.ok(!/[\uD800-\uDBFF]…/.test(t));
});
