/* スパルタンX 2画面目
 *  プレイ  … 自分とボスの体力（大きなバーと数値），階（5 階ぶんの塔），残り時間，倒した敵の数，階ごとのやられた回数
 *  きろく  … 記録帳（ハイスコア，最高到達，プレイ回数，やられた回数，倒した数，最近のゲーム）
 *  かいべつ… 1〜5 階ごとの挑戦・クリア・ミス・最高得点・最速クリア
 * 読むだけ（書き込みなし）．番地は games/spartanx/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "かいべつ"], tab = +(DS.q.get("tab") || 0);
  var FL = [1, 2, 3, 4, 5].map(function (k) { return { k: k, name: k + "F" }; });
  var save = REC.init({ key: "spartanx_ds", stages: FL, onDeath: function (s) { var k = "d" + (s.stage - 1); s.x[k] = (s.x[k] || 0) + 1; } });   // 階ごとのやられた回数（このゲームぶん）
  var prevScore = -1, loop = 0, prevFloor = -1, msg = "", msgT = 0, HPMAX = 0x30;

  function score(V) { var s = 0; for (var i = 0; i < 6; i++) s = s * 10 + (V["sc" + i] & 15); return s; }
  function time(V) { return (V.t0 & 15) * 1000 + (V.t1 & 15) * 100 + (V.t2 & 15) * 10 + (V.t3 & 15); }
  function on(V) { return V.mode >= 1 && V.mode <= 4 && V.demo === 0 && V.floor < 5; }
  function hp(v) { return v > HPMAX ? 0 : v; }             // やられると $FF になる
  function update(V) {
    var o = on(V), sc = score(V);
    if (o) {
      if (!REC.sess) { loop = 0; prevFloor = V.floor; }
      if (prevFloor === 4 && V.floor === 0) loop++;        // 5 階を終えると 1 階へ戻る（2 周め）
      prevFloor = V.floor;
    }
    REC.feed({ on: o, score: sc, order: loop * 5 + V.floor, stage: V.floor + 1, name: (loop ? (loop + 1) + "周め " : "") + (V.floor + 1) + "F", lives: V.lives });
    var s = REC.sess;
    if (o && s && V.mode === 2 && prevScore >= 0) {
      var d = sc - prevScore;
      if (d >= 100 && d <= 900) { s.x.kill = (s.x.kill || 0) + 1; REC.add("kill"); REC.max("kill1", s.x.kill); msg = "たおした！ +" + d; msgT = 12; }
      else if (d >= 1000) { s.x.big = (s.x.big || 0) + 1; REC.add("big"); msg = "+" + d; msgT = 25; }
    }
    prevScore = o ? sc : -1;
  }
  function hpBar(label, v, x, y, c) {
    var val = hp(v), low = val <= 12;
    DS.sys(label, x, y, 10, "y");
    DS.bar(x, y + 14, 188, 14, val, HPMAX, low ? ((DS.tick >> 2) & 1 ? "r" : c) : c);
    REC.rbig(String(val), x + 188, y - 3, 2, low ? "r" : "w"); if (v !== 0xFF) DS.sys("/" + HPMAX, x + 150 - (val > 9 ? 16 : 0), y + 2, 8, "g", "right");
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess, i;
    REC.box(4, 4, 204, 78, "");
    hpBar("じぶんの体力", o ? V.hp : 0, 12, 9, "r");
    hpBar("ボスの体力", o ? V.boss : 0, 12, 45, "o");
    if (o && V.hp === 0xFF) DS.sys("やられた…", 110, 10, 10, (DS.tick >> 2) & 1 ? "r" : "w");
    // 残り時間
    REC.box(4, 84, 204, 46, "のこり時間");
    var t = time(V), tl = o && t <= 300;
    REC.rbig(o ? DS.pad(t, 4, "0") : "----", 150, 98, 3, !o ? "g" : tl ? ((DS.tick >> 2) & 1 ? "r" : "y") : "c");
    DS.sys(tl ? "いそげ！" : "", 156, 110, 10, "r");
    // このゲーム
    REC.box(4, 132, 204, 80, "このゲーム");
    var x = s ? s.x : {};
    REC.row("たおした敵", x.kill || 0, 12, 147, 188, "n");
    REC.row("やられた", s ? s.deaths : 0, 12, 160, 188, s && s.deaths ? "r" : "w");
    REC.row("この階のタイム", o ? REC.time(REC.stageTime()) : "-", 12, 173, 188, "w");
    REC.row("この階の最速", REC.time(REC.stageRec(V.floor + 1).t), 12, 186, 188, "y");
    DS.text("SCORE", 12, 200, "g"); DS.rtext(DS.pad(score(V), 6, "0"), 200, 200, "w");
    if (msgT > 0) { DS.rect(100, 134, 104, 12, "#000"); DS.sys(msg, 200, 135, 10, (DS.tick >> 1) & 1 ? "y" : "w", "right"); }
    // 右：塔（5 階）と，階ごとのやられた回数
    REC.box(210, 4, 106, 208, "塔");
    DS.sys("のこり", 256, 9, 9, "w"); DS.text(String(Math.max(0, V.lives - 1)), 300, 10, "w");
    if (loop) DS.sys((loop + 1) + " 周め", 218, 22, 9, "p");
    DS.sys("ミス", 308, 24, 8, "g", "right");
    for (i = 4; i >= 0; i--) {
      var y = 36 + (4 - i) * 34, cur = o && V.floor === i, done = o && i < V.floor, dn = s && s.x["d" + i] || 0, life = REC.stageRec(i + 1).d;
      DS.rect(218, y, 62, 30, cur ? "#803020" : done ? "#404080" : "#202020"); DS.rect(218, y, 62, 2, "o");
      REC.big((i + 1) + "F", 224, y + 9, 2, cur ? "y" : done ? "c" : "g");
      if (cur && (DS.tick >> 2) & 1) DS.sys("◀", 266, y + 10, 10, "w");
      DS.rtext(String(dn), 308, y + 6, dn ? "r" : "g"); DS.sys("通算" + life, 308, y + 18, 7, "g", "right");
    }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789A\u0000CDEF", "GHI.-LMNOP\u0000RSTUV", "\u0000\u0000Y"], daku: "none" },
    init: function (V) {
      var d = { mode: 0, demo: 0, floor: 0, lives: 0, hp: 0, boss: 0, sc0: 0, sc1: 0, sc2: 0, sc3: 0, sc4: 0, sc5: 0, t0: 0, t1: 0, t2: 0, t3: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["たおした敵の合計", save.x.kill || 0, "n"], ["1ゲームでたおした数", save.x.kill1 || 0, "n"]]);
      else REC.drawStages("階べつの記録", on(V) ? V.floor + 1 : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
