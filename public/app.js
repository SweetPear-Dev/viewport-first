import { LoadQueue, visibleRange } from "./queue.js";
import { landscape } from "./landscape.js";

const count = 120;
const select = id => document.getElementById(id);
const position = select("position");
const limit = select("limit");
const jumps = document.querySelectorAll("[data-jump]");
const panels = ["sequential", "viewport"].map(createPanel);
let columns, rowStep, gap, height, first, end, scrollTop = 0;

function createPanel(strategy) {
  const root = document.querySelector("." + strategy);
  root.append(select("content").content.cloneNode(true));
  const gallery = root.querySelector(".gallery");
  const track = root.querySelector(".track");
  gallery.setAttribute("aria-label", root.querySelector("h2").textContent + " 이미지 목록");
  gallery.style.height = "190px";
  const tiles = Array.from({ length: count }, (_, id) => {
    const tile = document.createElement("div");
    tile.className = "tile";
    const label = document.createElement("small");
    label.textContent = String(id + 1).padStart(3, "0");
    tile.append(label);
    gallery.append(tile);
    const bar = document.createElement("i");
    track.append(bar);
    return { tile, bar };
  });
  const marker = document.createElement("i");
  marker.className = "window";
  track.append(marker);
  gallery.addEventListener("scroll", () => {
    if (gallery.scrollTop !== scrollTop) moveTo(gallery.scrollTop);
  });
  return { root, strategy, gallery, tiles, marker, timers: new Map(), time: root.querySelector("strong") };
}

function sync(panel, now) {
  const { queue, timers, root, tiles, marker } = panel;
  for (const [job, timer] of timers) {
    if (queue.active.get(job.id) !== job) {
      clearTimeout(timer);
      timers.delete(job);
    }
  }
  for (const job of queue.active.values()) {
    if (timers.has(job)) continue;
    const delay = 160 + (job.id * 37) % 81;
    const timer = setTimeout(() => {
      const time = performance.now();
      if (queue.finish(job, time)) sync(panel, time);
    }, delay);
    timers.set(job, timer);
  }
  tiles.forEach(({ tile, bar }, id) => {
    const status = queue.ready.has(id) ? "ready" : queue.active.has(id) ? "busy" : "";
    if (bar.className !== status) {
      bar.className = status;
      tile.className = "tile " + status;
    }
    // Only the current viewport needs canvas backing stores.
    const draw = id >= first && id < end && status === "ready";
    const canvas = tile.firstElementChild;
    if (draw && canvas.tagName !== "CANVAS") tile.prepend(landscape(id));
    if (!draw && canvas.tagName === "CANVAS") canvas.remove();
  });
  marker.style.left = (100 * first / count) + "%";
  marker.style.width = (100 * (end - first) / count) + "%";
  root.querySelector('[data-stat="done"]').textContent = queue.ready.size;
  root.querySelector('[data-stat="loading"]').textContent = queue.active.size;
  root.querySelector('[data-stat="cancelled"]').textContent = queue.cancelled;
  updateTime(panel, now);
}

function updateTime({ queue, time }, now) {
  time.textContent = ((queue.elapsed ?? (now - queue.started)) / 1000).toFixed(2) + "초";
}

function moveTo(top, reset = false) {
  for (const { gallery } of panels) gallery.scrollTop = top;
  scrollTop = panels[0].gallery.scrollTop;
  const next = visibleRange(scrollTop, height, rowStep, gap, columns, count);
  if (next[0] === first && next[1] === end && !reset) return;
  [first, end] = next;
  position.value = first / columns;
  select("range").textContent = (first + 1) + "–" + end + " / " + count;
  position.setAttribute("aria-valuetext", select("range").textContent);
  for (const button of jumps) {
    button.setAttribute("aria-pressed", position.valueAsNumber === jumpRow(button));
  }
  const now = performance.now();
  for (const panel of panels) {
    if (reset) {
      panel.queue = new LoadQueue({
        count, limit: Number(limit.value), strategy: panel.strategy, margin: columns
      });
    }
    panel.queue.move(first, end, now);
    sync(panel, now);
  }
}

function measure() {
  const { gallery, tiles } = panels[0];
  const style = getComputedStyle(gallery);
  columns = Number(style.getPropertyValue("--columns"));
  gap = parseFloat(style.rowGap);
  const tileHeight = Math.floor(tiles[0].tile.getBoundingClientRect().width * 5 / 8);
  rowStep = tileHeight + gap;
  for (const panel of panels) {
    panel.gallery.style.gridAutoRows = tileHeight + "px";
    panel.gallery.style.height = (rowStep * 2 - gap) + "px";
  }
  height = gallery.clientHeight;
  position.max = Math.ceil(count / columns) - 2;
  moveTo((first === undefined ? jumpRow(jumps[1]) : Math.floor(first / columns)) * rowStep, true);
}

function jumpRow(button) {
  return Math.round(Number(button.dataset.jump) * Number(position.max));
}

for (const button of jumps) button.onclick = () => moveTo(jumpRow(button) * rowStep);
position.oninput = () => moveTo(position.valueAsNumber * rowStep);
select("restart").onclick = limit.onchange = () => moveTo(scrollTop, true);
// A mobile browser's address bar toggles while scrolling. Avoid resetting on height-only changes.
let previousWidth = window.innerWidth;
window.addEventListener("resize", () => {
  if (previousWidth === window.innerWidth) return;
  previousWidth = window.innerWidth;
  measure();
});
measure();
setInterval(() => {
  for (const panel of panels) if (panel.queue.elapsed === null) updateTime(panel, performance.now());
}, 50);
