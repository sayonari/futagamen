/* ギャラクシアン 2画面目（読むだけ．書き込みはしない）
 *  RADAR  … 編隊レーダー（残っている敵の並び），残りの数，撃った数・倒した数・命中率（下画面が数える），残機と面（ゲームの番地 $42・$59）
 *  RECORD … 自己ベスト，最高到達面，最近のゲーム
 */
(function () {
  "use strict";
  var W = 320, H = 240, KEY = "galaxian_ds", FULL = 46;
  var TABS = ["RADAR", "RECORD"], tab = +(DS.q.get("tab") || 0);
  function blank() { return { best: 0, bestStage: 0, games: [], kills: 0, shots: 0, bestRatio: 0, total: 0 }; }
  var save = DS.load(KEY, blank()), prev = null, sess = null, over = false;
  function flying(V) { return (V.bstate === 0 || V.bstate === 1) && V.by >= 8 && V.by < 200; }      // 自機の弾が飛んでいる（$44 が 0・1，弾の絵の Y が台の位置 200 より上）
  function ratio(h, s) { return s > 0 ? Math.min(100, h * 100 / s) : 0; }
  function lives(V) { return V.lives <= 9 ? V.lives : 0; }                                         // $42 はゲームオーバー後に別の用途で 60 から減っていく
  function persist() { DS.save(KEY, save); }
  function digits(V, p, n) { var s = 0; for (var i = 0; i < n; i++) s = s * 10 + (V[p + i] < 10 ? V[p + i] : 0); return s; }
  function score(V) { return digits(V, "d", 5); }
  function alive(V) { var n = 0; for (var c = 0; c < 10; c++) for (var b = 0; b < 6; b++) n += V["c" + c] >> b & 1; return n; }
  function playing(V) { return V.play === 1; }
  function num(str, x, y, size, c, align) {
    var g = DS.g; g.font = "bold " + size + "px 'Menlo','Courier New',monospace"; g.textBaseline = "top"; g.textAlign = align || "left";
    g.fillStyle = DS.COLORS[c] || c; g.fillText(str, x, y); g.textAlign = "left";
  }
  function update(V) {
    var play = playing(V), n = alive(V), sc = score(V);
    if (prev) {
      // 得点が 0 に戻った＝新しいゲーム（プレイ中の印 $6C はゲームオーバー後もしばらく 1 のまま）
      if (play && sess && sc < sess.score && sc === 0) { end(); }
      if (play && sess) {
        if (n < prev.n) { sess.kills += prev.n - n; save.kills += prev.n - n; }
        // 撃った数：弾が新しく飛び始めた（前は飛んでいなかった／前より下にある＝撃ち直した）
        if (flying(V) && (!prev.fly || V.by > prev.by + 8)) { sess.shots++; save.shots++; }
        if (sess.shots < sess.kills) { save.shots += sess.kills - sess.shots; sess.shots = sess.kills; }      // 0.1 秒より短い弾は見えないので，倒した数より少なくはしない
        if (V.lives <= 9 && prev.lives <= 9 && V.lives === prev.lives - 1) { sess.deaths++; save.total++; }
        if (V.lives > 9 && prev.lives <= 9) { sess.deaths++; save.total++; end(); over = true; }      // 最後の 1 機がやられた＝                 // ゲームオーバー
      }
      if (prev.play && !play && sess) end();
    }
    if (play) {
      if (over && sc === 0 && V.lives <= 9) over = false;
      if (!sess && !over) sess = { score: 0, stage: 1, kills: 0, shots: 0, deaths: 0 };
    }
    if (play && sess) {
      sess.score = sc; sess.stage = V.stage + 1;
      if (sc > save.best || sess.stage > save.bestStage) { save.best = Math.max(save.best, sc); save.bestStage = Math.max(save.bestStage, sess.stage); persist(); }
    }
    prev = { play: play, n: n, fly: flying(V), by: V.by, lives: V.lives };
  }
  function end() { if (!sess) return; var r = Math.round(ratio(sess.kills, sess.shots) * 10) / 10; if (sess.shots >= 30 && r > save.bestRatio) save.bestRatio = r;
    if (sess.score > 0 || sess.kills > 0) { save.games.unshift(sess); save.games.length = Math.min(save.games.length, 6); } sess = null; persist(); }
  DS.dbg = function () { return { sess: sess, games: save.games, best: save.best, kills: save.kills, over: over, total: save.total }; };

  function header(V) {
    var play = playing(V);
    DS.rect(0, 0, W, 24, "#000");
    DS.sys("SCORE", 4, 1, 8, "r"); num(DS.pad(score(V), 6, " "), 36, 0, 11, "w");
    DS.sys("HI", 4, 12, 8, "c"); num(DS.pad(Math.max(digits(V, "h", 5), save.best), 6, " "), 36, 11, 11, "w");
    var on = play && sess;
    DS.sys("残機", 96, 2, 10, "c"); num(on ? String(lives(V)) : "-", 120, 2, 18, "w");
    DS.sys("面", 146, 2, 10, "c"); num(on ? String(sess.stage) : "-", 160, 2, 18, "y");
    DS.sys("残りの敵", 196, 2, 10, "c"); num(on ? String(alive(V)) : "-", 240, 2, 18, "w");
    DS.sys("命中", 268, 1, 8, "c"); num(on && sess.shots ? ratio(sess.kills, sess.shots).toFixed(0) + "%" : "--", 316, 10, 11, "w", "right");
    DS.rect(0, 24, W, 1, "#404040");
  }
  var ROWC = ["#f8d878", "#f83800", "#f878f8", "#3cbcfc", "#3cbcfc", "#3cbcfc"];      // 上から：旗艦，赤，紫，青×3
  function drawRadar(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var play = playing(V), n = alive(V), c, b;
    DS.frame(4, 28, 312, 104, "w");
    DS.sys("編隊レーダー", 12, 32, 10, "c"); DS.sys("残っている敵の並び（飛んでいる敵も消えるまで数える）", 90, 33, 8, "g");
    for (c = 0; c < 10; c++) for (b = 0; b < 6; b++) {
      var on = play && (V["c" + c] >> b & 1), x = 36 + c * 25, y = 114 - b * 13;
      if (on) { DS.rect(x, y, 18, 10, ROWC[5 - b]); DS.rect(x + 4, y + 2, 3, 3, "#000"); DS.rect(x + 11, y + 2, 3, 3, "#000"); }
      else DS.rect(x + 7, y + 4, 4, 2, "#303030");
    }
    DS.frame(4, 135, 100, 77, "w");
    DS.sys("残り", 12, 139, 10, "c"); num(play ? String(n) : "-", 96, 150, 28, n <= 5 && play ? "r" : "w", "right"); DS.sys("/ " + FULL, 60, 182, 10, "g");
    DS.bar(12, 198, 84, 8, play ? FULL - n : 0, FULL, "#58d854");
    DS.frame(108, 135, 208, 77, "w");
    var sh = sess ? sess.shots : 0, kl = sess ? sess.kills : 0, r = ratio(kl, sh);
    DS.sys("撃った数", 116, 139, 10, "c"); num(sess ? String(sh) : "-", 196, 150, 20, "w", "right");
    DS.sys("倒した数", 216, 139, 10, "c"); num(sess ? String(kl) : "-", 306, 150, 20, "y", "right");
    DS.sys("命中率", 116, 178, 10, "c"); DS.bar(152, 178, 104, 12, r, 100, r >= 70 ? "#58d854" : r >= 40 ? "#f8d878" : "#f83800"); num(sh ? r.toFixed(1) + "%" : "--", 308, 176, 13, "w", "right");
    DS.sys("通算 " + save.kills + " 機 / " + save.shots + " 発　ベスト " + (save.bestRatio ? save.bestRatio.toFixed(1) + "%" : "−"), 116, 196, 8, "g");
  }
  function drawRecord(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 154, 62, "w"); DS.sys("自己ベスト", 12, 33, 10, "c"); num(String(save.best), 12, 46, 20, "y");
    DS.sys(save.bestStage ? "最高到達 " + save.bestStage + " 面" : "最高到達 −", 12, 72, 10, "w");
    DS.frame(162, 28, 154, 62, "w"); DS.sys("記録について", 170, 33, 10, "c");
    DS.sysWrap("撃った数は自機の弾の発射を，倒した数は編隊の減りを下画面が数えた値です（ゲームは数えていません）．面と残機はゲームの番地", 170, 45, 140, 8, "g", 10);
    DS.frame(4, 94, 312, 118, "w"); DS.sys("最近のゲーム", 12, 99, 10, "c");
    for (var i = 0; i < 6; i++) { var gm = save.games[i], y = 116 + i * 15; if (!gm) break; num(DS.pad(gm.score, 6), 12, y, 11, "w"); DS.sys(gm.stage + " 面　" + gm.kills + " 機" + (gm.shots ? " / " + gm.shots + " 発（" + ratio(gm.kills, gm.shots).toFixed(0) + "%）　ミス " + (gm.deaths || 0) : ""), 70, y, 9, "g"); }
    if (!save.games.length) DS.sys("まだありません", 12, 118, 9, "d");
  }
  DS.start({
    assets: {},
    init: function (V) {
      var d = { play: 0, lives: 0, stage: 0, bstate: 2, by: 200 }, i; for (i = 0; i < 10; i++) d["c" + i] = 0; for (i = 0; i < 5; i++) { d["d" + i] = 0; d["h" + i] = 0; }
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank();
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
    },
    update: update,
    draw: function (g, V) { [drawRadar, drawRecord][tab](V); header(V); DS.tabs(TABS, tab); },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
})();
