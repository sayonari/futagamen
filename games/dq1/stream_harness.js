// 宴（utage.js）の試験台：dist の下画面を画面なしで動かす．tools/harness.js との違いは，時計（U.now・Date.now）をゲームのコマ数で進めること，読みこみ直後の印（first），指を離す操作，保存の中身の出し入れ．4 作の verify_stream.py が使う．
// 標準入力の 1 行ごとに {"v":{値},"first":真偽,"now":ミリ秒} か {"tap":"領域の名前"か[x,y]} か {"up":1} か {"js":"式"} を受けて 1 行返す
//   node stream_harness.js <テーマのフォルダ> <?クエリ> <乱数の種> <保存ずみの記録の JSON ファイル（無ければ -）>
const fs = require("fs"), path = require("path"), readline = require("readline");
const dir = process.argv[2]; let out = [], down = null, now = 1.8e12, texts = [], hits = []; const on = {};
Date.now = () => now;
const ctx = new Proxy({}, { get: (t, k) => k === "measureText" ? (s) => ({ width: String(s).length * 8 }) : k === "fillText" ? (s) => { texts.push(String(s)); } : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ width: 320, height: 240, style: {}, getContext: () => ctx, addEventListener: (t, f) => { if (t === "pointerdown") down = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 240 }) });
const cv = canvas(), store = process.argv[5] && process.argv[5] !== "-" ? JSON.parse(fs.readFileSync(process.argv[5], "utf8")) : {};
globalThis.window = globalThis; globalThis.document = { getElementById: () => cv, createElement: canvas }; globalThis.location = { search: process.argv[3] || "" };
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: (i) => Object.keys(store)[i] };
globalThis.addEventListener = (e, f) => { (on[e] = on[e] || []).push(f); }; globalThis.innerWidth = 320; globalThis.innerHeight = 240; globalThis.setInterval = () => 0;
globalThis.Image = class { set src(v) { setImmediate(() => this.onload && this.onload()); } get width() { return 128; } get height() { return 24; } };
globalThis.emulink = { press: () => {}, buzz: () => {}, writes: (s) => JSON.parse(s).forEach((w) => out.push(w)), write: (a, n, v) => out.push([a, v]), log: () => {} };
let seed = +(process.argv[4] || 1) >>> 0; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const names = [...fs.readFileSync(path.join(dir, "index.html"), "utf8").matchAll(/<script src="([^"]+)"/g)].map((x) => x[1]); if (new URLSearchParams(location.search).get("lang") === "en") names.splice(1, 0, "en.js");
for (const f of names) { (0, eval)(fs.readFileSync(path.join(dir, f), "utf8")); if (f === "ds.js") { if (names.includes("en.js")) { DS._langDone = true; DS.lang = "en"; } const h = DS.hit; DS.hit = (id, x, y, w, q) => { hits.push([id, x, y, w, q]); h(id, x, y, w, q); }; } }
setTimeout(() => {
  readline.createInterface({ input: process.stdin }).on("line", (line) => {
    const m = JSON.parse(line); out = []; let r, ok = true; if (m.now) now = m.now;
    if (m.v) { texts = []; hits = []; window.updateData(Buffer.from(JSON.stringify({ values: m.v, isConnected: true })).toString("base64"), !!m.first); if (!m.quick) DS.redraw(); }
    if (m.draw) for (let i = 0; i < m.draw; i++) { texts = []; hits = []; DS.redraw(); }
    if (m.tap) { let p = m.tap; if (typeof p === "string") { texts = []; hits = []; DS.redraw(); const h = hits.filter((q) => q[0] === p).pop(); ok = !!h; p = h ? [h[1] + h[3] / 2, h[2] + h[4] / 2] : null; } if (p) { down({ clientX: p[0], clientY: p[1], preventDefault() {} }); texts = []; hits = []; DS.redraw(); } }
    if (m.up) { (on.pointerup || []).forEach((f) => f()); texts = []; DS.redraw(); }
    if (m.js) r = (0, eval)(m.js);
    process.stdout.write(JSON.stringify({ w: out, err: DS.err || null, ok, r: r === undefined ? null : r, texts: m.texts ? texts : undefined, missing: m.missing ? Object.keys(DS.missing) : undefined, store: m.store ? store : undefined }) + "\n");
  }).on("close", () => process.exit());
  process.stdout.write("ready\n");
}, 50);
