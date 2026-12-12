// Ranges are zero-based and half-open. No DOM or timers are needed to test the policy.
export function visibleRange(scrollTop, height, rowStep, gap, columns, count) {
  const firstRow = Math.max(0, Math.floor((scrollTop + gap) / rowStep));
  const endRow = Math.ceil((scrollTop + height) / rowStep);
  return [firstRow * columns, Math.min(count, endRow * columns)];
}

export function priorities(first, end, count, margin) {
  const ids = Array.from({ length: end - first }, (_, i) => first + i);
  for (let k = 0; k < margin; k++) {
    if (end + k < count) ids.push(end + k);
    if (first - k - 1 >= 0) ids.push(first - k - 1);
  }
  return ids;
}

export class LoadQueue {
  constructor({ count, limit, strategy, margin }) {
    if (!Number.isInteger(limit) || limit < 1) throw new RangeError("Invalid concurrency");
    if (!["sequential", "viewport"].includes(strategy)) throw new RangeError("Unknown strategy");
    this.count = count;
    this.limit = limit;
    this.strategy = strategy;
    this.margin = margin;
    this.ready = new Set();
    this.active = new Map();
    this.cancelled = 0;
    this.order = [];
    this.elapsed = null;
  }

  move(first, end, now) {
    if (first === this.first && end === this.end) return;
    if (first < 0 || end > this.count || first >= end) throw new RangeError("Invalid window");
    this.first = first;
    this.end = end;
    this.started = now;
    this.elapsed = null;
    this.order = this.strategy === "sequential"
      ? priorities(0, this.count, this.count, 0)
      : priorities(first, end, this.count, this.margin);
    this.#schedule(now);
  }

  finish(job, now) {
    // The same tile can be requested again after cancellation. Identity matters.
    if (this.active.get(job.id) !== job) return false;
    this.active.delete(job.id);
    this.ready.add(job.id);
    this.#schedule(now);
    return true;
  }

  #schedule(now) {
    const wanted = new Set();
    for (const id of this.order) {
      if (!this.ready.has(id)) wanted.add(id);
      if (wanted.size === this.limit) break;
    }
    for (const id of this.active.keys()) {
      if (!wanted.has(id)) {
        this.active.delete(id);
        this.cancelled++;
      }
    }
    for (const id of wanted) {
      if (!this.active.has(id)) this.active.set(id, { id });
    }
    if (this.elapsed !== null) return;
    for (let id = this.first; id < this.end; id++) {
      if (!this.ready.has(id)) return;
    }
    this.elapsed = now - this.started;
  }
}
