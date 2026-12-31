/* ドラゴンクエストIII（ゲームボーイカラー）だけの決まりごと：メモリの読み方と，見た目の色．画面の組み立ては app.js（I・II と同じ物）
 * 場所の番号は，ゲームの中の番号＋1（0＝世界地図） */
window.GAME = (function () {
  "use strict";
  var D = window.DQ, G = { key: "dq3gb" }, last = [[172, 218], [112, 112]];
  G.skins = [
    { key: "g3", cover: "#14524c", cover2: "#0a2c2c", grain: "#0c3c38", glow: "rgba(60,170,140,.45)", gold: "#e0b050", ink: "#3a2210", sub: "#80602f", red: "#b02a14", blue: "#1c5c9c", green: "#2f7a22", line: "rgba(110,70,30,.38)", paper: "#f0e2b8", paper2: "#e2cc98", stain: "#a87c3c", btn: "#1c7468", btn2: "#0c4440", btnInk: "#fff4d0", btnLine: "#06282a", tabOn: "#fff0c0", tabOn2: "#ecca88", tabOff: "#1c6860", tabOff2: "#0e403e", tabInk: "#0c4844", tabInk2: "#f4e8c0", bar: "#06201f", well: "#cfe4cc", label: "#4a1408", halo: "rgba(255,244,206,.95)" },
    { key: "g3n", cover: "#3a2468", cover2: "#160c34", grain: "#281850", glow: "rgba(140,90,220,.45)", gold: "#e0c070", ink: "#241838", sub: "#6c5c88", red: "#b0283c", blue: "#2c50a8", green: "#2c7040", line: "rgba(70,50,110,.36)", paper: "#ece4f0", paper2: "#d4c8dc", stain: "#8c78a4", btn: "#5a3c9c", btn2: "#301c60", btnInk: "#f8f0dc", btnLine: "#180c38", tabOn: "#fff0d0", tabOn2: "#e8cc98", tabOff: "#54388c", tabOff2: "#2c1c58", tabInk: "#3a2468", tabInk2: "#ece0ff", bar: "#0e0626", well: "#dcd4ec", label: "#281448", halo: "rgba(250,244,255,.95)" }];
  var ROWS = D.font.join("");
  G.str = function (b, o, n) { var s = "", i, c; for (i = 0; i < n; i++) { c = b[o + i]; if (c === 0xF0 || c === undefined || c >= ROWS.length) break; s += ROWS.charAt(c); } return s; };
  var low = function (a) { return a >= 61 && a <= 74; };
  G.no = function (V) { return V.area === 127 ? (V.floor ? 1 : 0) : low(V.area + 1) ? 1 : 0; };      // 0＝上の世界，1＝下の世界
  G.known = function (V) { return V.area === 127 && V.floor < 2 || !!D.maps[(V.area + 1) + "." + V.floor]; };
  G.mode = function (V) { if (!(V.pc >= 1 && V.pc <= 4) || !V.ch || !(V.ch[32] | V.ch[33]) || V.ch[7] < 1) return ""; return (V.mode & 0xF0) === 0x10 ? "battle" : G.known(V) ? "walk" : ""; };
  G.sea = function (V) { return V.ride === 5 || V.ride === 12; }; G.ship = function () { return null; };
  G.pos = function (V) {
    var g = G.no(V), a = V.area === 127 ? 0 : V.area + 1, w = last[g]; if (!a) w = last[g] = [V.hx, V.hy]; else for (var i = 0, L = D.world[g].in, d = 1e9; i < L.length; i++) if (L[i][2] === a && d > 1) { w = L[i]; d = 0; }
    return { a: a, f: a ? V.floor : 0, x: V.hx, y: V.hy, wx: w[0], wy: w[1] };
  };
  // 取った印：0〜＝宝箱，256〜＝調べる所，512〜＝つぼやタンスなど，768〜＝足もと（4 つの並びに分かれている．下のビットから）
  var BASE = [0, 0x20, 0x30, 0x40]; G.flag = function (V, n) { return n !== null && !!(V.fl0[BASE[n >> 8] + ((n & 255) >> 3)] >> (n & 7) & 1); };
  G.party = function (V) {
    var o = [], b = V.ch, bt = (V.mode & 0xF0) === 0x10; for (var k = 0; k < V.pc; k++) (function (k) {
      var p = k * 72, w = function (i) { return b[p + i] | b[p + i + 1] << 8; }, c = b[p + 4], T = D.exp[c] || D.exp[0], lv = b[p + 7], e = b[p + 8] | b[p + 9] << 8 | b[p + 10] << 16, it = [], sp = [], i, nm = G.str(b, p, 4), hp = w(30), mp = w(34), q = 32 * k;
      if (bt && V.bp && (V.bp[q + 21] | V.bp[q + 22] << 8) === w(32) && w(32)) { hp = V.bp[q + 9] | V.bp[q + 10] << 8; mp = V.bp[q + 11] | V.bp[q + 12] << 8; }      // 戦いの間は，戦い用の写しのほうが新しい
      for (i = 48; i < 65; i++) { if (i >= 53 && !b[p + i]) break; if (b[p + i]) it.push([b[p + i], i < 53]); }
      for (i = 0; i < 60; i++) if (b[p + 39 + (i >> 3)] >> (i & 7) & 1) sp.push(D.sp[i]);
      o.push({ k: k, nm: nm, cls: D.cls[c] || "", nature: D.nature[b[p + 6] - 0] || "", lv: lv, hp: hp, mhp: w(32), mp: mp, mmp: w(36), alive: !(b[p + 38] & 1) && hp > 0, bad: b[p + 38] & 2 ? "どく" : "", spr: "c" + (c < 9 ? c : 0) + "_" + (b[p + 5] >> 7), exp: e, lo: T[lv - 1] || 0, hi: T[lv], next: T[lv] === undefined ? -1 : Math.max(0, T[lv] - e),
        str: w(12), agi: w(14), vit2: w(16), wis: w(18), luk: b[p + 20], atk: w(26), df: w(28), items: it, spells: sp, initial: nm.charAt(0) });
    })(k); return o;
  };
  // 戦いの敵（32 バイトずつ：番号，組，こうげき，しゅび，すばやさ，+9 HP，+13 倒れた印，+21 さいだい）
  G.foes = function (V) { var o = []; for (var i = 0; i < 8; i++) { var p = i * 32, id = V.foe[p]; if (id && id < 170 && D.mons[id]) o.push({ s: i, id: id, g: V.foe[p + 1] & 3, hp: V.foe[p + 13] & 1 ? 0 : V.foe[p + 9] | V.foe[p + 10] << 8, max: V.foe[p + 21] | V.foe[p + 22] << 8, df: V.foe[p + 6] | V.foe[p + 7] << 8 }); } return o; };
  G.hit = function (p, df) { return Math.max(0.5, (p.atk - df / 2) / 2); };
  G.zone = function (g, a, f, x, y, sea) { if (!a) return D.wz[(sea ? 2 : 0) + g][(y >> 4) * 16 + (x >> 4)]; var m = D.maps[a + "." + f]; return m ? m.z : 255; };
  G.mob = function (g, z) { var o = [], L = D.zone[z]; if (z === 255 || z === 0 || !L) return o; L.forEach(function (v) { if (v && D.mons[v] && o.indexOf(v) < 0) o.push(v); }); return o; };
  G.mine = function (g, a) { return low(a) === (g === 1); }; G.monList = function () { return D.book; }; G.crest = function () { return null; }; G.canRepel = function () { return false; };
  G.time = function (V) { return ["dawn", "day", "day", "dusk", "night", "night", "dawn"][V.time] || "day"; };
  G.worldName = function (V) { return G.no(V) ? "下の せかい" : { dawn: "あさの せかい", day: "ひるの せかい", dusk: "ゆうがたの せかい", night: "よるの せかい" }[G.time(V)]; };
  G.titleArt = ["c0_0", "c1_1", "c3_0", "c2_1"];
  return G;
})();
