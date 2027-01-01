/* 桃太郎伝説の下画面．番地と表の意味は games/momoden/NOTES.md．絵・地図・名前・数は build.py が手元の ROM から作る（window.MD，assets/） */
(function () {
  "use strict";
  var D = window.MD, V = DS.V, C = { ink: "#3b1f33", ink2: "#7d5a6c", paper: "#fff5dc", card: "#fffdf4", line: "#d9b98a", peach: "#f0608c", plum: "#7c1450", plum2: "#a82a6c", leaf: "#4d9a2c", gold: "#e0a020", sky: "#9fdcf2", red: "#d83a2c", blue: "#2c74c0", wood: "#b4622a" };
  var R = { f: "round", b: 800 }, tab = +(DS.q.get("tab") || 0), g;
  function o(x) { var r = { f: "round", b: 800 }, k; for (k in x) r[k] = x[k]; return r; }
  function t(s, x, y, z, c, x2) { return K.t(s, x, y, z, c || C.ink, o(x2)); }
  function p(s, x, y, w, h, z, c, x2) { return K.p(s, x, y, w, h, z, c || C.ink, o(x2)); }
  function card(x, y, w, h, c, l) { K.box(x + 1, y + 1.5, w, h, 6, "rgba(120,70,30,.22)"); K.box(x, y, w, h, 6, c || C.card, l || C.line, 1.2); }
  function bit(b, i) { return !!(b >> i & 1); }
  function by(n) { var q = V[n]; return q && q.length ? q : null; }

  // ---------------- 桃太郎 ----------------
  function lv(d) { return D.lv[Math.max(1, Math.min(45, d)) - 1]; }      // 体 攻 守 速 技
  function money() { return V.mlo | V.mhi << 8; }
  function kokoro() { return V.klo | V.khi << 8; }
  function inv() { var q = by("inv"); return q ? q.slice(0, Math.min(8, V.num)).filter(Boolean) : []; }
  function eqs() { var q = by("inv"); return q ? q.slice(8, 16) : [0, 0, 0, 0, 0, 0, 0, 0]; }
  function has(i) { return inv().indexOf(i) >= 0 || eqs().indexOf(i) >= 0; }
  function stat(k) { return [0, V.atk, V.df, V.spd][k]; }
  var SLOT = ["頭", "武器", "どう", "足", "はおり", "飾り", "お守り", "手"];
  var PET = [["イヌ", 15, 5, "仲間の においを かぐ"], ["キジ", 5, 15, "近くの 宝を 教える"], ["サル", 10, 10, "船を こぐ"]], PN = ["pet0", "pet1", "pet2"];
  // 品の使い道（1 から数えた番号）
  var USE = { 1: "体が 15 もどる", 2: "体が 30 もどる．好きな人も いる", 3: "体が 35 もどる．お供に なってもらう時に 1つ 要る", 4: "戦いで 使うと 鬼が 逃げることがある（強い鬼には 効かない）", 5: "戦いから かならず 逃げられる", 6: "さいごに 天の声を 聞いた村へ もどる（外で使う）", 7: "洞窟の 入り口へ もどる", 8: "氷の上で すべらない", 12: "しばらく 弱い鬼が 出ない", 29: "", 38: "技が ぜんぶ もどる．半分の 割合で こわれる", 40: "氷や 雪の鬼に 55．戦いで 道具として 使う", 42: "体も 技も ぜんぶ もどる", 43: "あまい物が 好きな 人へ", 44: "とけやすい物を 入れる 袋", 45: "氷．袋が ないと とける", 46: "料亭で ただで 食べられる", 47: "", 48: "読むと 一言．体と 技が 5 もどる", 49: "鬼の 術を ふうじる", 50: "体が 40 もどる", 51: "技が 20 もどる", 52: "きれいな 音．質屋で 高く 売れる", 53: "村の 人に 返そう", 54: "たおれた時に 1回 立ち上がれる", 58: "えらい人に 見せる", 59: "関所を 通れる" };
  var ARTS = [
    ["体が 20 もどる", "はじめの村を 出て 南の方", 1, 3],
    ["刀が するどくなる．攻めの 半分＋0〜7（守りを 無視）", "西の はしの 小さな岬", 0, 7],
    ["戦いで 14〜21．洞窟の 岩も くだく", "うらしまの村の 東の方", 7, 0],
    ["行ったことの ある村へ ひとっ飛び", "中の 大陸の 塔の 3階", 2, 14],
    ["体が ぜんぶ もどる", "東の はしの 遠い家．話が とても 長い", 6, 0],
    ["しばらく 黒い地面や 血の池で 体が へらない", "ほほえみの だいちの 東．血の池の 奥", 3, 0],
    ["戦いで 123〜130 の 大ダメージ", "東の 大陸の 南の方", 4, 0],
    ["オナラが 出る．ある人が とても いやがる", "ほほえみの村の 中", 5, 0]];
  var SEN = [[9, 109], [46, 179], [133, 81], [185, 141], [209, 194], [15, 0], [247, 114], [67, 106]];      // 修行の部屋の番号 → 世界の場所（5 は村の中）
  var COND = ["仙人と 勝負．7段くらい", "仙人と 勝負．3段くらい", "まぼろしと 本人に 3回 つづけて 勝つ．14段くらい", "「はい」と こたえて 奥の 血の池を ぬけ，もう一度 会う", "遠くへ とばされても 3回 たずねる．4回目に もらえる", "10000両 はらう", "長い話を 2回 さいごまで 聞く", "Aボタンで 岩を 108回 たたく"];

  // ---------------- 地図 ----------------
  var VN = [[], [37, 198], [50, 99], [47, 60], [101, 150], [136, 22], [139, 22], [192, 116], [183, 193], [128, 212], [51, 153], [90, 40], [222, 33], [203, 138], [142, 184], [183, 71]];
  var KIND = { 16: ["武", "ひょうぐ屋（武器・防具）", "#b8442c"], 17: ["質", "質屋（売る）", "#8a6a20"], 18: ["両", "両替（あずける）", "#c89010"], 19: ["宿", "宿屋", "#2c74c0"], 20: ["つ", "すずめの つづら屋", "#c05a90"], 21: ["茶", "茶店（食べ物・道具）", "#4d9a2c"], 22: ["神", "神社（天の声）", "#d8303c"], 23: ["占", "易者（うらない）", "#7848b0"], 24: ["料", "料亭", "#a83c70"], 25: ["家", "家", "#a08a78"], 26: ["家", "家", "#a08a78"], 27: ["家", "家", "#a08a78"], 28: ["姫", "りっぱな 家", "#e0609a"], 32: ["仙", "仙人の 家", "#4870a0"], 37: ["安", "安売り王の 店", "#d07010"], 38: ["湯", "せんとう", "#2ca0b0"] };
  var HOUSE = { 5: ["昔 この土地を おさめた 人の 家"], 27: ["お寺．おしょうさんは あまい物が 大好き"], 35: ["かわらばん 1両．もうけ話が 読める"], 40: ["水あめ屋．2回 ことわると 30両に まけてくれる"], 42: ["風鈴屋．1つ 30両．質屋で 高く 売れる"], 57: ["ダジャレの 名人"], 58: ["ダジャレの 名人"] };
  function vname(v) { return v >= 1 && v <= 15 ? D.vil[v - 1] : ""; }
  var seen = DS.load("seen", {});      // 入ったことのある村・場所
  function visited(v) { var q = by("vis"); return !!seen["v" + v] || !!(q && v <= 8 && q[v === 6 ? 4 : v > 6 ? v - 2 : v - 1]); }
  var NAME = { 0: "世界", 29: "だいちの仙人", 30: "いっかく仙人", 31: "ダメ仙人", 32: "ひとりでも仙人", 33: "しかい仙人", 34: "むげんの仙人", 35: "おじいさんと おばあさんの 家", 36: "竜宮城", 40: "西の 洞窟", 41: "西の 洞窟", 42: "砂浜への 抜け穴", 43: "砂浜への 抜け穴", 44: "砂浜への 抜け穴 2階", 45: "島への 抜け穴", 46: "島への 抜け穴", 47: "島への 抜け穴 2階", 48: "天の仙人の 塔 1階", 49: "天の仙人の 塔 2階", 50: "天の仙人の 塔 3階", 52: "なゆたの仙人の 洞窟", 53: "こおりの塔 1階", 54: "こおりの塔 2階", 55: "こおりの塔 3階", 56: "南の 大洞窟 1階", 57: "南の 大洞窟 2階", 58: "南の 大洞窟 3階", 59: "南の 大洞窟 4階", 60: "南の 大洞窟 5階", 61: "ヨミの塔 1階", 62: "ヨミの塔 2階", 63: "ヨミの塔 3階", 64: "ヨミの塔 4階", 65: "ヨミの塔 5階", 66: "仙人の 集まる所", 67: "ヨミの塔 地下1階", 68: "ヨミの塔 地下2階", 70: "おにヶ島", 71: "月", 72: "ならびじぞうの 洞窟" };
  function mname(m) { return m >= 1 && m <= 15 ? vname(m) : NAME[m] || (KIND[m] ? KIND[m][1] : ""); }
  // 世界の地図に出す場所： [名前の番号（地図）, x, y, 種類]
  var PLACES = []; VN.forEach(function (q, v) { if (v && v !== 6) PLACES.push({ k: "v" + v, m: v, x: q[0], y: q[1], t: v >= 10 && v <= 14 ? "s" : "v" }); });
  [[29, 9, 109], [30, 46, 179], [33, 67, 106], [31, 247, 114], [34, 209, 194]].forEach(function (q) { PLACES.push({ k: "p" + q[0], m: q[0], x: q[1], y: q[2], t: "z" }); });
  [[35, 35, 196], [42, 59, 81], [45, 48, 74], [40, 16, 202], [48, 133, 81], [52, 185, 141], [53, 47, 10], [56, 166, 187], [61, 96, 222], [72, 194, 223]].forEach(function (q) { PLACES.push({ k: "p" + q[0], m: q[0], x: q[1], y: q[2], t: q[0] === 35 ? "h" : "c" }); });
  PLACES.push({ k: "h25", m: 25, x: 87, y: 16, t: "h" });
  function pseen(q) { return q.m <= 15 && q.t !== "h" ? visited(q.m) : !!seen[q.k]; }
  var TT = { v: "村", s: "すずめの おやど", z: "仙人の 家", c: "洞窟・塔", h: "家" }, TC = { v: "#e8508a", s: "#c07a18", z: "#3a78c8", c: "#6a4030", h: "#8a7460" };
  function pname(q) { return pseen(q) ? q.k === "h25" ? "きたの ふるい家" : mname(q.m) : "？ " + TT[q.t]; }

  // マスを通れるか．世界と洞窟をまとめて 1 つの並びにする（道あんない用）
  var OFF = {}, TOT = 0, W = {}; D.map.forEach(function (m, i) { if (m && (i === 0 || i >= 40)) { OFF[i] = TOT; TOT += m.w * m.h; W[i] = m; } });
  function cell(m, x, y) { var q = D.map[m]; return x < 0 || y < 0 || x >= q.w || y >= q.h ? -1 : q.t.charCodeAt(y * q.w + x) - 0x30; }
  function wall(m, x, y) { var c = cell(m, x, y), q = D.map[m]; if (c < 0) return true; if (c === q.r && m >= 40) return !bit(V.art, 2); return q.s[c] === "1"; }
  function bad(m, x, y) { return (m === 0 || m === 47 || m === 52) && cell(m, x, y) === D.map[m].k; }
  var DOOR = {}, ENT = {};
  Object.keys(W).forEach(function (m) { m = +m; D.map[m].d.forEach(function (d) { var a = OFF[m] + d[1] * D.map[m].w + d[0]; if (m === 0) { if (d[2] >= 40) { ENT[d[2]] = a; var e = D.map[d[2]].e, f = D.map[d[2]].d.filter(function (q) { return q[2] === 0; })[0]; DOOR[a] = [d[2], e[0] || (f ? f[0] : 1), e[1] || (f ? f[1] : 1)]; } } else DOOR[a] = d[2] === 0 && !d[3] ? [0, -1, m] : [d[2], d[3], d[4]]; }); });
  function bfs(m0, x0, y0, goal, avoid) {      // goal＝並びの番号．道を [地図, x, y] の並びで返す
    var from = new Int32Array(TOT).fill(-2), q = new Int32Array(TOT), a = 0, n = 0, s = OFF[m0] + y0 * D.map[m0].w + x0, ms = Object.keys(W).map(Number), i; from[s] = -1; q[n++] = s;
    function at(c) { for (i = ms.length - 1; i >= 0; i--) if (c >= OFF[ms[i]]) { var k = c - OFF[ms[i]], w = W[ms[i]].w; return [ms[i], k % w, k / w | 0]; } }
    function push(m, x, y, c) { var w = W[m]; if (x < 0 || y < 0 || x >= w.w || y >= w.h) return; var k = OFF[m] + y * w.w + x; if (from[k] !== -2) return; if (k !== goal && !DOOR[k] && (wall(m, x, y) || (avoid && bad(m, x, y)))) return; from[k] = c; q[n++] = k; }
    var pair = {}; if (bit(V.ev, 3)) { pair[22 * 256 + 136] = [0, 139, 22]; pair[22 * 256 + 139] = [0, 136, 22]; }
    while (a < n) {
      var c = q[a++]; if (c === goal) { var r = []; while (c >= 0) { r.push(at(c)); c = from[c]; } return r.reverse(); }
      var u = at(c), d = DOOR[c];
      if (d && c !== s) { if (d[1] < 0) { var e = ENT[d[2]]; if (e !== undefined) { var z = at(e); push(z[0], z[1], z[2] + 1, c); push(z[0], z[1] - 1, z[2], c); push(z[0], z[1] + 1, z[2], c); push(z[0], z[1], z[2] - 1, c); } } else { var dm = d[0], dx = d[1], dy = d[2], k = OFF[dm] + dy * W[dm].w + dx; if (from[k] === -2) { from[k] = c; [[0, 1], [1, 0], [-1, 0], [0, -1]].forEach(function (v) { push(dm, dx + v[0], dy + v[1], k); }); if (k === goal) { q[n++] = k; } } } continue; }
      if (d && c === s && d[1] >= 0) { }
      if (pair[c] && u[0] === 0) push(0, pair[c][1], pair[c][2], c);
      if (u[0] === 0 && goal !== c && c !== s && doorTown(u[1], u[2])) continue;      // 村の入り口は 通りぬけない
      push(u[0], u[1] + 1, u[2], c); push(u[0], u[1] - 1, u[2], c); push(u[0], u[1], u[2] + 1, c); push(u[0], u[1], u[2] - 1, c);
    } return null;
  }
  var TOWN = {}; D.map[0].d.forEach(function (d) { if (d[2] < 40) TOWN[d[1] * 256 + d[0]] = d[2]; });
  function doorTown(x, y) { var v = TOWN[y * 256 + x]; return v !== undefined && v !== 5 && v !== 6; }
  var target = DS.load("target", null), route = null, rkey = "", none = false, tried = -999;
  function place(k) { return PLACES.filter(function (q) { return q.k === k; })[0]; }
  function goalCell() { var q = target && place(target); return q ? OFF[0] + q.y * 256 + q.x : -1; }
  function guide() {
    if (!target || W[V.map] === undefined) { route = null; rkey = ""; return; }
    var gc = goalCell(), key = target + "|" + (V.art & 4) + (V.ev & 8), i;
    if (route && rkey === key) { for (i = 0; i < Math.min(route.length, 40); i++) if (route[i][0] === V.map && route[i][1] === V.x && route[i][2] === V.y) { if (i) route.splice(0, i); return; } }
    if (none && rkey === key + V.map && DS.tick - tried < 90) return; tried = DS.tick;
    route = bfs(V.map, V.x, V.y, gc, !(V.est & 1)) || bfs(V.map, V.x, V.y, gc, false); none = !route; rkey = none ? key + V.map : key;
    if (route && route.length <= 1) { target = null; DS.save("target", null); route = null; }
  }

  // ---------------- 天の声 ----------------
  function code() {
    var b = [], iv = by("inv"), vis = by("vis"); if (!iv || !vis) return null;
    function put(v, n) { for (var i = n - 1; i >= 0; i--) b.push(v >> i & 1); }
    var v1 = 0, v2 = 0, i; for (i = 0; i < 8; i++) if (vis[i]) v1 |= 1 << i; if (vis[8]) v2 |= 1; if (vis[9]) v2 |= 2;
    put(0, 6); put(0, 6); put(V.tick, 8); put(V.mhi, 8); put(V.age, 8); put(V.mlo, 8); put(V.klo, 8); put(V.bank, 6); put(V.khi, 8); put(V.art, 8); put(V.tr, 5); put(V.last, 4); put(v2, 2); put(V.pet, 3); put(v1, 8); put(V.ev, 8);
    D.eq.forEach(function (q, s) { var k = q[1].indexOf(iv[8 + s]); put(k + 1, q[0]); });
    for (i = 0; i < V.num; i++) put(iv[i], 6); if (V.num < 8) put(0, 6);
    while (b.length % 6) b.push(0);
    var c = []; for (i = 0; i < b.length; i += 6) c.push(b[i] << 5 | b[i + 1] << 4 | b[i + 2] << 3 | b[i + 3] << 2 | b[i + 4] << 1 | b[i + 5]);
    var s = 0, x = 0; for (i = 2; i < c.length; i++) { s = s + c[i] & 63; x ^= c[i]; } c[0] = s; for (i = 2, x = 0; i < c.length; i++) x ^= c[i]; c[1] = x;
    c = c.map(function (v, i) { return v + D.key[i & 3] & 63; }); c[0] ^= 31; for (i = 1; i < c.length; i++) c[i] ^= c[i - 1]; return c;
  }
  function kana(c) { return c < 0 || c > 63 ? "" : (D.kana[c] + ({ "゛": "゙", "゜": "゚" }[D.daku[c]] || "")).normalize("NFC"); }
  function raw(s, x, y, z, c, q) { var l = DS.lang; DS.lang = "ja"; t(s, x, y, z, c, q); DS.lang = l; }      // 天の声の字は 訳さない
  var LINE = [5, 7, 5, 7, 7, 7], voices = DS.load("voices", []), cur = 0, auto = DS.load("auto", null), autoT = 0;
  function VL() { return auto ? voices.concat([auto]) : voices; }      // 神社で写した声と，さいごに遊んでいた時の声
  function best() { var L = VL(); return auto && (!voices.length || auto.t > voices[0].t) ? L.length - 1 : 0; }
  function started() { return V.stk > 0 || !!(V.x || V.y); }
  function entry() { var q = by("pw"); return !started() && V.prg === 11 && (V.snd & 127) === 15 && q && q[5] !== undefined; }
  function typed() { var q = by("pw"), r = []; if (!q) return r; for (var i = 5; i < 43 && q[i] !== 255; i++) r.push(q[i]); return r; }
  // 五・七・五・七・七 に並べる．ok＝打ち終わった字の数，badAt＝ちがう字
  function tanka(c, x, y, w, h, op) {
    op = op || {}; var i = 0, l = 0, lh = h / 5, z = Math.min(lh * 0.74, w / 7.6), gx = w / 7.2;
    while (i < c.length) {
      for (var k = 0; k < LINE[l] && i < c.length; k++, i++) {
        var cx = x + gx * (k + 0.6) + (k > 2 ? gx * 0.1 : 0), cy = y + lh * l, tg = op.typed, col = C.ink;
        if (tg) { if (i < tg.length) col = tg[i] === c[i] ? "#3a8a20" : "#fff"; if (i < tg.length && tg[i] !== c[i]) K.box(cx - gx / 2 + 1, cy + 1, gx - 2, lh - 2, 4, C.red); if (i === op.next) K.box(cx - gx / 2 + 1, cy + 1, gx - 2, lh - 2, 4, (DS.tick >> 2) & 1 ? "#ffd840" : "#ffe98a", C.red, 1.5); }
        raw(kana(c[i]), cx, cy + (lh - z) / 2, z, col, { a: "c" });
      }
      l++;
    }
  }

  // ---------------- 戦い ----------------
  var s16 = function (v) { return v > 32767 ? v - 65536 : v; };
  function row(diff, dan) { var a = 0; while (a + 39 < D.rows.length && dan >= D.rows[a]) a += 39; for (var i = 0; i < 19; i++) if (diff >= s16(D.rows[a + 1 + i * 2] | D.rows[a + 2 + i * 2] << 8)) return i; return 19; }
  function hits(power, a, d, mul) {      // [ダメージ, 確率] の並び．戦いのプログラムと同じ計算（NOTES.md）
    var r = row(a - d, V.dan), o = {}, last = 100;
    for (var y = 0; y < 11; y++) { var th = D.cd[y], pr = last - Math.max(0, th); last = th; if (pr <= 0) continue; var pc = (r < 19 ? D.pct[y][r] : (D.pct[y + 1] || [200])[0]), f = Math.floor(pc * 256 / 100), e = Math.ceil(Math.ceil(power * f / 256) / 4), v = Math.round(e * 179 / 256); if (mul) v = Math.floor(v * mul); o[v] = (o[v] || 0) + pr / 100; }
    return o;
  }
  function avg(h) { var a = 0; for (var k in h) a += k * h[k]; return a; }
  function range(h) { var k = Object.keys(h).map(Number).sort(function (a, b) { return a - b; }); return [k[0], k[k.length - 1]]; }
  function foe() {
    if (!V.bt || !started()) return null; var i = V.foe, s = D.ms[i]; if (!s) return null;
    var mine = hits(full(1), V.atk, V.edf, i === 83 ? .25 : 0), his = hits(s[2], V.eatk, V.df); return { i: i, s: s, hp: V.ehp, mx: s[1], mine: mine, his: his };
  }
  function full(k) { var l = lv(V.dan), a = l[k], e = eqs(); e.forEach(function (v) { if (v) a += D.st[v - 1][k - 1]; }); if (k === 1) PET.forEach(function (q, i) { if (bit(V.pet, i)) a += q[1]; }); if (k === 2) PET.forEach(function (q, i) { if (bit(V.pet, i)) a += q[2]; }); return Math.min(255, V.old ? 1 : a); }
  var SP = { heal: ["体を すこし 直す", "#3a8a20"], heal2: ["体を ぜんぶ 直す", "#3a8a20"], jewel: ["たまで 全回復", "#3a8a20"], bolt: ["いなずま", "#b07800"], stink: ["くさい におい．当たりにくく なる", "#7a6a20"], fire: ["火の つぶて", "#c83c18"], curse: ["のろいの 火．動けない", "#7030a0"], flame: ["火の かたまり", "#c83c18"], breath: ["炎を はく", "#c83c18"], ice: ["こおらせる", "#1c78b0"], snow: ["氷の つぶて", "#1c78b0"], mud: ["泥．当たりにくく なる", "#7a5020"], laugh: ["笑い声で 動けない", "#7030a0"], crush: ["見えない力で つぶす", "#7030a0"], mute: ["声が 出ない（術が 使えない）", "#7030a0"], bite: ["足に かみつく", "#a04020"], thunder: ["かみなり", "#b07800"], sleep: ["ねむらせる", "#5050a0"], sleep2: ["自分も いっしょに ねむる", "#5050a0"], tail: ["しっぽで ゾッとさせる", "#5050a0"], fog: ["きり．当たりにくく なる", "#507080"], fart: ["オナラで 刀を おとす", "#7a6a20"], coil: ["まきついて しめつける", "#3a7a50"], press: ["のしかかって つぶす", "#806040"], gold: ["お金を ぬすむ", "#b07800"], sharp: ["強い 一撃に そなえる", "#a04020"], steal: ["品を ぬすむ", "#b07800"] };
  var TIP = { 51: "刀では 切れない．灼熱の弓矢を 道具で 使う", 1: "", 34: "ほうっておくと お金を とられる．たおそう", 102: "ほうっておくと お金を とられる．たおそう", 85: "あやまっても ゆるさずに 打とう", 101: "なぞなぞに 答えると お金", 91: "打つと うちかえされる ことがある", 62: "ねむったら 好きなだけ 打てる", 90: "朝シャン していると いいことが ある", 65: "とても よける", 83: "画面に 出る 数の 4分の1しか 効いていない（下の 数は 本当の 数）" };
  var COLD = [41, 42, 43, 44, 49];

  // ---------------- 目当て ----------------
  function goals() {
    var G = [], e = V.ev, a = V.art, tr = V.tr, d = V.dan;
    function add(done, id, name, h1, h2, h3, tg) { if (!done) G.push({ id: id, name: name, h: [h1, h2, h3], tg: tg }); }
    add(a & 1, "kintan", "はじめての 術", "まずは 村で 武器と おにぎり．ちかくに 術を 教える 仙人が いる", "村を 出て 橋を わたり 南東へ．3段くらいに なったら", "いっかく仙人の 家で 勝負に 勝つと「きんたん」", "p30");
    add(e & 1, "hanasaka", "花のさかない 村", "北に はなさかの村．村の人が「オニの いる家」の うわさを している", "おじいさんの 正体は…？ 5〜6段，体は 満タンで", "村の 左下の 家で「いいえ」と 答えると ぎんのオニ．勝つと 花が さき，イヌが 仲間に", "v2");
    add(a & 2, "rokkaku", "刀の 術", "南の 方で おじぞうさまが 家が 見えると 言っている", "西の 洞窟を ぬけた 先．7〜8段で", "だいちの仙人に 勝つと「ろっかく」", "p29");
    add(a & 4, "inazuma", "岩を くだく 術", "道を ふさぐ 岩が こわせれば…", "砂浜への 抜け穴の 先，西の 砂地の 近くに 仙人", "しかい仙人の 所で Aボタンを 108回．「いなずま」", "p33");
    add(V.pet & 2, "kiji", "キジの 声", "きんたろうの村で 夜に なると 聞こえる 声", "村の そばの 島．抜け穴の 中の 岩を くだいて 進む", "島への 抜け穴を ぬけて，つづらを しらべる．きびだんごを 1つ", "p45");
    add(e & 2, "kintaro", "すもう", "きんたろうの村の まつりの 太こが ない", "山の きんたろうと すもう．Aボタン 連打．9〜10段", "勝つと 正体の きんのオニ．太こを 村で 返すと「ホトケのおはち」", "v3");
    add(e & 4, "kame", "カメ", "うらしまの村で カメが いじめられている", "100両 わたすと 戦いに．12段くらい", "勝つと 竜宮城へ．「リュウのくびかざり」．玉手箱は 開けなくて よい", "v4");
    add(a & 8, "hien", "空を 飛ぶ 術", "うらしまの村から 海ぞいに 東．高い 塔が ある", "1階ごとに 天の仙人の まぼろし．14〜15段で", "塔の 3階で 天の仙人に 勝つと「ひえん」", "p48");
    add(has(40) || e & 8, "yumiya", "雪の国の したく", "すずめが 伝説の ゆみやの 話を している", "雪の 海べに ぽつんと 家．むかしの おさめ役の人", "北の ふるい家で「灼熱の弓矢」を もらう．氷の 鬼に よく 効く", "h25");
    add(has(44) || e & 8, "kinchaku", "とけない 袋", "氷を はこぶ 袋が この世に あるらしい", "おにぎりが 大好きな 仙人に", "いっかく仙人に「おにぎり」を 使うと「ひむろのきんちゃく」", "p30");
    add(has(45) || e & 8, "kori", "こおりの塔", "ねたろうを 起こすには 氷が いる", "西の 岬の 塔．かんじきが あると すべらない．17段〜", "3階の しこめを 弓矢で．つづらの「けずりひ」は きんちゃくに 入る", "p53");
    add(e & 8, "netaro", "ねたろう", "ねたろうの村の 橋で 大きな 男が 寝ている", "氷を 顔に", "「ひむろのけずりひ」を ねたろうに 使うと 橋を わたれる", "v5");
    add(e & 128 || has(59), "tegata", "通行手形", "ほほえみの村へは 代官所の 手形が 要る", "きぼうのみやこの 寺の おしょうは あまい物が 好き", "みやこの 水あめ屋 → 寺で「紹介状」→ ほほえみの村の 入り口で「通行手形」", "v7");
    add(tr & 2, "kegawa", "きんいろの 毛皮", "みやこの 料亭の フグは ほっぺたが おちる", "10000両．おしょくじけんなら ただ．たべると たいへんな ことに…", "料亭で フグ料理を 食べると「キンいろのけがわ」が もらえる", "v7");
    add(tr & 8, "horai", "ならびじぞう", "みやこの ずっと 北に ならぶ じぞうの ダジャレは，はじめの 字を つなげて 読む", "「いわ おかこみし まつに ほうらいの たま」．岩を かこんだ 松", "洞窟で 5列目・4段目の じぞうに きき，右へ 3つ 手前へ 4つの じぞうの 足もとを しらべる", "p72");
    add(!(e & 64) || tr & 1, "hohi", "スリの ぎんじ", "首かざりを とられた！ ぎんじは オナラを とても おそれている", "ほほえみの村の「ひとりでも仙人」の すごい術．10000両", "「ほうひ」を おぼえて，さるかにの村の 易者の 前で 使う", a & 128 ? "v8" : "v15");
    add(e & 32, "yamanba", "やまんば", "さるかにの村に 人が いない", "村の 近くの 大洞窟．おじいさんと おばあさん…？ さそいに のると 家へ もどされる", "2回とも「いいえ」と 答えると 正体の やまんば．31段くらい", "p56");
    add(V.pet & 4, "saru", "一本松の サル", "さるかにの村の 北の 一本松", "木に しばられている", "松の 下で しらべる．きびだんごを 1つ．舟を こいでくれる", "v8");
    add(V.old === 0, "waka", "若返りの 泉", "おじいさんに なってしまった…", "うらしまの村に 泉の 話を する人が いる", "うらしまの村の 神社の 東に ある 泉で 水を あびる", "v4");
    add(tr & 16, "tsubame", "さいごの 宝", "ヨミの塔の らしょうもんのオニ", "大洞窟の 舟で わたる 島の 塔．35段〜", "オニを たおすと「ひえん」で 行ける 所が ふえる．天の仙人に 4つの宝を 見せる", "p61");
    add(has(41), "yuki", "ゆうきのけん", "かぐやひめの 村へ", "5つの宝を そろえて たけとりの村へ", "姫の 家の すぐ うら．竹やぶの 光る竹を しらべる", "v9");
    add(false, "enma", "おにヶ島", "東の みさきで ゆうきのけんを かざす", "おじぞうさまの 言葉どおり，島の 北の みさき", "たけとりの村の 島の 北東の みさき．先に 立つだけで 道が ひらく．えんま大王は 40段", null);
    if (V.old) G = G.filter(function (q) { return q.id === "waka"; }).concat(G.filter(function (q) { return q.id !== "waka"; }));
    return G;
  }
  var TR = [[0, 60, "リュウのくびかざり"], [1, 61, "キンいろのけがわ"], [2, 62, "ホトケのおはち"], [3, 63, "ホウライのタマ"], [4, 64, "ツバメのこやすがい"]];
  var YORI = [
    ["yu", "みやこの せんとう", "きぼうのみやこの まん中の 右．10両で 体も 技も 5 もどる．8さいまでは 女湯に 入れる"],
    ["fune", "竜宮城の うたげ", "何回でも 見られる．帰りに もらう 玉手箱を 開けると 何が 起きるかは お楽しみ"],
    ["fuku", "ふくのかみの なぞなぞ", "世界の どこかで 出会う．昔話の 問題に 答えると お金"],
    ["yuki", "ユキだるま", "「朝の シャンプー してる？」には「はい」．おにぎりか 100両"],
    ["furin", "風鈴の もうけ話", "みやこの 風鈴屋で 30両．よその 質屋へ 持っていくと…．かわらばんに 書いてある"],
    ["doin", "安売り王の 店", "うらしまの村の 左．武器や 防具が とても 安い"],
    ["dajare", "ほほえみの村の ダジャレ", "家も 道ばたも みんな ダジャレの 名人．全員の 話を 聞いてみよう"],
    ["tsuzura", "すずめの つづら", "5けんの おやど それぞれ 中身が ちがう．当たりやすさは つづら屋に 入ると 出る"],
    ["kozuchi", "うちでのこづち", "両替に 30000両 あずけると 声が かかる．10000両"],
    ["chaga", "ぶんぶく茶がま", "東の 大陸の 地面に うまっている．北の すずめ 4けん目の 北西を しらべよう", "v13"],
    ["orochi", "地図に かくれた 絵", "世界の 地図を ながめると，顔や 字が かくれている"]];
  var done = DS.load("done", {}), open = DS.load("open", {}), sel = null, page = 0, big = false, peekArt = -1, selItem = null, wsel = null, wz = false;

  // ---------------- 受け取り ----------------
  var said = null, lastMap = -1, heard = 0;
  function update(v, first) {
    if (first) { route = null; rkey = ""; none = false; sel = null; }
    if (!started()) return;
    var m = V.map;
    if (m !== lastMap) { lastMap = m; sel = null; big = false; if (!V.bt) { var k = m >= 1 && m <= 15 ? "v" + m : m >= 29 ? "p" + (m === 43 ? 42 : m === 46 ? 45 : m) : ""; if (m === 25 && V.house === 5) k = "h25"; if (k && !seen[k]) { seen[k] = 1; if (k === "v6") seen.v5 = 1; DS.save("seen", seen); } if (m === 36) mark("fune"); if (m === 38) mark("yu"); if (m === 37) mark("doin"); if (m === 20) mark("tsuzura"); } }
    if (V.bt && V.foe === 101) mark("fuku"); if (V.bt && V.foe === 90) mark("yuki"); if (has(38)) mark("kozuchi"); if (has(37)) mark("chaga"); if (has(52)) mark("furin");
    if (!V.bt) guide(); if (!first) keep();
    // 神社で てんのこえを 聞いたら ひとりでに 写す（ゲームの作った並びと，こちらの計算が同じときだけ）
    if (m === 22 && by("pw")) { var c = code(), q = by("pw"), n = q[62]; if (c && n === c.length && n > 18 && c.every(function (v, i) { return q[5 + i] === v; })) { var s = c.join(","); if (!voices[0] || voices[0].c.join(",") !== s) { voices = voices.filter(function (z) { return z.c.join(",") !== s; }); voices.unshift({ c: c, v: V.vil || V.last, d: V.dan, a: V.age, t: Date.now() }); voices = voices.slice(0, 8); DS.save("voices", voices); cur = 0; heard = DS.tick; } } }
  }
  function keep() { if (V.bt || V.dan < 2 || !V.hp || DS.tick - autoT < 120) return; var c = code(); if (!c) return; autoT = DS.tick; auto = { c: c, v: V.last, d: V.dan, a: V.age, t: Date.now(), x: 1 }; DS.save("auto", auto); }
  function mark(k) { if (!done[k]) { done[k] = 1; DS.save("done", done); } }

  // ---------------- 絵の部品 ----------------
  function back() {
    K.draw(K.cache("bg", 320, 240, function (g) {
      g.fillStyle = C.paper; g.fillRect(0, 0, 320, 240); var i, j;
      for (i = 0; i < 260; i++) { g.fillStyle = i % 3 ? "rgba(214,160,90,.10)" : "rgba(255,255,255,.5)"; g.fillRect((i * 97) % 320, (i * 61) % 240, 5 + i % 7, 0.8); }
      [[250, 40, 1], [20, 196, 1.2], [150, 120, .8]].forEach(function (q) { g.fillStyle = "rgba(246,196,120,.28)"; for (j = 0; j < 4; j++) K.box(q[0] - 50 * q[2] + j * 14, q[1] + j * 7, 90 * q[2], 8, 4, "rgba(246,196,120,.25)", null, 0, g); });
    }), 0, 0);
  }
  function peachIcon(g, x, y, r) { g.save(); g.translate(x, y); g.fillStyle = "#58a830"; g.beginPath(); g.ellipse(-r * .8, r * .55, r * .7, r * .28, .5, 0, 7); g.ellipse(r * .8, r * .55, r * .7, r * .28, -.5, 0, 7); g.fill(); g.fillStyle = "#ff9ab8"; g.beginPath(); g.moveTo(0, -r * 1.15); g.bezierCurveTo(r * 1.5, -r * .7, r * 1.1, r * .9, 0, r * .9); g.bezierCurveTo(-r * 1.1, r * .9, -r * 1.5, -r * .7, 0, -r * 1.15); g.fill(); g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(-r * .4, -r * .2, r * .22, r * .4, .4, 0, 7); g.fill(); g.strokeStyle = "#d84878"; g.lineWidth = Math.max(.8, r * .14); g.beginPath(); g.moveTo(0, -r * 1.1); g.quadraticCurveTo(r * .35, -r * .2, 0, r * .8); g.stroke(); g.restore(); }
  function header(name) {
    K.draw(K.cache("hd", 320, 26, function (g) {
      for (var i = 0; i < 20; i++) { g.fillStyle = i & 1 ? "#fff" : "#d83a78"; g.fillRect(i * 16, 0, 16, 26); } g.fillStyle = C.plum; g.fillRect(0, 4, 320, 18); g.fillStyle = "#f2c83c";
      for (i = 0; i < 80; i++) { g.beginPath(); g.arc(i * 4 + 2, 4, 2.1, 0, 7); g.arc(i * 4 + 2, 22, 2.1, 0, 7); g.fill(); }
    }), 0, 0); g = DS.g; peachIcon(g, 11, 13, 5.5); t(name, 21, 7, 12, "#fff", { w: started() ? 92 : 200 });
    if (!started()) return; var mx = V.old ? 1 : lv(V.dan)[0], mt = V.old ? 0 : lv(V.dan)[4], low = V.hp * 4 <= mx;
    t(V.dan + "段", 145, 7, 12, "#ffe070", { a: "r" }); t("体", 149, 8, 10, "#ffc0d8", { w: 11 }); K.bar(161, 8, 54, 10, V.hp / mx, low ? "#ff5040" : "#58d040", "#3a0828", "#fff"); t(V.hp + "/" + mx, 188, 8.6, 8.6, "#fff", { a: "c", o: "#3a0828", ow: 2 });
    t("技", 218, 8, 10, "#ffc0d8", { w: 12 }); t(V.mp + "/" + mt, 268, 8.5, 9.5, "#fff", { a: "r", w: 38 }); t(money() + "両", 317, 8, 10, "#ffe070", { a: "r", w: 46 });
  }
  function tcol(l) { var d = l - V.dan; return d <= -3 ? "#58a830" : d <= 1 ? "#d8a000" : d <= 5 ? "#e86820" : "#d02020"; }
  function mons(ids, x, y, w, h) {      // この辺りの鬼の絵．下の玉の色＝強さ
    var n = ids.length, cw = Math.min(54, w / n); ids.forEach(function (i, k) { var a = ART["m" + i], s = Math.min(1, (cw - 3) / a[2], (h - 13) / a[3]), cx = x + cw * (k + .5); K.spr("m" + i, cx - a[2] * s / 2, y + h - 13 - a[3] * s, s); var l = D.ms[i][0]; K.box(cx - 11, y + h - 12, 22, 11, 5, tcol(l)); t(l + "段", cx, y + h - 11, 8.5, "#fff", { a: "c" }); DS.hit("mon:" + i, x + cw * k, y, cw, h); });
  }
  var mapc = {};
  function mapPic(m) {      // 村・洞窟の全体の絵（1マス 8点）
    if (mapc[m]) return mapc[m]; var q = D.map[m], c = document.createElement("canvas"); c.width = q.w * 8; c.height = q.h * 8; var g = c.getContext("2d"); g.imageSmoothingEnabled = true;
    if (!DS.img.tile || !DS.img.tile.width) return null; for (var i = 0; i < q.t.length; i++) { var k = q.t.charCodeAt(i) - 0x30; g.drawImage(DS.img.tile, k * 16, m * 16, 16, 16, (i % q.w) * 8, (i / q.w | 0) * 8, 8, 8); } for (var z in mapc) if (Object.keys(mapc).length > 5) { delete mapc[z]; } return (mapc[m] = c);
  }
  function hero(x, y, s) { var b = (DS.tick >> 2) & 1; g = DS.g; g.globalAlpha = .35; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, s * (b ? 1.9 : 1.5), 0, 7); g.fill(); g.globalAlpha = 1; peachIcon(g, x, y, s); g.strokeStyle = "#7c1450"; g.lineWidth = .8; }
  function badge(s, x, y, r, c, on) { g = DS.g; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = on ? "#ffe040" : "#fff"; g.fill(); g.beginPath(); g.arc(x, y, r - 1.1, 0, 7); g.fillStyle = c; g.fill(); t(s, x, y - r * .68, r * 1.36, "#fff", { a: "c" }); }

  // ---------------- いま：世界 ----------------
  function danger(ids) { var m = 0; ids.forEach(function (i) { if ([34, 85, 90, 101, 102].indexOf(i) < 0) m = Math.max(m, D.ms[i][0]); }); return m; }
  function worldNow() {
    header("世界の たび"); var Z = 8, vw = 320, vh = 122, y0 = 26, im = DS.img.world; g = DS.g; g.save(); g.beginPath(); g.rect(0, y0, vw, vh); g.clip(); var ox = V.x * Z + 4 - vw / 2, oy = V.y * Z + 4 - vh / 2; g.fillStyle = "#1090a8"; g.fillRect(0, y0, vw, vh);
    if (im && im.width) g.drawImage(im, 0, 0, 1024, 1024, -ox, y0 - oy, 2048, 2048);
    line(0, -ox, y0 - oy, Z); var near = [];
    D.box.length && worldBox(-ox, y0 - oy, Z);
    PLACES.forEach(function (q) { var x = q.x * Z + 4 - ox, y = q.y * Z + 4 - oy + y0, s = pname(q); if (x > -20 && x < 340 && y > y0 - 5 && y < y0 + vh + 10) { var w = Math.min(90, K.tw(s, 9.5, R) + 8), lx = Math.max(2, Math.min(318 - w, x - w / 2)), ly = y - 18 < y0 ? y + 7 : y - 18; K.box(lx, ly, w, 12, 5, TC[q.t], "#fff", 1); t(s, lx + w / 2, ly + 1.3, 9, "#fff", { a: "c", w: w - 4 }); DS.hit("pl:" + q.k, lx, ly - 2, w, 24); } else near.push([Math.abs(q.x - V.x) + Math.abs(q.y - V.y), q]); });
    D.statue.forEach(function (q) { if (q[2]) return; var x = q[0] * Z + 4 - ox, y = q[1] * Z + 4 - oy + y0; if (x > 0 && x < 320 && y > y0 && y < y0 + vh) badge("地", x, y, 5, "#5a6a78"); });
    hero(160, y0 + vh / 2, 5); g.restore(); K.box(0, y0 + vh - 1, 320, 2, 0, C.wood);
    // 道あんない か，近い場所
    near.sort(function (a, b) { return a[0] - b[0]; }); if (target) arrowBar(y0 + 3); else near.slice(0, 3).forEach(function (n, i) { var q = n[1], a = Math.atan2(q.y - V.y, q.x - V.x), y = y0 + 4 + i * 14; K.box(3, y, 92, 12.5, 6, "rgba(255,250,235,.88)"); K.arrow(DS.g, 11, y + 6.3, a, 4, TC[q.t]); t(pname(q), 18, y + 2, 8.5, C.ink, { w: 74 }); DS.hit("pl:" + q.k, 3, y - 1, 92, 14); });
    var zi = D.zone[(V.y >> 3) * 32 + (V.x >> 3)], ids = D.zl[zi] || []; card(3, 151, 314, 59); t("このあたりの 鬼", 9, 154, 10, C.plum); var dz = danger(ids);
    if (ids.length) { var top = Math.max.apply(null, ids.map(function (i) { return D.ms[i][2] > 1 ? D.ms[i][0] : 0; })); t(dz <= V.dan + 1 && top >= V.dan + 4 ? "たまに 強い 鬼が 出る" : dz <= V.dan - 3 ? "いまの 段なら らくらく" : dz <= V.dan + 1 ? "いい 勝負" : dz <= V.dan + 5 ? "体に 気をつけて" : "まだ 早い！ 逃げる したくを", 314 - 4, 154, 10, tcol(dz), { a: "r" }); mons(ids, 8, 165, 304, 44); } else t("鬼は 出ない", 160, 178, 12, C.leaf, { a: "c" });
  }
  function worldBox(ax, ay, Z) { var q = by("box"); WB.forEach(function (b) { if (q && bit(q[b[2] >> 3], b[2] & 7)) return; var x = b[0] * Z + 4 + ax, y = b[1] * Z + 4 + ay; if (x > 0 && x < 320 && y > 26 && y < 148) chest(x, y, 5); }); }
  var WB = [[21, 132, 0], [21, 142, 1], [16, 137, 2], [18, 127, 3], [12, 122, 4], [18, 117, 5]];
  function chest(x, y, s) { var g = DS.g; K.box(x - s, y - s * .7, s * 2, s * 1.5, 1.5, "#c87828", "#fff", 1, g); g.fillStyle = "#7c3c10"; g.fillRect(x - s + 1, y - .6, s * 2 - 2, 1.2); g.fillStyle = "#ffe040"; g.fillRect(x - 1, y - 1.2, 2, 2.6); }
  function line(m, ax, ay, Z) { if (!route) return; g = DS.g; for (var i = 1; i < route.length; i++) { var q = route[i]; if (q[0] !== m) { if (i > 1 && route[i - 1][0] === m) continue; else continue; } var x = q[1] * Z + Z / 2 + ax, y = q[2] * Z + Z / 2 + ay; if (x < -4 || x > 324 || y < 20 || y > 240) continue; var f = ((i - (DS.tick >> 1)) & 3) === 0; g.fillStyle = f ? "#fff" : "#ff3c78"; g.beginPath(); g.arc(x, y, Math.max(1.3, Z * (f ? .27 : .22)), 0, 7); g.fill(); } }
  function why() { return ["v9", "v14", "p61"].indexOf(target) >= 0 ? "舟で わたる 島" : target === "p45" && !bit(V.art, 2) ? "岩を くだく 術が 要る" : "歩いては 行けない"; }
  function arrowBar(y) { var q = place(target); if (!q) return; K.box(3, y, 190, 15, 7, "rgba(124,20,80,.92)", "#fff", 1); var nx = route && route[Math.min(5, route.length - 1)], a = nx && nx[0] === V.map ? Math.atan2(nx[2] - V.y, nx[1] - V.x) : Math.atan2(q.y - V.y, q.x - V.x); K.arrow(DS.g, 13, y + 7.5, a, 5, "#ffe040"); t(pname(q), 22, y + 2.5, 10, "#fff", { w: 94 }); t(route ? "あと " + (route.length - 1) + "歩" : why(), 186, y + 3, 9, "#ffe070", { a: "r", w: 68 }); K.box(196, y, 30, 15, 7, "#fff", C.plum, 1); t("やめる", 211, y + 3, 9, C.plum, { a: "c", w: 28 }); DS.hit("stop", 192, y - 3, 40, 22); }

  // ---------------- いま：村 ----------------
  function house(d) { return KIND[d[2]] || ["家", "家", "#a08a78"]; }
  function special(d) { return d[2] < 25 || d[2] > 27 || (d[2] === 25 && HOUSE[d[3]]); }
  function view(m, x, y, w, h, minz) {      // 地図を枠に収める．おさまらなければ 桃太郎を中心に
    var q = D.map[m], b = m >= 1 && m <= 15 ? [q.b[0] - 1, q.b[1] - 1, q.b[2] + 1, q.b[3] + 1] : [0, 0, q.w, q.h], bw = b[2] - b[0], bh = b[3] - b[1], z = Math.min(w / bw, h / bh), full = z >= minz && !big; if (!full) z = big ? 9 : minz;
    var cx = full ? (b[0] + b[2]) / 2 : Math.max(b[0] + w / z / 2, Math.min(b[2] - w / z / 2, V.x + .5)), cy = full ? (b[1] + b[3]) / 2 : Math.max(b[1] + h / z / 2, Math.min(b[3] - h / z / 2, V.y + .5)); if (bw * z < w) cx = (b[0] + b[2]) / 2; if (bh * z < h) cy = (b[1] + b[3]) / 2;
    return { z: z, ax: x + w / 2 - cx * z, ay: y + h / 2 - cy * z, full: full };
  }
  function town() {
    var m = V.map, q = D.map[m], X = 3, Y = 27, Wd = 196, H = 184, v = view(m, X, Y, Wd, H, 4.4), im = mapPic(m); header(mname(m)); g = DS.g; g.save(); K.path(g, X, Y, Wd, H, 5); g.clip(); g.fillStyle = "#a85008"; g.fillRect(X, Y, Wd, H); g.imageSmoothingEnabled = true; if (im) g.drawImage(im, v.ax, v.ay, q.w * v.z, q.h * v.z); g.imageSmoothingEnabled = false;
    people(m, v); q.d.forEach(function (d, i) { var h = house(d), sp = special(d), x = (d[0] + .5) * v.z + v.ax, y = (d[1] + .2) * v.z + v.ay; if (d[2] === 25 && HOUSE[d[3]]) h = ["！", "", "#d8407c"]; if (sp) { badge(h[0], x, y, sel === "d:" + i ? 9 : 7.4, h[2], sel === "d:" + i); } else { g.fillStyle = "#fff"; g.globalAlpha = .8; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); g.globalAlpha = 1; } DS.hit("d:" + i, x - 9, y - 9, 18, 18); });
    hero((V.x + .5) * v.z + v.ax, (V.y + .5) * v.z + v.ay, 4.6); g.restore(); K.path(g, X, Y, Wd, H, 5); g.strokeStyle = C.wood; g.lineWidth = 1.5; g.stroke(); K.box(X + 3, Y + H - 15, 46, 12, 6, "rgba(255,255,255,.88)", C.line, 1); t(big ? "全体を 見る" : "大きく", X + 26, Y + H - 13.5, 8.5, C.plum, { a: "c", w: 42 }); DS.hit("big", X, Y + H - 20, 54, 20);
    townPanel(m, q);
  }
  function people(m, v) { var q = D.map[m].p, s = Math.max(.5, v.z / 11); q.forEach(function (n) { if (n[2] >= 46 || (n[2] === 31 && n[3] === 122)) return; var a = ART["n" + n[2]]; if (!a) return; K.spr("n" + n[2], (n[0] + .5) * v.z + v.ax - a[2] * s / 2, (n[1] + 1) * v.z + v.ay - a[3] * s, s); }); }
  function gearBest(v) {      // この村で買いかえられる いちばん良い物
    var L = D.shop[v] || [], e = eqs(), r = []; L.forEach(function (i) { var s = D.eq.findIndex(function (q) { return q[1].indexOf(i) >= 0; }); if (s < 0) return; var d = power(i) - (e[s] ? power(e[s]) : 0); if (d > 0) r.push([i, d, D.buy[i - 1]]); }); return r;
  }
  function power(i) { var s = D.st[i - 1]; return s[0] + s[1] + s[2] * .5; }
  function shopOf(v) { return v >= 1 && v <= 9 ? D.shop[v] : []; }
  function townPanel(m, q) {
    var x = 203, w = 114, y = 27, d = sel && sel.indexOf("d:") === 0 ? q.d[+sel.slice(2)] : null; card(x, y, w, 184);
    if (d) {
      var h = house(d), c = d[2] === 25 && HOUSE[d[3]] ? "#d8407c" : h[2]; K.box(x + 3, y + 3, w - 6, 17, 5, c); t(d[2] === 25 && HOUSE[d[3]] ? "気になる 家" : h[1], x + w / 2, y + 6, 10.5, "#fff", { a: "c", w: w - 12 });
      if (d[2] === 16) goods(shopOf(m), x + 5, y + 24, w - 10, 156, 19);
      else if (d[2] === 21) { if (m === 15) p("今は お休み．ダジャレに 夢中", x + 6, y + 28, w - 12, 60, 11); else goods(D.shop[0], x + 5, y + 24, w - 10, 156, 19); }
      else if (d[2] === 19) { t(D.inn[m] + "両", x + w / 2, y + 30, 20, C.blue, { a: "c" }); p(m === 15 ? "今は お休み．ダジャレに 夢中" : "体と 技が ぜんぶ もどる．お金が ないと おこられる", x + 6, y + 58, w - 12, 60, 11); }
      else if (d[2] === 18) p("1000両ずつ あずける（100両 かかる）．どの村でも 引き出せる．たおれても あずけた 分は へらない．いま " + V.bank * 1000 + "両", x + 6, y + 26, w - 12, 140, 11);
      else if (d[2] === 17) sellList(x + 5, y + 24, w - 10, 150); else if (d[2] === 22) p("天の声を 聞くと この下の画面に ひとりでに 写る．つぎの 段まで いくつかも 分かる", x + 6, y + 26, w - 12, 120, 11);
      else if (d[2] === 23) { t(D.uranai[m].join("・") + "両", x + w / 2, y + 28, 12, "#7848b0", { a: "c", w: w - 8 }); p("値段ごとに 話が ちがう．3つとも この村と つぎの 旅の 手がかり", x + 6, y + 48, w - 12, 100, 11); }
      else if (d[2] === 24) { D.sushi.forEach(function (s, i) { t(D.item[s[0] - 1], x + 6, y + 26 + i * 17, 11, C.ink, { w: 56 }); t(s[1] + "両", x + w - 5, y + 27 + i * 17, 10, C.wood, { a: "r" }); }); p("おしょくじけんが あれば ただ．「おいしかった」と 言うと いいことを 教えてくれる", x + 6, y + 82, w - 12, 90, 10.5); }
      else if (d[2] === 20) tsuzura(m - 10, x + 5, y + 24, w - 10); else if (d[2] === 37) { D.doin.forEach(function (s, i) { t(D.item[s[0] - 1], x + 6, y + 25 + i * 17, 10.5, C.ink, { w: 66 }); t(s[1] + "両", x + w - 5, y + 26 + i * 17, 10, C.red, { a: "r" }); }); } else if (d[2] === 38) p("10両．体と 技が 5 もどる．8さいまでは 女湯も", x + 6, y + 26, w - 12, 80, 11);
      else if (d[2] === 32) p(COND[5] + "．術は おぼえて からの お楽しみ", x + 6, y + 26, w - 12, 80, 11); else if (d[2] === 28) p("5つの 宝を さがしている 姫の 家", x + 6, y + 26, w - 12, 80, 11); else p(d[2] === 25 && HOUSE[d[3]] ? HOUSE[d[3]][0] : d[2] === 26 ? "イヌの なき声が する" : "村の 人の 家．話を 聞いてみよう", x + 6, y + 26, w - 12, 100, 11);
      K.box(x + 28, y + 166, 58, 14, 7, C.plum); t("もどる", x + 57, y + 168, 10, "#fff", { a: "c" }); DS.hit("close", x, y + 160, w, 24); return;
    }
    var yy = y + 5; t("村の 店", x + 6, yy, 11, C.plum); yy += 16; var done2 = {}, cnt = {}, nn = 0; q.d.forEach(function (d) { if (special(d) && !(cnt[d[2]] && d[2] !== 25)) { cnt[d[2]] = 1; nn++; } }); var gap = Math.max(13.3, Math.min(19, 124 / nn)), zz = gap > 16 ? 11.5 : 10; q.d.forEach(function (d, i) { if (!special(d) || (done2[d[2]] && d[2] !== 25)) return; if (yy > y + 128) return; done2[d[2]] = 1; var h = house(d), hs = d[2] === 25, c = hs ? "#d8407c" : h[2]; badge(hs ? "！" : h[0], x + 11, yy + 5, 6, c); var s = d[2] === 19 && m !== 15 ? "宿屋 " + D.inn[m] + "両" : hs ? "気になる 家" : h[1].replace(/（.*/, ""); t(s, x + 20, yy, zz, C.ink, { w: w - 24 }); DS.hit("d:" + i, x, yy - 2, w, gap); yy += gap; });
    var gb = gearBest(m).filter(function (r) { return r[2] <= money() && r[2] > 0; }).sort(function (a, b) { return b[1] - a[1]; })[0]; K.box(x + 4, y + 146, w - 8, 34, 5, "#ffeec4", C.gold, 1);
    if (gb) { t("買いかえどき", x + 9, y + 148.5, 9, C.red); t(D.item[gb[0] - 1], x + 9, y + 159, 11, C.ink, { w: w - 18 }); t(stp(gb[0]), x + 9, y + 170.5, 8.5, C.leaf, { w: 48 }); t(gb[2] + "両", x + w - 9, y + 170, 9, C.wood, { a: "r" }); } else p(shopOf(m).length ? "いまの お金で 買いかえる物は ない" : "建物の 印を さわると 中が 分かる", x + 9, y + 150, w - 18, 28, 9.5);
  }
  function stp(i) { var s = D.st[i - 1], r = []; if (s[0]) r.push("攻 +" + s[0]); if (s[1]) r.push("守 +" + s[1]); if (s[2]) r.push("速 +" + s[2]); return r.join(" "); }
  function goods(L, x, y, w, h, rh) {
    L.forEach(function (i, k) { var yy = y + k * rh, s = D.eq.findIndex(function (q) { return q[1].indexOf(i) >= 0; }), e = eqs(), own = has(i), dd = s >= 0 ? power(i) - (e[s] ? power(e[s]) : 0) : 0, can = D.buy[i - 1] <= money(); if (k & 1) K.box(x - 2, yy - 1, w + 4, rh - 1, 3, "rgba(224,160,32,.12)"); t(D.item[i - 1], x, yy, 10, C.ink, { w: w - 42 }); t(D.buy[i - 1] + "両", x + w, yy + .5, 9, can ? C.wood : "#b0a090", { a: "r", w: 34 });
      if (rh > 15) { var s2 = s >= 0 ? stp(i) + (own ? "" : dd > 0 ? " ▲" : " ▽") : SH[i] || USE[i] || ""; t(DS.tr(s2) + (own ? DS.tr("（持っている）") : ""), x + 3, yy + 10, 7.8, own ? C.ink2 : s >= 0 && dd > 0 ? C.leaf : C.ink2, { w: w - 4, b: 700 }); } });
  }
  function sellList(x, y, w, h) { var L = inv(); if (!L.length) { p("売れる 品は 持っていない", x, y, w, 40, 11); return; } L.forEach(function (i, k) { t(D.item[i - 1], x, y + k * 17, 10.5, C.ink, { w: w - 40 }); t(i <= 54 && D.sell[i - 1] ? D.sell[i - 1] + "両" : "売れない", x + w, y + k * 17, 9.5, C.wood, { a: "r" }); }); }
  function tsuzura(k, x, y, w) { var q = D.tz[k]; if (!q) return; t("1回 " + q[0] + "両", x + w / 2, y, 11, C.red, { a: "c" }); [3, 2, 1, 0].forEach(function (i, r) { var c = ["★", "○", "○", "・"][i], pr = ["1", "7", "23", "33"][i], yy = y + 18 + r * 26; t(D.item[q[1][i] - 1], x, yy, 10.5, i === 0 ? C.red : C.ink, { w: w }); K.bar(x, yy + 13, w - 34, 6, pr / 33, i === 0 ? C.red : C.gold, "#eadcc0"); t("64分の" + pr, x + w, yy + 11.5, 8, C.ink2, { a: "r" }); }); }

  // ---------------- いま：店の中 ----------------
  function room() {
    var m = V.map, v = V.vil || V.last; header(mname(m)); var x = 8, y = 32, w = 304; card(4, 28, 312, 182);
    if (m === 16) { var L = shopOf(v); t("いま：" + (eqs()[1] ? D.item[eqs()[1] - 1] : "素手") + "／" + (eqs()[2] ? D.item[eqs()[2] - 1] : "ふだん着"), 14, 33, 10, C.ink2, { w: 200 }); t("お金 " + money() + "両", 308, 33, 11, C.wood, { a: "r" }); if (v === 15) { p("今は お休み．ダジャレに 夢中", 20, 90, 280, 40, 14, C.plum, { a: "c" }); return; } rows(L, 50); }
    else if (m === 21) { t("お金 " + money() + "両　持ち物 " + V.num + "/8", 308, 33, 11, C.wood, { a: "r" }); if (v === 15) { p("今は お休み．ダジャレに 夢中", 20, 90, 280, 40, 14, C.plum, { a: "c" }); return; } rows(D.shop[0], 50); }
    else if (m === 37) { t("安売り王！", 14, 33, 12, C.red); D.doin.forEach(function (s, k) { row1(s[0], s[1], k, 50); }); }
    else if (m === 17) { t("何でも 買ってくれる．品は 8つまで", 14, 33, 10.5, C.ink2); sellList(20, 54, 270, 150); }
    else if (m === 18) { t("あずけた お金", 160, 42, 12, C.ink2, { a: "c" }); t(V.bank * 1000 + "両", 160, 60, 30, C.gold, { a: "c", o: "#fff" }); p("1000両ずつ（あずけるたびに 100両）．たおれると 持っている お金は 半分に なるが，あずけた分は へらない", 30, 104, 260, 50, 12, C.ink, { a: "c" }); if (V.bank >= 20 && !has(38)) p("あずける 人には，そのうち いい話が あるらしい", 30, 170, 260, 20, 10.5, C.plum, { a: "c" }); }
    else if (m === 19) { t((D.inn[v] || "") + "両", 160, 48, 32, C.blue, { a: "c" }); p(v === 15 ? "今は お休み．ダジャレに 夢中" : "体と 技が ぜんぶ もどる", 30, 100, 260, 30, 13, C.ink, { a: "c" }); hintLine(150); }
    else if (m === 20) { t("すずめの つづら", 160, 34, 14, "#c05a90", { a: "c" }); tsuzura(v - 10, 70, 58, 180); }
    else if (m === 22) shrine(); else if (m === 23) { t("占い " + (D.uranai[v] || []).join("・") + "両", 160, 42, 16, "#7848b0", { a: "c" }); p("値段ごとに ちがう 話．高い話ほど 先の 旅の こと", 30, 74, 260, 30, 12, C.ink, { a: "c" }); hintLine(120); }
    else if (m === 24) { D.sushi.forEach(function (s, i) { t(D.item[s[0] - 1], 60, 44 + i * 26, 15, C.ink); t(s[1] + "両", 260, 45 + i * 26, 14, C.wood, { a: "r" }); }); p(has(46) ? "おしょくじけんを 持っている！ 好きな物を ただで" : "おしょくじけんは すずめの つづらで 当たることが ある", 30, 130, 260, 40, 12, C.plum, { a: "c" }); }
    else if (m === 38) { t("い い 湯 だ な", 160, 60, 24, "#2ca0b0", { a: "c", o: "#fff" }); p("体と 技が 5 もどる．女湯は 8さいまで．いま " + V.age + "さい", 30, 104, 260, 40, 13, C.ink, { a: "c" }); }
    else if (m >= 29 && m <= 34) { var k = [0, 1, 6, 5, 7, 4][m - 29]; sennin(k); } else if (m === 28) { t("5つの 宝", 160, 40, 14, C.plum, { a: "c" }); treasures(40, 62, 240); hintLine(140); }
    else { var hs = m === 25 && HOUSE[V.house]; p(hs ? hs[0] : m === 36 ? "タイや ヒラメの まい おどり" : m === 35 ? "ふるさとの 家．いつでも 帰って おいで" : "おじゃまします", 30, 60, 260, 50, 16, C.plum, { a: "c" }); hintLine(130); }
  }
  function rows(L, y) { L.forEach(function (i, k) { row1(i, D.buy[i - 1], k, y); }); }
  var SH = { 1: "体 +15", 2: "体 +30", 3: "体 +35．お供に 1つ 要る", 4: "弱い鬼が 逃げる", 5: "かならず 逃げられる", 6: "天の声を 聞いた村へ", 7: "洞窟の 入り口へ" };
  function row1(i, pr, k, y) { var yy = y + k * 22.5, s = D.eq.findIndex(function (q) { return q[1].indexOf(i) >= 0; }), e = eqs(), d = s >= 0 ? power(i) - (e[s] ? power(e[s]) : 0) : 0, own = has(i), can = pr <= money(); if (!(k & 1)) K.box(8, yy - 2, 304, 21.5, 4, "rgba(224,160,32,.13)"); t(D.item[i - 1], 14, yy + 1.5, 13, can ? C.ink : "#a89888", { w: 104 }); t(s >= 0 ? stp(i) : SH[i] || USE[i] || "", 122, yy + 2, s >= 0 ? 12 : 11, s >= 0 ? C.ink : C.ink2, { w: s >= 0 ? 50 : 134 }); if (s >= 0) { if (own) t("持っている", 212, yy + 3, 9.5, C.ink2, { a: "c" }); else { K.box(182, yy, 62, 15, 7, d > 0 ? C.leaf : "#b8a898"); t(d > 0 ? "強くなる" : d < 0 ? "弱くなる" : "同じ", 213, yy + 2.5, 9.5, "#fff", { a: "c", w: 58 }); } } t(pr + "両", 308, yy + 2, 12.5, can ? C.red : "#b0a090", { a: "r" }); }
  function hintLine(y) { var G = goals()[0]; if (!G) return; K.box(24, y, 272, 40, 8, "#ffeec4", C.gold, 1.2); t("つぎの 目当て", 34, y + 4, 9.5, C.red); t(G.name, 34, y + 17, 15, C.ink, { w: 180 }); t("手帳 ▶", 288, y + 20, 11, C.plum, { a: "r" }); DS.hit("tab:4", 24, y, 272, 40); }
  function sennin(k) { var ai = [1, 0, 3, 5, 6, 7, 4, 2][k], got = bit(V.art, ai); K.spr(k === 5 ? "m98" : "m97", 28, 52, 2); t(got ? "おぼえた 術" : "修行", 170, 40, 11, C.ink2, { a: "c" }); t(got ? D.art[ai] : "？？？", 200, 56, 22, C.plum, { a: "c", w: 200 }); p(got ? ARTS[ai][0] : COND[k], 112, 88, 192, 60, 13, C.ink); if (!got) p("「はい」と 答えると 体と 技を ぜんぶ 直してくれる", 112, 150, 192, 40, 10.5, C.leaf); }
  function shrine() { var nx = D.exp[V.dan], left = nx - kokoro(); if (voices[0] && DS.tick - heard < 900 && heard) { t("天の声を 写しました", 160, 32, 13, C.red, { a: "c" }); tanka(voices[0].c, 60, 50, 200, 138); t("「天の声」の 画面に いつでも あります", 160, 193, 10, C.ink2, { a: "c" }); return; } t("神社", 160, 36, 16, "#d8303c", { a: "c" }); if (V.dan < 45) { t((V.dan + 1) + "段まで", 160, 62, 12, C.ink2, { a: "c" }); t("心 あと " + Math.max(0, left), 160, 78, 24, C.peach, { a: "c", o: "#fff" }); } p("仙人が 唱える 天の声は，この画面が ひとりでに 写します．書き取らなくて だいじょうぶ", 40, 118, 240, 50, 13, C.ink, { a: "c" }); t("控え " + voices.length + "つ", 160, 176, 11, C.plum, { a: "c" }); }

  // ---------------- いま：洞窟 ----------------
  function stairs(m) { var q = D.map[m], A = "ABCDEFGHIJ"; return q.d.map(function (d, i) { var key = [m + "," + d[0] + "," + d[1], d[2] + "," + d[3] + "," + d[4]].sort().join("|"); return { d: d, n: d[2] === 0 ? "出" : A[i], up: d[2], k: key }; }); }
  function cave() {
    var m = V.map, q = D.map[m], X = 3, Y = 27, Wd = 214, H = 184, v = view(m, X, Y, Wd, H, 2.7), im = mapPic(m), bx = by("box"); header(mname(m)); g = DS.g; g.save(); K.path(g, X, Y, Wd, H, 5); g.clip(); g.fillStyle = "#281408"; g.fillRect(X, Y, Wd, H); g.imageSmoothingEnabled = true; if (im) g.drawImage(im, v.ax, v.ay, q.w * v.z, q.h * v.z); g.imageSmoothingEnabled = false; line(m, v.ax, v.ay, v.z);
    var left = 0; D.box.forEach(function (b) { if (b[0] !== m || m >= 69) return; var got = b[4] >= 0 ? bx && bit(bx[b[4] >> 3], b[4] & 7) : m === 55 ? has(45) || V.ev & 8 : m === 64 ? has(25) : false; if (got) return; left++; chest((b[1] + .5) * v.z + v.ax, (b[2] + .5) * v.z + v.ay, 5); });
    stairs(m).forEach(function (s) { badge(s.n, lim((s.d[0] + .5) * v.z + v.ax, X + 8, X + Wd - 8), lim((s.d[1] + .5) * v.z + v.ay, Y + 8, Y + H - 8), v.z > 6 ? 7.5 : 6, s.n === "出" ? "#2c74c0" : "#a82a6c"); });
    if (m === 72) jizo(v); people(m, v); hero(lim((V.x + .5) * v.z + v.ax, X + 6, X + Wd - 6), lim((V.y + .5) * v.z + v.ay, Y + 7, Y + H - 6), 4.6); g.restore(); K.path(g, X, Y, Wd, H, 5); g.strokeStyle = C.wood; g.lineWidth = 1.5; g.stroke(); K.box(X + 3, Y + H - 15, 46, 12, 6, "rgba(255,255,255,.88)", C.line, 1); t(big ? "全体を 見る" : "大きく", X + 26, Y + H - 13.5, 8.5, C.plum, { a: "c", w: 42 }); DS.hit("big", X, Y + H - 20, 54, 20); if (target) arrowBar(Y + 2);
    var x = 221, w = 96; card(x, 27, w, 184); var y = 31; t(left ? "つづら あと " + left : "つづらは なし", x + 6, y, 10.5, left ? C.wood : C.ink2, { w: w - 10 }); y += 16;
    stairs(m).slice(0, 7).forEach(function (s) { badge(s.n, x + 11, y + 5, 5.6, s.n === "出" ? "#2c74c0" : "#a82a6c"); t(s.n === "出" ? "外へ" : floor(s.up), x + 20, y, 9.5, C.ink, { w: w - 24 }); y += 12.5; });
    var ids = D.dl[m - 40] || [], b = m === 72 ? null : ids; if (m === 72) { p(JZ(), x + 6, y + 4, w - 12, 90, 10, C.plum); } else if (b && b.length && y < 150) { t("ここの 鬼", x + 6, y + 4, 9.5, C.plum); var n = Math.min(3, ids.length); mons(ids.slice(0, n), x + 3, y + 14, w - 6, Math.min(56, 210 - y - 16)); }
    if (bad(m, V.x, V.y) || m === 52 || m === 47) t("池・黒い床は 1歩 −20", x + 6, 200, 8, C.red, { w: w - 10 });
  }
  function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function floor(m) { var s = DS.tr(mname(m)), k = s.lastIndexOf(" "); return mname(m).indexOf("階") > 0 && DS.lang === "ja" ? s.slice(k + 1) + "へ" : m === 66 ? "奥へ" : s; }
  function jizoAt(i) { return D.statue[39 + i]; }      // 1〜64
  function jizo(v) { var k = (V.talk & 127) - 40, q = V.talk & 128 && k >= 1 && k <= 64 ? jizoAt(k) : null; if (!q) return; var x = (q[0] + .5) * v.z + v.ax, y = (q[1] + .5) * v.z + v.ay, x2 = (q[0] + q[3] + .5) * v.z + v.ax, y2 = (q[1] + q[4] + .5) * v.z + v.ay; if (!q[3] && !q[4]) return; g = DS.g; g.strokeStyle = "#ffe040"; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(x2, y2, 7 + ((DS.tick >> 2) & 1) * 2, 0, 7); g.strokeStyle = "#ff3c78"; g.lineWidth = 2.5; g.stroke(); }
  function JZ() { var k = (V.talk & 127) - 40, q = V.talk & 128 && k >= 1 && k <= 64 ? jizoAt(k) : null; if (!q) return "じぞうさまと 話すと，言われた じぞうさまに 赤い丸が 付く"; if (k === 64 && V.jz) return "正しい 順で 聞けた！ この 足もと（手前）を しらべよう"; return "赤い丸の じぞうさまへ．数えなくて いい"; }

  // ---------------- いま：戦い ----------------
  function battle(f) {
    header("鬼たいじ"); var a = ART["m" + f.i], s = Math.min(2, 112 / a[2], 104 / a[3]), x0 = 64, y0 = 136; g = DS.g;
    K.draw(K.cache("sun", 130, 122, function (g) { K.path(g, 0, 0, 130, 122, 8); g.clip(); g.fillStyle = "#fff2c4"; g.fillRect(0, 0, 130, 122); for (var i = 0; i < 16; i++) { g.fillStyle = i & 1 ? "#ffd6c0" : "#fff2c4"; g.beginPath(); g.moveTo(65, 66); g.arc(65, 66, 140, i * Math.PI / 8, (i + 1) * Math.PI / 8); g.fill(); } g.fillStyle = "#98c858"; g.beginPath(); g.ellipse(65, 124, 90, 22, 0, 0, 7); g.fill(); }), 4, 28);
    K.spr("m" + f.i, x0 + 5 - a[2] * s / 2, y0 - a[3] * s, s); K.path(g, 4, 28, 130, 122, 8); g.strokeStyle = C.plum2; g.lineWidth = 2; g.stroke(); K.box(8, 31, 122, 14, 6, C.plum); t(D.mon[f.i], 69, 33, 11, "#fff", { a: "c", w: 116 });
    var mx = Math.max(f.mx, f.hp), x = 140, w = 176; card(x, 28, w, 122); t("体", x + 6, 32, 12, C.red, { w: 14 }); K.bar(x + 22, 32, 110, 13, f.hp / mx, f.hp * 4 <= mx ? "#ff5040" : "#f09030", "#5a3020", "#fff"); t(f.hp + "/" + mx, x + w - 5, 33, 11, C.ink, { a: "r", w: 40 });
    var r = range(f.mine), av = avg(f.mine), n = av > 0 ? Math.ceil(f.hp / av) : 0, hr = range(f.his), ha = avg(f.his), can = ha > 0 ? Math.ceil(V.hp / ha) : 99, bow = f.i === 51;
    K.box(x + 5, 49, 82, 46, 6, "#fff0c8", C.gold, 1); t("刀で あと", x + 46, 52, 9.5, C.wood, { a: "c" }); t(bow ? "✕" : n ? (n > 99 ? "99+" : n) + "発" : "✕", x + 46, 62, 19, C.red, { a: "c" }); t("1発 " + r[0] + "〜" + r[1], x + 46, 84, 8.5, C.ink2, { a: "c" });
    K.box(x + 90, 49, 82, 46, 6, "#ffe0e4", C.peach, 1); t("あと 何回 たえる", x + 131, 52, 9.5, C.plum2, { a: "c", w: 78 }); t(can >= 99 ? "平気" : can + "回", x + 131, 62, 19, can <= 2 ? C.red : C.ink, { a: "c" }); t("1回 " + hr[0] + "〜" + hr[1] + (f.s[11] >> 4 ? " れんぞく あり" : ""), x + 131, 84, 8.5, C.ink2, { a: "c", w: 78 });
    var st = []; if (V.mst & 127) st.push("体の ぐあいが おかしい"); t(D.ms[f.i][0] + "段 攻" + V.eatk + " 守" + V.edf + " 速" + V.espd, x + 6, 99, 9.5, C.ink, { w: 98 }); if (f.i !== 83) t("心" + (f.s[5] | f.s[6] << 8) + " " + (f.s[7] | f.s[8] << 8) + "両", x + w - 5, 99.5, 9, C.leaf, { a: "r", w: 62 });
    var zap = f.s[10], dada = f.s[12], can2 = function (i) { return bit(V.art, i) && V.mp >= cost(i); }, L = [[0, "きんたん", "体 +20"], [1, "ろっかく", rk()], [2, "いなずま", "14〜21 当" + zap + "%"], [4, "まんきん", "体 全部"], [6, "だだぢぢ", "123〜 当" + dada + "%"]].filter(function (q) { return bit(V.art, q[0]); });
    L.slice(0, 5).forEach(function (q, i) { var xx = x + 5 + (i % 3) * 56, yy = 113 + (i / 3 | 0) * 17.5; K.box(xx, yy, 54, 16, 4, can2(q[0]) ? "#e6f4d8" : "#e4dcd0", can2(q[0]) ? C.leaf : "#b0a898", 1); t(q[1], xx + 27, yy + .8, 8, can2(q[0]) ? C.ink : "#988c80", { a: "c", w: 50 }); t(q[2], xx + 27, yy + 8.4, 7, can2(q[0]) ? C.leaf : "#a09488", { a: "c", w: 52 }); });
    if (!L.length) t("術は まだ ない．いっかく仙人を たずねよう", x + 6, 122, 9.5, C.ink2, { w: w - 12 });
    card(4, 154, 312, 56); var tip = TIP[f.i], sp = D.sp[f.i], yy = 158; if (COLD.indexOf(f.i) >= 0) tip = has(40) ? "灼熱の弓矢（道具）が " + (f.i === 45 ? 40 : 55) + " 効く！" : "氷の 鬼．灼熱の弓矢が あれば よく 効く";
    if (tip) { K.box(8, yy - 1, 304, 15, 5, "#ffeec4"); t(tip, 14, yy + 1, 10.5, C.red, { w: 292 }); yy += 17; }
    var px = 10; if (sp.length) { t("気をつける", px, yy + 2, 9.5, C.plum); px = 58; sp.slice(0, 6).forEach(function (k) { var q = SP[k]; if (!q) return; var wd = K.tw(q[0], 9.5, R) + 10; if (px + wd > 312) { px = 10; yy += 15; } if (yy > 196) return; K.box(px, yy, wd, 13, 6, q[1]); t(q[0], px + wd / 2, yy + 1.8, 9.5, "#fff", { a: "c" }); px += wd + 4; }); } else t("とくべつな 技は ない", px, yy + 2, 10, C.leaf);
    if (yy < 184) { var h = []; if (has(5)) h.push("もものみで かならず 逃げられる"); else if (has(4) && f.s[0] < 60) h.push("もものえだで 鬼が 逃げることがある"); if (sp.length && has(49)) h.push("サンゴのおふだで 術を ふうじる"); if (has(54)) h.push("こんろんのタマが 1回 守ってくれる"); t(st.length ? st[st.length - 1] : h.length ? h[DS.tick / 40 % h.length | 0] : V.spd >= V.espd ? "こちらの 方が すばやい" : "むこうの 方が すばやい", 10, 197, 9.5, C.ink2, { w: 300 }); }
  }
  function rk() { var a = full(1) >> 1; return a + "〜" + (a + 7); }

  // ---------------- いま：題名・天の声を入れる ----------------
  function title() {
    K.draw(K.cache("title", 320, 213, function (g) { var i; g.fillStyle = "#a8e4f4"; g.fillRect(0, 0, 320, 213); g.fillStyle = "#fff"; [[40, 84], [150, 74], [270, 88]].forEach(function (q) { [0, 12, 24, 36].forEach(function (d, k) { g.beginPath(); g.arc(q[0] + d, q[1] - (k & 1) * 6, 10, 0, 7); g.fill(); }); }); g.fillStyle = "#58a830"; g.beginPath(); g.moveTo(0, 150); for (i = 0; i <= 8; i++) g.quadraticCurveTo(i * 40 + 20, 96 + (i % 3) * 14, i * 40 + 40, 150); g.lineTo(320, 213); g.lineTo(0, 213); g.fill(); g.fillStyle = "#8cd040"; g.fillRect(0, 148, 320, 65); for (i = 0; i < 40; i++) { g.fillStyle = i & 1 ? "#a8e060" : "#70b830"; g.fillRect((i * 53) % 320, 152 + (i * 31) % 58, 6, 1.5); }
      for (i = 0; i < 20; i++) { g.fillStyle = i & 1 ? "#fff" : "#d83a78"; g.fillRect(i * 16, 0, 16, 60); } g.fillStyle = C.plum; g.fillRect(0, 12, 320, 44); g.fillStyle = "#f2c83c"; for (i = 0; i < 54; i++) { g.beginPath(); g.arc(i * 6 + 3, 12, 3, 0, 7); g.arc(i * 6 + 3, 56, 3, 0, 7); g.fill(); } peachIcon(g, 160, 176, 15); }), 0, 0); g = DS.g;
    K.t("桃太郎伝説", 160, 17, 34, "#fff", { a: "c", f: "serif", b: 900, o: "#3a0828", ow: 3, w: 290 }); K.spr("boy", 78, 132, 1.5); K.spr("pet0", 34, 166, 1.7); K.spr("pet2", 206, 166, 1.7); K.spr("pet1", 250, 136, 1.7);
    card(24, 72, 272, 52, "rgba(255,253,244,.94)"); var L = VL(); if (L.length) { t("天の声の 控えが " + L.length + "つ あります", 160, 78, 13, C.plum, { a: "c", w: 260 }); var v = L[best()]; t("いちばん 新しい 声：" + vname(v.v) + "　" + v.d + "段", 160, 95, 11, C.ink, { a: "c", w: 260 }); t("「つづき」で 入れる画面に すると ここに 出ます", 160, 109, 9.5, C.ink2, { a: "c", w: 260 }); } else p("神社で 聞いた 天の声は ひとりでに 写します．書き取らなくて だいじょうぶ", 34, 82, 252, 40, 12.5, C.ink, { a: "c" });
  }
  function enter() {
    header("天の声を 入れる"); var L = VL(); if (!enter.on) { enter.on = 1; cur = best(); } if (cur < 0 || cur >= L.length) cur = best(); var tp = typed(), v = L[cur];
    if (!v) { card(10, 40, 300, 100); p("まだ 控えが ありません．神社で 天の声を 聞くと，つぎからは ここに 出ます", 26, 62, 268, 60, 14, C.ink, { a: "c" }); return; }
    var n = 0; while (n < tp.length && n < v.c.length && tp[n] === v.c[n]) n++; var wrong = n < tp.length && tp.slice(n).some(function (c, i) { return c !== v.c[n + i]; }) ? n : -1, full2 = wrong < 0 && tp.length >= v.c.length, pw = by("pw"), pos = pw[2] + pw[3] * 16, at = D.ti[pos] === undefined ? 0 : D.ti[pos];
    card(4, 28, 178, 150); tanka(v.c, 8, 32, 170, 142, { typed: tp, next: wrong >= 0 ? wrong : tp.length }); card(186, 28, 131, 150);
    if (full2) { K.box(192, 48, 119, 60, 8, "#e6f4d8", C.leaf, 2); t("そろった！", 251, 56, 18, C.leaf, { a: "c" }); p("右下の「おわり」で Aボタン", 198, 84, 108, 24, 11, C.ink, { a: "c" }); K.spr("boy", 232, 116, 1.15); }
    else {
      var nx = v.c[wrong >= 0 ? wrong : tp.length], kx = D.kb.indexOf(nx) % 13, ky = D.kb.indexOf(nx) / 13 | 0, cx = pw[0], cy = pw[1], menu = pw[49] & 1; t(wrong >= 0 ? (wrong + 1) + "字目が ちがう" : "つぎの 字", 251, 32, 11, wrong >= 0 ? C.red : C.ink2, { a: "c" }); K.box(228, 46, 46, 46, 10, "#ffe98a", C.red, 2); raw(kana(nx), 251, 50, 34, C.ink, { a: "c" });
      var dx = kx - cx, dy = ky - cy, wx = Math.abs(dx) > 6 ? dx - Math.sign(dx) * 13 : dx; if (wrong >= 0) p(at > wrong ? "「もどる」を" + (at - wrong) + "回 おして 打ち直す" : at < wrong ? "「すすむ」を" + (wrong - at) + "回 おす" : "ここで 正しい字を 打つ", 192, 96, 119, 26, 10, C.red, { a: "c" }); else if (menu) t("左の 字の 表へ", 251, 98, 11, C.plum, { a: "c" }); else { var s = (wx ? (wx > 0 ? "→" : "←") + Math.abs(wx) + "  " : "") + (dy ? (dy > 0 ? "↓" : "↑") + Math.abs(dy) : ""); t(s || "Aボタン！", 251, 96, 20, s ? C.plum : C.red, { a: "c" }); }
      for (var j = 0; j < 5; j++) for (var i = 0; i < 13; i++) { var c = D.kb[j * 13 + i], X = 192 + i * 9.1, Y = 126 + j * 9.8, on = i === kx && j === ky, me = !menu && i === cx && j === cy; if (c > 63) continue; if (on) K.box(X - .5, Y - .5, 10, 10, 2, (DS.tick >> 2) & 1 ? C.red : "#ff8040"); else if (me) K.box(X - .5, Y - .5, 10, 10, 2, null, C.blue, 1.5); raw(kana(c), X + 4.5, Y + .6, 7.5, on ? "#fff" : C.ink2, { a: "c" }); }
    }
    card(4, 182, 313, 29); L.map(function (z, i) { return [z, i]; }).filter(function (q) { return q[0].x || q[1] < 3; }).forEach(function (q, j) { var z = q[0], i = q[1], on = i === cur, x = 8 + j * 77; K.box(x, 185, 74, 23, 5, on ? C.plum : "#f2e4c8", C.line, 1); t(z.x ? "さいごの ようす" : vname(z.v) || "村", x + 37, 186.5, 9.5, on ? "#fff" : C.ink, { a: "c", w: 70 }); t(z.d + "段 " + z.a + "さい", x + 37, 197.5, 8.5, on ? "#ffe070" : C.ink2, { a: "c" }); DS.hit("vo:" + i, x, 182, 76, 29); });
  }

  // ---------------- 地図 ----------------
  function atlas() {
    header("世界の 地図"); var im = DS.img.world, S = 184, X = 3, Y = 27; g = DS.g; var px, py, z = wz ? 2.2 : S / 256, ax = X, ay = Y, pos = where(); px = pos[0]; py = pos[1]; if (wz) { var c = wsel ? place(wsel) : null, fx = c ? c.x : px, fy = c ? c.y : py; ax = X + S / 2 - Math.max(S / 2 / z, Math.min(256 - S / 2 / z, fx)) * z; ay = Y + S / 2 - Math.max(S / 2 / z, Math.min(256 - S / 2 / z, fy)) * z; }
    g.save(); K.path(g, X, Y, S, S, 5); g.clip(); g.imageSmoothingEnabled = true; if (im && im.width) g.drawImage(im, ax, ay, 256 * z, 256 * z); g.imageSmoothingEnabled = false; if (route && V.map === 0) { g.strokeStyle = "#ff3c78"; g.lineWidth = 2; g.beginPath(); var was = false; route.forEach(function (q) { if (q[0] !== 0) { was = false; return; } var x = (q[1] + .5) * z + ax, y = (q[2] + .5) * z + ay; if (was) g.lineTo(x, y); else g.moveTo(x, y); was = true; }); g.stroke(); }
    PLACES.forEach(function (q) { var x = (q.x + .5) * z + ax, y = (q.y + .5) * z + ay, on = q.k === wsel, r = on ? 5 : 3.4; if (x < X || x > X + S || y < Y || y > Y + S) return; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.fillStyle = on ? "#ffe040" : "#fff"; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = TC[q.t]; g.fill(); if (!pseen(q)) { g.fillStyle = "#fff"; g.fillRect(x - 1, y - 1, 2, 2); } if (wz) { var s = pname(q); t(s, x, y + 5, 8.5, "#fff", { a: "c", o: "#3b1f33", ow: 2.5 }); } DS.hit("ws:" + q.k, x - 7, y - 7, 14, 14); });
    hero((px + .5) * z + ax, (py + .5) * z + ay, 4); g.restore(); K.path(g, X, Y, S, S, 5); g.strokeStyle = C.wood; g.lineWidth = 1.5; g.stroke(); K.box(X + 3, Y + S - 15, 46, 12, 6, "rgba(255,255,255,.9)", C.line, 1); t(wz ? "全体を 見る" : "大きく", X + 26, Y + S - 13.5, 8.5, C.plum, { a: "c", w: 42 }); DS.hit("wz", X, Y + S - 20, 54, 20);
    var x = 191, w = 126; card(x, 27, w, 184); var q = wsel && place(wsel);
    if (q) {
      K.box(x + 3, 30, w - 6, 18, 5, TC[q.t]); t(pname(q), x + w / 2, 33, 11.5, "#fff", { a: "c", w: w - 12 }); var ids = D.zl[D.zone[(q.y >> 3) * 32 + (q.x >> 3)]] || [], dz = danger(ids); t(DS.tr(TT[q.t]) + (pseen(q) ? "" : DS.tr("（まだ 行っていない）")), x + 6, 52, 9.5, C.ink2, { w: w - 12 }); if (dz) { t("まわりの 鬼 " + dz + "段", x + 6, 65, 10.5, tcol(dz), { w: w - 12 }); mons(ids.slice(0, 4), x + 4, 78, w - 8, 44); }
      if (V.map === 0 || V.map >= 40) K.btn("go", x + 8, 128, w - 16, 20, target === wsel ? "道あんない 中" : "ここへ 道あんない", target === wsel ? C.leaf : C.peach, "#fff", 11); else p("外へ 出ると 道あんないが できる", x + 8, 128, w - 16, 26, 9.5, C.ink2); K.btn("wx", x + 8, 154, w - 16, 18, "ほかの 場所", "#b89870", "#fff", 10.5); if (target === wsel && V.map === 0) t(route ? "あと " + (route.length - 1) + "歩" : why(), x + w / 2, 180, 12, C.red, { a: "c", w: w - 10 });
      return;
    }
    t("場所を さわると 道あんない", x + 6, 31, 9, C.plum, { w: w - 12 }); var L = PLACES.filter(function (q) { return true; }).sort(function (a, b) { return (pseen(b) ? 1 : 0) - (pseen(a) ? 1 : 0) || Math.abs(a.x - px) + Math.abs(a.y - py) - Math.abs(b.x - px) - Math.abs(b.y - py); }), n = 10, pg = Math.ceil(L.length / n); if (page >= pg) page = 0;
    L.slice(page * n, page * n + n).forEach(function (q, i) { var y = 44 + i * 14.2; if (i & 1) K.box(x + 3, y - 1, w - 6, 14, 4, "rgba(224,160,32,.13)"); g.beginPath(); g.arc(x + 11, y + 6, 4, 0, 7); g.fillStyle = TC[q.t]; g.fill(); t(pname(q), x + 19, y + 1, 10, pseen(q) ? C.ink : C.ink2, { w: w - 24 }); DS.hit("ws:" + q.k, x, y - 1, w, 14); });
    K.btn("wp", x + 20, 189, w - 40, 17, "つぎ " + (page + 1) + "/" + pg, "#b89870", "#fff", 10);
  }
  function where() { var m = V.map; if (m === 0) return [V.x, V.y]; var v = V.vil || (m <= 15 ? m : 0), q; if (v && VN[v]) return VN[v]; var d = D.map[0].d.filter(function (d) { return d[2] === m; })[0]; if (d) return d; q = { 44: [59, 81], 47: [48, 74], 49: [133, 81], 50: [133, 81], 54: [47, 10], 55: [47, 10], 57: [166, 187], 58: [166, 187], 59: [166, 187], 60: [166, 187] }[m]; return q || (m >= 62 && m <= 68 ? [96, 222] : VN[V.last] || [37, 198]); }

  // ---------------- 桃太郎 ----------------
  function momo() {
    header("桃太郎"); var d = V.dan, k = kokoro(), a = D.exp[d - 1], b = D.exp[d], L = lv(d), N = lv(d + 1), y = 28; card(4, y, 152, 74); K.spr(V.old || V.age >= 60 ? "old" : V.age >= 20 ? "man" : "boy", 9, 31, 1.1); t(d + "段", 54, 32, 20, C.plum); t(V.age + "さい", 150, 36, 11, C.ink2, { a: "r" });
    if (V.old) p("おじいさんに なっている！", 54, 58, 98, 30, 11, C.red); else if (d < 45) { t("心 " + k, 54, 56, 10.5, C.ink, { w: 46 }); t("あと " + Math.max(0, b - k), 150, 56, 10.5, C.red, { a: "r", w: 46 }); K.bar(54, 69, 96, 9, (k - a) / (b - a), C.peach, "#f0dcc8", C.line); t("つぎ 体+" + (N[0] - L[0]) + " 攻+" + (N[1] - L[1]) + " 守+" + (N[2] - L[2]) + " 速+" + (N[3] - L[3]) + " 技+" + (N[4] - L[4]), 10, 86, 9.5, C.leaf, { w: 142 }); } else t("これ以上は ない 強さ！", 54, 66, 11, C.red, { w: 98 });
    card(160, y, 156, 74); [["攻", 1, C.red], ["守", 2, C.blue], ["速", 3, C.leaf]].forEach(function (q, i) { t(q[0], 165 + i * 50, 32, 11, q[2], { w: 13 }); t(full(q[1]), 180 + i * 50, 30, 15, C.ink); });
    PET.forEach(function (q, i) { var x = 163 + i * 51, on = bit(V.pet, i); K.box(x, 50, 48, 48, 5, on ? "#e6f4d8" : "#eee2cc", on ? C.leaf : C.line, 1); K.spr(PN[i], x + 24, 64, 1.3, { c: 1, tint: on ? null : "#c8b8a0" }); t(on ? q[0] : "？", x + 24, 75, 9.5, on ? C.ink : C.ink2, { a: "c" }); t(on ? "攻" + q[1] + " 守" + q[2] : "", x + 24, 86, 8.5, C.leaf, { a: "c", w: 44 }); DS.hit("pet:" + i, x, 50, 48, 48); });
    // 術
    card(4, 106, 312, 46); t("術", 9, 109, 11, C.plum, { w: 17 }); D.art.forEach(function (n, i) { var on = bit(V.art, i), x = 28 + (i % 4) * 72, yy = 109 + (i / 4 | 0) * 21; K.box(x, yy, 70, 19, 5, sel === "art:" + i ? "#ffe98a" : on ? "#f4dcf0" : "#eee2cc", on ? C.plum2 : C.line, 1); t(on ? n : "？", x + 5, yy + 4, 10, on ? C.ink : C.ink2, { w: 46 }); if (on) t("技" + cost(i), x + 67, yy + 5, 8.5, C.plum2, { a: "r" }); DS.hit("art:" + i, x, yy, 70, 20); });
    // 身につけた物・持ち物
    card(4, 156, 312, 55); var e = eqs(), iv = inv(), s = sel && sel.split(":"), info = null;
    if (s && s[0] === "art") info = artInfo(+s[1]); else if (s && s[0] === "pet") info = bit(V.pet, +s[1]) ? PET[+s[1]][0] + "：" + DS.tr(PET[+s[1]][3]) : "まだ 会っていない 仲間．きびだんごを 1つ 持っておこう"; else if (s && s[0] === "it") info = itemInfo(+s[1]);
    if (info) { p(info, 12, 161, s[0] === "art" && !bit(V.art, +s[1]) ? 218 : 262, 44, 11, C.ink, { v: "m" }); if (s[0] === "art" && !bit(V.art, +s[1])) { var h = open["a" + s[1]] || 0; if (h < 3) K.btn("ahint:" + s[1], 236, 160, 74, 20, h ? "もっと 知る" : "ヒント", C.peach, "#fff", 11); else if (placeOf(+s[1])) K.btn("ago:" + s[1], 236, 160, 74, 20, "道あんない", C.leaf, "#fff", 11); } K.btn("close", 262, 187, 48, 18, "もどる", "#b89870", "#fff", 10); return; }
    e.forEach(function (i, k) { var x = 8 + (k % 4) * 77, yy = 159 + (k / 4 | 0) * 12.5; t(SLOT[k], x, yy + .5, 8, C.ink2, { w: 22 }); t(i ? D.item[i - 1] : "ー", x + 24, yy, 9.3, i ? C.ink : "#c0b0a0", { w: 50 }); if (i) DS.hit("it:" + i, x, yy, 76, 12); }); g.fillStyle = C.line; g.fillRect(10, 184.5, 300, .8);
    for (var i = 0; i < 8; i++) { var x = 8 + (i % 4) * 77, yy = 187 + (i / 4 | 0) * 11.5; t(iv[i] ? D.item[iv[i] - 1] : "・", x, yy, 9.3, iv[i] ? C.wood : "#c0b0a0", { w: 74 }); if (iv[i]) DS.hit("it:" + iv[i], x, yy - 1, 76, 12); }
  }
  function cost(i) { if (D.cost[i]) return D.cost[i]; var c = (lv(V.dan)[4] >> 2) + 1; return i === 6 ? c + (c >> 1) + (c & 1) : c; }      // ろっかく＝最大の 4分の1＋1，だだぢぢ＝その 1.5倍
  function itemInfo(i) { var s = D.st[i - 1], sv = i <= 54 && D.sell[i - 1]; return DS.tr(D.item[i - 1]) + "：" + (s[0] || s[1] || s[2] ? stp(i).split(" ").map(DS.tr).join(" ") + "．" : "") + (USE[i] ? DS.tr(USE[i]) : "") + (i >= 60 ? DS.tr("5つの宝の 1つ") : "") + (sv ? "（" + DS.tr("質屋で " + sv + "両") + "）" : ""); }
  function placeOf(i) { var s = ARTS[i][2], k = { 0: "p29", 1: "p30", 2: "p48", 3: "p52", 4: "p34", 5: "v15", 6: "p31", 7: "p33" }[s]; return k; }
  function artInfo(i) { if (bit(V.art, i)) return DS.tr(D.art[i]) + "：" + DS.tr(ARTS[i][0]); var h = open["a" + i] || 0; return h === 0 ? "まだ おぼえていない 術" : h === 1 ? DS.tr(ARTS[i][0]) : h === 2 ? DS.tr(ARTS[i][0]) + "．" + DS.tr(ARTS[i][1]) : DS.tr(ARTS[i][1]) + "．" + DS.tr(COND[ARTS[i][2]]); }

  // ---------------- 天の声 ----------------
  function voice() {
    header("天の声"); var c = code(), L = VL(); if (cur >= L.length || (cur === -1 && !started())) cur = started() ? -1 : best(); var v = L[cur], show = cur === -1 ? c : v && v.c;
    card(4, 28, 204, 183); if (show) { t(cur === -1 ? "いまの 天の声" : DS.tr(vname(v.v)) + "　" + DS.tr(v.d + "段"), 106, 31, 12, C.plum, { a: "c", w: 190 }); tanka(show, 8, 47, 196, 150); t("五・七・五・七・七．" + show.length + "文字", 106, 197.5, 9, C.ink2, { a: "c" }); } else p("まだ 控えが ありません．神社で 聞くと ここに 写ります", 20, 90, 172, 60, 13, C.ink, { a: "c" });
    card(212, 28, 104, 183); t("控え", 264, 31, 11, C.plum, { a: "c" }); var y = 46; if (started()) { var on = cur === -1; K.box(216, y, 96, 24, 5, on ? C.plum : "#ffeec4", on ? C.plum : C.gold, 1.2); t("いまの 声", 264, y + 2, 10.5, on ? "#fff" : C.ink, { a: "c" }); t("神社に 行かなくても", 264, y + 13.5, 8, on ? "#ffe070" : C.ink2, { a: "c", w: 92 }); DS.hit("vo:-1", 216, y, 96, 24); y += 27; }
    L.map(function (z, i) { return [z, i]; }).filter(function (q) { return q[0].x ? !started() : q[1] < 5; }).forEach(function (q) { var z = q[0], i = q[1], on = i === cur; K.box(216, y, 96, 22, 5, on ? C.plum : "#f6ead0", C.line, 1); t(z.x ? "さいごの ようす" : vname(z.v) || "村", 220, y + 2, 9.5, on ? "#fff" : C.ink, { w: 88 }); t(z.d + "段 " + z.a + "さい", 308, y + 12, 8.5, on ? "#ffe070" : C.ink2, { a: "r" }); DS.hit("vo:" + i, 216, y, 96, 22); y += 24.5; }); if (!L.length || (started() && !voices.length)) p("神社で 聞いた 声は ひとりでに ここへ", 218, y + 6, 92, 60, 10, C.ink2);
  }

  // ---------------- 手帳 ----------------
  function treasures(x, y, w) { TR.forEach(function (q, i) { var on = bit(V.tr, q[0]), cx = x + w / 5 * (i + .5); K.box(cx - w / 10 + 2, y, w / 5 - 4, 34, 6, on ? "#ffe98a" : "#eee2cc", on ? C.gold : C.line, 1.4); gem(cx, y + 12, i, on); t(on ? q[2] : "？", cx, y + 23, 8, on ? C.ink : C.ink2, { a: "c", w: w / 5 - 7 }); }); }
  function gem(x, y, i, on) { var g = DS.g, c = on ? ["#38a0e0", "#f0b020", "#a06030", "#f070a0", "#ffffff"][i] : "#cdbda4"; g.fillStyle = c; g.strokeStyle = on ? "#5a3020" : "#b4a488"; g.lineWidth = 1; g.beginPath(); if (i === 0) { g.arc(x, y, 6, .6, Math.PI - .6, true); g.lineWidth = 3; g.strokeStyle = c; g.stroke(); g.beginPath(); g.arc(x, y + 6, 2.6, 0, 7); } else if (i === 1) { g.moveTo(x - 8, y - 4); g.quadraticCurveTo(x, y - 9, x + 8, y - 4); g.lineTo(x + 6, y + 5); g.lineTo(x, y + 2); g.lineTo(x - 6, y + 5); } else if (i === 2) { g.moveTo(x - 8, y - 3); g.quadraticCurveTo(x, y + 14, x + 8, y - 3); } else if (i === 3) { g.arc(x, y, 6.5, 0, 7); } else { g.moveTo(x, y + 6); g.lineTo(x - 8, y - 2); g.quadraticCurveTo(x, y - 11, x + 8, y - 2); } g.closePath(); g.fill(); g.stroke(); }
  var side = 0;
  function note() {
    header("旅の 手帳"); treasures(4, 28, 312); K.btn("side:0", 4, 66, 102, 17, "目当て", side === 0 ? C.plum : "#c8b08c", "#fff", 11); K.btn("side:1", 109, 66, 102, 17, "寄り道", side === 1 ? C.plum : "#c8b08c", "#fff", 11); K.btn("side:2", 214, 66, 102, 17, "鬼ずかん", side === 2 ? C.plum : "#c8b08c", "#fff", 11); card(4, 87, 312, 124);
    if (side === 0) { var G = goals(), q = G[Math.min(page, Math.min(2, G.length - 1))]; if (!q) return; var h = open["g" + q.id] || 0; t(page ? "べつの 目当て" : "つぎの 目当て", 12, 91, 10, C.red); t(q.name, 12, 103, 17, C.ink, { w: 200 }); if (G.length > 1) K.btn("gp", 236, 92, 72, 18, "ほかの 目当て", "#b89870", "#fff", 9.5); for (var i = 0; i < 3; i++) { var y = 126 + i * 23; K.box(10, y, 300, 21, 5, i < h ? "#fff4d0" : "#eee2cc", i < h ? C.gold : C.line, 1); if (i < h) p(q.h[i], 16, y + 2.5, 288, 17, 10.5, C.ink, { v: "m", lh: 1.1 }); else { t(i === h ? "ヒント " + (i + 1) + " を 開く" : "？", 160, y + 5, 11, i === h ? C.plum : "#b8a890", { a: "c" }); if (i === h) DS.hit("hint:" + q.id, 10, y, 300, 22); } } if (h >= 3 && q.tg) K.btn("tgo:" + q.tg, 110, 194.5, 100, 14.5, "ここへ 道あんない", C.leaf, "#fff", 10); }
    else if (side === 1) { var s = sel && sel.indexOf("y:") === 0 ? YORI[+sel.slice(2)] : null; if (s) { t(s[1], 160, 96, 15, C.plum, { a: "c", w: 290 }); p(s[2], 20, 120, 280, 60, 12.5, C.ink, { a: "c" }); K.btn("close", 130, 188, 60, 17, "もどる", "#b89870", "#fff", 10); return; } YORI.forEach(function (q, i) { var x = 10 + (i & 1) * 152, y = 92 + (i >> 1) * 19; K.box(x, y, 148, 17, 5, done[q[0]] ? "#e6f4d8" : "#fff4d0", done[q[0]] ? C.leaf : C.line, 1); t(done[q[0]] ? "✓" : "・", x + 4, y + 3, 10, C.leaf); t(q[1], x + 16, y + 3, 10.5, C.ink, { w: 128 }); DS.hit("y:" + i, x, y, 148, 18); }); }
    else zukan();
  }
  var met = DS.load("met", {}), zp = 0, zs = null;
  function zukan() { var ids = []; for (var i = 0; i < 103; i++) if (met[i]) ids.push(i); if (zs !== null && met[zs]) { var s = D.ms[zs], a = ART["m" + zs], z = Math.min(1.6, 90 / a[2], 84 / a[3]); K.spr("m" + zs, 60 - a[2] * z / 2, 196 - a[3] * z, z); t(D.mon[zs], 118, 92, 15, C.plum, { w: 190 }); t(s[0] + "段　体 " + s[1], 118, 112, 12, C.ink); t("攻 " + s[2] + "　守 " + s[3] + "　速 " + s[4], 118, 128, 12, C.ink); t("心 " + (s[5] | s[6] << 8) + "　" + (s[7] | s[8] << 8) + "両", 118, 144, 12, C.leaf); p(D.sp[zs].map(function (k) { return DS.tr(SP[k][0]); }).join("／") || "とくべつな 技は ない", 118, 161, 190, 24, 9.5, C.ink2); K.btn("zx", 240, 190, 66, 16, "もどる", "#b89870", "#fff", 10); return; }
    t("出会った 鬼 " + ids.length + "／102", 12, 91, 10.5, C.plum); if (!ids.length) { p("戦った 鬼が ここに ならびます", 20, 130, 280, 30, 13, C.ink, { a: "c" }); return; } var n = 14, pg = Math.ceil(ids.length / n); if (zp >= pg) zp = 0; ids.slice(zp * n, zp * n + n).forEach(function (i, k) { var x = 10 + (k % 7) * 43, y = 104 + (k / 7 | 0) * 44, a = ART["m" + i], z = Math.min(1, 38 / a[2], 32 / a[3]); K.spr("m" + i, x + 21 - a[2] * z / 2, y + 33 - a[3] * z, z); t(D.mon[i], x + 21, y + 34, 7.5, C.ink2, { a: "c", w: 42 }); DS.hit("zu:" + i, x, y, 43, 44); }); if (pg > 1) K.btn("zn", 236, 192, 74, 16, "つぎ " + (zp + 1) + "/" + pg, "#b89870", "#fff", 10); }
  function monCard() { var i = +sel.slice(4), s = D.ms[i], a = ART["m" + i], z = Math.min(2, 100 / a[2], 90 / a[3]); g = DS.g; g.fillStyle = "rgba(60,20,40,.55)"; g.fillRect(0, 26, 320, 187); card(30, 44, 260, 140); K.spr("m" + i, 92 - a[2] * z / 2, 158 - a[3] * z, z); var h = hits(full(1), full(1), s[3]), e = hits(s[2], s[2], full(2)), n = avg(h); t(D.mon[i], 152, 52, 15, C.plum, { w: 132 }); t(s[0] + "段　体 " + s[1], 152, 74, 12, tcol(s[0])); t("刀で " + (n ? Math.ceil(s[1] / n) : "―") + "発", 152, 92, 14, C.red); t("受ける 傷 " + range(e)[0] + "〜" + range(e)[1], 152, 112, 11, C.ink, { w: 132 }); t("心 " + (s[5] | s[6] << 8) + "　" + (s[7] | s[8] << 8) + "両", 152, 128, 11, C.leaf); p(D.sp[i].map(function (k) { return DS.tr(SP[k][0]); }).join("／") || "とくべつな 技は ない", 152, 144, 132, 34, 9.5, C.ink2); DS.hit("close", 0, 26, 320, 187); }

  // ---------------- 描く・さわる ----------------
  var TABS = [["いま", ""], ["地図", ""], ["桃太郎", ""], ["天の声", ""], ["手帳", ""]], view2 = "";
  function draw() {
    K.begin(); g = DS.g; back(); var f = started() && foe(), en = entry(); view2 = ["now", "map", "momo", "voice", "note"][tab];
    if (!started()) { if (!en) enter.on = 0; if (en) { view2 = "enter"; enter(); } else if (tab === 3) voice(); else { view2 = "title"; title(); } }
    else if (tab === 1) atlas(); else if (tab === 2) momo(); else if (tab === 3) voice(); else if (tab === 4) note();
    else if (f) { view2 = "battle"; if (!met[f.i] && f.i !== 99 && f.i !== 93) { met[f.i] = 1; DS.save("met", met); } battle(f); } else if (V.map === 0) { view2 = "world"; worldNow(); } else if (V.map <= 15) { view2 = "town"; town(); } else if (V.map < 40) { view2 = "room"; room(); } else { view2 = "cave"; cave(); }
    if (sel && sel.indexOf("mon:") === 0 && !f) monCard();
    K.tabs(TABS, started() ? tab : tab === 3 ? 3 : 0, { on: C.peach, onT: "#fff", off: "#f6e2b8", offT: C.ink2, line: C.wood, bg: "#c8783c" });
  }
  function tap(id) {
    if (!id) return; var s = id.split(":"), k = s[0], a = s.slice(1).join(":");
    if (k === "tab") { tab = +a; sel = null; page = 0; if (tab === 3) cur = started() ? -1 : best(); } else if (k === "close") sel = null; else if (k === "big") big = !big; else if (k === "wz") wz = !wz; else if (k === "stop") { target = null; route = null; DS.save("target", null); } else if (k === "pl") { tab = 1; wsel = a; } else if (k === "ws") wsel = a; else if (k === "wx") wsel = null; else if (k === "wp") page++;
    else if (k === "go") { target = target === wsel ? null : wsel; route = null; rkey = ""; none = false; DS.save("target", target); if (target) { tab = 0; guide(); } } else if (k === "tgo" || k === "ago") { var q = k === "tgo" ? a : placeOf(+a); wsel = q; if (V.map === 0 || V.map >= 40) { target = q; route = null; rkey = ""; none = false; DS.save("target", q); guide(); tab = 0; } else tab = 1; sel = null; page = 0; }
    else if (k === "hint") { open["g" + a] = (open["g" + a] || 0) + 1; DS.save("open", open); } else if (k === "ahint") { open["a" + a] = (open["a" + a] || 0) + 1; DS.save("open", open); } else if (k === "gp") page = (page + 1) % Math.min(3, goals().length); else if (k === "side") { side = +a; sel = null; page = 0; } else if (k === "vo") cur = +a; else if (k === "zn") zp++; else if (k === "zu") zs = +a; else if (k === "zx") zs = null;
    else sel = sel === id ? null : id;
  }
  DS.dbg = function () { var f = started() && foe(); return { view: view2, route: route && route.length, next: route && route.slice(0, 3), none: none, target: target, code: code(), voices: voices.length, v0: voices[0] && voices[0].c, cur: cur, goals: goals().slice(0, 3).map(function (q) { return q.id; }), foe: f && { i: f.i, hp: f.hp, mine: f.mine, his: f.his }, typed: typed(), entry: !!entry() }; };
  DS.route = function (m, x, y, k) { var q = place(k), r = bfs(m, x, y, OFF[0] + q.y * 256 + q.x, false); return r ? r.length : 0; }; DS.places = function () { return PLACES; };      // 試験用
  DS.start({ assets: { art: "assets/art.png", world: "assets/world.png", tile: "assets/tile.png" }, init: function () { g = DS.g; }, update: update, draw: draw, tap: tap });
})();
