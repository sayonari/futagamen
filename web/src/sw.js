// 通信なしでも遊べるようにする係と，下画面の素材の取り次ぎ（Service Worker）．GPLv3
//   ・FILES は build.py が作る「公開した全ファイルの指紋」．中身は指紋を名札にして置くので，版が変わっても古い物を返すことはなく，変わらない物は取り直さない
//   ・t/<id>/… は (1) 素材の入れ物（gen.js の putGen で書いた物）(2) packs/<id>/… の順で返す
"use strict";
importScripts("gen.js");
const VER = "@VER@", FILES = /*FILES*/{}, CORE = /*CORE*/[];
const PHONE = new URL(self.location).searchParams.has("phone");      // スマホを下画面にするだけの端末では，前もっての読み込みをしない（要る物だけを，使うときに読む）
const CACHE = "futagamen-files", BASE = new URL("./", self.location).href, key = (p) => "https://futagamen.invalid/f/" + FILES[p] + "/" + p.split("/").map(encodeURIComponent).join("/");
const hash = async (b) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)).subarray(0, 8), (x) => x.toString(16).padStart(2, "0")).join("");
async function fetchFile(c, p, strict) {      // 指紋が合う物だけをしまう（公開の途中で新旧が混ざっても，混ざったまま残らない）
  const r = await fetch(BASE + p.split("/").map(encodeURIComponent).join("/"), { cache: "no-cache" }); if (!r.ok) { if (strict) throw new Error(p + " " + r.status); return r; }
  const b = await r.arrayBuffer(), good = await hash(b) === FILES[p]; if (!good && strict) throw new Error("changed: " + p);
  const mk = () => new Response(b, { headers: { "Content-Type": FutaGen.mime(p) === "application/octet-stream" ? r.headers.get("Content-Type") || "application/octet-stream" : FutaGen.mime(p), "Content-Length": String(b.byteLength), "Cache-Control": "no-cache" } });
  if (good) await c.put(key(p), mk()).catch(() => {}); return mk();
}
async function file(p) { const c = await caches.open(CACHE); return await c.match(key(p)) || fetchFile(c, p); }
async function fill(list, strict) { const c = await caches.open(CACHE), have = new Set((await c.keys()).map((r) => r.url)), q = list.filter((p) => !have.has(key(p))); let bad = 0; await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { for (let p; (p = q.shift());) try { await fetchFile(c, p, strict); } catch (e) { if (strict) throw e; bad++; } })); return bad; }
self.addEventListener("install", (e) => { self.skipWaiting(); if (PHONE) return; e.waitUntil(fill(CORE, true)); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE), ok = new Set(Object.keys(FILES).map(key)); for (const r of await c.keys()) if (!ok.has(r.url)) await c.delete(r);      // 使わなくなった版の物だけ消す．素材の入れ物（futagamen-gen）には触らない
  await self.clients.claim();
})()));
self.addEventListener("message", (e) => { const say = (d) => e.source && e.source.postMessage(d);
  if (e.data === "claim") e.waitUntil(self.clients.claim());
  if (e.data === "ver") say({ ver: VER });
  if (e.data === "fill") e.waitUntil(fill(Object.keys(FILES).filter((p) => !p.startsWith("builder/"))).then((bad) => say({ filled: bad === 0 }))); });      // 残りの下画面のプログラムも，手の空いたときにしまっておく（builder/ は大きいので，使ったときに）
/** 下画面のページには，window.emulink を用意する link.js をいちばん先に入れる（組み立て済みの物にはもう入っている） */
async function withLink(r) { const s = await r.text(); return s.includes("link.js") ? s : s.replace(/<script/i, '<script src="../../link.js"></script>$&'); }
async function panel(id, p) {
  let r = null; const c = await caches.open(FutaGen.NAME); try { r = await c.match(FutaGen.url(id, p)); } catch (e) {}
  id = id.replace(/^link_/, "");      // link_〈id〉＝つないだ PC から借りた素材（phone.js）．プログラムは，この端末が公開元から読んだ物だけを使う
  if (!r) r = FILES["packs/" + id + "/" + p] ? await file("packs/" + id + "/" + p) : new Response("", { status: 404 });
  return new Response(r.ok && /\.html$/.test(p) ? await withLink(r) : r.body, { status: r.status, headers: { "Content-Type": FutaGen.mime(p), "Cache-Control": "no-store" } });
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || !u.href.startsWith(BASE)) return; let p; try { p = decodeURIComponent(u.pathname.slice(new URL(BASE).pathname.length)); } catch (x) { return; }
  if (p === "t/-/check") return e.respondWith(new Response(VER, { headers: { "Cache-Control": "no-store" } }));      // 取り次ぎが効いているかの確かめ
  if (p === "") p = "index.html"; const m = p.match(/^t\/([\w-]+)\/(.*)$/); if (m) return e.respondWith(panel(m[1], m[2] || "index.html"));
  if (FILES[p]) e.respondWith(file(p));
});
