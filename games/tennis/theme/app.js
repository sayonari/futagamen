/* テニス 2画面目
 *  スコア   … スコアボード（セットごとのゲーム数，いまのポイント，サーブ権，何本めのサーブか）
 *  とうけい … この試合の統計（とったポイント・ゲーム，キープ／ブレーク，連続ポイント）
 *  きろく   … 対戦記録（勝ち負け，セットごとのゲーム数）
 * 読むだけ（書き込みなし）．番地は games/tennis/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["スコア", "とうけい", "きろく"], tab = +(DS.q.get("tab") || 0);
  var PT = ["0", "15", "30", "40"], ROMAN = ["I", "II", "III"];
  var save = DS.load("tennis_ds", null) || {};
  (function () { var d = { win: 0, lose: 0, hist: [], pts: [0, 0], games: [0, 0], cur: null }; for (var k in d) if (!(k in save)) save[k] = d[k]; })();
  var m = save.cur, prev = null, lastLeft = 2, rally = 0, dirty = false, msg = "", msgT = 0;
  function newMatch() { m = { p: [0, 0], g: [0, 0], keep: [0, 0], brk: [0, 0], fault: [0, 0], df: [0, 0], run: [0, 0], best: [0, 0], sets: [[0, 0], [0, 0], [0, 0]], done: 0, t0: Date.now() }; dirty = true; }
  function on(V) { return V.lv === 4 && V.set < 3; }      // $43 はレベル選びの画面から 4 になる（タイトルでは 0）
  function games(V) { return [[V.y1, V.c1], [V.y2, V.c2], [V.y3, V.c3]]; }
  function flush() { save.cur = m; DS.save("tennis_ds", save); dirty = false; }
  function point(who) {
    m.p[who]++; m.run[who]++; m.run[1 - who] = 0; if (m.run[who] > m.best[who]) m.best[who] = m.run[who];
    save.pts[who]++; dirty = true; msg = (who ? "COM" : "YOU") + " のポイント"; msgT = 25;
  }
  function update(V) {
    var o = on(V);
    if (!o) { prev = null; if (dirty) flush(); return; }
    var G = games(V), i, w, tot = 0;
    for (i = 0; i < 3; i++) tot += (G[i][0] & 15) + (G[i][1] & 15);
    var fresh = tot === 0 && V.yp === 0 && V.cp === 0 && V.set === 0;
    if (m && m.done) { if (fresh) newMatch(); else { prev = null; return; } }      // 終わった試合は，次の試合が始まるまで残す
    if (!m || (fresh && (m.p[0] + m.p[1] > 0))) newMatch();
    if (prev) {
      var gw = -1;
      for (i = 0; i < 3; i++) for (w = 0; w < 2; w++) if ((G[i][w] & 15) > (prev.G[i][w] & 15)) gw = w;
      if (gw >= 0) {                                  // ゲームが決まった（最後のポイントもここで数える）
        point(gw); m.g[gw]++; save.games[gw]++;
        if (prev.srv === gw) m.keep[gw]++; else m.brk[gw]++;
        msg = (gw ? "COM" : "YOU") + " がゲームをとった"; msgT = 40;
      } else {
        if (V.yp > prev.yp) point(0);
        if (V.cp > prev.cp) point(1);
      }
    }
    for (i = 0; i < 3; i++) m.sets[i] = [G[i][0], G[i][1]];
    var sw = [0, 0]; for (i = 0; i < 3; i++) { if (G[i][0] & 0x80) sw[0]++; if (G[i][1] & 0x80) sw[1]++; }
    if (!m.done && (sw[0] >= 2 || sw[1] >= 2)) {      // 2 セット先取で試合終了
      m.done = 1; var won = sw[0] >= 2;
      if (won) save.win++; else save.lose++;
      save.hist.unshift({ w: won ? 1 : 0, s: m.sets.map(function (s) { return [s[0] & 15, s[1] & 15]; }), n: sw[0] + sw[1], p: m.p.slice() }); save.hist = save.hist.slice(0, 7);
      flush();
    }
    prev = { G: G, yp: V.yp, cp: V.cp, srv: V.srv, left: V.left };
  }
  function ptText(a, b) { if (a >= 3 && b >= 3) return a === b ? "40" : a > b ? "AD" : "-"; return PT[a] || String(a); }
  function big(str, x, y, k, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(k, k); DS.text(str, 0, 0, c); g.restore(); }
  function rbig(str, rx, y, k, c) { big(str, rx - DS.textW(str) * k, y, k, c); }
  function box(x, y, w, h, t) { DS.frame(x, y, w, h, "w"); if (t) DS.sys(t, x + 8, y + 5, 10, "y"); }
  function drawScore(V) {
    var o = on(V), G = o ? games(V) : (m ? m.sets : [[0, 0], [0, 0], [0, 0]]), i, w;
    box(4, 4, 312, 110, "スコアボード");
    var fin = m && m.done;
    DS.sys(fin ? "試合終了" : o ? "第 " + (V.set + 1) + " セット" : "ゲームをはじめてね", 308, 9, 10, fin ? "y" : o ? "c" : "g", "right");
    for (i = 0; i < 3; i++) DS.ctext(ROMAN[i], 150 + i * 36, 26, o && V.set === i ? "y" : "g");
    DS.sys("ポイント", 286, 24, 9, "g", "center");
    for (w = 0; w < 2; w++) {
      var y = 44 + w * 34, serving = o && (V.srv & 1) === w;
      DS.rect(10, y - 4, 300, 30, w ? "#101830" : "#301810");
      big(w ? "COM" : "YOU", 34, y + 2, 2, w ? "c" : "o");
      if (serving) { DS.g.fillStyle = "#d8f858"; DS.g.beginPath(); DS.g.arc(22, y + 10, 5, 0, 6.3); DS.g.fill(); }
      for (i = 0; i < 3; i++) {
        var v = G[i][w], shown = o ? i <= V.set : (v & 15) + (G[i][1 - w] & 15) > 0;
        if (shown) big(String(v & 15), 142 + i * 36, y + 2, 2, v & 0x80 ? "y" : "w");
        else DS.ctext("-", 150 + i * 36, y + 6, "d");
      }
      DS.rect(258, y - 2, 50, 26, "#000");
      var p = o ? (w ? ptText(V.cp, V.yp) : ptText(V.yp, V.cp)) : "";
      if (p) rbig(p, 304, y + 2, 2, "n");
    }
    if (o && V.yp >= 3 && V.cp >= 3) DS.sys(V.yp === V.cp ? "デュース" : "アドバンテージ", 160, 100, 9, "y", "center");
    box(4, 116, 154, 96, "サーブ");
    if (o) {
      DS.sys((V.srv & 1) ? "COM のサーブ" : "YOU のサーブ", 12, 134, 12, (V.srv & 1) ? "c" : "o");
      DS.sys(V.left === 2 ? "1 本め（ファースト）" : V.left === 1 ? "2 本め（セカンド）" : "ラリー中", 12, 154, 11, V.left === 1 ? "r" : "w");
      if (V.left === 1) DS.sys("もう 1 回 フォールトで相手の点", 12, 172, 9, "g");
      DS.sys("黄色い丸＝サーブ権", 12, 194, 9, "g");
    } else DS.sys("-", 12, 134, 12, "g");
    box(162, 116, 154, 96, "この試合");
    if (m) {
      DS.sys("YOU", 248, 121, 9, "o", "right"); DS.sys("COM", 304, 121, 9, "c", "right");
      var rows = [["ポイント", m.p], ["ゲーム", m.g], ["キープ", m.keep], ["ブレーク", m.brk]];
      for (i = 0; i < rows.length; i++) { DS.sys(rows[i][0], 170, 136 + i * 14, 10, "w"); DS.rtext(String(rows[i][1][0]), 248, 138 + i * 14, "w"); DS.rtext(String(rows[i][1][1]), 304, 138 + i * 14, "w"); }
      DS.sys("通算 " + save.win + " 勝 " + save.lose + " 敗", 170, 196, 10, "c");
    }
    if (msgT > 0) { DS.rect(60, 100, 200, 12, "#000"); DS.sys(msg, 160, 100, 10, (DS.tick >> 1) & 1 ? "y" : "w", "center"); }
  }
  function drawStat() {
    box(4, 4, 312, 208, "この試合の統計");
    if (!m) { DS.sys("まだ試合がありません", 160, 100, 10, "g", "center"); return; }
    big("YOU", 170, 22, 2, "o"); big("COM", 250, 22, 2, "c");
    var tp = m.p[0] + m.p[1];
    var rows = [["とったポイント", m.p], ["とったゲーム", m.g], ["サービスキープ", m.keep], ["ブレーク", m.brk], ["連続ポイント（最多）", m.best], ["連続ポイント（いま）", m.run]];
    for (var i = 0; i < rows.length; i++) {
      var y = 50 + i * 22; DS.rect(10, y + 15, 300, 1, "d");
      DS.sys(rows[i][0], 12, y, 10, "w"); rbig(String(rows[i][1][0]), 216, y - 2, 2, "w"); rbig(String(rows[i][1][1]), 296, y - 2, 2, "w");
    }
    DS.sys("ポイントの割合", 12, 190, 10, "w");
    DS.rect(110, 190, 196, 12, "#101830"); if (tp) DS.rect(110, 190, Math.round(196 * m.p[0] / tp), 12, "o");
    if (tp) DS.sys(Math.round(100 * m.p[0] / tp) + "%", 114, 191, 9, "k");
  }
  function drawRec() {
    box(4, 4, 312, 56, "対戦記録");
    big(String(save.win), 60, 26, 3, "n"); DS.sys("勝", 60 + String(save.win).length * 24 + 4, 36, 12, "w");
    big(String(save.lose), 140, 26, 3, "r"); DS.sys("敗", 140 + String(save.lose).length * 24 + 4, 36, 12, "w");
    DS.sys("とったポイント " + save.pts[0] + "／とられた " + save.pts[1], 308, 24, 9, "g", "right");
    DS.sys("とったゲーム " + save.games[0] + "／とられた " + save.games[1], 308, 38, 9, "g", "right");
    box(4, 62, 312, 150, "最近の試合");
    DS.sys("セット I", 150, 68, 9, "g", "right"); DS.sys("II", 200, 68, 9, "g", "right"); DS.sys("III", 250, 68, 9, "g", "right"); DS.sys("ポイント", 308, 68, 9, "g", "right");
    if (!save.hist.length) DS.sys("2 セットとって試合が終わると，ここに残ります", 160, 130, 10, "g", "center");
    for (var i = 0; i < save.hist.length && i < 7; i++) {
      var e = save.hist[i], y = 84 + i * 17;
      DS.text(String(i + 1), 12, y + 2, "g"); DS.sys(e.w ? "勝ち" : "負け", 30, y, 11, e.w ? "n" : "r");
      for (var k = 0; k < 3; k++) if (k < e.n) DS.rtext(e.s[k][0] + "-" + e.s[k][1], 150 + k * 50, y + 2, e.s[k][0] > e.s[k][1] ? "w" : "g");
      DS.rtext(e.p[0] + "-" + e.p[1], 308, y + 2, "w");
    }
  }
  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDE", "G\u0000I\u0000\u0000LMNOP\u0000RSTUV", "W\u0000Y"], daku: "none" },
    init: function (V) { var d = { lv: 0, set: 0, y1: 0, y2: 0, y3: 0, c1: 0, c2: 0, c3: 0, yp: 0, cp: 0, srv: 0, left: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawScore(V); else if (tab === 1) drawStat(); else drawRec();
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
})();
