/* テリーのワンダーランドの読み方：メモリの値を，なかま・とびら・戦いの形に直す．番地は NOTES.md */
window.GAME = (function () {
  "use strict";
  var D = window.TW, G = {}, LEN = 149;
  G.skins = {
    town: { key: "tw", cover: "#3c7c34", cover2: "#123c18", grain: "#2c6428", glow: "rgba(210,250,130,.5)", gold: "#f8d868", ink: "#2c2410", sub: "#75663a", red: "#c03820", blue: "#1c64a8", green: "#2c7a22", line: "rgba(80,80,30,.3)", paper: "#fbf4d4", paper2: "#eee0ac", stain: "#b4a058", btn: "#4c9a3c", btn2: "#246426", btnInk: "#fffff0", btnLine: "#0f3c12", tabOn: "#fffad4", tabOn2: "#f8dc80", tabOff: "#448a38", tabOff2: "#1c541e", tabInk: "#246424", tabInk2: "#f0ffdc", bar: "#0a2a0c", well: "#e2f0c4", label: "#24400e", halo: "rgba(255,254,230,.95)" },
    gate: { key: "gt", cover: "#2c6cb0", cover2: "#0c2858", grain: "#1c508c", glow: "rgba(150,230,255,.55)", gold: "#f8d868", ink: "#202844", sub: "#64708c", red: "#c43420", blue: "#1c60b0", green: "#28803c", line: "rgba(40,70,120,.3)", paper: "#f8f6e4", paper2: "#e2e2cc", stain: "#98a8b0", btn: "#3080c8", btn2: "#164888", btnInk: "#fffff4", btnLine: "#082850", tabOn: "#fffad4", tabOn2: "#f8dc80", tabOff: "#2c74bc", tabOff2: "#124078", tabInk: "#16508c", tabInk2: "#e4f6ff", bar: "#061c38", well: "#d8ecf6", label: "#103458", halo: "rgba(255,254,236,.95)" } };
  var w = function (b, p) { return b[p] | b[p + 1] << 8; };
  function str(b, p, n) { var s = ""; for (var i = 0; i < n; i++) { if (b[p + i] === 0xF0) break; s += D.font[b[p + i]] || ""; } return s.normalize("NFC"); }
  G.ok = function (V) { if (!V.mon || !V.bag) return false; var n = V.bag[0x42]; for (var i = 0; i < 20; i++) { var p = i * LEN; if (V.mon[p] && V.mon[p] < 4 && V.mon[p + 9] < 215 && V.mon[p + 0x4B] > 0 && V.mon[p + 0x4B] < 100 && w(V.mon, p + 0x52) > 0) return n <= 3; } return false; };
  function one(V, k) {
    var b = V.mon, p = k * LEN, id = b[p + 9]; if (!b[p] || id >= 215 || !b[p + 0x4B]) return null;
    var o = { k: k, id: id, nm: str(b, p + 1, 8), sex: b[p + 11], lv: b[p + 0x4B], cap: b[p + 0x4C], exp: b[p + 0x4D] | b[p + 0x4E] << 8 | b[p + 0x4F] << 16, hp: w(b, p + 0x50), mhp: w(b, p + 0x52), mp: w(b, p + 0x54), mmp: w(b, p + 0x56), atk: w(b, p + 0x58), df: w(b, p + 0x5A), agi: w(b, p + 0x5C), wis: w(b, p + 0x5E), wild: w(b, p + 0x60), plus: b[p + 0x62], egg: b[p + 0x63], know: [], learn: [], spr: "m" + id };
    for (var i = 0; i < 8; i++) if (b[p + 0x29 + i] < 178) o.know.push(b[p + 0x29 + i]); for (i = 0; i < 25; i++) if (b[p + 0x31 + i] < 178) o.learn.push(b[p + 0x31 + i]);
    o.alive = o.hp > 0; o.bad = ""; o.initial = o.nm.charAt(0); o.name = function (x, y, z, c) { window.DK.num(o.nm, x, y, z, c); }; o.next = D.exp[D.mon[id][2]][o.lv] || 0; return o;
  }
  G.all = function (V) { var o = []; for (var i = 0; i < 20; i++) { var m = one(V, i); if (m && !m.egg) o.push(m); } return o; };
  G.party = function (V) { var o = [], b = V.bag, n = Math.min(3, b[0x42]); for (var i = 0; i < n; i++) if (b[0x43 + i] < 20) { var m = one(V, b[0x43 + i]); if (m) o.push(m); } if (G.battle(V)) o.forEach(function (m, i) { if (V.bt[0x99 + i] === m.id) { m.hp = w(V.bt, i * 2); m.mp = w(V.bt, 0x20 + i * 2); m.alive = m.hp > 0; } }); return o; };
  G.gold = function (V) { return V.bag[0] | V.bag[1] << 8 | V.bag[2] << 16; };
  G.items = function (V) { var c = {}, o = []; for (var i = 0; i < 20; i++) { var t = V.bag[6 + i]; if (t > 0 && t < 44) { if (!c[t]) o.push(t); c[t] = (c[t] || 0) + 1; } } return { list: o.sort(function (a, b) { return a - b; }), n: c }; };
  G.owned = function (V, id) { return !!(V.bag[0x49 + (id >> 3)] & 0x80 >> (id & 7)); };
  G.battle = function (V) { return V.mode === 2; };
  G.where = function (V) { return V.map && D.gate[V.gate[0]] && (V.map[1] || V.gate[4] && D.gate[V.gate[0]].map === V.map[0]) ? { g: V.gate[0], f: V.gate[4] + 1, last: D.gate[V.gate[0]] ? D.gate[V.gate[0]].last : 0 } : null; };
  G.sec = function (g, f) { var c = D.gate[g].cut, k = 0; while (k < c.length && f >= c[k]) k++; return Math.min(k, D.gate[g].sec.length - 1); };
  G.span = function (g, k) { var c = D.gate[g].cut; return [k ? c[k - 1] : 1, k < c.length ? c[k] - 1 : D.gate[g].last - 1]; };
  G.foes = function (V) { var o = []; for (var i = 0; i < 3; i++) { var id = V.bt[0x9D + i], m = w(V.bt, 0x18 + i * 2); if (id < 215 && m > 0) o.push({ i: i, id: id, hp: w(V.bt, 8 + i * 2), mhp: m, cls: V.meat[2 + i] }); } return o; };
  // 仲間になる割合（54:55BB の計算．0〜1）．pt＝肉でふえる点（はじめ 10），own＝前に手に入れたことがある
  G.join = function (c, pt, own) { if (c === 0) return 1; if (c >= 7) return 0; var v = own ? c < 3 ? pt >> 2 : c < 6 ? pt >> 3 : Math.floor(pt / 20) : [0, pt * 5, pt * 2, pt, pt >> 1, Math.floor(pt / 5), pt >> 4][c]; return 0.9 * Math.max(0, Math.min(91, v - 9)) / 91; };
  G.MEAT = [[19, 10], [20, 30], [21, 100], [23, 400]];
  // ---- 配合（16:45A3 と同じ順で調べる）：はじめに 組み合わせの表，つぎに 系統の表，どちらも無ければ 血統と同じ ----
  var fam = function (i) { return 0xF0 + D.mon[i][0]; };
  G.plus = function (a, b) { var s = a.lv + b.lv; return Math.min(99, Math.max(a.plus, b.plus) + 1 + (s >= 100 ? 4 : s >= 76 ? 3 : s >= 60 ? 2 : s >= 40 ? 1 : 0)); };
  G.child = function (a, b, p) {
    var i, t, fa = fam(a), fb = fam(b); for (i = 0; i < D.pairs.length; i++) { t = D.pairs[i]; if ((t[0] === a || t[0] === fa) && (t[1] === b || t[1] === fb) && p >= t[2]) return { id: t[3], plus: Math.min(99, p + t[4]) }; }
    for (var k = 0; k < 2; k++) { var y0 = k ? fb : b, r = -1; for (i = 0; i < D.base.length; i++) { t = D.base[i]; if (t[0] === 255 && t[1] === 255) continue; if (!(t[1] === 0xFA && k || t[1] === y0)) continue; if (t[0] === a) { r = i; break; } if (t[0] === fa) r = i; } if (r >= 0) return { id: r, plus: p }; } return { id: a, plus: p };
  };
  // ある まものの 作り方： [血統（番号か系統 $F0〜）, 相手, 要る＋]
  G.recipes = function (id) { var o = [], b = D.base[id]; if (b && b[0] !== 255) o.push([b[0], b[1], 0]); D.pairs.forEach(function (t) { if (t[3] === id) o.push([t[0], t[1], t[2]]); }); return o; };
  G.wild = function (id) { var o = []; D.gate.forEach(function (q, g) { q.sec.forEach(function (s, k) { s.forEach(function (e) { if (e[0] === id) o.push({ g: g, s: G.span(g, k), c: e[2], lv: e[3] }); }); }); if (q.boss && q.boss[0] === id || q.boss2 && q.boss2[0] === id) o.push({ g: g, boss: 1, lv: q.boss[3] }); }); return o; };
  // これから覚える特技： {id, ok 条件がそろった, lack [[名前, 要る, 今]…], from もとの特技}
  G.upcoming = function (m) {
    var o = [], has = {}, KN = m.know, V = [m.lv, m.mhp, m.mmp, m.atk, m.df, m.agi, m.wis], NM = ["レベル", "HP", "MP", "攻撃", "守り", "すばやさ", "かしこさ"]; KN.forEach(function (k) { has[k] = 1; });
    function add(id, from) { if (has[id] || o.some(function (e) { return e.id === id; })) return; var n = D.need[id], L = []; for (var i = 0; i < 7; i++) if (n[i] > V[i]) L.push([NM[i], n[i], V[i]]); o.push({ id: id, lack: L, from: from, lv: n[0], far: L.reduce(function (a, e) { return a + (e[1] - e[2]) / e[1]; }, 0) }); }
    m.learn.concat(D.mon[m.id][6]).forEach(function (s) { if (KN.some(function (k) { return k !== s && D.root[k] === s; })) return; add(s, []); }); D.need.forEach(function (n, id) { if (id < 151 && n[7].length && n[7].every(function (p) { return has[p]; })) add(id, n[7]); });
    return o.sort(function (a, b) { return a.far - b.far || a.lv - b.lv; });
  };
  return G;
})();
