// 下画面のプログラム（dist の ds.js ＋ app.js）を画面なしで動かす試験台．実機と同じ入口（window.updateData と emulink.write）を使う．
// 標準入力の1行ごとに {"v":{値}} か {"tap":[x,y]} を受け，{"w":[[番地,値]…],"dbg":{…},"err":…} を1行返す．
//   node harness.js <テーマのフォルダ>
const fs = require("fs"), path = require("path"), readline = require("readline");
const dir = process.argv[2];
let out = [], keys = [], down = null;
const ctx = new Proxy({}, { get: (t, k) => k === "measureText" ? (s) => ({ width: String(s).length * 8 }) : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ width: 320, height: 240, style: {}, getContext: () => ctx, addEventListener: (t, f) => { if (t === "pointerdown") down = f; },
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 240 }) });
const cv = canvas(), store = {};
if (process.argv[5]) for (const [k, v] of Object.entries(JSON.parse(process.argv[5]))) store[k] = JSON.stringify(v);      // 保存ずみの記録
globalThis.window = globalThis;
globalThis.document = { getElementById: () => cv, createElement: canvas };
globalThis.location = { search: process.argv[3] || "" };
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
globalThis.addEventListener = () => {};
globalThis.innerWidth = 320; globalThis.innerHeight = 240;
globalThis.setInterval = () => 0;
globalThis.Image = class { set src(v) { setImmediate(() => this.onload && this.onload()); } get width() { return 128; } get height() { return 24; } };
globalThis.emulink = { press: (m, f) => keys.push([m, f]), buzz: () => {}, writes: (s) => JSON.parse(s).forEach((w) => out.push(w)), write: (a, n, v) => out.push([a, v]), log: () => {} };
let seed = +(process.argv[4] || 1) >>> 0;        // 試験を再現できるように乱数を固定する
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
for (const m of fs.readFileSync(path.join(dir, "index.html"), "utf8").matchAll(/<script src="([^"]+)"/g)) (0, eval)(fs.readFileSync(path.join(dir, m[1]), "utf8"));      // 本物のページと同じ順に読む
setTimeout(() => {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on("line", (line) => {
    const m = JSON.parse(line); out = []; keys = [];
    if (m.v) { window.updateData(Buffer.from(JSON.stringify({ values: m.v, isConnected: true })).toString("base64"), false); DS.redraw(); }
    if (m.tap) down({ clientX: m.tap[0], clientY: m.tap[1], preventDefault() {} });
    process.stdout.write(JSON.stringify({ w: out, p: keys, dbg: DS.dbg ? DS.dbg() : null, err: DS.err || null, store: m.store ? store : undefined }) + "\n");
  });
  process.stdout.write("ready\n");
}, 50);
