// 指の動きが注文になるか（さわる → すべらせる → はなす，残像をたたくと起爆）：node test/drag.js
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), L = {}, W = []; let clock = 1e12; Date.now = () => clock;
const ctx = new Proxy({}, { get: (t, k) => k === "measureText" ? (s) => ({ width: String(s).length * 8 }) : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const cv = () => ({ width: 960, height: 720, style: {}, getContext: () => ctx, addEventListener: (t, f) => { (L[t] = L[t] || []).push(f); }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 720 }), setPointerCapture() {} }), c = cv();
globalThis.window = globalThis; globalThis.document = { getElementById: () => c, createElement: cv }; globalThis.location = { search: "" }; globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.addEventListener = (t, f) => { (L[t] = L[t] || []).push(f); }; globalThis.innerWidth = 960; globalThis.innerHeight = 720; globalThis.setInterval = () => 0; globalThis.Image = class { set src(v) { setImmediate(() => this.onload && this.onload()); } }; globalThis.emulink = { write: (a, n, v) => W.push([a, v]), log: console.log };
const ds = [path.join(R, "../../lib/ds.js"), path.join(R, "theme/data.js"), path.join(R, "theme/app.js")]; for (const f of ds) (0, eval)(fs.readFileSync(f, "utf8"));
const ev = (t, x, y) => (L[t] || []).forEach((f) => f({ clientX: x * 3, clientY: y * 3, pointerId: 1, preventDefault() {} })), at = ZD.at, b = new Array(ZD.size).fill(0), set = (n, v) => { b[at[n][0]] = v; }, feed = () => window.updateData(Buffer.from(JSON.stringify({ values: { block: b.slice() }, isConnected: true })).toString("base64"), false);
const get = (n) => { const a = ZD.base + at[n][0], m = W.filter((w) => w[0] === a); return m.length ? m[m.length - 1][1] : undefined; }; let bad = 0; const chk = (n, ok) => { console.log(ok ? "○" : "×", n); bad += !ok; };
setTimeout(() => {
  set("sb_magic", 90); b[1] = 68; set("sb_gstate", 2); set("sb_px", 60); set("sb_py", 120); set("cm_beat", 180); feed(); DS.redraw(); W.length = 0;
  ev("pointerdown", 100, 130); chk("さわると残像を出す注文", get("cm_put") === 1 && Math.abs(get("cm_tx") - 127) < 2 && Math.abs(get("cm_ty") - 128) < 2);
  set("sb_m_on", 1); set("sb_mx", 127); set("sb_my", 128); set("cm_put", 1); feed(); W.length = 0; clock += 200; ev("pointermove", 150, 100); chk("すべらせると行き先が変わる", Math.abs(get("cm_tx") - 199) < 2 && Math.abs(get("cm_ty") - 85) < 2 && get("cm_put") === undefined);
  clock += 200; ev("pointerup", 150, 100); chk("すべらせてはなしても起爆しない", get("cm_blast") === undefined); W.length = 0; clock += 500;
  ev("pointerdown", 100, 130); clock += 80; ev("pointerup", 100, 130); chk("残像をぽんとたたくと起爆", get("cm_blast") === 1); if (DS.err) { console.log(DS.err); bad++; } process.exit(bad ? 1 : 0);
}, 50);
