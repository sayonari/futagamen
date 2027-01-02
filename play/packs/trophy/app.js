/* Trophy（2020 The 6502 Collective．ロックマンふうの新作アクション）2画面目
 *  プレイ   … いまの面（大きく），残機，この面でやられた回数・この面の時間，合計
 *  めんべつ … 面ごとの挑戦・クリア・ミス・最速クリア
 * 読むだけ（書き込みなし）．体力と得点の番地は見つけていない．番地は games/trophy/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "めんべつ"], tab = +(DS.q.get("tab") || 0);
  // 面の番号 $06A1：0＝CARNIVAL，1＝QUARRY は画面で確認．2・3 は面えらびの絵の並びからの推定で名前は未確認
  var NAMES = ["CARNIVAL", "QUARRY", "STAGE 3", "STAGE 4"], STAGES = [];
  for (var i0 = 0; i0 < 4; i0++) STAGES.push({ k: i0, name: NAMES[i0] });
  var save = REC.init({ key: "trophy_ds", stages: STAGES, offWait: 30, hiLabel: "－", scoreLabel: "－", gainLabel: "－" });
  var seq = 0, lastStage = -1;
  function started(V) { return V.room !== 0 || (V.lives > 0 && V.lives !== 0xFF); }
  function inStage(V) { return V.room !== 0 && V.room !== 0xFF; }
  function sname(V) { return NAMES[V.stage] || "STAGE " + (V.stage + 1); }
  function update(V) {
    // 残機：3→2→1→0．0 でやられると $FF（GAME OVER）．$FF を −1 と見なして「減った」に数える
    // 面が変わっても「クリア」とは数えない（クリアを見分ける番地が分からないため）．order を下げていくと記録帳は面の切りかえだけを追う
    if (V.stage !== lastStage) { lastStage = V.stage; seq--; }
    REC.feed({ on: started(V), score: 0, order: seq, stage: V.stage, name: sname(V), lives: V.lives === 0xFF ? -1 : V.lives, keep: true });
  }
  function drawPlay(V) {
    var o = started(V), s = REC.sess, over = V.lives === 0xFF, rec = REC.stageRec(V.stage);
    REC.box(4, 4, 312, 70, "いまの面");
    DS.sys(o ? sname(V) : "-", 160, 24, 30, over ? "r" : inStage(V) ? "c" : "g", "center");
    DS.sys(!o ? "START GAME ではじめてね" : over ? "GAME OVER（CONTINUE できます）" : inStage(V) ? "" : "面えらび／切りかえ中", 160, 58, 10, "g", "center");
    REC.box(4, 76, 154, 64, "のこり");
    for (var i = 0; i < 5; i++) DS.sys(o && !over && i < V.lives ? "●" : "・", 16 + i * 18, 98, 16, "y");
    DS.sys(o && !over ? "× " + V.lives : "-", 150, 96, 18, V.lives === 0 && o ? "r" : "y", "right");
    DS.sys(o && V.lives === 0 ? "さいごの 1 人！" : "", 150, 124, 10, "r", "right");
    REC.box(162, 76, 154, 64, "この面");
    DS.sys("やられた", 170, 96, 10, "w"); DS.sys(String(rec.d), 308, 92, 16, rec.d ? "o" : "w", "right");
    DS.sys("時間", 170, 118, 10, "w"); DS.sys(s && inStage(V) ? REC.time(REC.stageTime()) : "-", 308, 114, 16, "c", "right");
    REC.box(4, 142, 312, 70, "これまで");
    DS.sys("やられた回数（合計）", 12, 162, 10, "w"); DS.sys(String(save.deaths), 150, 158, 16, save.deaths ? "o" : "w", "right");
    DS.sys("このゲームで", 170, 162, 10, "w"); DS.sys(String(s ? s.deaths : 0), 308, 158, 16, "w", "right");
    for (var k = 0; k < 4; k++) { var r = REC.stageRec(k); DS.sys(NAMES[k] + " " + r.d, 12 + k * 78, 190, 9, k === V.stage && o ? "y" : r.d ? "o" : "g"); }
  }
  DS.start({
    init: function (V) { var d = { room: 0, stage: 0, lives: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V); else REC.drawStages("面べつの記録", started(V) ? V.stage : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
