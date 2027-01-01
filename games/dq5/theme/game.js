/* ドラゴンクエストV の読み方：メモリの値を，人・敵・場所の形に直す．番地は NOTES.md */
window.GAME = (function () {
  "use strict";
  var D = window.DQ, G = {};
  // 時代で表紙の色が変わる：幼年＝草原，青年 前半＝旅人のマント，青年 後半＝大空と金
  G.skins = [
    { key: "e0", cover: "#2c7a34", cover2: "#103c1c", grain: "#1e5a28", glow: "rgba(190,240,110,.45)", gold: "#f0c860", ink: "#33240f", sub: "#7c6330", red: "#b8321c", blue: "#1b5fa8", green: "#2f7a22", line: "rgba(96,80,30,.34)", paper: "#f7ecc8", paper2: "#e8d6a0", stain: "#a88c44", btn: "#3c8c38", btn2: "#1f5c22", btnInk: "#fbffe0", btnLine: "#0f3410", tabOn: "#fff6cc", tabOn2: "#f0d888", tabOff: "#357e36", tabOff2: "#184c1e", tabInk: "#1c5a20", tabInk2: "#eaffd4", bar: "#0a2a10", well: "#d6ecc4", label: "#24400e", halo: "rgba(255,252,220,.95)" },
    { key: "e1", cover: "#5a3aa0", cover2: "#24124c", grain: "#402878", glow: "rgba(170,130,250,.5)", gold: "#f0c860", ink: "#2c2140", sub: "#74668c", red: "#b82c34", blue: "#2a58b4", green: "#28783a", line: "rgba(80,60,120,.32)", paper: "#f6eedc", paper2: "#e4d8c4", stain: "#9c88a8", btn: "#6c48b8", btn2: "#3c2478", btnInk: "#fff4e0", btnLine: "#1c0c40", tabOn: "#fff2d0", tabOn2: "#f0cc88", tabOff: "#6444ac", tabOff2: "#302060", tabInk: "#4a2c90", tabInk2: "#f0e6ff", bar: "#160a34", well: "#dcdcf4", label: "#301c60", halo: "rgba(255,250,232,.95)" },
    { key: "e2", cover: "#2070b8", cover2: "#0c2c5c", grain: "#14508c", glow: "rgba(150,220,255,.55)", gold: "#ffd860", ink: "#1e2c44", sub: "#5c7088", red: "#c03020", blue: "#1858b0", green: "#1c7a40", line: "rgba(40,80,120,.32)", paper: "#fbf4dc", paper2: "#ecdfb8", stain: "#8ca4b0", btn: "#2478c4", btn2: "#10447c", btnInk: "#fffbe0", btnLine: "#06244c", tabOn: "#fff6cc", tabOn2: "#ffd878", tabOff: "#2470b8", tabOff2: "#0e3c74", tabInk: "#10508c", tabInk2: "#e4f4ff", bar: "#041c38", well: "#d0e8f4", label: "#10345c", halo: "rgba(255,252,232,.95)" }];
  var F = D.font.join(""), w = function (b, p) { return b[p] | b[p + 1] << 8; };
  G.str = function (b, o, n) { var s = "", m = "", i, c; for (i = 0; i < n; i++) { c = b[o + i]; if (c === 0x84 || c === 0x83) { m = c === 0x84 ? "゙" : "゚"; continue; } if (c === 1 || c === undefined) break; s += (F.charAt(c) === "\0" ? "" : F.charAt(c) || "") + m; m = ""; } return s.normalize("NFC"); };
  G.era = function (V) { return V.era > 2 ? 2 : V.era; };
  G.ok = function (V) { return V.head && V.head[0x1D] >= 1 && V.head[0x1D] <= 8 && V.ch && V.ch[18] > 0 && V.ch[18] < 100 && V.ch[14] + V.ch[15] > 0; };
  G.battle = function (V) { return V.irq === 82; };
  G.night = function (V) { return V.time >= 0xF0; };
  G.pos = function (V) { return { a: V.inside & 128 ? V.area : -1, f: V.inside & 128 ? V.floor : 0, x: V.px >> 1, y: V.py >> 1, w: V.world > 2 ? 0 : V.world, wx: V.wx >> 1, wy: V.wy >> 1 }; };
  G.got = function (V, i) { return !!(V.got[i >> 3] & 0x80 >> (i & 7)); };
  // 人の番号：$80 台＝仲間の まもの（下の 6 ビットが種類），それ以外＝0 主人公，1 むすこ，2 むすめ，3〜 人
  function one(V, b, p, k, small) {
    var id = b[p], st = b[p + 1], n = id & 63, mon = id & 128, o = { k: k, id: id, n: n, mon: mon ? n : 0, st: st, hp: w(b, p + 2), mp: w(b, p + 4), agi: b[p + 6], str: b[p + 7], vit: b[p + 8], wis: b[p + 9], luk: b[p + 10], exp: b[p + 11] | b[p + 12] << 8 | b[p + 13] << 16, mhp: w(b, p + 14), mmp: w(b, p + 16), lv: b[p + 18], items: [] };
    o.nm = mon ? (D.mate[n] || [])[st & 3] || "？" : n === 0 ? G.str(V.head, 1, 8) : n === 1 ? G.str(V.head, 9, 8) : n === 2 ? G.str(V.head, 17, 8) : D.man[n] || "？"; o.key = mon ? "m" + n : String(n); o.spr = mon ? "m" + D.friend[n] : n === 0 && V.era ? "p0a" : "p" + n; o.initial = o.nm.charAt(0);
    o.kind = mon ? D.mons[D.friend[n]] ? D.mons[D.friend[n]][0] : "" : ""; o.alive = !!(st & 128) && o.hp > 0; o.bad = st & 64 ? "まひ" : st & 32 ? "どく" : "";
    if (!small) {
      var eq = w(b, p + 20), i, a = o.str, d = o.vit; o.guest = !!(id & 64) && !mon; for (i = 0; i < 12; i++) if (b[p + 22 + i] !== 255 && b[p + 22 + i] < 216) { var t = b[p + 22 + i], e = eq >> i & 1; o.items.push([t, !!e]); if (e) { if (D.ity[t] === 0) a += D.pow[t]; else if (D.ity[t] < 4) d += D.pow[t]; } } o.atk = a; o.df = d;
      o.next = b[p + 38] | b[p + 39] << 8 | b[p + 40] << 16; var L = D.learn[o.key], bits = b[p + 35] | b[p + 36] << 8 | b[p + 37] << 16; o.know = []; if (L) { L[1].forEach(function (s, i) { if (bits >> 8 + i & 1) o.know.push(s); }); L[0].forEach(function (s, i) { if (bits >> i & 1 && o.know.indexOf(s) < 0) o.know.push(s); }); }
    }
    o.name = function (x, y, z, c) { window.DK.num(DS.tr(o.nm), x, y, z, c); }; return o;
  }
  G.party = function (V) { var o = []; if (!V.head) return o; for (var i = 0; i < Math.min(8, V.head[0x1D]); i++) { var k = V.head[0x20 + i]; if (k < 8) o.push(one(V, V.ch, k * 42, k)); } return o; };
  G.front = function (V) { var n = V.head[0x1E]; return G.party(V).slice(0, n >= 1 && n <= 4 ? n : 4); };
  G.ranch = function (b) { var o = []; for (var i = 0; i < 60; i++) if (b[26 * i] & 128) o.push(one(DS.V, b, 26 * i, 100 + i, true)); return o; };
  G.gold = function (V) { return V.head[0x19] | V.head[0x1A] << 8 | V.head[0x1B] << 16; };
  G.foes = function (V) { var o = []; for (var i = 0; i < 8; i++) { var p = i * 16, id = V.foe[p]; if (V.foe[p + 10] & 64 && D.mons[id]) o.push({ s: i, id: id, g: V.foe[p + 1] & 0xF3, hp: w(V.foe, p + 2), df: w(V.foe, p + 8) & 1023 }); } return o; };
  G.hit = function (p, df) { return Math.max(0.5, (p.atk - df / 2) / 2); };
  // 出る敵の組：場所の中は時代ごと，地上は 16 マスごと（船の上は別の組）
  G.zone = function (era, w, x, y, ship) {
    if (w) return D.wz[w + 2][(y >> 4) * 17 + (x >> 4)] || 255;
    if (ship) return era === 2 ? x >= 89 && x < 161 && y >= 123 && y < 197 ? 0x54 : 0x53 : x >= 4 && x < 51 && y >= 66 && y < 153 ? 0x51 : 0x52; var i = (y >> 4) * 17 + (x >> 4); i = era ? D.wz[era][i] : D.wz[0][i]; return i || 255;
  };
  G.mob = function (z) { return z !== 255 && D.zone[z] ? D.zone[z] : []; };
  return G;
})();
