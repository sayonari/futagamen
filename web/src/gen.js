// 素材の入れ物：使う人の ROM から作った地図・絵を，ブラウザの中（Cache Storage）に置く．GPLv3
// 画面からも Worker からも使える（<script src="gen.js"> ／ importScripts("…/gen.js") ／ import "…/gen.js"）．どれも self.FutaGen ができる．
//   FutaGen.buildKey(game, crc)          … 版の印．game は packs/index.json の1件，crc は使う ROM の CRC32（8 桁）．Android 版と同じ「CRC/build」
//   await FutaGen.hasGen(id, key)        … この版の素材がそろっているか
//   await FutaGen.putGen(id, key, files) … 書く．files は {"assets/font.png": Uint8Array | ArrayBuffer | Blob | 文字列, …}（Map も可）．前の素材は消える．最後に印を書くので，途中で止まっても「そろっている」ことにはならない
//   await FutaGen.removeGen(id) ／ await FutaGen.listGen() → [{id, key, time, bytes, files:[…]}]
// 書き終わると BroadcastChannel "futagamen-gen" に {id, key, ok} を流す（遊んでいる最中なら，画面がその場で専用の下画面に替わる）．
(function (S) {
  "use strict";
  const NAME = "futagamen-gen", URLP = "https://futagamen.invalid/gen/", MARK = "?ok";
  const MIME = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json; charset=utf-8", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml", wav: "audio/wav", txt: "text/plain; charset=utf-8", webmanifest: "application/manifest+json" };
  const mime = (p) => MIME[p.slice(p.lastIndexOf(".") + 1).toLowerCase()] || "application/octet-stream";
  const okId = (id) => { if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("bad id: " + id); return id; };
  const url = (id, path) => URLP + okId(id) + "/" + path.split("/").map(encodeURIComponent).join("/");
  const open = () => S.caches.open(NAME);
  const say = (d) => { try { const c = new BroadcastChannel(NAME); c.postMessage(d); c.close(); } catch (e) {} };
  async function mark(id) { try { const r = await (await open()).match(URLP + okId(id) + "/" + MARK); return r ? await r.json() : null; } catch (e) { return null; } }
  async function removeGen(id, quiet) { const c = await open(), p = URLP + okId(id) + "/"; await c.delete(p + MARK); for (const k of await c.keys()) if (k.url.startsWith(p)) await c.delete(k); if (!quiet) say({ id, ok: false }); }
  S.FutaGen = {
    NAME, mime, url,
    buildKey: (g, crc) => String(crc).toUpperCase() + "/" + (g.build || ""),
    async hasGen(id, key) { if (!S.caches) return false; const m = await mark(id); return !!m && m.key === key; },
    async putGen(id, key, files) {
      const list = files instanceof Map ? [...files] : Object.entries(files), c = await open(); let bytes = 0; if (!list.length) throw new Error("no files");
      for (const [p] of list) if (p.startsWith("/") || p.split("/").some((s) => !s || s === "." || s === "..")) throw new Error("bad path: " + p);
      await removeGen(id, true);
      try {
        for (const [p, d] of list) { const b = d instanceof Blob ? d : new Blob([d]); bytes += b.size; await c.put(url(id, p), new Response(b, { headers: { "Content-Type": mime(p), "Content-Length": String(b.size) } })); }
        await c.put(URLP + id + "/" + MARK, new Response(JSON.stringify({ id, key, time: Date.now(), bytes, files: list.map((x) => x[0]) }), { headers: { "Content-Type": "application/json" } }));
      } catch (e) { await removeGen(id, true).catch(() => {}); throw e; }      // 空き容量が足りないとき：半端な物を残さない
      say({ id, key, ok: true });
    },
    removeGen,
    async listGen() { const c = await open(), a = []; for (const k of await c.keys()) if (k.url.endsWith("/" + MARK)) a.push(await (await c.match(k)).json()); return a; },
  };
})(self);
