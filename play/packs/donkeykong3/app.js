/* ドンキーコング3 2画面目
 *  プレイ  … タイム（大きく），コングの高さメーター（上まで押し上げればクリア），花の残り，虫の残り
 *  きろく  … 記録帳      めんべつ … ラウンドごとの最高得点・最速クリア・ミス
 * 読むだけ（書き込みなし）．番地は games/donkeykong3/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "めんべつ"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "donkeykong3_ds", lastLife: true });
  var KTOP = 0x12, KBOT = 0x26, kPrev = -1, trend = 0, trendT = 0, bugs0 = 0;

  function score(V) { return REC.bcd(V.sc0) * 10000 + REC.bcd(V.sc1) * 100 + REC.bcd(V.sc2); }
  function on(V) { return V.attract === 0 && V.round >= 1; }
  function kong(V) { return V.kong & 0x7F; }
  function rname(r) { return "ラウンド " + r; }
  function update(V) {
    var o = on(V), s0 = REC.sess, ord0 = s0 ? s0.order : -1;
    REC.feed({ on: o, score: score(V), order: V.round, stage: V.round, name: rname(V.round), lives: V.lives });
    var s = REC.sess;
    if (o && s) {
      if (s.order !== ord0 || V.bugs > bugs0) bugs0 = V.bugs;
      var k = kong(V);
      if (kPrev >= 0 && k !== kPrev && Math.abs(k - kPrev) < 4) { trend = k < kPrev ? 1 : -1; trendT = 12; if (k < kPrev) REC.add("push", kPrev - k); }
      kPrev = k;
      if (V.round > (save.x.round || 0)) REC.max("round", V.round);
    } else kPrev = -1;
  }
  function flower(x, y, alive) {
    var g = DS.g;
    DS.rect(x + 7, y + 10, 2, 10, alive ? "n" : "d");
    if (alive) { g.fillStyle = "#f83800"; g.fillRect(x + 3, y + 2, 10, 8); g.fillRect(x + 5, y, 6, 12); g.fillStyle = "#f8d878"; g.fillRect(x + 6, y + 4, 4, 4); }
    else { g.fillStyle = "#404040"; g.fillRect(x + 4, y + 16, 8, 3); }
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess, live = V.round >= 1 && V.time > 0, i;
    var t = REC.bcd(V.time) * 100, low = live && t <= 1500, tc = !live ? "g" : low ? ((DS.tick >> 2) & 1 ? "r" : "y") : "c";
    REC.box(4, 4, 152, 64, "タイム");
    REC.rbig(live ? DS.pad(t, 4, "0") : "----", 146, 22, 4, tc);
    DS.sys(o ? "" : V.attract ? "デモ中／タイトル" : "", 12, 55, 9, "g");
    // 花
    REC.box(4, 70, 152, 50, "花");
    for (i = 0; i < 5; i++) flower(14 + i * 22, 90, !!V["f" + i]);
    DS.sys("のこり", 124, 88, 9, "w"); DS.rtext(String(V.flowers), 146, 102, V.flowers <= 2 ? "r" : "n");
    // 虫
    REC.box(4, 122, 152, 40, "虫（ぜんぶ倒してもクリア）");
    DS.bar(12, 140, 104, 12, V.bugs, Math.max(bugs0, V.bugs, 1), "o"); DS.rtext(String(V.bugs), 146, 142, "o");
    // このゲーム
    REC.box(4, 164, 152, 48, "");
    REC.row("やられた", s ? s.deaths : 0, 12, 170, 136, s && s.deaths ? "r" : "w");
    REC.row("このラウンドのタイム", o ? REC.time(REC.stageTime()) : "-", 12, 183, 136, "w");
    REC.row("最速クリア", REC.time(REC.stageRec(V.round).t), 12, 196, 136, "y");

    DS.frame(160, 4, 156, 34, "w");
    DS.sys(rname(V.round), 168, 7, 10, "o"); DS.sys("のこり", 250, 8, 9, "w"); DS.text(String(V.lives), 300, 10, "w");
    DS.sys("得点", 168, 21, 9, "g"); DS.rtext(DS.pad(score(V), 6, "0"), 308, 23, "w");
    // コングの高さ
    REC.box(160, 40, 156, 172, "コングの高さ");
    var tx = 176, ty = 62, th = 132, k = Math.max(KTOP, Math.min(KBOT, kong(V))), ky = ty + Math.round((k - KTOP) * th / (KBOT - KTOP));
    DS.rect(tx, ty, 26, th, "#181818"); DS.rect(tx, ty, 26, 8, "#806000"); DS.rect(tx, ty + th - 8, 26, 8, "#600000");
    DS.rect(tx + 12, ty, 2, ky - ty, "g");
    if (live) {
      var g = DS.g; g.fillStyle = "#c84c0c"; g.fillRect(tx + 4, ky - 6, 18, 14); g.fillStyle = "#fca044"; g.fillRect(tx + 8, ky - 3, 10, 6);
      DS.sys("ここまで押し上げればクリア", 208, ty - 2, 8, "y");
      DS.sys("ここまで下りるとアウト", 208, ty + th - 10, 8, "r");
      var pct = Math.round((KBOT - k) * 100 / (KBOT - KTOP));
      DS.sys("てっぺんまで あと", 212, 100, 10, "w"); REC.rbig(String(100 - pct), 280, 116, 3, pct > 70 ? "y" : "w"); DS.sys("%", 284, 128, 12, "w");
      if (trendT > 0) DS.sys(trend > 0 ? "▲ 押し上げ中" : "▼ 下りてくる", 212, 150, 10, trend > 0 ? "n" : "r");
    }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF"], daku: "none" },
    init: function (V) {
      var d = { sc0: 0, sc1: 0, sc2: 0, time: 0, attract: 1, round: 0, lives: 0, bugs: 0, flowers: 0, f0: 0, f1: 0, f2: 0, f3: 0, f4: 0, kong: 0x1C };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (trendT > 0) trendT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["最高ラウンド", save.x.round || 0, "c"]]);
      else REC.drawStages("ラウンドべつの記録", on(V) ? V.round : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
