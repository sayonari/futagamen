// 下画面のプログラムを画面なしで動かす試験台．アプリと同じ入口（window.updateData，emulink.writes / press，指の動き）を使い，時計はゲームのコマに合わせる．
// 1行ごとに {"t":ミリ秒,"v":{値},"first":true,"ev":[["down",指,x,y],["move",指,x,y],["up",指]]} を受け，{"ops":[["w",[[番地,値]…]],["p",ボタン,コマ数]],"st":…,"err":…} を返す
//   node bench.js <theme フォルダ> <ds.js> <言葉> [保存データの JSON]
const fs = require("fs"), path = require("path"), dir = process.argv[2], lang = process.argv[4] || "ja";
let now = 1.7e12, ops = [], L = {}, timers = [], n = 0; const store = JSON.parse(process.argv[5] || "{}");
Date.now = () => now; globalThis.performance = { now: () => now };
const ctx = new Proxy({}, { get: (t, k) => k === "measureText" ? (s) => ({ width: String(s).length * 8 }) : /^create.*Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : k === "getImageData" ? () => ({ data: new Uint8ClampedArray(4) }) : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ width: 320, height: 240, style: {}, getContext: () => ctx, addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 240 }) }), cv = canvas();
globalThis.window = globalThis; globalThis.document = { getElementById: () => cv, createElement: canvas }; globalThis.location = { search: "" }; globalThis.PointerEvent = function () {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
globalThis.addEventListener = (k, f) => { (L[k] = L[k] || []).push(f); }; globalThis.innerWidth = 320; globalThis.innerHeight = 240;
globalThis.setInterval = (f, ms) => { timers.push({ f, at: now + ms, ms }); return ++n; }; const realTimeout = setTimeout; globalThis.setTimeout = (f, ms) => { timers.push({ f, at: now + (ms || 0) }); return ++n; }; globalThis.requestAnimationFrame = (f) => setTimeout(f, 16);
globalThis.emulink = { writes: (j) => ops.push(["w", JSON.parse(j)]), write: (a, k, v) => ops.push(["w", [[a, v]]]), press: (m, f) => ops.push(["p", m, f]), log() {}, buzz() {}, lang: () => lang, peek: () => "" };
const src = ["ds.js"].concat(lang === "ja" ? [] : ["en.js"], [...fs.readFileSync(path.join(dir, "index.html"), "utf8").matchAll(/<script src="([^"]+)"/g)].map((x) => x[1]).filter((x) => x !== "ds.js"));
for (const f of src) (0, eval)(fs.readFileSync(f === "ds.js" ? process.argv[3] : path.join(dir, f), "utf8") + (f === "ds.js" ? ";DS.lang='" + lang + "'" : ""));
const ev = (e) => ({ pointerId: e[1], clientX: e[2] || 0, clientY: e[3] || 0, preventDefault() {} });
require("readline").createInterface({ input: process.stdin }).on("line", (line) => {
  const m = JSON.parse(line); ops = []; const end = 1.7e12 + m.t;
  for (let i = 0; i < 500; i++) { timers.sort((a, b) => a.at - b.at); if (!timers.length || timers[0].at > end) break; const q = timers.shift(); now = Math.max(now, q.at); q.f(now); if (q.ms) { q.at = now + q.ms; timers.push(q); } }
  now = Math.max(now, end); if (m.v) window.updateData(Buffer.from(JSON.stringify({ values: m.v, isConnected: true })).toString("base64"), !!m.first);
  for (const e of m.ev || []) for (const f of L["pointer" + e[0]] || []) f(ev(e));
  process.stdout.write(JSON.stringify({ ops, st: DS.st ? DS.st() : null, err: DS.err || null, miss: Object.keys(DS.missing), store }) + "\n");
});
process.stdout.write("ready\n");
