// つめれんさの問題を作る（自作．乱数で盤面を作り，2 組で ちょうど N れんさ になる物だけを残す）
//   node games/puyogb/make_puzzles.js  → games/puyogb/theme/puzzles.js
// 1問＝「列ごとの色（下から）を / で区切った物 ： 1組め 2組め」．答えの数（置き方の終わりの盤面の種類）が 3 つ以下
const fs = require("fs"), path = require("path"); let s = 20261231 >>> 0; const R = (n) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor(s / 4294967296 * n); };
const DX = [0, 1, 0, -1];
function groups(f) { const seen = new Uint8Array(72), out = []; for (let i = 0; i < 72; i++) { const c = f[i]; if (c < 0 || seen[i]) continue; const st = [i], g = []; seen[i] = 1; while (st.length) { const p = st.pop(), x = p % 6; g.push(p); for (const [q, ok] of [[p - 6, p > 5], [p + 6, p < 66], [p - 1, x > 0], [p + 1, x < 5]]) if (ok && !seen[q] && f[q] === c) { seen[q] = 1; st.push(q); } } if (g.length > 3) out.push(g); } return out; }
function fall(f) { for (let x = 0; x < 6; x++) { let w = 11; for (let y = 11; y >= 0; y--) { const c = f[y * 6 + x]; if (c >= 0) { f[y * 6 + x] = -1; f[w * 6 + x] = c; w--; } } } }
function sim(f) { f = f.slice(); let n = 0; for (;;) { const g = groups(f); if (!g.length) return { n, f }; n++; g.forEach((q) => q.forEach((p) => { f[p] = -1; })); fall(f); } }
function put(f, p, c, r) { const c2 = c + DX[r]; if (c2 < 0 || c2 > 5) return null; const g = f.slice(); for (const [x, v] of r === 2 ? [[c2, p[1]], [c, p[0]]] : [[c, p[0]], [c2, p[1]]]) { let y = 11; while (y >= 0 && g[y * 6 + x] >= 0) y--; if (y < 1) return null; g[y * 6 + x] = v; } return g; }
function moves(p) { const o = []; for (let r = 0; r < (p[0] === p[1] ? 2 : 4); r++) for (let c = 0; c < 6; c++) o.push([c, r]); return o; }
function solve(f, a, b) { let best = 0; const sols = new Set(); for (const m of moves(a)) { const g = put(f, a, m[0], m[1]); if (!g) continue; const u = sim(g); if (u.n > best) { best = u.n; sols.clear(); } if (u.n === best && best) sols.add("1:" + m); for (const k of moves(b)) { const h = put(u.f, b, k[0], k[1]); if (!h) continue; const v = sim(h); if (v.n > best) { best = v.n; sols.clear(); } if (v.n === best && best) sols.add(h.join()); } } return { best, k: sols.size, one: [...sols].some((x) => x[1] === ":") }; }
function board(cols, hi) { const f = new Array(72).fill(-1); for (let x = 0; x < 6; x++) { const h = R(hi + 1); for (let y = 0; y < h; y++) f[(11 - y) * 6 + x] = R(cols); } return f; }
const out = []; for (const [N, cols, hi, many] of [[2, 3, 3, 30], [3, 3, 4, 30], [4, 4, 5, 30], [5, 4, 6, 20]]) {
  const list = []; while (list.length < many) {
    let f = board(cols, hi); if (groups(f).length) continue; const a = [R(cols), R(cols)], b = [R(cols), R(cols)]; let cur = solve(f, a, b);
    for (let t = 0; t < 400 && cur.best < N; t++) { const g = f.slice(), x = R(6); let y = 0; while (y < 12 && g[y * 6 + x] < 0) y++; const k = R(3); if (k === 0 && y > 5) g[(y - 1) * 6 + x] = R(cols); else if (k === 1 && y < 12) g[y * 6 + x] = -1; else if (y < 12) g[(y + R(12 - y)) * 6 + x] = R(cols); if (groups(g).length) continue; const v = solve(g, a, b); if (v.best > cur.best || v.best === cur.best && R(4)) { f = g; cur = v; } }
    if (cur.best !== N || cur.one || cur.k > 3) continue;
    // なくても答えが変わらない ぷよは，上から取る
    for (let x = 0; x < 6; x++) for (;;) { let y = 0; while (y < 12 && f[y * 6 + x] < 0) y++; if (y > 11) break; const g = f.slice(); g[y * 6 + x] = -1; const v = solve(g, a, b); if (v.best !== N || v.k > 3 || v.one) break; f = g; }
    const t = [0, 1, 2, 3, 4, 5].map((x) => { let q = ""; for (let y = 11; y >= 0; y--) if (f[y * 6 + x] >= 0) q += f[y * 6 + x]; return q; }).join("/") + ":" + a.join("") + b.join(""); if (!list.includes(t)) list.push(t);
  } out.push([N, list]); console.log(N, list.length, list.slice(0, 2));
}
fs.writeFileSync(path.join(__dirname, "theme", "puzzles.js"), "/* つめれんさの問題．make_puzzles.js が作った自作の問題（ゲームのデータではない） */\nwindow.PUZZLES = " + JSON.stringify(out) + ";\n");
