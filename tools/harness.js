// 下画面のプログラム（dist の ds.js ＋ app.js）を画面なしで動かす試験台．実機と同じ入口（window.updateData と emulink.write）を使う．
// 標準入力の1行ごとに {"v":{値}} か {"tap":[x,y]} を受け，{"w":[[番地,値]…],"dbg":{…},"err":…} を1行返す．
//   node tools/harness.js <テーマのフォルダ（dist/themes/…）> [?クエリ] [乱数の種]
const fs = require("fs"), path = require("path"), readline = require("readline");
const dir = process.argv[2];
let out = [], down = null;
const ctx = new Proxy({}, { get: (t, k) => k === "measureText" ? (s) => ({ width: String(s).length * 8 }) : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ width: 320, height: 240, style: {}, getContext: () => ctx, addEventListener: (t, f) => { if (t === "pointerdown") down = f; },
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 240 }) });
const cv = canvas(), store = {};
globalThis.window = globalThis;
globalThis.document = { getElementById: () => cv, createElement: canvas };
globalThis.location = { search: process.argv[3] || "" };
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
globalThis.addEventListener = () => {};
globalThis.innerWidth = 320; globalThis.innerHeight = 240;
globalThis.setInterval = () => 0;
globalThis.Image = class { set src(v) { setImmediate(() => this.onload && this.onload()); } get width() { return 128; } get height() { return 24; } };
let mem = {};      // {"mem":{"番地（10進）":"base64"}} を流すと，DS.read がそこから答える
globalThis.emulink = { write: (a, n, v) => out.push([a, v]), log: () => {}, peek: (a, n) => { for (const k in mem) { const b = mem[k], o = a - k; if (o >= 0 && o + n <= b.length) return b.subarray(o, o + n).toString("base64"); } return ""; } };
let seed = +(process.argv[4] || 1) >>> 0;        // 試験を再現できるように乱数を固定する
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// index.html に並んでいる script を順に読む（無ければ ds.js と app.js）
const wantLang = new URLSearchParams(process.argv[3] || "").get("lang");
let scripts = ["ds.js", "app.js"];
try { const m = [...fs.readFileSync(path.join(dir, "index.html"), "utf8").matchAll(/<script src="([^"]+)"/g)].map((x) => x[1]); if (m.length) scripts = m; } catch (e) {}
if (wantLang && wantLang !== "ja" && fs.existsSync(path.join(dir, "en.js"))) scripts.splice(1, 0, "en.js");
for (const f of scripts) { (0, eval)(fs.readFileSync(path.join(dir, f), "utf8")); if (f === "ds.js" && wantLang) DS.lang = wantLang; }
setTimeout(() => {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on("line", (line) => {
    const m = JSON.parse(line); out = []; if (m.mem) for (const k in m.mem) mem[k] = Buffer.from(m.mem[k], "base64");
    if (m.v) { window.updateData(Buffer.from(JSON.stringify({ values: m.v, isConnected: true })).toString("base64"), false); DS.redraw(); }
    if (m.tap) down({ clientX: m.tap[0], clientY: m.tap[1], preventDefault() {} });
    process.stdout.write(JSON.stringify({ w: out, dbg: DS.dbg ? DS.dbg() : null, err: DS.err || null, missing: wantLang ? Object.keys(DS.missing) : undefined, store: m.store ? Object.fromEntries(Object.entries(store).map(([k, v]) => [k.replace(/^us:/, ""), v])) : undefined }) + "\n");
  });
  process.stdout.write("ready\n");
}, 50);
