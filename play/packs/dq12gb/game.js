/* ドラゴンクエストI・II（ゲームボーイ）だけの決まりごと：メモリの読み方と，見た目の色．画面の組み立ては app.js */
window.GAME = (function () {
  "use strict";
  var D = window.DQ, G = { key: "dq12gb" };
  G.skins = [
    { key: "g1", cover: "#7c1c1c", cover2: "#340808", grain: "#541010", glow: "rgba(240,120,50,.45)", gold: "#e8b850", ink: "#3a2010", sub: "#88602c", red: "#b8281c", blue: "#1c5c9c", green: "#2f7a22", line: "rgba(110,70,30,.36)", paper: "#f2e2b8", paper2: "#e2c894", stain: "#a87c3c", btn: "#a83420", btn2: "#6c1810", btnInk: "#fff0c8", btnLine: "#3c0c06", tabOn: "#fff0c0", tabOn2: "#ecc880", tabOff: "#8c2820", tabOff2: "#541010", tabInk: "#7a1408", tabInk2: "#ffe6b8", bar: "#2c0606", well: "#dcead0", label: "#4a1408", halo: "rgba(255,244,206,.95)" },
    { key: "g2", cover: "#143c94", cover2: "#081a4c", grain: "#0c2868", glow: "rgba(70,140,250,.5)", gold: "#f0c050", ink: "#1c2444", sub: "#64708c", red: "#b8281c", blue: "#1850b0", green: "#1c7434", line: "rgba(50,70,120,.34)", paper: "#f2ecd8", paper2: "#dcd8c8", stain: "#8c94a8", btn: "#2454b8", btn2: "#10307c", btnInk: "#f4f0d8", btnLine: "#081848", tabOn: "#fff4d0", tabOn2: "#f0cc78", tabOff: "#2450ac", tabOff2: "#102c70", tabInk: "#143c94", tabInk2: "#e4ecff", bar: "#050e30", well: "#ccdcf4", label: "#142050", halo: "rgba(255,250,226,.95)" }];
  // 字の番号 → 文字（濁点は1つ前の字に付ける）
  var ROWS = D.font.join("");
  G.str = function (b, o, n) { var s = "", i, c; for (i = 0; i < n; i++) { c = b[o + i]; if (c === 0xF0 || c === undefined || c > 172) break; c = ROWS.charAt(c + 1); s += c === "゛" ? "゙" : c === "゜" ? "゚" : c; } return s.normalize("NFC"); };
  G.no = function (V) { return V.gm ? 1 : 0; };                     // 0＝I，1＝II
  G.mode = function (V) { return V.pc >= 1 && V.pc <= 3 && V.ch && V.ch[13] > 0 && (V.mode === 1 || V.mode === 3) ? (V.mode === 3 ? "battle" : "walk") : ""; };
  G.sea = function (V) { return G.no(V) === 1 && !!(V.shipf & 1); };
  G.ship = function (V) { if (G.no(V) !== 1 || V.shipf & 1 || !G.flag(V, 0x25)) return null;      // 印 $25＝船をもらった
    var x = V.shipx >> 4, y = V.shipy >> 4; return x && y && x < 256 && y < 256 ? [x, y] : null; };
  G.pos = function (V) { return { a: V.area, f: V.floor, x: (V.hx & 0xFFF) >> 4, y: (V.hy & 0xFFF) >> 4, wx: (V.wx & 0xFFF) >> 4, wy: (V.wy & 0xFFF) >> 4 }; };
  G.flag = function (V, n) { return n !== null && !!(V.flag[n >> 3] & 0x80 >> (n & 7)); };
  var MAX = [30, 50, 45, 35], CLS = ["ゆうしゃ", "ゆうしゃのしそん", "まほうせんし", "まほうつかい"];
  G.party = function (V) {
    var o = [], n = V.pc, g = G.no(V); for (var i = 0; i < n; i++) (function (k) {
      if (k > 2) return; var b = V.ch, p = k * 42, w = g ? k + 1 : 0, lv = b[p + 8] + 1, e = b[p + 9] | b[p + 10] << 8 | b[p + 11] << 16, T = D.exp[w], it = [], s = b[p + 32], nm = G.str(b, p, 8);
      for (var j = 0; j < 10; j++) if (b[p + 21 + j]) it.push([b[p + 21 + j] & 127, !!(b[p + 21 + j] & 128)]);
      o.push({ k: k, w: w, nm: nm, cls: CLS[w], lv: lv, hp: b[p + 12], mhp: b[p + 13], mp: b[p + 14], mmp: b[p + 15], alive: !(s & 128) && b[p + 12] > 0, bad: s & 64 ? "どく" : "", spr: g ? "p" + k : "h0", exp: e, lo: T[lv - 1] || 0, hi: T[lv], next: T[lv] === undefined || lv >= MAX[w] ? -1 : Math.max(0, T[lv] - e),
        atk: b[p + 16], df: b[p + 17], agi: b[p + 18], str: b[p + 19], vit: b[p + 20], items: it, spells: D.spells[w].slice(0, b[p + 31]), initial: nm.charAt(0) });
    })(V["m" + i]); return o;
  };
  // 戦いの敵 8 体ぶん（18 バイトずつ：番号，組，…，+7 HP，+9 さいだい）
  G.foes = function (V) { var o = []; for (var i = 0; i < 8; i++) { var p = i * 18, id = V.foe[p]; if (id && id < 128 && D.mons[id]) o.push({ s: i, id: id, g: V.foe[p + 1] & 3, hp: V.foe[p + 7] | V.foe[p + 8] << 8, max: V.foe[p + 9] | V.foe[p + 10] << 8, df: V.foe[p + 5] }); } return o; };
  G.hit = function (p, df) { return Math.max(0.5, (p.atk - df / 2) / 2); };
  // 出る敵の組．世界地図は 16×16 マスごと，そのほかは場所ごと
  G.zone = function (g, a, f, x, y, sea) { if (a === 0) return g ? D.wz[sea ? 2 : 1][(y >> 4) * 16 + (x >> 4)] : D.wz[0][(y >> 4 & 7) * 8 + (x >> 4 & 7)]; if (a === 52) return D.z52[(y >> 4 & 7) * 5 + (x >> 4 & 7)]; var m = D.maps[a + "." + f]; return m ? m.z : 255; };
  G.mob = function (g, z) { var L = z === 255 || z === undefined ? [] : (g ? D.z2 : D.z1)[z] || [], o = []; L.forEach(function (v) { if (v && o.indexOf(v) < 0) o.push(v); }); return o; };
  G.mine = function (g, a) { return a >= 20 && a <= 25 || a <= 7 && a > 0 || a === 40 ? g === 0 : g === 1; };
  var LST = [[], []]; for (var q = 1; q < D.mons.length; q++) LST[q > 40 ? 1 : 0].push(q); G.monList = function (g) { return LST[g]; };
  G.crest = function (V) { return G.no(V) === 1 ? V.crest & 31 : null; };
  // 弱い敵よけ：せいすいを使った時と同じ値を書く（地上だけ．残りが減ったら足す）
  G.repel = function (V) { return V.reph < 24 ? [[0x05001295, 0x7E], [0xC9D5, 0x7F]] : []; };
  G.wardLv = function (g, z) { return D.wl[g][z] || 0; };
  G.stop = function (V) { return V.reph ? [[0x05001295, 2]] : []; };
  G.canRepel = function (V) { return V.area === 0 || V.area === 52; };
  return G;
})();
