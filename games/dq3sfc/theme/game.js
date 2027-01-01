/* ドラゴンクエストIII（SFC）の読み方：メモリの値を，人・敵・場所の形に直す．番地は NOTES.md */
window.GAME = (function () {
  "use strict";
  var D = window.DQ, G = {}, w = function (b, p) { return b[p] | b[p + 1] << 8; };
  // 表紙の色：昼＝大空の青と金，夜＝藍色，下の世界＝暗い紫．紙の色は少しずつ変える
  var base = { gold: "#f2cc60", ink: "#2c2416", sub: "#77683e", red: "#b4281c", blue: "#1b56a8", green: "#25753a", line: "rgba(86,74,36,.33)", paper: "#f8efcf", paper2: "#ead9a6", stain: "#a89250", btnInk: "#fffbe4", tabOn: "#fff6cc", tabOn2: "#f4d884", well: "#d8e6f2", halo: "rgba(255,252,226,.95)" };
  function skin(o) { var s = {}; [base, o].forEach(function (q) { for (var k in q) s[k] = q[k]; }); return s; }
  G.skins = [
    skin({ key: "d", cover: "#1c5cb4", cover2: "#0a2860", grain: "#124490", glow: "rgba(130,200,255,.5)", btn: "#2468bc", btn2: "#103e80", btnLine: "#06204c", tabOff: "#2464b4", tabOff2: "#0e3470", tabInk: "#124a90", tabInk2: "#e6f2ff", bar: "#051a3c", label: "#123464" }),
    skin({ key: "n", cover: "#2c2e78", cover2: "#0e0e36", grain: "#1e2058", glow: "rgba(120,130,240,.45)", btn: "#3c4098", btn2: "#1e2058", btnLine: "#0a0a2c", tabOff: "#383c90", tabOff2: "#161844", tabInk: "#2c3080", tabInk2: "#e8eaff", bar: "#080824", label: "#1e2054", paper: "#f0ead6", paper2: "#dccfae" }),
    skin({ key: "l", cover: "#5c2468", cover2: "#200a30", grain: "#40184c", glow: "rgba(210,110,230,.4)", btn: "#743488", btn2: "#40184e", btnLine: "#1c0826", tabOff: "#6c3080", tabOff2: "#2c103a", tabInk: "#5c2468", tabInk2: "#f8e8ff", bar: "#14061c", label: "#3c1648", paper: "#f2e8d8", paper2: "#decbb4", well: "#e6dcee" })];
  var FC = "0123456789";
  // 名前の字（番号のまま）：あ＝$0C，ア＝$43，濁点つき＝$C9〜
  var T = {}; (function () { function put(a, s) { for (var i = 0; i < s.length; i++) T[a + i] = s.charAt(i); } put(0x0C, "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"); put(0x3A, "ぁぃぅぇぉっゃゅょ"); put(0x43, "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン"); put(0x71, "ァィゥェォッャュョ"); T[0x7D] = "ー"; T[0x7E] = "？"; T[0x7F] = "！"; T[0x84] = "．"; T[0x86] = "…"; put(0x87, FC); put(0xC9, "がぎぐげござじずぜぞだぢづでどばびぶべぼ"); put(0xDE, "ガギグゲゴザジズゼゾダヂヅデドバビブベボぱぴぷぺぽパピプペポ"); T[1] = " "; })();
  G.str = function (b, o, n) { var s = "", i, c; for (i = 0; i < n; i++) { c = b[o + i]; if (c === 0xAC || c === undefined) break; if (T[c]) s += T[c]; } return s; };
  // $7E3500 からの旗．番地は 16 進のまま書く
  G.flag = function (V, a, m) { return !!(V.sv[a - 0x3500] & m); };
  G.got = function (V, i) { return !!(V.sv[0x3A + (i >> 3)] >> (i & 7) & 1); };
  G.cnt = function (V) { return w(V.sv, 0x1E2); };
  G.ok = function (V) { if (!V.sv || !V.ch) return false; var n = G.cnt(V), p = w(V.sv, 0x1E8) - 0x3925; return n >= 1 && n <= 4 && p >= 0 && p < 1200 && p % 60 === 0 && w(V.ch, p + 4) > 0 && V.ch[p] >> 1 > 0 && V.ch[p] >> 1 < 100 && V.ch[p + 33] < 9 && V.ch[p + 22] !== 0 && ((w(V.ch, p + 31) >> 6 & 63) > 0 || V.map in D.num); };      // 性格がまだ無く，地図も演出用なら，題名か名前入力（はじめから「アルス」が入っている）
  G.battle = function (V) { return V.scene === 5; };
  // 時刻 $7E352C（0〜$EF）：世界地図の色が替わる境目．[はじまり, 呼び名, 地図に掛け合わせる色（本物の画面で測った率．夜は読めるよう少し明るめ）]
  var TM = [[0, "あさ", "rgb(196,196,255)"], [0x18, "ひる", ""], [0x50, "ひるすぎ", ""], [0x70, "ゆうがた", "rgb(255,150,190)"], [0x90, "よる", "rgb(184,128,216)"], [0xB0, "まよなか", "rgb(140,108,216)"], [0xD0, "あけがた", "rgb(152,108,240)"]];
  G.time = function (V) { var t = V.sv[0x2C], i = TM.length - 1; while (TM[i][0] > t) i--; return TM[i]; };
  G.night = function (V) { return V.sv[0x2C] >= 0x90; };
  G.pos = function (V) {
    var q = D.num[V.map], l = V.lay & 6, gx = (V.x + (V.off ? w(V.off, l) : 0)) / 2, gy = (V.y + (V.off ? w(V.off, 32 + l) : 0)) / 2; if (!q) return { a: -2, f: 0, x: 0, y: 0, w: 0, wx: 0, wy: 0 };
    if (q[0] < 0) return { a: -1, f: 0, x: 0, y: 0, w: q[1], wx: gx, wy: gy }; var m = D.maps[q[0] + "." + q[1]]; return { a: q[0], f: q[1], x: gx - m.x, y: gy - m.y, w: D.area[q[0]][3] === 1 ? 1 : 0, wx: 0, wy: 0 };
  };
  // 人 60 バイト：+0 レベル×2，+1 経験値 3，+4 最大 HP，+6 HP，+8 最大 MP，+10 MP，+12 ちから・すばやさ・たいりょく・かしこさ・うん，+22 名前 4，+31 のビット 5＝女，6〜11＝性格，+33 職業，+36 呪文のビット，+46 そうび中の数，+47 持ち物の数，+48 持ち物 12
  function one(V, p, k) {
    var b = V.ch, i, o = { k: k, lv: b[p] >> 1, exp: b[p + 1] | b[p + 2] << 8 | b[p + 3] << 16, mhp: w(b, p + 4), hp: w(b, p + 6), mmp: w(b, p + 8), mp: w(b, p + 10), str: b[p + 12], agi: b[p + 13], vit: b[p + 14], wis: b[p + 15], luk: b[p + 16], fem: b[p + 31] >> 5 & 1, nat: w(b, p + 31) >> 6 & 63, job: b[p + 33], items: [], know: [] };
    o.nm = G.str(b, p + 22, 4) || "？"; if (o.job > 8) o.job = 8; o.spr = "c" + (o.fem * 100 + o.job); o.initial = o.nm.charAt(0); o.alive = o.hp > 0; o.bad = ""; o.hero = o.job === 8; for (i = 0; i < 73; i++) if (b[p + 36 + (i >> 3)] >> (i & 7) & 1) o.know.push(i);
    var n = Math.min(12, b[p + 47]), e = Math.min(n, b[p + 46]), a = o.str, d = 0, ag = o.agi; for (i = 0; i < n; i++) { var t = b[p + 48 + i]; if (!t || t > 228) continue; o.items.push([t, i < e]); if (i < e) { if (D.ity[t] === 1) a += o.job === 1 && [10, 27, 51, 52, 53].indexOf(t) < 0 ? -Math.floor(D.pow[t] / 2) : D.pow[t]; else if (D.ity[t] === 3) d += D.pow[t]; else if (D.ity[t] === 2) ag += D.pow[t]; } } o.atk = a; o.df = d + (ag >> 1);
    o.next = o.lv < 99 ? D.exp[o.job][o.lv - 1] : 0; o.name = function (x, y, z, c) { window.DK.num(DS.tr(o.nm), x, y, z, c); }; return o;
  }
  function list(V, from, n) { var o = []; for (var i = 0; i < n; i++) { var p = w(V.sv, 0x1E8 + 2 * (from + i)) - 0x3925; if (p >= 0 && p <= 1140 && p % 60 === 0) o.push(one(V, p, from + i)); } return o; }
  G.party = function (V) { return list(V, 0, Math.min(4, G.cnt(V))); }; G.front = G.party;
  G.tavern = function (V) { return list(V, G.cnt(V), Math.min(16, w(V.sv, 0x1E4))); };      // 酒場で待っている人
  G.gold = function (V) { return V.sv[0x196] | V.sv[0x197] << 8 | V.sv[0x198] << 16; };
  // 戦いの人と敵：$7E2030 から 37 バイトずつ．+0 HP，+15 攻撃，+17 守備，+25 番号（人のときは $3925〜）
  G.foes = function (V) { var o = [], g = {}, i; for (i = 0; i < 4; i++) if (V.bt[2 * i]) g[V.bt[2 * i]] = i; for (i = 0; i < 24; i++) { var p = 0x30 + 37 * i, id = w(V.bt, p + 25); if (id > 0 && id < 160 && D.mons[id] && id in g) o.push({ s: i, id: id, hp: w(V.bt, p), df: w(V.bt, p + 17) }); } return o; };
  G.hit = function (p, df) { return Math.max(0.5, (p.atk - df / 2) / 2); };
  // 出る敵の組：場所の中は地図ごと（$7E98AF），地上は 16 マスごと
  G.zone = function (w0, x, y, ride) { if (ride === 8) return 0; var r = ride === 2 ? 64 : w0 ? 16 : 0, q = D.wz[r + (y >> 4 & 15)]; return q ? q[x >> 4 & 15] : 0; };
  G.mob = function (z, night) { var q = D.zone[z]; return q ? q[0].filter(function (i) { return night || q[1].indexOf(i) < 0; }) : []; };
  G.ship = function (V) { return G.flag(V, 0x353E, 4) && w(V.sv, 0x0E) ? [w(V.sv, 0x0E) / 2, w(V.sv, 0x1A) / 2] : null; };
  G.bird = function (V) { return G.flag(V, 0x353E, 8) && w(V.sv, 0x14) ? [w(V.sv, 0x14) / 2, w(V.sv, 0x20) / 2] : null; };
  // オーブ：手にある（品物 207 緑，206 青，203 赤，205 紫，204 黄，202 銀）か，祭壇にのせた（$7E3612 から 3 ビットずつ 6 か所．値は緑 1 〜 銀 6）
  G.ORB = [[207, "グリーン", "#30b848"], [206, "ブルー", "#3070e8"], [203, "レッド", "#e03828"], [205, "パープル", "#9040d0"], [204, "イエロー", "#e8c020"], [202, "シルバー", "#b8c4d0"]];
  G.altar = function (V) { var v = V.sv[0x112] | V.sv[0x113] << 8 | V.sv[0x114] << 16, o = {}; for (var i = 0; i < 6; i++) o[v >> 3 * i & 7] = 1; return o; };
  return G;
})();
