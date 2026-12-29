import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBookNavigation } from '../src/book/application/navigation.js';
import { leafTarget, spread } from '../src/book/domain/spreadOrder.js';
import { createBookMotion } from '../src/book/application/motion.js';

test('navigation clamps at both covers and preserves the bookmark flag', () => {
  const changes = [];
  const book = createBookNavigation(5, change => changes.push(change));
  assert.equal(book.step, 0);
  assert.equal(book.lastStep, 7);
  book.turn(-1);
  assert.deepEqual(changes.at(-1), { changed: false, canGoBack: false, canGoForward: true });
  book.jumpTo(spread.projects);
  assert.equal(book.step, 4);
  assert.equal(book.viaBookmark, true);
  book.turn(1);
  assert.equal(book.step, 5);
  assert.equal(book.viaBookmark, false);
  book.turn(20);
  assert.equal(book.step, 7);
  assert.deepEqual(changes.at(-1), { changed: true, canGoBack: true, canGoForward: false });
  book.turn(1);
  assert.equal(changes.at(-1).changed, false);
});

test('leaves turn in order and both covers keep their boundary states', () => {
  const leaves = step => Array.from({ length: 5 }, (_, index) => leafTarget(step, index));
  assert.deepEqual(leaves(0), [0, 0, 0, 0, 0]);
  assert.deepEqual(leaves(spread.projects), [1, 1, 1, 0, 0]);
  assert.deepEqual(leaves(7), [1, 1, 1, 1, 1]);
});

test('bookmarks stagger the leaves and the front cover waits for the last leaf to return', () => {
  const book = createBookMotion(5);
  assert.equal(book.advance(spread.projects, true, .5).settled, false);
  assert.equal(book.front, .5);
  assert.equal(book.leaf(0), 0);
  book.advance(spread.projects, true, .5);
  assert.equal(book.leaf(0), .6);
  assert.equal(book.leaf(1), .6);
  book.advance(spread.projects, true, .5);
  assert.equal(book.leaf(2), 1);
  book.advance(0, false, .25);
  assert.equal(book.front, 1);
  assert.equal(book.leaf(1), 1);
  assert.equal(book.leaf(2), .7);
  for (let frame = 0; frame < 20; frame++) book.advance(0, false, .25);
  assert.equal(book.front, 0);
  assert.equal(book.advance(0, false, .25).settled, true);
});

test('the back cover finishes only after the leaves have reached it', () => {
  const book = createBookMotion(5);
  const lastStep = 7;
  book.advance(lastStep, false, .5);
  book.advance(lastStep, false, .5);
  assert.equal(book.back, 0);
  assert.equal(book.leaf(4), .6);
  book.advance(lastStep, false, .5);
  assert.equal(book.leaf(4), 1);
  assert.equal(book.back, 0);
  assert.equal(book.advance(lastStep, false, 1).settled, true);
  assert.equal(book.back, 1);
});
