import test from "node:test";
import assert from "node:assert/strict";
import { LoadQueue, visibleRange, priorities } from "../public/queue.js";

const queue = (strategy = "viewport", limit = 2) =>
  new LoadQueue({ count: 120, limit, strategy, margin: 3 });

test("the pixel interval excludes a row's gap but includes partially visible tiles", () => {
  const at = top => visibleRange(top, 208, 108, 8, 3, 120);
  assert.deepEqual(at(0), [0, 6]);
  assert.deepEqual(at(8), [0, 6]);
  assert.deepEqual(at(9), [0, 9]);
  assert.deepEqual(at(100), [3, 9]);
  assert.deepEqual(at(4104), [114, 120]);
});

test("the visible range precedes prefetch, alternating after and before without duplicates", () => {
  assert.deepEqual(priorities(4, 7, 12, 3), [4, 5, 6, 7, 3, 8, 2, 9, 1]);
  assert.deepEqual(priorities(0, 2, 4, 3), [0, 1, 2, 3]);
  assert.deepEqual(priorities(3, 4, 4, 3), [3, 2, 1, 0]);
});

test("a late response cannot complete a later request for the same tile", () => {
  const q = queue();
  q.move(0, 6, 0);
  const stale = q.active.get(0);
  q.move(90, 96, 20);
  q.move(0, 6, 30);
  assert.equal(q.cancelled, 4);
  assert.equal(q.finish(stale, 40), false);
  assert.equal(q.ready.has(0), false);
  assert.equal(q.finish(q.active.get(0), 41), true);
});

test("overlap keeps an in-flight visible request and evicts a speculative one", () => {
  const q = queue();
  q.move(12, 13, 1);
  const retained = q.active.get(13);
  q.move(13, 15, 2);
  assert.equal(q.active.get(13), retained);
  assert.deepEqual([...q.active.keys()], [13, 14]);
  assert.equal(q.cancelled, 1);
});

test("completion time is based on all visible jobs, excludes prefetch, and resets on a cache hit", () => {
  const q = queue();
  q.move(60, 62, 10);
  q.finish(q.active.get(61), 30);
  assert.equal(q.elapsed, null);
  q.finish(q.active.get(60), 38);
  assert.equal(q.elapsed, 28);
  q.finish(q.active.get(62), 70);
  assert.equal(q.elapsed, 28);
  q.move(61, 63, 90);
  assert.equal(q.elapsed, 0);
});

test("sequential scheduling stays in input order across jumps", () => {
  const q = queue("sequential");
  q.move(45, 48, 0);
  const original = q.active.get(1);
  q.move(114, 120, 12);
  q.finish(original, 15);
  assert.deepEqual([...q.active.keys()], [0, 2]);
  assert.equal(q.cancelled, 0);
});

test("both strategies bound work in flight and eventually settle", () => {
  for (const limit of [1, 2, 4, 8]) {
    for (const mode of ["sequential", "viewport"]) {
      const q = queue(mode, limit);
      q.move(57, 63, 0);
      let clock = 0;
      while (q.active.size) {
        assert.ok(q.active.size <= limit);
        assert.ok(clock < 120);
        q.finish([...q.active.values()].at(-1), ++clock);
      }
      assert.equal(q.ready.size, mode === "sequential" ? 120 : 12);
      assert.notEqual(q.elapsed, null);
    }
  }
});
