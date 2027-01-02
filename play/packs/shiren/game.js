/* 風来のシレンの読み方：メモリの値を，自分・持ち物・敵・階の形に直す．番地は NOTES.md */
window.GAME = (function () {
  "use strict";
  var D = window.SR, G = {}, N = 20, ME = 19;
  G.skins = {
    ai: { key: "ai", cover: "#24406c", cover2: "#0c1a34", grain: "#1a3054", glow: "rgba(120,170,230,.5)", gold: "#e8b860", ink: "#2c2014", sub: "#7a6448", red: "#b83018", blue: "#1f5a98", green: "#3a7820", line: "rgba(90,60,30,.32)", paper: "#f6ead0", paper2: "#e6d2a8", stain: "#b0905c", btn: "#3a5c94", btn2: "#1c3462", btnInk: "#fff6e0", btnLine: "#0a1830", tabOn: "#fff2cc", tabOn2: "#ecc888", tabOff: "#34548a", tabOff2: "#162a50", tabInk: "#24406c", tabInk2: "#e4eeff", bar: "#081222", well: "#ead9b2", label: "#2c2014", halo: "rgba(255,248,226,.95)" },
    kaki: { key: "kaki", cover: "#b85a24", cover2: "#4c1c0a", grain: "#94441a", glow: "rgba(255,190,110,.55)", gold: "#ffd880", ink: "#30200f", sub: "#80643c", red: "#b02c14", blue: "#205a90", green: "#3c7820", line: "rgba(100,60,20,.32)", paper: "#fbefcf", paper2: "#efd8a4", stain: "#c09858", btn: "#c0662c", btn2: "#7c3410", btnInk: "#fff8e0", btnLine: "#3c1606", tabOn: "#fff4cc", tabOn2: "#f8d088", tabOff: "#b0602c", tabOff2: "#642a0e", tabInk: "#a04818", tabInk2: "#ffeed0", bar: "#2a0f06", well: "#f2dfb0", label: "#30200f", halo: "rgba(255,248,226,.95)" } };
  G.C = { herb: 0, scroll: 1, food: 2, weapon: 3, arrow: 4, shield: 5, ring: 6, staff: 7, gold: 8, meat: 9, quest: 10, pot: 11 };
  function f(V, k, i) { return V.act[k * N + i]; }
  G.ok = function (V) { return !!V.act && f(V, 4, ME) > 0 && f(V, 5, ME) > 0 && f(V, 1, ME) < 64 && f(V, 2, ME) < 42 && (V.me[8] | V.me[9] << 8) >= 100 && V.run[0] !== 255 && f(V, 6, ME) > 0 && f(V, 6, ME) < 100; };
  G.me = function (V) { var m = V.me, a = V.act; return { x: f(V, 1, ME), y: f(V, 2, ME), dir: f(V, 3, ME), hp: f(V, 4, ME), mhp: f(V, 5, ME), lv: f(V, 6, ME), str: m[0], mstr: m[1], gold: m[2] | m[3] << 8 | m[4] << 16, sat: m[6] | m[7] << 8, msat: m[8] | m[9] << 8, exp: a[0xB3] | a[0xC7] << 8 | a[0xDB] << 16, thief: m[0x58] }; };
  // 階：n＝何階，set＝ダンジョンの組（1 こばみ谷），p＝場所の番号（ROM の場所の名前の順），village＝敵の出ない所
  var PLACE = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 6, 15: 7, 16: 7, 17: 8, 18: 9, 19: 9, 20: 10, 21: 10, 22: 10, 23: 11, 24: 12, 25: 13, 26: 14, 27: 14, 28: 14, 29: 14, 30: 14, 31: 14, 32: 14, 33: 14, 34: 14, 35: 16, 36: 17, 37: 18, 38: 19, 39: 20, 40: 21, 41: 21, 42: 22, 43: 22, 47: 15, 48: 26, 56: 27, 64: 25 };
  G.floor = function (V) { var r = V.run, p = r[13], q = p >= 96 ? 24 : p in PLACE ? PLACE[p] : p >= 72 && p < 80 ? 24 : -1; return { n: r[6], set: r[7], p: q, village: !r[12], name: q < 0 ? "" : D.places[q], key: r[2] + "." + r[0] + "." + r[6] }; };
  // いま見えている敵：同じ部屋か，となり．ほかの物に化けているときは，見えている姿（87A9）のまま
  G.room = function (v) { return v < 16 ? v : v >> 4 === 7 ? v & 15 : -1; };
  G.foes = function (V, M, all) {
    var o = [], x0 = f(V, 1, ME), y0 = f(V, 2, ME), r0 = M ? G.room(M.a[y0 * 64 + x0]) : -1; for (var i = 0; i < 19; i++) {
      var hp = f(V, 4, i), t = f(V, 0, i), x = f(V, 1, i), y = f(V, 2, i), s = V.act[0x208 + i]; if (!hp || x > 63 || y > 41) continue; if (M && M.c[y * 64 + x] !== i) continue; var d = Math.max(Math.abs(x - x0), Math.abs(y - y0)), rm = M ? G.room(M.a[y * 64 + x]) : -1;
      if (!(all || d <= 1 || r0 >= 0 && rm === r0)) continue; if (t === 14 && !all) continue; o.push({ i: i, t: t, s: s, x: x, y: y, hp: hp, mhp: Math.max(hp, f(V, 5, i)), lv: Math.max(1, Math.min(3, f(V, 6, i))), d: d, mon: t > 0 && t < 60 && !(s >= 47 && s <= 55), item: s >= 47 && s <= 55 });
    } return o.sort(function (a, b) { return a.d - b.d; });
  };
  // 道具：s＝入れ物の番号
  G.it = function (V, s) {
    var q = V.item, id = q[s]; if (s > 126 || id === 255 || id > 229 || id === undefined) return null; var c = D.cat[id], o = { s: s, id: id, c: c, n: q[0x100 + s], hi: q[0x180 + s], sure: q[0x200 + s], next: q[0x280 + s], shop: q[0x300 + s] === 1, seal: q[0x380 + s] | q[0x400 + s] << 8, known: V.know[id] === 1 }; o.plus = o.n > 127 ? o.n - 256 : o.n; return o;
  };
  function str(b, p, n) { var s = "", hi = 0; for (var i = 0; i < n; i++) { var c = b[p + i]; if (c === 255) break; s += D.font[c] || ""; } return s; }
  // 正体の分からない物は，見た目の名前（自分で付けた名前があればそれ）で出す
  G.look = function (V, id) { var v = V.look[id]; if (v >= 0xEC) { var s = str(V.nick, (v - 0xEC) * 8, 8); if (s) return { s: s, own: true }; v = V.look[230 + id]; } return { s: D.look[v] || "？", own: false }; };
  G.name = function (V, o) { if (o.c === G.C.gold) return (o.n + o.hi * 256) + " ギタン"; if (o.c === G.C.meat) { var m = D.mons[o.n]; return m ? DS.tr(m[0][Math.max(1, Math.min(3, o.hi)) - 1]) + DS.tr("の肉") : D.items[o.id]; } return o.known || !(D.cat[o.id] in { 0: 1, 1: 1, 6: 1, 7: 1, 11: 1 }) ? D.items[o.id] : G.look(V, o.id).s; };
  G.tail = function (V, o) { var c = o.c, C = G.C; if (c === C.weapon || c === C.shield) return o.sure ? (o.plus < 0 ? o.plus : "+" + o.plus) + "" : "?"; if (c === C.arrow) return "×" + o.n; if (c === C.staff) return o.sure ? "[" + o.n + "]" : ""; if (c === C.pot) return "[" + o.n + "]"; return ""; };
  G.bag = function (V) { var o = [], E = [V.me[0x33], V.me[0x34], V.me[0x35], V.me[0x36]]; for (var i = 0; i < 20; i++) { var s = V.me[0x12 + i]; if (s > 126) continue; var t = G.it(V, s); if (t) { t.eq = E.indexOf(s) >= 0; o.push(t); } } return o; };
  G.inside = function (V, o) { var L = [], s = o.next, k = 0; while (s < 127 && k++ < 9) { var t = G.it(V, s); if (!t) break; L.push(t); s = t.next; } return L; };
  G.wear = function (V, id) { var o = G.it(V, V.me[0x35]); return !!o && o.id === id; };
  // 店の値段（店の計算 C3:3CAD と同じ）．k＝0 買う，1 売る
  G.price = function (id, n, hi, seal, k) {
    var c = D.cat[id], p = D.price[id], C = G.C, i, v; if (c === C.meat) { var m = D.meat[Math.max(0, n - 1)]; return m ? m[Math.max(0, Math.min(2, hi - 1))][k] : 0; } if (!p) return 0; v = p[k]; if (c === C.weapon || c === C.shield) { var L = c === C.weapon ? D.sealw : D.seals; for (i = 0; i < L.length; i++) if (seal >> i & 1) v += L[i][k]; n = n > 127 ? n - 256 : n; return Math.max(0, v + n * p[2 + k]); } if (c === C.staff || c === C.pot) return v + n * p[2 + k]; if (c === C.arrow) return v * Math.max(1, n); return v;
  };
  // 正体の候補：同じ種類で，まだ分かっていない物のうち，値段の合う物（杖は 残りの回数ごと）
  G.kinds = function (c) { var o = []; for (var i = 0; i < 230; i++) if (D.cat[i] === c && D.items[i]) o.push(i); return o; };
  G.guess = function (V, o, note) {
    var K = G.kinds(o.c).filter(function (i) { return V.know[i] !== 1 && (D.price[i] && D.price[i][0] > 0); }); if (!note) return { ids: K, by: null };
    var L = [], T = {}; K.forEach(function (i) { var p = D.price[i], k = note.k, q; if (o.c === G.C.staff) { for (q = 0; q <= 12; q++) if (p[k] + q * p[2 + k] === note.v) { L.push(i); T[i] = q; } } else if (o.c === G.C.pot) { if (p[k] + note.n * p[2 + k] === note.v) L.push(i); } else if (p[k] === note.v) L.push(i); }); return { ids: L, by: note, left: T };
  };
  G.spawn = function (F) { var S = D.spawn[F.set]; return S && !F.village && S[F.n - 1] || []; };
  return G;
})();
