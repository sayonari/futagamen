/* ドンキーコング 2画面目
 *  プレイ  … ボーナスタイマー（大きく），ハンマーの残り時間，高さメーター（いま何 m か），樽を飛び越えた数・ハンマーで壊した数
 *  きろく  … 記録帳（ハイスコア，最高到達，プレイ回数，やられた回数，最近のゲーム）
 *  めんべつ… 25m／75m／100m ごとの最高得点・最速クリア・ミス
 * 読むだけ（書き込みなし）．番地は games/donkeykong/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "めんべつ"], tab = +(DS.q.get("tab") || 0);
  var ZN = { 1: "25m", 2: "75m", 3: "100m" }, BASE = { 1: 0, 2: 50, 3: 75 };
  var save = REC.init({ key: "donkeykong_ds", stages: [{ k: 1, name: "25m" }, { k: 2, name: "75m" }, { k: 3, name: "100m" }] });
  var prevScore = -1, prevRv = 0, hamMax = 1, hamWas = false, hamEnd = 0, msg = "", msgT = 0;

  function score(V) { return REC.bcd(V.sc0) * 10000 + REC.bcd(V.sc1) * 100 + REC.bcd(V.sc2); }
  function on(V) { return V.frozen === 0 && V.demo === 0 && V.over === 0 && V.zone >= 1 && V.zone <= 3; }   // $4E はタイトルと GAME OVER 表示中だけ 1
  function ham(V) { return V.mstate === 0x0A; }
  function rivets(V) { var n = 0; for (var i = 0; i < 8; i++) if (V["rv" + i]) n++; return n; }
  function height(V) {                       // いまの高さ（m）．マリオの絵の縦位置から
    var f = Math.max(0, Math.min(1, (0xC7 - V.my) / (0xC7 - 0x20)));
    return BASE[V.zone] + Math.round(f * 25);
  }
  function update(V) {
    var o = on(V), sc = score(V);
    REC.feed({ on: o, score: sc, order: V.level * 3 + V.zone - 1, stage: V.zone, name: "L=" + (V.level + 1) + " " + ZN[V.zone], dead: V.mstate === 0xFF });
    var s = REC.sess;
    if (o && s) {
      var h = ham(V), d = sc - prevScore, rv = V.zone === 3 ? rivets(V) : 0;
      if (h && !hamWas) hamMax = Math.max(1, V.hammer);
      if (hamWas && !h) hamEnd = 5;
      if (hamEnd > 0) hamEnd--;
      if (prevScore >= 0 && d > 0 && V.mstate !== 0xFF) {
        if ((h || hamEnd > 0) && (d === 300 || d === 500 || d === 800)) { s.x.smash = (s.x.smash || 0) + 1; REC.add("smash"); msg = "こわした！ +" + d; msgT = 20; }
        else if (!h && d % 100 === 0 && d <= 300) {
          var j = d / 100 - Math.max(0, rv - prevRv);                // 100m ではボルトを外しても 100 点入る
          if (j > 0) { s.x.jump = (s.x.jump || 0) + j; REC.add("jump", j); REC.max("jump1", s.x.jump); msg = "とびこえた！"; msgT = 15; }
        }
      }
      hamWas = h; prevRv = rv;
      if (V.level + 1 > (save.x.loop || 0)) REC.max("loop", V.level + 1);
    } else { hamWas = false; }
    prevScore = o ? sc : -1;
  }

  function drawPlay(V) {
    var o = on(V), s = REC.sess, demo = V.demo === 1, live = o || demo, i;
    // ボーナス
    var b = REC.bcd(V.bonus) * 100, low = live && b <= 1000, bc = !live ? "g" : low ? ((DS.tick >> 2) & 1 ? "r" : "y") : "c";
    REC.box(4, 4, 152, 70, "ボーナス");
    REC.rbig(live ? DS.pad(b, 4, "0") : "----", 146, 22, 4, bc);
    if (o) DS.sys(low ? "いそげ！" : "クリアすると得点に入ります", 12, 57, 9, low ? "r" : "g");
    else DS.sys(demo ? "デモ中" : "ゲームをはじめてね", 12, 57, 9, "g");
    // ハンマー
    var h = live && ham(V);
    REC.box(4, 76, 152, 50, "ハンマー");
    if (h) {
      var sec = (V.hammer * 11 / 60);
      DS.bar(12, 94, 136, 12, V.hammer, hamMax, V.hammer < 0x12 ? "r" : "o");
      DS.rtext(sec.toFixed(1), 100, 111, V.hammer < 0x12 ? "r" : "w"); DS.sys("秒くらい", 104, 109, 9, "w");
      DS.sys("のこり", 12, 109, 9, "w");
    } else { DS.bar(12, 94, 136, 12, 0, 1, "o"); DS.sys("もっていません", 12, 109, 9, "g"); }
    // このゲーム
    REC.box(4, 128, 152, 84, "このゲーム");
    var x = s ? s.x : {}, rec = REC.stageRec(V.zone);
    REC.row("樽をとびこえた", x.jump || 0, 12, 143, 136, "n");
    REC.row("ハンマーでこわした", x.smash || 0, 12, 156, 136, "o");
    REC.row("やられた", s ? s.deaths : 0, 12, 169, 136, s && s.deaths ? "r" : "w");
    REC.row("この面のタイム", o ? REC.time(REC.stageTime()) : "-", 12, 182, 136, "w");
    REC.row("この面の最速", REC.time(rec.t), 12, 195, 136, "y");
    if (msgT > 0) { DS.rect(8, 130, 144, 12, "#000"); DS.sys(msg, 12, 131, 10, (DS.tick >> 1) & 1 ? "y" : "w"); }

    // 右上：面と得点
    DS.frame(160, 4, 156, 34, "w");
    DS.text("L=" + (V.level + 1), 168, 10, "w"); DS.text(live ? ZN[V.zone] || "" : "", 208, 10, "o");
    DS.sys("のこり", 250, 8, 9, "w"); DS.text(String(V.lives), 300, 10, "w");
    DS.text("SCORE", 168, 23, "g"); DS.rtext(DS.pad(score(V), 6, "0"), 308, 23, "w");
    // 高さメーター
    REC.box(160, 40, 156, 172, "高さメーター");
    var tx = 176, ty = 60, th = 144, g = DS.g;
    function yOf(m) { return ty + th - Math.round(m * th / 100); }
    DS.rect(tx, ty, 22, th, "#181818");
    var seg = [[0, 25, 1], [50, 75, 2], [75, 100, 3]];
    for (i = 0; i < 3; i++) {
      var z = seg[i][2], done = live && (z < V.zone), cur = live && z === V.zone;
      DS.rect(tx + 1, yOf(seg[i][1]) + 1, 20, yOf(seg[i][0]) - yOf(seg[i][1]) - 1, done ? "#a02050" : cur ? "#602040" : "#301020");
      DS.text(ZN[z], tx + 28, yOf(seg[i][1]) + 2, cur ? "y" : done ? "p" : "g");
      var r = REC.stageRec(z); if (r.c) DS.sys("クリア " + r.c + " 回", tx + 28, yOf(seg[i][1]) + 12, 9, "g");
    }
    DS.sys("(50m は", tx + 28, yOf(48), 8, "d"); DS.sys(" ファミコン版に無い)", tx + 28, yOf(48) + 10, 8, "d");
    for (i = 0; i <= 100; i += 25) DS.rect(tx - 4, yOf(i), 4, 1, "g");
    if (live && ZN[V.zone]) {
      var m = height(V), my = yOf(m);
      DS.rect(tx - 2, my - 1, 26, 3, (DS.tick >> 2) & 1 ? "r" : "w");
      DS.sys("いま", 252, 58, 10, "w"); REC.rbig(String(m), 298, 72, 3, "y"); DS.text("M", 300, 88, "y");
    }
    DS.sys("最高 " + (save.bestName || "-"), 228, 196, 9, "c");
    if (V.zone === 3 && live) DS.sys("ボルト " + rivets(V) + "/8", 252, 106, 10, "o");
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var d = { sc0: 0, sc1: 0, sc2: 0, bonus: 0, hammer: 0, frozen: 1, started: 0, zone: 1, level: 0, lives: 0, demo: 0, mstate: 0, my: 0xC7, mx: 0, over: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["樽ジャンプ合計", save.x.jump || 0, "n"], ["1ゲームの樽ジャンプ", save.x.jump1 || 0, "n"], ["ハンマーでこわした", save.x.smash || 0, "o"]]);
      else REC.drawStages("面べつの記録", on(V) ? V.zone : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id && id.indexOf("tab:") === 0) tab = +id.slice(4);
      else REC.tap(id);
    }
  });
})();
