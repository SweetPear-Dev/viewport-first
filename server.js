import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const port = Number(process.env.PORT || 4173);
const files = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/style.css", "style.css"],
  ["/app.js", "app.js"],
  ["/landscape.js", "landscape.js"],
  ["/queue.js", "queue.js"]
]);

createServer(async (req, res) => {
  const file = files.get(req.url.split("?")[0]);
  if (!file) return res.writeHead(404).end();
  try {
    const data = await readFile(new URL("./public/" + file, import.meta.url));
    const type = file.endsWith(".js") ? "javascript" : file.split(".").pop();
    res.writeHead(200, { "Content-Type": "text/" + type + "; charset=utf-8" }).end(data);
  } catch {
    res.writeHead(500).end("Unable to read demo file.");
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
