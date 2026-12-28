// 確認用の置き場：web/ をそのまま配り，コアは .cache/core/web，ROM は roms/ から（この確認のときだけ）．  node web/builder/test/server.mjs [ポート]
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const R = path.resolve(import.meta.dirname, "../../.."), T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".py": "text/plain; charset=utf-8", ".css": "text/css" };
export const serve = (port, over = {}) => new Promise(ok => { const s = http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, "http://x").pathname); let f = null;
  if (u.startsWith("/web/core/")) f = path.join(over.core || path.join(R, ".cache/core/web"), path.basename(u)); else if (u.startsWith("/web/")) f = path.join(R, u); else if (u.startsWith("/roms/")) f = path.join(R, "roms", path.basename(u));
  if (!f || !path.resolve(f).startsWith(R) && !over.core) { r.writeHead(404); return r.end(); } if (f.endsWith("/")) f += "index.html";
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream", "content-length": b.length, "cache-control": "max-age=600" }); r.end(b); });
}); s.listen(port, "127.0.0.1", () => ok(s)); });
if (process.argv[1] === import.meta.filename) { const p = +process.argv[2] || 8123; await serve(p); console.log("http://127.0.0.1:" + p + "/web/builder/"); }
