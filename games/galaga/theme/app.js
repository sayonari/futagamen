/* ギャラガ 2画面目（読むだけ．書き込みはしない）
 *  STATS  … ステージ，撃った数・当てた数・命中率（ゲームが数えている値），残機，得点，このステージの命中率
 *  CHALLENGE … チャレンジングステージ（3・7・11…）の命中数とパーフェクトの記録（命中数の番地 $C4）
 *  RECORD … 自己ベスト，最高ステージ，命中率の自己ベスト，ステージごとの命中率（今回），最近のゲーム
 */
(function () {
  "use strict";
  var W = 320, H = 240, KEY = "galaga_ds";
  var TABS = ["STATS", "CHALLENGE", "RECORD"], tab = +(DS.q.get("tab") || 0);
  function blank() { return { best: 0, bestStage: 0, bestRatio: 0, games: [], total: 0, ch: {}, perfects: 0, duals: 0 }; }
  var save = DS.load(KEY, blank()), prev = null, sess = null;
  function persist() { DS.save(KEY, save); }
  function digits(V, p, n) { var s = 0; for (var i = 0; i < n; i++) s = s * 10 + (V[p + i] < 10 ? V[p + i] : 0); return s; }
  function stage(V) { return digits(V, "st", 3); }
  function shots(V) { return digits(V, "sh", 4); }
  function hits(V) { return digits(V, "ht", 4); }
  function score(V) { return digits(V, "d", 7); }
  function ratio(h, s) { return s > 0 ? Math.min(100, h * 100 / s) : 0; }
  function playing(V) { return V.play === 1; }
  function isCh(st) { return st > 0 && st % 4 === 3; }
  function dual(V) { return V.pstate === 1; }                 // 自機の状態 $79：1＝デュアル（2 機ならんで 2 発ずつ撃つ）
  var chNow = null;                                          // いまのチャレンジングステージ：{ st, hits, done }
  function num(str, x, y, size, c, align) {
    var g = DS.g; g.font = "bold " + size + "px 'Menlo','Courier New',monospace"; g.textBaseline = "top"; g.textAlign = align || "left";
    g.fillStyle = DS.COLORS[c] || c; g.fillText(str, x, y); g.textAlign = "left";
  }
  function update(V) {
    var play = playing(V), st = stage(V), sh = shots(V), ht = hits(V), sc = score(V);
    if (prev) {
      if (play && !prev.play) sess = { score: 0, stage: 0, shots: 0, hits: 0, deaths: 0, per: [], s0: 0, h0: 0, cur: 0, ch: [], duals: 0 };
      if (play && prev.play && sess) {
        if (V.lives === prev.lives - 1) { sess.deaths++; save.total++; persist(); }
        if (dual(V) && !prev.dual) { sess.duals++; save.duals++; persist(); }
        if (st !== sess.cur && chNow) {   // チャレンジングステージが終わった：命中数を記録
          var c = save.ch[chNow.st] = save.ch[chNow.st] || { best: 0, n: 0, perfect: 0 };
          c.n++; c.best = Math.max(c.best, chNow.hits); if (chNow.hits === 40) { c.perfect++; save.perfects++; }
          sess.ch.push({ st: chNow.st, hits: chNow.hits }); chNow = null; persist();
        }
        if (st !== sess.cur) {            // ステージが変わった：前のステージの命中率を締める
          if (sess.cur > 0) sess.per.push({ st: sess.cur, s: sh - sess.s0, h: ht - sess.h0 });
          if (sess.per.length > 12) sess.per.shift();
          sess.cur = st; sess.s0 = sh; sess.h0 = ht;
        }
      }
      if (prev.play && !play && sess) {
        var r = Math.round(ratio(sess.hits, sess.shots) * 10) / 10;
        save.games.unshift({ score: sess.score, stage: sess.stage, shots: sess.shots, hits: sess.hits, deaths: sess.deaths, ch: sess.ch, duals: sess.duals }); chNow = null; save.games.length = Math.min(save.games.length, 6);
        if (sess.shots >= 50 && r > save.bestRatio) save.bestRatio = r;
        sess = null; persist();
      }
    }
    if (play) {
      if (!sess) sess = { score: 0, stage: 0, shots: 0, hits: 0, deaths: 0, per: [], s0: sh, h0: ht, cur: st, ch: [], duals: 0 };
      sess.score = sc; sess.stage = st; sess.shots = sh; sess.hits = ht;
      if (isCh(st)) {                     // 命中数 $C4 は結果表示のあと別の用途に使われるので，減り始めたら締める．40 を超える値は見ない
        if (!chNow || chNow.st !== st) chNow = { st: st, hits: 0, done: false };
        if (!chNow.done) { if (V.chits < chNow.hits) chNow.done = true; else if (V.chits <= 40) chNow.hits = V.chits; }
      } else chNow = null;
      if (sc > save.best || st > save.bestStage) { save.best = Math.max(save.best, sc); save.bestStage = Math.max(save.bestStage, st); persist(); }
    }
    prev = { play: play, lives: V.lives, dual: dual(V) };
  }
  DS.dbg = function () { return { sess: sess, games: save.games, best: save.best, bestStage: save.bestStage, bestRatio: save.bestRatio, total: save.total, ch: save.ch, chNow: chNow, perfects: save.perfects, duals: save.duals }; };

  function header(V) {
    var play = playing(V);
    DS.rect(0, 0, W, 24, "#000");
    DS.sys("SCORE", 4, 2, 8, "r"); num(DS.pad(play ? score(V) : 0, 7, " "), 36, 2, 16, "w");
    DS.sys("残機", 122, 2, 10, "c"); num(play ? String(V.lives) : "-", 146, 2, 18, "w");
    DS.sys("STAGE", 176, 2, 8, "c"); num(play ? String(stage(V)) : "-", 208, 2, 18, "y");
    if (play && dual(V)) { DS.rect(242, 3, 34, 18, "#f8d878"); DS.sys("DUAL", 259, 7, 10, "k", "center"); }
    DS.sys("ミス", 280, 2, 8, "c"); num(String(save.total), 314, 10, 10, "w", "right");
    DS.rect(0, 24, W, 1, "#404040");
  }
  function drawStats(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var play = playing(V), sh = play ? shots(V) : 0, ht = play ? hits(V) : 0, r = ratio(ht, sh);
    DS.frame(4, 28, 312, 84, "w");
    DS.sys("撃った数", 14, 34, 10, "c"); num(String(sh), 150, 46, 26, "w", "right");
    DS.sys("当てた数", 170, 34, 10, "c"); num(String(ht), 306, 46, 26, "y", "right");
    DS.sys("命中率", 14, 84, 11, "c"); DS.bar(60, 84, 190, 14, r, 100, r >= 80 ? "#58d854" : r >= 50 ? "#f8d878" : "#f83800");
    num(sh ? r.toFixed(1) + "%" : "--", 306, 82, 16, "w", "right");
    DS.frame(4, 116, 154, 50, "w");
    DS.sys(play && dual(V) ? "このステージ（デュアル中）" : "このステージ", 12, 121, 10, play && dual(V) ? "y" : "c");
    if (play && sess) { var s1 = sh - sess.s0, h1 = ht - sess.h0; num(s1 ? ratio(h1, s1).toFixed(0) + "%" : "--", 150, 120, 18, "w", "right"); DS.sys(h1 + " / " + s1 + " 発", 12, 148, 9, "g"); }
    else DS.sys("−", 12, 140, 11, "g");
    DS.frame(162, 116, 154, 50, "w");
    DS.sys("自己ベスト", 170, 121, 10, "c"); num(save.bestRatio ? save.bestRatio.toFixed(1) + "%" : "--", 308, 120, 18, "y", "right"); DS.sys("命中率（50 発以上のゲーム）", 170, 148, 9, "g");
    DS.frame(4, 170, 312, 42, "w");
    DS.sys("ステージごとの命中率（今回）", 12, 174, 9, "c");
    var per = sess ? sess.per : [];
    for (var i = 0; i < per.length && i < 12; i++) { var p = per[i], rr = ratio(p.h, p.s), x = 12 + i * 25; num(String(p.st), x + 10, 186, 8, "g", "center"); num(p.s ? rr.toFixed(0) : "-", x + 10, 196, 10, rr >= 80 ? "n" : rr >= 50 ? "y" : "r", "center"); }
    if (!per.length) DS.sys(play ? "ステージをクリアすると並びます" : "ゲームを始めると数えはじめます", 12, 192, 10, "g");
  }
  function drawCh(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var play = playing(V), st = play ? stage(V) : 0, i;
    DS.frame(4, 28, 312, 62, chNow ? "y" : "w");
    if (chNow) {
      DS.sys("チャレンジングステージ（ステージ " + chNow.st + "）", 12, 32, 10, "y");
      num(String(chNow.hits), 80, 46, 30, chNow.hits === 40 ? "n" : "w", "right"); DS.sys("/ 40 機", 86, 66, 11, "g");
      DS.bar(150, 54, 156, 14, chNow.hits, 40, chNow.hits === 40 ? "#58d854" : "#3cbcfc");
      DS.sys(chNow.hits === 40 ? "パーフェクト！" : chNow.done ? "結果：" + chNow.hits + " 機" : "40 機ぜんぶ倒すとパーフェクト", 228, 72, 9, chNow.hits === 40 ? "n" : "g", "center");
    } else {
      DS.sys("チャレンジングステージ", 12, 32, 10, "c");
      var nx = st ? st + ((3 - (st % 4)) + 4) % 4 : 3;
      DS.sys(play ? "次はステージ " + nx + "（あと " + (nx - st) + " 面）" : "ステージ 3・7・11…（4 面ごと）", 12, 50, 11, "w");
      DS.sys("敵は撃ってこない．40 機ぜんぶ倒すとパーフェクト", 12, 70, 9, "g");
    }
    DS.frame(4, 94, 154, 118, "w"); DS.sys("今回", 12, 98, 10, "c");
    var cs = sess ? sess.ch : (save.games[0] && save.games[0].ch) || [];
    if (!sess && cs.length) DS.sys("（前回のゲーム）", 40, 99, 8, "g");
    for (i = 0; i < cs.length && i < 7; i++) { DS.sys("ステージ " + cs[i].st, 12, 114 + i * 13, 10, "w"); num(cs[i].hits + "/40", 126, 113 + i * 13, 10, cs[i].hits === 40 ? "n" : "y", "right"); if (cs[i].hits === 40) DS.sys("P", 138, 114 + i * 13, 10, "n"); }
    if (!cs.length) DS.sys("まだありません", 12, 116, 9, "d");
    DS.frame(162, 94, 154, 118, "w"); DS.sys("記録", 170, 98, 10, "c"); DS.sys("最高", 252, 100, 7, "g", "right"); DS.sys("回数", 280, 100, 7, "g", "right"); DS.sys("P", 304, 100, 7, "g", "right");
    var ks = Object.keys(save.ch).map(Number).sort(function (a, b) { return a - b; });
    for (i = 0; i < ks.length && i < 7; i++) { var c = save.ch[ks[i]], y = 114 + i * 13; DS.sys("ステージ " + ks[i], 170, y, 10, "w"); num(String(c.best), 252, y - 1, 10, c.best === 40 ? "n" : "y", "right"); num(String(c.n), 280, y - 1, 10, "g", "right"); num(String(c.perfect), 306, y - 1, 10, c.perfect ? "n" : "d", "right"); }
    if (!ks.length) DS.sys("まだありません", 170, 116, 9, "d");
    DS.sys("パーフェクト通算 " + save.perfects + " 回", 308, 198, 8, save.perfects ? "n" : "g", "right");
  }
  function drawRecord(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 154, 70, "w"); DS.sys("自己ベスト", 12, 33, 10, "c"); num(String(save.best), 12, 46, 20, "y");
    DS.sys(save.bestStage ? "最高ステージ " + save.bestStage : "最高ステージ −", 12, 72, 10, "w"); DS.sys("命中率ベスト " + (save.bestRatio ? save.bestRatio.toFixed(1) + "%" : "−") + "　デュアル " + save.duals + " 回", 12, 85, 8, "g");
    DS.frame(162, 28, 154, 70, "w"); DS.sys("記録について", 170, 33, 10, "c");
    DS.sysWrap("撃った数・当てた数は，ゲームオーバーの RESULT 画面（SHOTS FIRED／NUMBER OF HITS）に出るのと同じ値です（照合ずみ）", 170, 47, 140, 8, "g", 10);
    DS.frame(4, 102, 312, 110, "w"); DS.sys("最近のゲーム", 12, 107, 10, "c");
    DS.sys("ステージ", 118, 107, 8, "g", "right"); DS.sys("当/撃", 190, 107, 8, "g", "right"); DS.sys("命中率", 250, 107, 8, "g", "right"); DS.sys("ミス", 300, 107, 8, "g", "right");
    for (var i = 0; i < 6; i++) {
      var gm = save.games[i], y = 122 + i * 14; if (!gm) break;
      num(String(gm.score), 70, y, 10, "w", "right"); num(String(gm.stage), 118, y, 10, "w", "right"); num(gm.hits + "/" + gm.shots, 190, y, 10, "g", "right");
      num(gm.shots ? ratio(gm.hits, gm.shots).toFixed(1) + "%" : "-", 250, y, 10, "y", "right"); num(String(gm.deaths), 300, y, 10, "r", "right");
    }
    if (!save.games.length) DS.sys("まだありません", 12, 124, 9, "d");
    DS.hit("reset", 250, 30, 62, 14);
  }
  DS.start({
    assets: {},
    init: function (V) {
      var d = { play: 0, lives: 0, pstate: 0, chits: 0 }, i; for (i = 0; i < 3; i++) d["st" + i] = 0; for (i = 0; i < 4; i++) { d["sh" + i] = 0; d["ht" + i] = 0; } for (i = 0; i < 7; i++) d["d" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank();
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
    },
    update: update,
    draw: function (g, V) { [drawStats, drawCh, drawRecord][tab](V); header(V); DS.tabs(TABS, tab); },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); }
  });
})();
