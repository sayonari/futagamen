/* シティコネクション 2画面目
 *  プレイ  … 塗った距離（KM．大きく），オイル缶の数，残り，得点，面のタイム
 *  きろく  … 記録帳      めんべつ … ステージごとの記録
 * 読むだけ（書き込みなし）．番地は games/cityconnection/NOTES.md（「塗った割合」は，面ごとの全長が分からず出せていない）
 */
(function () {
  "use strict";
  var U = DS.tag === "us" ? "MI" : "KM";      // 米国版の画面はマイル表示（数は同じ）
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "めんべつ"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "cityconnection_ds", lastLife: true });
  var oilPrev = -1;

  function score(V) { return (V.sch * 256 + V.sc) * 100; }
  function km(V) { return V.kmh * 256 + V.km; }
  function on(V) { return V.title === 0 && V.demo === 0 && V.stage >= 1 && V.lives !== 0xFF; }
  function update(V) {
    var o = on(V);
    REC.feed({ on: o, score: score(V), order: V.stage, stage: V.stage, name: "ステージ " + V.stage, lives: V.lives });
    var s = REC.sess;
    if (o && s) {
      if (oilPrev >= 0 && V.oil > oilPrev) REC.add("oilGot", V.oil - oilPrev);
      if (oilPrev >= 0 && V.oil < oilPrev) { REC.add("oilUsed", oilPrev - V.oil); s.x.used = (s.x.used || 0) + oilPrev - V.oil; }
      oilPrev = V.oil; REC.max("km", km(V)); REC.max("oilMax", V.oil);
    } else oilPrev = -1;
  }
  function can(x, y, has) {
    var g = DS.g; g.fillStyle = has ? "#f83800" : "#303030"; g.fillRect(x, y + 3, 10, 13); g.fillStyle = has ? "#f8d878" : "#404040"; g.fillRect(x + 2, y, 4, 3); g.fillRect(x + 2, y + 7, 6, 4);
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess, live = o || V.demo !== 0, i;
    REC.box(4, 4, 200, 76, "ぬった距離");
    REC.rbig(live ? String(km(V)) : "-", 150, 24, 5, "c"); DS.text(U, 156, 48, "c");
    DS.sys(V.demo ? "デモ中" : o ? "これまでの最高 " + (save.x.km || 0) + " " + U : "ゲームをはじめてね", 12, 66, 9, "g");
    DS.frame(208, 4, 108, 76, "w");
    DS.sys("ステージ", 216, 10, 10, "o"); DS.rtext(String(V.stage), 308, 12, "o");
    DS.sys("のこり", 216, 28, 10, "w"); DS.rtext(String(V.lives === 0xFF ? 0 : V.lives), 308, 30, "w");
    DS.sys("得点", 216, 46, 10, "g"); DS.rtext(String(score(V)), 308, 48, "w");
    REC.box(4, 82, 312, 62, "オイル缶");
    for (i = 0; i < 20; i++) can(14 + i * 13, 102, live && i < V.oil);
    REC.rbig(String(live ? V.oil : 0), 308, 104, 3, V.oil ? "o" : "r");
    DS.sys(live && V.oil === 0 ? "オイル缶がありません！" : "A ボタンで投げてパトカーをスピンさせる", 14, 126, 9, live && V.oil === 0 ? "r" : "g");
    REC.box(4, 146, 312, 66, "このゲーム");
    REC.row("やられた", s ? s.deaths : 0, 12, 162, 136, s && s.deaths ? "r" : "w");
    REC.row("つかったオイル缶", s && s.x.used || 0, 12, 176, 136, "o");
    REC.row("この面のタイム", o ? REC.time(REC.stageTime()) : "-", 170, 162, 136, "w");
    REC.row("この面の最速", REC.time(REC.stageRec(V.stage).t), 170, 176, 136, "y");
    REC.row("オイル缶を持った最高", save.x.oilMax || 0, 12, 192, 136, "o");
  }
  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { demo: 0, sc: 0, sch: 0, stage: 0, title: 0x80, lives: 0, oil: 0, km: 0, kmh: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["ぬった距離の最高", (save.x.km || 0) + U, "c"], ["ひろったオイル缶", save.x.oilGot || 0, "o"], ["つかったオイル缶", save.x.oilUsed || 0, "o"]]);
      else REC.drawStages("ステージべつの記録", on(V) ? V.stage : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
