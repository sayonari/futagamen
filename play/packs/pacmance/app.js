/* パックマン チャンピオンシップ エディション（ファミコン版 2020）2画面目
 *  プレイ  … 残り時間（大きく），得点，得点のペース（1分あたり）と「このままだと何点で終わるか」の見こみ，自己ベストとの差，
 *            残機，直前に食べたドット1個の点（得点の増えかたから出す），このゲームでの1回の最高加点
 *  きろく  … 記録帳（ハイスコア，プレイ回数，やられた回数，最近のゲーム）
 *  モード  … NORMAL（5分）／EXTRA（3分）ごとの自己ベスト
 * 読むだけ（書き込みなし）．番地は games/pacmance/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "モード"], tab = +(DS.q.get("tab") || 0);
  var MODES = [{ k: 0, name: "NORMAL" }, { k: 1, name: "EXTRA" }];
  var save = REC.init({ key: "pacmance_ds", stages: MODES, gainLabel: "1ゲームの得点", offWait: 5 });
  var mode = 0, total = 300, prevScore = -1, dot = 0, bigGain = 0, lastGain = 0, gainT = 0, wasOn = false, bestAtStart = 0;

  function digits(V, p) { var n = 0; for (var i = 6; i >= 0; i--) n = n * 10 + (V[p + i] & 15); return n; }
  function score(V) { return digits(V, "s"); }
  function secs(V) { return V.tm * 60 + V.t1 * 10 + V.t0; }
  function on(V) { return V.on === 1; }
  function mmss(s) { return Math.floor(s / 60) + "'" + DS.pad(s % 60, 2, "0"); }

  function update(V) {
    var o = on(V), sc = score(V), t = secs(V);
    if (o && !wasOn) {                       // ゲーム開始：持ち時間でモードを見分ける（NORMAL＝5'00，EXTRA＝3'00）
      mode = t > 200 ? 0 : 1; total = mode ? 180 : 300; dot = 0; bigGain = 0; prevScore = sc; bestAtStart = save.x["b" + mode] || 0;
    }
    wasOn = o;
    REC.feed({ on: o, score: sc, order: mode, stage: mode, name: MODES[mode].name, lives: V.lives, keep: false });
    if (o && prevScore >= 0 && sc > prevScore) {
      var d = sc - prevScore;
      if (d <= 50) dot = d;                  // ドット1個の点（10〜50）
      else { lastGain = d; gainT = 30; if (d > bigGain) bigGain = d; }
    }
    if (o) REC.max("b" + mode, sc);
    prevScore = o ? sc : -1;
  }

  function drawPlay(V) {
    var o = on(V), sc = score(V), t = secs(V), s = REC.sess, best = save.x["b" + mode] || 0;
    // 残り時間
    var low = o && t <= 30, tc = !o ? "g" : low ? ((DS.tick >> 2) & 1 ? "r" : "y") : "c";
    REC.box(4, 4, 312, 62, "のこり時間");
    DS.sys(o ? MODES[mode].name : "", 308, 8, 10, "p", "right");
    DS.sys(o ? mmss(t) : "-'--", 160, 18, 34, tc, "center");
    DS.bar(12, 54, 296, 7, o ? t : 0, total, low ? "r" : "c");
    // 得点とペース
    REC.box(4, 68, 200, 96, "得点");
    DS.sys(DS.pad(sc, 7, "0"), 196, 80, 24, "w", "right");
    var el = Math.max(1, total - t), pace = o ? Math.round(sc * 60 / el) : 0, proj = o ? Math.round(sc + sc * t / el) : 0;
    DS.sys("ペース（1分あたり）", 12, 112, 10, "w"); DS.sys(o && el >= 5 ? String(pace) : "-", 196, 110, 12, "n", "right");
    DS.sys("このままだと", 12, 128, 10, "w"); DS.sys(o && el >= 15 ? String(proj) : "-", 196, 126, 12, "y", "right");
    var diff = sc - (bestAtStart || 0); best = bestAtStart;
    DS.sys("自己ベストとの差", 12, 145, 10, "w");
    DS.sys(best ? (diff >= 0 ? "+" + diff : String(diff)) : "-", 196, 143, 12, !best ? "g" : diff >= 0 ? "n" : "o", "right");
    // 右：残機ほか
    REC.box(208, 68, 108, 96, "パックマン");
    DS.sys("のこり", 216, 86, 10, "w"); DS.sys(String(V.lives), 308, 80, 20, V.lives === 0 && o ? "r" : "y", "right");
    DS.sys("やられた", 216, 112, 10, "w"); DS.sys(String(s ? s.deaths : 0), 308, 110, 12, s && s.deaths ? "r" : "w", "right");
    DS.sys("ドット1個", 216, 128, 10, "w"); DS.sys(dot ? dot + " 点" : "-", 308, 126, 12, "o", "right");
    DS.sys("最高の加点", 216, 145, 10, "w"); DS.sys(bigGain ? String(bigGain) : "-", 308, 143, 12, "p", "right");
    // 下：記録
    REC.box(4, 166, 312, 46, "自己ベスト");
    for (var i = 0; i < 2; i++) {
      var r = save.x["b" + i] || 0;
      DS.sys(MODES[i].name, 12 + i * 156, 184, 10, o && mode === i ? "y" : "c"); DS.sys(r ? String(r) : "-", 148 + i * 156, 182, 12, "w", "right");
    }
    if (o) DS.sys("ゲーム内の HI " + digits(V, "h"), 12, 198, 9, "g");
    if (gainT > 0) DS.sys("+" + lastGain, 308, 198, 10, (DS.tick >> 1) & 1 ? "y" : "w", "right");
    if (!o) DS.sys(V.phase === 2 ? "けっか発表中" : "ゲームをはじめてね", 12, 198, 10, "g");
  }

  DS.start({
    init: function (V) {
      var d = { on: 0, phase: 0, lives: 3, t0: 0, t1: 0, tm: 5 }, i;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      for (i = 0; i < 7; i++) { if (!(("s" + i) in V)) V["s" + i] = 0; if (!(("h" + i) in V)) V["h" + i] = 0; }
    },
    update: update,
    draw: function (g, V) {
      if (gainT > 0) gainT--;
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["NORMAL ベスト", save.x.b0 || 0, "y"], ["EXTRA ベスト", save.x.b1 || 0, "y"]]);
      else REC.drawStages("モードべつの記録", on(V) ? mode : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id && id.indexOf("tab:") === 0) tab = +id.slice(4);
      else REC.tap(id);
    }
  });
})();
