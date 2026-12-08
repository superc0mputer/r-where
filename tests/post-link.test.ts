import assert from 'node:assert/strict';
import test from 'node:test';
import { postUrl, redditPermalink } from '../src/shared/post-link';

void test('post link: only Reddit post paths are kept (ADR 0008)', () => {
  const ok = '/r/Plumbing/comments/abc123/water_heater/';
  assert.equal(redditPermalink(ok), ok);
  assert.equal(postUrl(ok), `https://www.reddit.com${ok}`);
  for (const bad of [
    'https://evil.example/r/x/comments/1/',
    '//evil.example/r/x/comments/1/',
    '/r/x/../../evil',
    '/user/someone/',
    '/r/x/comments/1/?next=https://evil.example',
    'javascript:alert(1)',
    '',
    null,
    42,
  ]) {
    assert.equal(redditPermalink(bad), null, String(bad));
  }
  assert.equal(postUrl(null), null);
  assert.equal(postUrl('https://reddit.com.evil.example/r/x/comments/1/'), null);
});
