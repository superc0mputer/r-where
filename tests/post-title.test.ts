import assert from 'node:assert/strict';
import test from 'node:test';
import { FIRST_DAY, dayNumber, postTitle } from '../src/shared/post-title';

void test('post title: "Where Daily #N - <weekday, month day, year>"', () => {
  assert.equal(postTitle(FIRST_DAY), 'Where Daily #1 - Tuesday, December 8, 2026');
  assert.equal(postTitle('2026-12-09'), 'Where Daily #2 - Wednesday, December 9, 2026');
  assert.equal(postTitle('2027-01-01'), 'Where Daily #25 - Friday, January 1, 2027');
});

void test('day number counts whole UTC days and never drops below 1', () => {
  assert.equal(dayNumber('2026-12-08'), 1);
  assert.equal(dayNumber('2027-12-08'), 366);
  assert.equal(dayNumber('2026-12-01'), 1);
});
