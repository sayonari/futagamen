/* 記録のページ（rec.js が集めた記録を，明るい絵で見せる部品．rec.js を使う本で同じ物を置いている）
 *  RV.theme({card, line, ink, sub, accent, dark})  色
 *  RV.stages(いまの面, {名前: 絵})  面ごとの札（クリア・ミス・最高・最速）／ RV.summary([[見出し, 値, 絵], …])  全体の記録と最近のゲーム ／ RV.tap(id)
 */
window.RV = (function () {
  "use strict";
  var R = {}, T = { card: "#fffaf0", line: "#c8642c", ink: "#3a2410", sub: "#8a6a48", accent: "#d0246a", dark: "#7a2410", hi: "#ffe23c" }, page = 0, arm = 0;
  R.theme = function (t) { for (var k in t) T[k] = t[k]; };
  R.card = function (x, y, w, h, fill, line, lw) { K.box(x, y + 1.5, w, h, 7, "rgba(0,0,0,.28)"); K.box(x, y, w, h, 7, fill || T.card, line || T.line, lw || 1.6); };
  R.stages = function (cur, names, art) {
    var L = names, per = 8, pages = Math.max(1, Math.ceil(L.length / per)), n = Math.min(per, L.length), big = L.length <= 5, i; if (page >= pages) page = 0;
    if (big) { var h = Math.min(66, (206 - (L.length - 1) * 4) / L.length); for (i = 0; i < L.length; i++) row(L[i], 4, 4 + i * (h + 4), 312, h, String(cur) === String(L[i].k), art); return; }
    for (i = 0; i < per && page * per + i < L.length; i++) cell(L[page * per + i], 4 + (i & 1) * 158, 4 + (i >> 1) * 43, 154, 40, String(cur) === String(L[page * per + i].k), art);
    if (pages > 1) { K.btn("rec:prev", 90, 180, 40, 28, "◀", T.dark); K.t(page + 1 + " / " + pages, 160, 186, 14, T.pageInk || T.ink, { a: "c" }); K.btn("rec:next", 190, 180, 40, 28, "▶", T.dark); }
  };
  function row(s, x, y, w, h, on, art) {
    var e = REC.stageRec(s.k), m = y + h / 2; R.card(x, y, w, h, e.c ? "#e6ffd8" : T.card, on ? T.accent : T.line, on ? 3 : 1.6); K.t(s.name, x + 12, m - 13, 24, T.ink, { w: 74 }); if (art && art(s.k)) K.spr(art(s.k), x + 104, m, 1.5, { c: 1 });
    [["クリア", e.c, "#1a9a48"], ["ミス", e.d, "#d02818"], ["最高得点", e.s, T.ink], ["最速クリア", REC.time(e.t), T.accent]].forEach(function (q, i) { var X = x + [150, 188, 244, w - 10][i]; K.t(q[0], X, m - 17, 9.5, T.sub, { a: "r", w: 50 }); K.t("" + q[1], X, m - 4, 17, q[1] && q[1] !== "-" ? q[2] : "#b8a890", { a: "r", w: 54 }); });
  }
  function cell(s, x, y, w, h, on, art) {
    var e = REC.stageRec(s.k); R.card(x, y, w, h, e.c ? "#e6ffd8" : T.card, on ? T.accent : T.line, on ? 2.8 : 1.4); K.t(s.name, x + 8, y + 5, 14, T.ink, { w: 62 }); K.t("★" + e.c, x + 74, y + 6, 12, e.c ? "#e08a00" : "#c8b8a0", { w: 34 }); K.t("×" + e.d, x + 112, y + 6, 12, e.d ? "#d02818" : "#c8b8a0", { w: 34 });
    K.t("最高", x + 8, y + 24, 9, T.sub); K.t("" + e.s, x + 74, y + 22, 13, T.ink, { a: "r", w: 42 }); K.t("最速", x + 82, y + 24, 9, T.sub); K.t(REC.time(e.t), x + w - 7, y + 22, 13, T.accent, { a: "r", w: 42 });
  }
  R.summary = function (extra, label) {
    var s = REC.save, i, g = DS.g; if (arm > 0) arm--;
    R.card(4, 4, 184, 56, T.dark, T.hi, 2); K.t(label || "じぶんの最高", 14, 9, 11, T.hi, { w: 120 }); K.t("" + s.hi, 178, 22, 30, "#fff", { a: "r", w: 160 }); R.card(192, 4, 124, 56); K.t("いちばん先", 201, 9, 10, T.sub, { w: 80 }); K.t(s.bestName || "-", 308, 24, 18, T.ink, { a: "r", w: 106 }); K.t("あそんだ " + s.games + " 回　" + REC.secs(s.time), 308, 45, 9, T.sub, { a: "r", w: 106 });
    var n = extra.length, w = (312 - (n - 1) * 4) / n; extra.forEach(function (q, i) { var x = 4 + i * (w + 4); R.card(x, 65, w, 45); if (q[2]) K.spr(q[2], x + 16, 88, 1.35, { c: 1 }); K.t(q[0], x + w - 6, 69, 9.5, T.sub, { a: "r", w: w - (q[2] ? 36 : 12) }); K.t("" + q[1], x + w - 6, 84, 19, T.ink, { a: "r", w: w - (q[2] ? 36 : 12) }); });
    R.card(4, 115, 312, 96); [["得点", 96], ["", 0], ["ミス", 232], ["時間", 300]].forEach(function (q) { if (q[0]) K.t(q[0], q[1], 119, 9, T.sub, { a: "r" }); }); K.t("とどいた所", 112, 119, 9, T.sub, { w: 80 });
    if (!s.hist.length) K.t("遊んだゲームが ここに ならびます", 160, 152, 12.5, T.sub, { a: "c", w: 290 }); s.hist.slice(0, 5).forEach(function (e, i) { var y = 131 + i * 15; if (!(i & 1)) K.box(9, y - 1, 302, 14.5, 4, "rgba(0,0,0,.06)"); K.t("" + e.s, 96, y, 12, e.s === s.hi && e.s ? T.accent : T.ink, { a: "r" }); K.t(e.n || "", 112, y, 12, T.ink, { w: 90 }); K.t("" + e.d, 232, y, 12, "#d02818", { a: "r" }); K.t(REC.secs(e.t), 300, y, 12, T.ink, { a: "r" }); });
  };
  R.tap = function (id) { if (id === "rec:next") page++; else if (id === "rec:prev") page = Math.max(0, page - 1); else return false; return true; };
  return R;
})();
