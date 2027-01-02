/* ダウンタウン熱血物語 2画面目 ―― 番長の町あるき手帳
 *  いま … いる通りの全景（店の看板・出口・相手），次に行く所のヒント3段階，お金と体力，もちもの．店の中では，その店の品物と上がる能力
 *  ちず … 35 の場所のつながり（すごろく）   みせ … 全部の店の品物   そだてる … 能力ごとに，おとくな食べ物の順   メモ … 本の必殺技と，合言葉の自動の控え
 * 書き込みはしない．番地と表は games/nekketsu/NOTES.md．品物・店の名前と値段は，手元の ROM から build.py が作った window.NK
 */
(function () {
  "use strict";
  var TABS = [["いま", "kunio"], ["ちず", "student"], ["みせ", "girl"], ["そだてる", "goda"], ["メモ", "hasebe"]], tab = +(DS.q.get("tab") || 0);
  var ST = ["ぱんち", "きっく", "ぶき", "ちから", "すばやさ", "ぼうぎょ", "うたれづよさ", "きりょく", "たいりょく", "上限"], SC = ["#e0453a", "#f07a1a", "#b8860b", "#a0522d", "#1a9a4a", "#1a7ab8", "#5a5ac8", "#a83aa8", "#e0457a", "#7a3a5a"], SHORT = ["ぱんち", "きっく", "ぶき", "ちから", "すばやさ", "ぼうぎょ", "うたれ", "きりょく", "体力"];
  var WHAT = ["なぐる 強さ", "ける 強さ", "武器で なぐる 強さ", "なげる 強さ", "動きの 速さ", "ふせぐ うまさ", "当たっても へりにくい", "ねばり強さ", "元気の もと", ""];
  var PLACE = ["花園高校", "花園町", "花園商店街", "花園町・公園の前", "花園第3公園", "花園町・工事中の道", "桜町商店街", "新宝川・花園大橋", "大橋の下", "緑町・森の道", "丸加運送・門の中", "丸加運送・配送庫", "丸加運送・裏", "配ビルへの道", "トンネル", "トンネルの先", "緑町・空き地", "緑町商店街・西", "緑町商店街・東", "緑町・工事中の道", "小林産業・門の前", "小林産業・工場跡", "小林産業・奥の部屋", "緑町・工場の裏", "星ヶ丘東商店街・西", "星ヶ丘東商店街・東", "夢見町・銭湯", "夢見町", "冷峰学園・門の前", "冷峰学園・体育館", "校舎 1階", "校舎 2階", "校舎 3階", "教室", "屋上"];
  var GANG = { 1: "またがわ工", 2: "せんりだい高", 3: "さかじゅく商", 4: "ぬまおか工", 5: "ほしくさ農", 6: "はくたか工", 7: "ほうりょう高", 8: "たにばな高", 9: "れいほう学園" };
  var WHO = { 9: ["rival", "ライバル"], 10: ["taira", "たいら"], 11: ["mochizuki", "もちづき"], 12: ["west", "にしむら"], 13: ["kamijo", "かみじょう"], 14: ["yamamoto", "やまもと"], 15: ["kinoshita", "きのした"], 16: ["kobayashi", "こばやし"], 17: ["onizuka", "おにづか"], 18: ["goda", "ごうだ"], 19: ["godai", "ごだい"], 20: ["ryu", "りゅういち"], 21: ["ryu", "りゅうじ"], 22: ["yamada", "やまだ"], 23: ["hasebe", "はせべ"], 24: ["mami", "まみ"] };
  // 次に行く所：[旗の番地（4＝$44，5＝$45）, ビット, 場所, だれ, 会い方]
  var GOAL = [[5, 0x40, 11, 12, "手下を 4人 たおすと 出てくる"], [5, 0x80, 4, 15, "公園の 中で 待っている"], [5, 0x20, 15, 11, "手下を 4人 たおすと 出てくる"], [5, 0x10, 16, 10, "手下を 4人 たおすと 出てくる"], [4, 0x04, 22, 16, "工場の いちばん 奥に いる"], [4, 0x10, 28, 18, "手下を 4人 たおすと 出てくる"], [4, 0x08, 29, 17, "手下を 4人 たおすと 出てくる"], [4, 0x20, 31, 19, "手下を 4人 たおすと 出てくる"], [4, 0xC0, 32, 20, "ろう下の 右の方に 2人で いる"], [0, 0, 34, 22, "3階の いちばん右の 扉から 屋上へ"]];
  var SIGN = ["本", "本", "本", "本", "本", "きっさ", "きっさ", "きっさ", "パン", "パン", "すし", "めし", "くつ", "おもちゃ", "くすり", "くすり", "レコード", "バーガー", "バーガー", "おかし", "お米", "魚", "ふろ", "？"], SIGNC = ["#4a6ab8", "#8a5a3a", "#d08a1a", "#2a8a8a", "#c83a2a", "#6a4a9a", "#c8487a", "#3a8a3a", "#5a5a8a", "#d84a1a", "#d86a9a", "#8a7a2a", "#1a7ab8", "#3a9ab8", "#4a3a5a"];
  var KIND = [0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 5, 6, 7, 7, 8, 9, 9, 10, 11, 12, 13, 14];
  var TOWN = [[2, "花園"], [6, "桜町"], [17, "緑町西"], [18, "緑町東"], [24, "星ヶ丘西"], [25, "星ヶ丘東"], [26, "夢見町"], [14, "？？？"]];
  var WAZA = [[0x2F, "ボタン1回で パンチが 2〜3発"], [0x30, "ボタン1回で キックが 2〜3発"], [0x31, "武器を すばやく 何度も ふる"], [0x32, "走って ジャンプで 回転 体当たり"], [0x33, "かついだ人を 投げると 大きく きく"], [0x34, "たおれた相手を とびのって ふめる"]];
  var save = DS.load("nekketsu_ds", null) || {}; if (!save.pw) save = { pw: [], hint: {}, secret: 0 };
  var town = 0, shopSel = 0, page = 0, stat = 0, spot = -1, pwSel = 0, msg = "", msgT = 0, pwWait = 0, pwLast = "", maxHp = [0, 0], pwText = null;
  function persist() { DS.save("nekketsu_ds", save); }
  function iname(i) { return DS.lang === "en" && window.NK_EN ? NK_EN.items[i] || "?" : NK.items[i][0]; }
  function sname(s) { return DS.lang === "en" && window.NK_EN ? NK_EN.shops[KIND[s]] : NK.shops[s][0]; }
  function yen(n) { return "¥" + String(n).replace(/(\d)(?=(\d{3})+$)/g, "$1,"); }
  function playing(V) { return V.mode40 === 1 && V.area < 35; }
  function inGame(V) { return (V.mode40 === 1 || V.m3f & 0x80) && V.area < 35 && V.s9 > 0; }
  function inShop(V) { return playing(V) && (V.m36 & 0x60) === 0x60 && V.shop < 24; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function money(V) { return (bcd(V.m2) * 10000 + bcd(V.m1) * 100 + bcd(V.m0)) * 10; }
  function bag(V) { var L = []; for (var i = 0; i < 8; i++) L.push(V["i" + i]); return L; }
  function goal(V) { for (var i = 0; i < GOAL.length; i++) { var q = GOAL[i], f = q[0] === 4 ? V.f44 : V.f45; if (!q[0] || (f & q[1]) !== q[1]) return i; } return 9; }
  // ---- 道すじ：いまの場所から行き先まで，次に通る出口 ----
  function route(from, to) {
    if (from === to) return { n: 0 }; var D = {}, Q = [to]; D[to] = 0;
    while (Q.length) { var a = Q.shift(); for (var b = 0; b < 35; b++) if (D[b] === undefined && NK.areas[b].x.some(function (e) { return e[1] === a; })) { D[b] = D[a] + 1; Q.push(b); } }
    var best = null; NK.areas[from].x.forEach(function (e) { if (D[e[1]] !== undefined && (!best || D[e[1]] < D[best[1]])) best = e; }); return best ? { n: D[from], e: best } : null;
  }
  function update(V) {
    var P = V.mode40 === 0 && V.m3f & 0x80 && V.s9 > 0; if (!P) { pwWait = 0; pwLast = ""; }
    else if (DS.ext && pwWait >= 0 && ++pwWait % 4 === 0) DS.read(0x12080, 0xC0, function (b) { readPw(b, DS.V); });
    [0, 1].forEach(function (k) { var h = k ? V.e3hp : V.e2hp; maxHp[k] = V[k ? "a3" : "a2"] & 0x80 ? Math.max(maxHp[k], h) : 0; });
  }
  // 合言葉の画面から，出ている文字を読む（画面の並び $2080〜）．同じ物が2回続いたら控える
  var KANA = "424446484a4b4d4f51535557595b5d5f616466686a6b6c6d6e6f7275787b7e7f808182848688898a8b8c8d8f9293638385879b9c".match(/../g).map(function (h) { return String.fromCharCode(0x3000 + parseInt(h, 16)); }).join("") + "0123456789";      // $C0 から順の字（かな 52，濁点，半濁点，数字）
  function readPw(b, V) {
    if (!b || pwWait < 0) return; var out = [], ok = 0;
    [1, 3, 5].forEach(function (r) { [7, 21].forEach(function (c0) { var s = ""; for (var c = c0; c < c0 + 8; c++) { var t = b[r * 32 + c], u = b[r * 32 - 32 + c], k = t >= 0xC0 ? KANA[t - 0xC0] : t >= 0xB5 && t <= 0xB9 ? String.fromCharCode(0x3041 + (t - 0xB5) * 2) : ""; if (!k) { if (t) ok = -99; break; } ok++; s += (k + (u === 0xF2 || u === 0xAD ? String.fromCharCode(0x3099) : u === 0xF3 || u === 0xAE ? String.fromCharCode(0x309A) : "")).normalize("NFC"); } out.push(s); }); });
    var s = out.join("|"); if (ok < 20) return; if (s !== pwLast) { pwLast = s; return; }
    pwWait = -1; if (save.pw[0] && save.pw[0].s === s) return; var d = new Date(); save.pw.unshift({ s: s, d: (d.getMonth() + 1) + "/" + d.getDate() + " " + d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2), m: money(V), a: V.area }); save.pw.length = Math.min(4, save.pw.length); pwSel = 0; persist(); msg = "合言葉を 控えた！"; msgT = 45; if (DS.buzz) DS.buzz(20);
  }
  // ---- 絵 ----
  function street(k, x, w, dx, dy, z, h, y0) { var p = NK.areas[k].p, im = DS.img.town; if (!im || !im.width) return; var a = Math.max(0, x), b = Math.min(p[2], x + w); if (b > a) { DS.g.imageSmoothingEnabled = z < 0.45; DS.g.drawImage(im, p[0] + a, p[1] + (y0 || 0), b - a, h || 160, dx + (a - x) * z, dy, (b - a) * z, (h || 160) * z); } }
  function who(id) { return WHO[id] ? WHO[id][0] : id >= 25 ? "girl" : "student"; }
  function stand(n, x, y, z, flip) { var a = ART[n]; if (a) K.spr(n, x - a[2] * z / 2, y - a[3] * z, z, { flip: flip }); }
  function plate(s, x, y, hit) { var t = SIGN[s], w = Math.max(20, K.tw(t, 11.5) + 8); K.box(x - w / 2, y, w, 16, 4, SIGNC[KIND[s]], "#fff", 1.4); K.t(t, x, y + 1.8, 11.5, "#fff", { a: "c" }); if (hit) DS.hit("go:" + s, x - w / 2 - 2, y - 3, w + 4, 24); }
  function now(V) {
    var g = DS.g, k = V.area, p = NK.areas[k].p, z = 0.5, W = 632, mx = V.xl + V.xh * 256, x = p[2] < W ? (p[2] - W) / 2 : Math.max(0, Math.min(p[2] - W, mx - 316)), t = DS.tick, X = function (v) { return 2 + (v - x) * z; }, Y = function (v) { return 2.5 + (208 - v) * z; }, R = route(k, GOAL[goal(V)][2]);
    K.box(1, 1, 318, 84, 5, "#2a3a5a", "#fff", 2); g.save(); K.path(g, 2.5, 2.5, 315, 81, 4); g.clip(); street(k, x, W, 2, 2.5, z);
    NK.areas[k].x.forEach(function (e) { var u = X(Math.max(18, Math.min(p[2] - 18, e[0]))); if (e[1] >= 100) { if (e[1] !== 123 || save.secret) plate(e[1] - 100, u, 5 + (e[0] % 3) * 0, true); } else { var on = R && R.e === e && t >> 2 & 1, a = e[2] && e[0] > 30 && e[0] < p[2] - 30 ? -1.57 : e[0] < p[2] / 2 ? 3.14 : 0; K.arrow(g, u, a < 0 ? 40 : 60, a, 11, "#fff"); K.arrow(g, u, a < 0 ? 40 : 60, a, 8.5, on ? "#ff3a1a" : "#1a7ab8"); } });
    [[V.a2, V.id2, V.x2l + V.x2h * 256, V.y2], [V.a3, V.id3, V.x3l + V.x3h * 256, V.y3]].forEach(function (q) { if (q[0] & 0x80 && X(q[2]) > -10 && X(q[2]) < 330) stand(who(q[1]), X(q[2]), Y(q[3]), 0.72, q[2] < mx); });
    stand("kunio", X(mx), Y(V.y), 0.78, V.face & 0x80 ? false : true); K.arrow(g, X(mx), Y(V.y) - 31 + (t >> 1 & 1) * 1.5, 1.57, 5.5, "#ffe23c"); g.restore();
  }
  function way(V, R) { var p = NK.areas[V.area].p[2], e = R.e, mx = V.xl + V.xh * 256; return e[2] && e[0] > 30 && e[0] < p - 30 && Math.abs(e[0] - mx) < 24 ? 0 : e[0] < mx ? -1 : 1; }
  function dirText(V, R) { return R.e ? ["左", "上", "右"][way(V, R) + 1] + "へ あと " + R.n + "か所" : "この場所！"; }
  function hint(V) {
    var i = goal(V), G = GOAL[i], lv = save.hint[i] || 0, R = route(V.area, G[2]), y = 88, done = lv >= 2; K.box(2, y + 1, 316, 42, 7, "rgba(0,0,0,.35)"); K.box(2, y, 316, 41, 7, msgT > 0 ? "#1a8a4a" : "#c8381a", "#fff", 2);
    K.box(6, y + 4, 33, 33, 5, "#ffe8b0", "#7a2a10", 1.2); if (done) K.spr(WHO[G[3]][0], 22.5, y + 20.5, 0.95, { c: 1 }); else K.t("？", 22.5, y + 9, 21, "#c8381a", { a: "c" });
    if (msgT > 0) { K.t(msg, 46, y + 10, 18, "#fff", { w: 260 }); return; }
    if (R && R.e) K.arrow(DS.g, 51, y + 13, [3.14, -1.57, 0][way(V, R) + 1], 7 + (DS.tick >> 2 & 1), "#ffe23c");
    K.t(R ? dirText(V, R) : "先へ 進もう", R && R.e ? 63 : 46, y + 4, 16.5, "#fff", { w: 152, o: "rgba(0,0,0,.35)", ow: 2 }); K.t(lv < 1 ? "つぎに 行く所" : lv < 2 || DS.tick >> 6 & 1 ? PLACE[G[2]] : WHO[G[3]][1] + "：" + G[4], 46, y + 24, 12, "#ffe8b0", { w: 176 });
    ["場所", "だれ"].forEach(function (s, j) { var on = lv > j; K.btn("hint:" + (j + 1), 226 + j * 46, y + 6, 42, 29, s, on ? "#8a2a10" : "#ffd84a", on ? "#e8b090" : "#7a2a10", 13); });
  }
  function status(V) {
    K.box(2, 132, 316, 36, 7, "#fff6e0", "#3a5a8a", 1.8); K.t(yen(money(V)), 104, 139, 19, "#1a6a2a", { a: "r", w: 96 });
    var low = V.s8 < V.s9 / 4, E = [[V.a2, V.id2, V.e2hp, maxHp[0], V.g2], [V.a3, V.id3, V.e3hp, maxHp[1], V.g3]].filter(function (q) { return q[0] & 0x80 && q[1] !== 23 && q[1] !== 24 && q[1] < 25 && q[2] > 0; })[0];
    K.t(DS.lang === "en" ? "HP" : "体力", 112, 135, 11, "#7a5a3a"); K.bar(138, 137, 84, 9, V.s8 / Math.max(1, V.s9), low ? "#e0301a" : "#2aa84a", "#d8c8a8"); K.t(V.s8 + " / " + V.s9, 268, 133.5, 13.5, low ? "#c8281a" : "#3a2a1a", { a: "c", w: 84 });
    if (E) { var nm = WHO[E[1]] ? WHO[E[1]][1] : GANG[E[1]] || "あいて"; K.t(nm, 112, 151, 11, "#a01818", { w: 62 }); K.bar(176, 153, 46, 9, E[2] / Math.max(1, E[3]), "#d8481a", "#d8c8a8"); K.t("あと " + E[2], 268, 149.5, 13.5, "#a01818", { a: "c", w: 84 }); } else K.t(low ? "やられると お金が 半分に なる" : PLACE[V.area], 112, 150.5, 12.5, low ? "#c8281a" : "#3a5a8a", { w: 200 });
  }
  function bagBox(V) {
    bag(V).forEach(function (v, i) { var it = v & 0x7F, x = 2 + (i & 3) * 79.3, y = 171 + (i >> 2) * 20.5, has = it && NK.items[it]; K.box(x, y, 77, 18.5, 5, has ? v & 0x80 ? "#d8f0c8" : "#fff6e0" : "rgba(255,255,255,.25)", has ? "#7a5a3a" : "rgba(255,255,255,.5)", 1.2); if (has) K.t((v & 0x80 ? "✓" : "") + iname(it), x + 38.5, y + 3.2, 11, "#3a2a1a", { a: "c", w: 71 }); else if (!i) K.t("もちもの", x + 38.5, y + 3.5, 10.5, "#fff", { a: "c" }); });
  }
  function effects(it, x, y, w, z) { var n = 0, E = NK.items[it][2], u = x; E.forEach(function (v, i) { if (!v) return; var s = DS.tr(SHORT[i]) + "+" + v, q = K.tw(s, z) + 7; if (u + q > x + w) return; K.box(u, y, q, z + 4, 4, SC[i]); K.t(s, u + 3.5, y + 1.6, z, "#fff"); u += q + 3; n++; }); if (!n && it >= 0x2F && it <= 0x34) K.t("必殺技の 本", x, y + 1.6, z, "#4a6ab8"); return n; }
  function shelf(V, s, y, rows) {
    var S = NK.shops[s], n = Math.ceil(S[1].length / rows), M = money(V), on = inGame(V); page = Math.min(page, n - 1); S[1].slice(page * rows, page * rows + rows).forEach(function (it, i) {
      var q = NK.items[it], yy = y + i * 30.5, can = !on || q[1] <= M; K.box(2, yy, 316, 28.5, 5, can ? "#fff6e0" : "#e6dccf", "#7a5a3a", 1.2); K.t(iname(it), 9, yy + 1.5, 13.5, "#3a1a10", { w: 190 }); K.t(yen(q[1]), 312, yy + 1, 15, can ? "#1a6a2a" : "#b8402a", { a: "r" }); effects(it, 9, yy + 15.2, 300, 9.5); });
    if (n > 1) K.btn("page", 238, y - 27, 78, 24, "つぎの品 " + (page + 1) + "/" + n, "#3a5a8a", "#fff", 11.5);
  }
  function indoor(V) { K.box(2, 2, 316, 50, 7, SIGNC[KIND[V.shop]], "#fff", 2); K.t(sname(V.shop), 12, 7, 20, "#fff", { w: 190 }); K.t("もっている お金", 12, 33, 11, "#fff", { w: 90 }); K.t(yen(money(V)), 110, 30, 15, "#ffe23c"); shelf(V, V.shop, 56, 5); }
  function bg() { K.draw(K.cache("bg", 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240); q.addColorStop(0, "#5ab8e8"); q.addColorStop(0.6, "#a8dcf0"); q.addColorStop(1, "#f0d8a0"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,255,255,.55)"; [[40, 30], [150, 18], [260, 44]].forEach(function (c) { [0, 14, 28].forEach(function (d, i) { g.beginPath(); g.arc(c[0] + d, c[1], i === 1 ? 13 : 9, 0, 7); g.fill(); }); }); }), 0, 0); }
  function title() { var t = DS.tick, x = (t * 0.8) % 500; K.box(1, 1, 318, 128, 6, "#c8281a", "#fff", 2.5); DS.g.save(); K.path(DS.g, 3, 3, 314, 124, 4); DS.g.clip(); street(6, x % 136, 632, 2, 48, 0.5); ["kunio", "girl", "student", "kinoshita", "goda", "yamada"].forEach(function (n, i) { stand(n, 40 + i * 48, 122, 1.05, i < 1); }); DS.g.restore(); K.t("ダウンタウン", 160, 8, 18, "#ffe23c", { a: "c", o: "#1a3a6a", ow: 5 }); K.t("熱血物語", 160, 28, 30, "#fff", { a: "c", o: "#1a1a1a", ow: 6, w: 280 }); K.box(2, 134, 316, 76, 7, "#fff6e0", "#3a5a8a", 2); K.t("町を 歩いて 強くなろう！", 160, 142, 17, "#c8281a", { a: "c", w: 300 }); K.p("店の 食べ物で 能力が 上がる．何が どれだけ 上がるかは「みせ」と「そだてる」で．合言葉は ゲームで 出すと ひとりでに 控える．", 12, 164, 298, 44, 12, "#3a2a1a", { lh: 1.28 }); }
  function play(V) { if (!inGame(V)) return title(); if (inShop(V)) return indoor(V); now(V); hint(V); status(V); bagBox(V); }

  // ---- ちず：7×5 のすごろく（1段ごとに向きが変わる） ----
  function cell(k) { var r = k / 7 | 0, c = k % 7; if (r & 1) c = 6 - c; return [2 + c * 45.3, 2 + r * 32.4]; }
  function map(V) {
    var g = DS.g, here = inGame(V) ? V.area : -1, s = spot >= 0 ? spot : Math.max(0, here), i = goal(V), G = GOAL[i], lv = save.hint[i] || 0, t = DS.tick, k;
    for (k = 0; k < 35; k++) { var c = cell(k), p = NK.areas[k].p, shop = NK.areas[k].x.some(function (e) { return e[1] >= 100 && e[1] !== 123; }), x0 = Math.max(0, Math.min(p[2] - 200, k === 28 ? 312 : k === 0 ? 0 : p[2] / 2 - 100)); if (k < 34) { var d = cell(k + 1); g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.moveTo(c[0] + 21, c[1] + 15); g.lineTo(d[0] + 21, d[1] + 15); g.stroke(); } }
    for (k = 0; k < 35; k++) { c = cell(k); p = NK.areas[k].p; shop = NK.areas[k].x.some(function (e) { return e[1] >= 100 && e[1] !== 123; }); x0 = Math.max(0, Math.min(p[2] - 200, k === 28 ? 312 : k === 0 ? 0 : p[2] / 2 - 100)); var on = k === s; K.box(c[0], c[1], 42.5, 29.5, 4, "#222", on ? "#ff3a1a" : shop ? "#ffd84a" : "#fff", on ? 3 : 2); street(k, x0, 200, c[0] + 2, c[1] + 2, 0.1925, 133, 14); if (shop) { K.box(c[0] + 2, c[1] + 18, 15, 10, 3, "#d8481a", "#fff", 0.8); K.t("店", c[0] + 9.5, c[1] + 18.6, 8, "#fff", { a: "c" }); } if (lv > 0 && k === G[2]) { K.box(c[0] + 27, c[1] - 1 + (t >> 2 & 1), 15, 15, 7.5, "#ffe23c", "#c8281a", 1.4); K.t("！", c[0] + 34.5, c[1] + 0.8 + (t >> 2 & 1), 11, "#c8281a", { a: "c" }); } if (k === here) { stand("kunio", c[0] + 21, c[1] + 31, 0.72, false); K.arrow(g, c[0] + 21, c[1] + 3 + (t >> 1 & 1), 1.57, 5, "#ffe23c"); } DS.hit("sp:" + k, c[0] - 1, c[1] - 1, 45, 32); }
    K.box(2, 165, 316, 46.5, 7, "#fff6e0", "#3a5a8a", 1.8); K.t(PLACE[s], 10, 168.5, 15, "#a01818", { w: 188 }); var R = here >= 0 && here !== s && route(here, s); K.t(here === s ? "いま ここ" : R ? "ここから " + R.n + "か所" : "", 312, 170, 12, "#3a5a8a", { a: "r", w: 100 });
    var L = NK.areas[s].x.filter(function (e) { return e[1] >= 100 && (e[1] !== 123 || save.secret); }); if (L.length) { var u = 10; L.forEach(function (e) { var w = Math.max(20, K.tw(SIGN[e[1] - 100], 11.5) + 8); plate(e[1] - 100, u + w / 2, 190, true); u += w + 5; }); } else K.t(s === 33 ? "3階の 扉から 入る 教室" : s === 7 ? "話を 聞ける 人が いる" : s === 14 ? "暗くて 先が 見えない" : s === 28 ? "学園の 入口" : s === 8 || s === 4 ? "寄り道の 場所" : "店は ない．ケンカの 場所", 10, 191, 12, "#5a4a3a", { w: 290 });
  }
  // ---- みせ ----
  function shopsOf(k) { return NK.areas[k].x.filter(function (e) { return e[1] >= 100; }).map(function (e) { return e[1] - 100; }); }
  function shops(V) {
    TOWN.forEach(function (q, i) { var on = i === town; K.box(2 + i * 39.6, 2, 38, 23, 6, on ? "#ffd84a" : "#fff6e0", on ? "#c8281a" : "#7a5a3a", on ? 2.4 : 1.2); K.t(q[1], 21 + i * 39.6, 7, 11.5, "#3a1a10", { a: "c", w: 34 }); DS.hit("tw:" + i, 1 + i * 39.6, 0, 40, 27); });
    var L = shopsOf(TOWN[town][0]), s = L[Math.min(shopSel, L.length - 1)];
    if (town === 7 && !save.secret) { K.box(2, 30, 316, 181, 8, "#2a2a4a", "#fff", 2); K.t("かくれた 店が ある", 160, 62, 20, "#ffe23c", { a: "c" }); K.p("場所と 品物を 知りたくない人は，見ないで おこう．", 40, 94, 240, 40, 13, "#fff", { a: "c" }); K.btn("secret", 90, 142, 140, 36, "見る", "#c8381a", "#fff", 17); return; }
    var w = Math.min(62, 236 / L.length); L.forEach(function (q, i) { var on = q === s; K.box(2 + i * w, 28, w - 2, 24, 6, on ? SIGNC[KIND[q]] : "#e8dcc8", on ? "#fff" : "#7a5a3a", on ? 2 : 1); K.t(SIGN[q], 1 + i * w + w / 2, 33, 12, on ? "#fff" : "#3a1a10", { a: "c", w: w - 7 }); DS.hit("sh:" + i, 1 + i * w, 27, w, 27); });
    if (town === 7) K.t("トンネルの 中ほど，かべに 入口が ある", 70, 33, 12, "#a01818", { w: 160 }); shelf(V, s, 57, 5);
  }
  // ---- そだてる ----
  var WHERE = null; function where(it) { if (!WHERE) { WHERE = {}; TOWN.forEach(function (q, i) { shopsOf(q[0]).forEach(function (s) { NK.shops[s][1].forEach(function (v) { (WHERE[v] || (WHERE[v] = [])).push([i, s]); }); }); }); } return WHERE[it] || []; }
  function best(st) { var L = []; NK.items.forEach(function (q, i) { if (i && q[2][st] && q[1] && where(i).some(function (w) { return w[0] !== 7 || save.secret; })) L.push(i); }); return L.sort(function (a, b) { return NK.items[b][2][st] / NK.items[b][1] - NK.items[a][2][st] / NK.items[a][1]; }); }
  function grow(V) {
    var on = inGame(V), M = money(V); ST.slice(0, 9).forEach(function (n, i) { var y = 2 + i * 23.3, sl = i === stat, v = V["s" + i]; K.box(2, y, 122, 22, 5, sl ? SC[i] : "#fff6e0", sl ? "#fff" : SC[i], sl ? 2 : 1.4); K.t(n, 8, y + 2.5, 11.5, sl ? "#fff" : "#3a1a10", { w: 70 }); K.bar(8, y + 15, 84, 4.5, on ? v / (i === 8 ? V.s9 : 63) : 0, sl ? "#ffe23c" : SC[i], "rgba(0,0,0,.2)"); K.t(on ? "" + v : "-", 119, y + 3, 15, sl ? "#fff" : SC[i], { a: "r" }); DS.hit("gr:" + i, 1, y - 0.5, 124, 23); });
    K.box(128, 2, 190, 30, 6, SC[stat], "#fff", 1.6); K.t(ST[stat] + "を 上げる", 134, 5, 13.5, "#fff", { w: 178 }); K.t(WHAT[stat] + "．おとくな 順", 134, 20, 10, "#fff", { w: 178 });
    var L = best(stat).slice(0, 5); L.forEach(function (it, i) { var q = NK.items[it], y = 35 + i * 28.6, w = where(it).filter(function (w) { return w[0] !== 7 || save.secret; })[0], can = !on || q[1] <= M; K.box(128, y, 190, 27, 5, can ? "#fff6e0" : "#e6dccf", "#7a5a3a", 1.1); K.t(iname(it), 133, y + 2, 12.5, "#3a1a10", { w: 108 }); K.t("+" + q[2][stat], 262, y + 2, 14, SC[stat], { a: "r" }); K.t(yen(q[1]), 314, y + 2.5, 12, can ? "#1a6a2a" : "#b8402a", { a: "r" }); K.t(TOWN[w[0]][1] + "・" + SIGN[w[1]], 133, y + 16, 9.5, "#7a5a3a", { w: 170 }); DS.hit("bu:" + w[0] + ":" + w[1], 128, y, 190, 28); });
    K.box(128, 179, 190, 32, 6, "#1a4a7a", "#fff", 1.2); K.p("体力が まんたんの ときに 食べると，あふれた分の 4分の1だけ 上限が のびる", 133, 181, 181, 28, 10.5, "#fff", { v: "m", lh: 1.25 });
  }
  // ---- メモ ----
  function memo(V) {
    var on = inGame(V), B = bag(V), g = DS.g; WAZA.forEach(function (q, i) { var x = 2 + (i & 1) * 159, y = 2 + (i >> 1) * 32, got = on && V.waza >> i & 1, have = on && B.indexOf(q[0]) >= 0, w = where(q[0])[0]; K.box(x, y, 157, 30, 6, got ? "#d8f0c8" : "#fff6e0", got ? "#1a8a4a" : "#7a5a3a", got ? 2.4 : 1.2); K.t(iname(q[0]), x + 6, y + 2.5, 12.5, "#a01818", { w: 100 }); K.t(got ? "使える" : have ? "読もう" : w ? TOWN[w[0]][1] : "", x + 152, y + 3.5, 10, got ? "#1a7a3a" : have ? "#c8381a" : "#7a5a3a", { a: "r", w: 44 }); K.t(q[1], x + 6, y + 17, 10.5, "#3a2a1a", { w: 146 }); });
    K.box(2, 99, 316, 112, 7, "#2a3a6a", "#fff", 2); K.t("合言葉の 控え", 10, 102.5, 13.5, "#ffe23c", { w: 110 }); var P = save.pw[pwSel];
    for (var i = 0; i < save.pw.length; i++) K.btn("pw:" + i, 200 + i * 29, 102, 26, 20, "" + (i + 1), i === pwSel ? "#ffd84a" : "#5a6a9a", i === pwSel ? "#7a2a10" : "#fff", 13);
    if (!P) { K.p("ゲームで START →「ぱすわーど」を 開くと，出た 合言葉を ここに ひとりでに 書きとめる．新しい 4つまで．", 16, 130, 288, 60, 14, "#fff", { lh: 1.4 }); if (!DS.ext) K.t("自前アプリで 使えます", 16, 192, 11, "#ffe23c"); return; }
    K.t(P.d + "　" + yen(P.m) + "　" + DS.tr(PLACE[P.a]), 10, 124, 11, "#c8d8ff", { w: 300 }); [["kunio", "くにお"], ["", "りき（ふたりの とき）"]].forEach(function (q, i) { K.box(6 + i * 153, 138, 149, 70, 6, "rgba(255,255,255,.12)"); K.t(q[1], 12 + i * 153, 140, 10.5, "#ffe23c", { w: 136 }); }); P.s.split("|").forEach(function (s, i) { g.font = "700 16.5px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff"; g.fillText(s, 14 + (i & 1) * 153, 166.5 + (i >> 1) * 18.5, 134); });      // 合言葉は訳さずにそのまま
  }
  DS.dbg = function () { var V = DS.V; return { goal: goal(V), money: money(V), shop: inShop(V) ? V.shop : -1, play: inGame(V), pw: save.pw, route: inGame(V) && route(V.area, GOAL[goal(V)][2]), bag: bag(V) }; };
  DS.start({
    assets: { art: "assets/art.png", town: "assets/town.png" }, update: update,
    init: function (V) { ["mode40", "mode41", "m36", "m3f", "area", "f44", "f45", "xl", "xh", "y", "two", "face", "s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "m0", "m1", "m2", "waza", "shop", "i0", "i1", "i2", "i3", "i4", "i5", "i6", "i7", "e2hp", "e3hp", "a2", "a3"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    draw: function (g, V) { if (msgT > 0) msgT--; K.begin(); bg(); [play, map, shops, grow, memo][tab](V); K.tabs(TABS, tab, { bg: "#1a3a6a", on: "#ffd84a", onT: "#a01818", off: "#c8381a", offT: "#fff", line: "#fff" }); },
    tap: function (id) {
      if (!id) return; var k = id.split(":"), v = +k[1]; if (k[0] === "tab") { tab = v; spot = -1; page = 0; if (v === 2 && inGame(DS.V)) TOWN.forEach(function (q, i) { if (q[0] === DS.V.area && i < 7) { town = i; shopSel = 0; } }); }
      else if (k[0] === "hint") { var i = goal(DS.V); save.hint[i] = (save.hint[i] || 0) >= v ? v - 1 : v; persist(); } else if (k[0] === "sp") spot = v; else if (k[0] === "tw") { town = v; shopSel = page = 0; } else if (k[0] === "sh") { shopSel = v; page = 0; } else if (k[0] === "page") page = (page + 1) % Math.ceil(NK.shops[inShop(DS.V) && tab === 0 ? DS.V.shop : shopsOf(TOWN[town][0])[shopSel]][1].length / 5); else if (k[0] === "gr") stat = v; else if (k[0] === "pw") pwSel = v; else if (k[0] === "secret") { save.secret = 1; persist(); }
      else if (k[0] === "go" || k[0] === "bu") { var s = k[0] === "go" ? v : +k[2]; TOWN.forEach(function (q, i) { var L = shopsOf(q[0]), j = L.indexOf(s); if (j >= 0) { town = i; shopSel = j; } }); page = 0; tab = 2; }
    }
  });
})();
