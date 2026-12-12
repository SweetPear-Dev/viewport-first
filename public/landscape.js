// Sky, horizon, sun, then four increasingly close mountain ranges.
const palettes = [
  ["#8fc5c1", "#ffe3a4", "#fff5ce", "#92af97", "#528e81", "#226064", "#113d43"],
  ["#e68c71", "#ffdf95", "#ffe89e", "#d38860", "#a35b53", "#654451", "#282c46"],
  ["#42678a", "#e9cda6", "#fff6e0", "#869bac", "#506f8c", "#284e6a", "#132b43"],
  ["#dbac62", "#fff0bf", "#fff6cd", "#c79d61", "#8c7d46", "#525c3b", "#223b31"],
  ["#666599", "#ffb99a", "#ffe2b5", "#ad8295", "#7f6589", "#4e4973", "#222c4e"],
  ["#488f8c", "#ffdfa4", "#fff1be", "#90a78a", "#417d69", "#1b5850", "#10373a"]
];

function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

let grain;
function paper() {
  if (grain) return grain;
  grain = document.createElement("canvas");
  grain.width = grain.height = 128;
  const ctx = grain.getContext("2d");
  const image = ctx.createImageData(128, 128);
  const rand = random(15);
  for (let i = 0; i < image.data.length; i += 4) {
    image.data.fill(rand() < 0.5 ? 0 : 255, i, i + 3);
    image.data[i + 3] = rand() * 28;
  }
  ctx.putImageData(image, 0, 0);
  return grain;
}

function pine(ctx, x, y, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  for (const side of [1, -1]) {
    for (let i = 1; i <= 5; i++) {
      const n = side === 1 ? i : 6 - i;
      const dx = h * (0.03 + n * 0.023) * side;
      const dy = y - h + h * n / 5;
      if (side === 1) ctx.lineTo(x + dx * 0.38, dy - h / 5);
      ctx.lineTo(x + dx, dy);
      if (side === -1) ctx.lineTo(x + dx * 0.38, dy - h / 5);
    }
  }
  ctx.fill();
}

export function landscape(id) {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 300;
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  const rand = random((id + 1) * 7163);
  const colors = palettes[(id + Math.floor(id / 6)) % palettes.length];
  const sky = ctx.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, colors[0]);
  sky.addColorStop(0.86, colors[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 480, 300);

  const sunX = 90 + 300 * rand();
  ctx.fillStyle = colors[2];
  ctx.beginPath();
  ctx.arc(sunX, 76 + rand() * 42, 26 + rand() * 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff8da44";
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.ellipse(rand() * 480, 61 + rand() * 100, 10 + rand() * 96, 0.8 + rand() * 2, 0, 0, 2 * Math.PI);
    ctx.fill();
  }

  for (let layer = 0; layer < 4; layer++) {
    const phase = rand() * Math.PI * 2;
    let roughness = 0;
    const ridge = [];
    ctx.fillStyle = colors[layer + 3];
    ctx.beginPath();
    ctx.moveTo(0, 300);
    for (let x = 0; x <= 480; x += 2) {
      roughness = 0.966 * roughness + (rand() - 0.5) * 5;
      const y = 148 + layer * 38 + roughness + 25 * Math.sin(x / 93 + phase)
        + 17 * Math.sin(x / 57 + phase * 2) + 6 * Math.cos(x / 24 + phase);
      ctx.lineTo(x, y);
      ridge.push(y);
    }
    ctx.lineTo(480, 300);
    ctx.fill();
    if (layer > 1) {
      for (let i = 0; i < ridge.length; i += 1 + Math.floor(rand() * 3)) {
        const edge = Math.abs(i / 120 - 1);
        const height = (layer === 2 ? 12 : 21 + edge ** 4 * 94) * rand();
        pine(ctx, i * 2, ridge[i] + 4, height + 6);
      }
    }
  }
  ctx.strokeStyle = "#1c283689";
  ctx.lineWidth = 1.8;
  const flock = sunX > 240 ? 90 : 324;
  for (let i = 0; i < 4; i++) {
    const x = flock + i * 20;
    const y = 58 + rand() * 32;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 4);
    ctx.quadraticCurveTo(x - 2, y - 4, x, y);
    ctx.quadraticCurveTo(x + 2, y - 4, x + 8, y - 4);
    ctx.stroke();
  }
  ctx.fillStyle = ctx.createPattern(paper(), "repeat");
  ctx.fillRect(0, 0, 480, 300);
  return canvas;
}
