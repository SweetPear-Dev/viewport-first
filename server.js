import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const port = Number(process.env.PORT || 4173);
const files = new Map([
  ["index.html", "text/html; charset=utf-8"],
  ["style.css", "text/css; charset=utf-8"],
  ["base.css", "text/css; charset=utf-8"],
  ["brand.svg", "image/svg+xml"],
  ["PretendardGOVVariable.woff2", "font/woff2"],
  ["app.js", "text/javascript; charset=utf-8"],
  ["queue.js", "text/javascript; charset=utf-8"]
]);
for (let number = 1; number <= 12; number++) {
  files.set(`images/${String(number).padStart(2, "0")}.png`, "image/png");
}

createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const file = path === "/" ? "index.html" : path.slice(1);
  const type = files.get(file);
  if (!type) return res.writeHead(404).end();
  try {
    const data = await readFile(new URL("./public/" + file, import.meta.url));
    res.writeHead(200, { "Content-Type": type }).end(data);
  } catch {
    res.writeHead(500).end("Unable to read demo file.");
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
