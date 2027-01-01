/* ドラゴンクエストI・II（スーパーファミコン）だけの決まりごと：メモリの読み方と，見た目の色．画面の組み立ては app.js */
window.GAME = (function () {
  "use strict";
  var D = window.DQ, G = { key: "dq12sfc" };
  G.skins = [
    { key: "s1", cover: "#8a2014", cover2: "#3a0806", grain: "#5c120c", glow: "rgba(255,140,50,.45)", gold: "#f0c050", ink: "#3a2010", sub: "#86602c", red: "#b8281c", blue: "#1c5c9c", green: "#2f7a22", line: "rgba(110,70,30,.36)", paper: "#f4e4ba", paper2: "#e4c98f", stain: "#a87c3c", btn: "#a83420", btn2: "#6c1810", btnInk: "#fff0c8", btnLine: "#3c0c06", tabOn: "#fff0c0", tabOn2: "#ecc880", tabOff: "#8c2820", tabOff2: "#541010", tabInk: "#7a1408", tabInk2: "#ffe6b8", bar: "#2c0606", well: "#dcead0", label: "#4a1408", halo: "rgba(255,244,206,.95)" },
    { key: "s2", cover: "#1c4484", cover2: "#0a1c44", grain: "#102c60", glow: "rgba(90,160,250,.45)", gold: "#e8c860", ink: "#1c2444", sub: "#5c6888", red: "#b8281c", blue: "#1850b0", green: "#1c7434", line: "rgba(50,70,120,.34)", paper: "#f2ecd8", paper2: "#d8d6c8", stain: "#8c94a8", btn: "#2858a8", btn2: "#143470", btnInk: "#f4f0d8", btnLine: "#081848", tabOn: "#fff4d0", tabOn2: "#f0cc78", tabOff: "#2c549c", tabOff2: "#163468", tabInk: "#143c84", tabInk2: "#e4ecff", bar: "#060f2c", well: "#ccdcf0", label: "#142050", halo: "rgba(255,250,226,.95)" }];
  var ROWS = D.font.join("");
  G.str = function (b, o, n) { var s = "", i, c; for (i = 0; i < n; i++) { c = b[o + i]; if (c === 255 || c === undefined || c >= ROWS.length) break; c = ROWS.charAt(c); s += c === "゛" ? "゙" : c === "゜" ? "゚" : c === "\0" ? "" : c; } return s.normalize("NFC").replace(/　+$/, ""); };
  G.no = function (V) { return V.mode & 128 ? 1 : 0; };                                  // 0＝I，1＝II
  // 遊んでいるか：人数 1〜3，先頭のレベル 1 以上，地図の番号が表にある
  G.ok = function (V) { var m = G.map(V); return V.pc >= 1 && V.pc <= 3 && V.st && V.st[1] > 0 && V.st[1] <= 50 && V.st[0x2D] > 0 && (m === 0x21 || m === 0x22 || !!D.maps[m]); };
  G.battle = function (V) { return V.txt === 1 && V.fn > 0 && V.fn < 8; };
  G.map = function (V) { return D.alias[V.map] === undefined ? V.map : D.alias[V.map]; };
  // 画面の番号と，画面の左上の位置（ドット）から，主人公のマス
  G.pos = function (V) {
    var m = G.map(V), x = (V.cx >> 4) + 8, y = (V.cy >> 4) + 7; if (m === 0x21) return { m: m, x: (V.sub & 15) * 16 + x & 255, y: (V.sub >> 4) * 16 + y & 255, z: V.sub };
    var w = (m === 0x22 ? 8 : D.maps[m] ? D.maps[m].w >> 4 : 1) + 2, s = V.sub & 127; return { m: m, x: (s % w - 1) * 16 + x, y: ((s / w | 0) - 1) * 16 + y, z: s };
  };
  G.world = function (V) { var m = G.map(V); return m === 0x21 || m === 0x22; };
  G.flag = function (V, n) { return !!(n && V.flag[n >> 3] >> (n & 7) & 1); };
  // 王の間の 3 つの箱は，旅立ちの前だけある（$0C88 が 2 になると無い）．取った印は残らないので，手持ちで見分ける
  G.left0 = function (V, e) { return V.st[0x88] > 1 || (e[3] === "g" ? G.gold(V) >= e[4] : G.has(V, e[4])); };
  G.ship = function (V) { var x = V.shipx, y = V.shipy; return G.no(V) === 1 && (x || y) && !(x === 93 && y === 153) && !(x === 19 && y === 6) ? [x, y] : null; };
  var CLS = ["ゆうしゃ", "ゆうしゃのしそん", "まほうせんし", "まほうつかい"], MAX = [30, 50, 45, 35], NMO = [27, 9, 18];
  G.party = function (V) {
    var o = [], b = V.st, g = G.no(V); for (var i = 0; i < V.pc && i < 3; i++) (function (k) {
      var w = g ? k + 1 : 0, lv = b[1 + k], e = g ? b[0x11 + 3 * k] | b[0x12 + 3 * k] << 8 | b[0x13 + 3 * k] << 16 : b[0x11] | b[0x12] << 8, T = D.exp[w], it = [], nm = G.str(V.nm, NMO[k], 8) || CLS[w], S = D.spells[w], j, v;
      for (j = 0; j < 10; j++) { v = V.inv[k * 10 + j]; if (v) it.push([v & 127, !!(v & 128)]); } if (!lv) return;
      o.push({ k: k, w: w, nm: nm, name: function (x, y, z, c) { K.num(nm, x, y, z, c); }, cls: CLS[w], lv: lv, hp: b[9 + k], mhp: b[0x2D + k], mp: b[0xD + k], mmp: b[0x31 + k], alive: b[9 + k] > 0, bad: "", spr: g ? "p" + k : "h0", exp: e, lo: T[lv - 1] || 0, hi: T[lv], next: T[lv] === undefined || lv >= MAX[w] ? -1 : Math.max(0, T[lv] - e),
        atk: b[0x35 + k], df: b[0x3D + k], str: b[0x1D + k], agi: b[0x21 + k], vit: b[0x39 + k], items: it, learn: S, know: b[5 + k], spells: S.slice(0, b[5 + k]).map(function (s) { return s[1]; }), coming: S[b[5 + k]], initial: nm.charAt(0) });
    })(i); return o;
  };
  var K = window.DK; G.gold = function (V) { return V.st[0x81] | V.st[0x82] << 8 | V.st[0x83] << 16; }; G.herb = function (V) { return V.st[0x85]; }; G.key_ = function (V) { return V.st[0x86]; };
  G.foes = function (V) { var o = [], g = G.no(V) ? 40 : 0; for (var i = 0; i < V.fn && i < 7; i++) { var id = V.fid[i] + g; if (V.fid[i] && V.fid[i] <= (g ? 82 : 40) && D.mons[id] && V.fmx[i]) o.push({ s: i, id: id, g: V.fgr[i], hp: V.fhp[i], max: V.fmx[i], df: V.fdf[i] }); } return o; };
  G.hit = function (p, df) { return Math.max(0.5, (p.atk - df / 2) / 2); };
  // 出る敵の組．世界地図は画面（16×16 マス）ごと，そのほかは地図ごと．ロンダルキアは地上だけれど地図は 1 枚
  G.zone = function (m, x, y, sea) { if (m === 0x22) return D.wz[0][(y >> 4 & 7) * 8 + (x >> 4 & 7)]; if (m === 0x21) return D.wz[sea ? 2 : 1][(y >> 4) * 16 + (x >> 4)]; if (m === 0x92) return D.rz[((y >> 4) + 1) * 7 + (x >> 4) + 1]; return D.maps[m] ? D.maps[m].z : 255; };
  G.mob = function (g, z) { return z === 255 || z === undefined ? [] : (g ? D.z2 : D.z1)[z] || []; };
  var LST = [[], []]; for (var q = 1; q < D.mons.length; q++) LST[q > 40 ? 1 : 0].push(q); G.monList = function (g) { return LST[g]; };
  G.crests = function (V) { return [0xC9, 0xCC, 0xCD, 0xCB, 0xCA].map(function (f) { return G.flag(V, f); }); };      // みず，たいよう，ほし，つき，いのち
  G.CREST = ["みず", "たいよう", "ほし", "つき", "いのち"];
  // 呪文の効きやすさ．敵の表の上 3 ビット 0〜7 → 当たる割合（0B:A548）．敵 id，呪文の番号
  var RATE = [100, 85, 60, 48, 36, 24, 12, 0]; G.rate = function (id, r) { return RATE[+D.mons[id][9].charAt(r)]; };
  G.has = function (V, id) { for (var i = 0; i < 30 && i < V.pc * 10; i++) if ((V.inv[i] & 127) === id) return true; return false; };
  return G;
})();
