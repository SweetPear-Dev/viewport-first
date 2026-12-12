import { LoadQueue, visibleRange } from "./queue.js";

const count = 120;
// The simulation counts 120 independent jobs, even when the same photo is reused.
const thumbnails = [
  ["09", "아이슬란드의 빙하"],
  ["02", "완도 양식장"],
  ["04", "한강과 서울의 야경"],
  ["06", "삿포로의 봄"],
  ["07", "동아시아 야경 합성 영상"],
  ["08", "동아시아 야간 불빛"],
  ["10", "인도 남동부 침수 지역"],
  ["11", "지구 위에 표시한 위성 관측 범위"],
  ["12", "대륙을 가로지르는 구름"],
  ["01", "신안 섬과 갯벌"],
  ["05", "삿포로의 가을"],
  ["03", "부산 야경"]
];

function thumbnail(id) {
  const [file, location] = thumbnails[id % thumbnails.length];
  const image = document.createElement("img");
  image.src = `./images/${file}.png`;
  image.alt = `${id + 1}번 지구 관측 이미지, ${location}`;
  image.width = 320;
  image.height = 180;
  return image;
}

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
    label.setAttribute("aria-hidden", "true");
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
  const time = root.querySelector(".time strong");
  const state = root.querySelector(".time span");
  return { root, strategy, gallery, tiles, marker, timers: new Map(), time, state };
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
    // Local image decoding and browser caching are separate from simulated request timing.
    const draw = id >= first && id < end && status === "ready";
    const image = tile.querySelector("img");
    if (draw && !image) tile.prepend(thumbnail(id));
    if (!draw && image) image.remove();
  });
  marker.style.left = (100 * first / count) + "%";
  marker.style.width = (100 * (end - first) / count) + "%";
  root.querySelector('[data-stat="done"]').textContent = queue.ready.size;
  root.querySelector('[data-stat="loading"]').textContent = queue.active.size;
  root.querySelector('[data-stat="cancelled"]').textContent = queue.cancelled;
  updateTime(panel, now);
}

function updateTime({ queue, time, state }, now) {
  const label = queue.elapsed === null ? "측정 중" : "로딩 시간";
  if (state.textContent !== label) state.textContent = label;
  time.textContent = ((queue.elapsed ?? (now - queue.started)) / 1000).toFixed(2) + "초";
}

function moveTo(top, reset = false) {
  for (const { gallery } of panels) gallery.scrollTop = top;
  scrollTop = panels[0].gallery.scrollTop;
  const next = visibleRange(scrollTop, height, rowStep, gap, columns, count);
  if (next[0] === first && next[1] === end && !reset) return;
  [first, end] = next;
  position.value = first / columns;
  select("range").textContent = (first + 1) + "~" + end + " / " + count;
  position.setAttribute("aria-valuetext", "전체 " + count + "장 중 " + (first + 1) + "번부터 " + end + "번까지");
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
  const tileHeight = Math.round(tiles[0].tile.getBoundingClientRect().width * 9 / 16);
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
