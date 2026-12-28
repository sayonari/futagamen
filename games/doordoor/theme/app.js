/* ドアドア 2画面目
 *  いま … 面（R-xx）・残機・得点，残りの敵（種類ごと），この面で一度に閉じ込めた最高数とメダル，「この面を最初から」
 *  めん … 50 面の一覧（クリア済み・メダル）．タッチで選んで「R-xx へ行く」
 * メモリへの書き込み：面の移動のときだけ．$F3（面）に「行き先−1」を書き，次に値が届いたとき書けていれば，残っている敵の種類の番地
 *   （$0D，$18，$23，$2E，$39，$44）を 0 にする．ゲームは「敵が 0 匹＝面クリア」と見て $F3 を 1 つ進め，行き先の面を始める（NOTES.md）．
 */
(function () {
  "use strict";
  var TABS = ["いま", "めん"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("doordoor_ds", null) || { r: {}, best: 0, trapped: 0, top: 0 };
  var ENEMY = { 2: ["ナメゴン", "o"], 3: ["インベ君", "p"], 4: ["アメちゃん", "c"], 5: ["オタピョン", "n"] };
  var EADDR = [0x0D, 0x18, 0x23, 0x2E, 0x39, 0x44];
  var sel = +(DS.q.get("sel") || 0), arm = null, armT = 0, msg = "", msgT = 0;
  var prev = null, jump = null, pend = null;
  var cur = { round: -1, total: 0, best: 0, last: 0 };

  function persist() { DS.save("doordoor_ds", save); }
  function scoreOf(V) { return (V.slo + V.shi * 256) * 100; }
  function inGame(V) { return V.lives >= 1 && V.lives <= 9 && V.round <= 50; }
  function playing(V) { return inGame(V) && V.left >= 1; }           // 敵が残っている＝面を遊んでいる最中
  function rec(n) { return save.r[n] || (save.r[n] = { c: 0, k: 0, p: 0, m: 0 }); }
  function say(s) { msg = s; msgT = 40; }
  function enemies(V) { var a = []; for (var i = 1; i <= 6; i++) if (V["e" + i]) a.push(V["e" + i]); return a; }
  function rname(n) { return "R-" + DS.pad(n, 2, "0"); }
  function canJump(V) { return playing(V) && !V.two && !jump; }
  function why(V) {
    if (!inGame(V)) return "ゲーム中だけ使えます";
    if (V.two) return "2人用では使えません";
    if (jump) return "移動中…";
    if (V.left < 1) return "面の切りかえ中です";
    return "";
  }
  function requestJump(V, n) {
    if (!canJump(V) || n < 1 || n > 50) { say(why(V) || "移動できません"); return; }
    jump = { n: n, old: V.round, phase: 1, t: 0 };
    DS.writes([[0xF3, n - 1]]);                  // 面番号だけ先に．これだけではゲームは何も変わらない
  }

  function update(V, first) {
    if (jump) {
      var J = jump; J.t++;
      if (J.phase === 1) {
        if (V.round === J.n - 1 && V.left >= 1) {
          var w = [];
          for (var i = 1; i <= 6; i++) if (V["e" + i]) w.push([EADDR[i - 1], 0]);     // 残っている敵を消す → 面クリアあつかい
          DS.writes(w); J.phase = 2; J.t = 0;
        } else if (J.t > 5) {                                                         // 書けていない／面が切りかわった → 面番号を戻してやめる
          if (V.round === J.n - 1 && J.n - 1 !== J.old) DS.writes([[0xF3, J.old]]);
          jump = null; say("移動できませんでした");
        }
      } else if (V.round === J.n && V.left >= 1) { say(rname(J.n) + " へ移動しました"); jump = null; }
      else if (J.t > 5 && V.round === J.n - 1 && V.left >= 1 && J.t % 6 === 0 && J.t < 40) {   // 敵が残った（書き込みが届かなかった）→ もう一度
        var w2 = [];
        for (var k = 1; k <= 6; k++) if (V["e" + k]) w2.push([EADDR[k - 1], 0]);
        DS.writes(w2);
      } else if (J.t > 150) { jump = null; say("移動できませんでした"); }
    }
    if (inGame(V)) {
      if (cur.round !== V.round) { cur = { round: V.round, total: 0, best: 0, last: 0 }; if (!sel) sel = Math.max(1, V.round); }
      if (V.left > cur.total) cur.total = V.left;
      if (V.round > save.top) { save.top = V.round; persist(); }
      if (prev && prev.ok && !jump) {
        // 閉じ込めた：敵の数がへった．ミスの瞬間も一時的に 0 になるので，0.3 秒たって残機がそのままなら数える
        if (prev.round === V.round && V.left < prev.left && !pend) pend = { from: prev.left, lives: prev.lives, round: V.round, t: 0 };
        if (pend) {
          pend.t++;
          if (V.lives !== pend.lives || V.left > pend.from - 1 && pend.t > 2) pend = null;            // ミスだった／元に戻った
          else if (pend.t >= 3) {
            var kk = pend.from - (V.round === pend.round ? V.left : 0);
            if (kk > 0) {
              var R = rec(pend.round); cur.last = kk; if (kk > cur.best) cur.best = kk;
              if (kk > R.k) R.k = kk; if (kk > save.best) save.best = kk; save.trapped += kk;
              if (kk >= 2 && kk === cur.total) R.p = 1;                       // その面の敵を全員いっぺんに＝金メダル
              persist(); say(kk >= 2 ? kk + " 匹まとめて閉じ込めた！" : "");
            }
            pend = null;
          }
        }
        // 面クリア：次の面へ進んだ（R-50 の次は R-01）
        if (V.round === prev.round + 1 || (prev.round === 50 && V.round === 1)) { rec(prev.round).c++; persist(); }
        if (V.lives === prev.lives - 1 && V.round === prev.round) { rec(V.round).m++; persist(); }
      } else pend = null;
    }
    prev = { round: V.round, left: V.left, lives: V.lives, ok: inGame(V) };
  }

  // ---- 部品 ----
  function sysButton(id, x, y, w, h, label, on, dim) {
    DS.frame(x, y, w, h, dim ? "d" : (on ? "y" : "w"), on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 11) / 2 - 1, 11, dim ? "g" : (on ? "y" : "w"), "center");
    DS.hit(id, x, y, w, h);
  }
  function blob(x, y, t, s) {
    var g = DS.g, c = DS.COLORS[(ENEMY[t] || ["", "g"])[1]]; s = s || 1;
    g.fillStyle = c; g.fillRect(x + 2 * s, y, 8 * s, 12 * s); g.fillRect(x, y + 3 * s, 12 * s, 7 * s);
    g.fillStyle = "#fff"; g.fillRect(x + 2 * s, y + 3 * s, 3 * s, 3 * s); g.fillRect(x + 7 * s, y + 3 * s, 3 * s, 3 * s);
    g.fillStyle = "#000"; g.fillRect(x + 3 * s, y + 4 * s, s, s); g.fillRect(x + 8 * s, y + 4 * s, s, s);
  }
  function medal(x, y, R) {
    if (!R) return;
    if (R.p) DS.sys("★", x, y, 10, "y", "center");
    else if (R.k >= 2) DS.sys("" + R.k, x, y, 9, "o", "center");
  }
  function header(V) {
    DS.rect(0, 0, 320, 240, "k");
    if (!inGame(V)) {
      DS.sys("DOOR DOOR", 8, 3, 13, "p");
      DS.sys("ゲームが始まると，ここに面の情報が出ます", 8, 18, 9, "g");
    } else {
      DS.sys(rname(V.round), 4, 1, 15, "y");
      DS.sys("のこり", 64, 5, 9, "o"); DS.sys("" + V.lives, 94, 1, 15, "w");
      DS.sys("SCORE", 118, 5, 9, "o"); DS.sys("" + scoreOf(V), 216, 1, 15, "w", "right");
      DS.sys("敵 あと " + V.left + " 匹", 316, 3, 11, V.left ? "w" : "g", "right");
      if (msgT > 0 && msg) DS.sys(msg, 160, 17, 10, "y", "center");
    }
    DS.rect(0, 29, 320, 1, "d");
  }

  // ---- いま ----
  function drawNow(V) {
    if (!inGame(V)) { DS.sysWrap("ドアを開けて敵をさそいこみ，閉めて閉じ込めます．1 つのドアに何匹もまとめて閉じ込めると，下画面にメダルが付きます．", 10, 48, 300, 11, "w", 16); return; }
    var es = enemies(V), y = 36, i, cnt = {};
    DS.sys("残りの敵", 8, y, 10, "c");
    es.forEach(function (t) { cnt[t] = (cnt[t] || 0) + 1; });
    var x = 8;
    [2, 3, 4, 5].forEach(function (t) {
      if (!cnt[t]) return;
      blob(x, y + 16, t, 2); DS.sys("×" + cnt[t], x + 28, y + 20, 14, "w"); DS.sys(ENEMY[t][0], x, y + 44, 9, ENEMY[t][1]); x += 76;
    });
    if (!es.length) DS.sys(V.left ? "（読み取り中）" : "いません（面の切りかえ中）", 8, y + 22, 11, "g");
    y = 96;
    DS.frame(4, y, 312, 46, "d");
    var R = save.r[V.round];
    DS.sys("まとめ閉じ込め", 12, y + 5, 10, "c");
    DS.sys("この面の敵 " + cur.total + " 匹", 308, y + 5, 10, "g", "right");
    DS.sys("今回 " + cur.best + " 匹", 12, y + 22, 13, cur.best >= 2 ? "y" : "w");
    DS.sys("この面の最高 " + (R ? R.k : 0) + " 匹", 100, y + 24, 11, "w");
    if (R && R.p) DS.sys("★ 全員まとめて達成", 308, y + 24, 11, "y", "right");
    else if (cur.total >= 2) DS.sys("全員まとめると ★", 308, y + 24, 10, "g", "right");
    y = 148;
    var ok = canJump(V), on = arm === "retry";
    sysButton("retry", 8, y, 150, 28, on ? "もう1回おすと やり直し" : "この面を最初から", on, !ok || V.round < 1);
    DS.sysWrap(V.round < 1 ? "R-00（練習の面）では使えません" : (ok ? "残機・得点はそのまま．閉じ込めた敵も元に戻ります" : why(V)), 166, y + 3, 150, 9, "g", 11);
    DS.sys("これまでの最高 " + save.best + " 匹まとめて　閉じ込めた数 " + save.trapped + " 匹", 8, 184, 10, "w");
    if (R) DS.sys("この面：クリア " + R.c + " 回　ミス " + R.m + " 回", 8, 198, 9, "g");
  }

  // ---- めん ----
  var GX = 10, GY = 36, CW = 30, CH = 22;
  function drawRounds(V) {
    var g = DS.g, clears = 0, stars = 0;
    for (var n = 1; n <= 50; n++) {
      var x = GX + ((n - 1) % 10) * CW, y = GY + Math.floor((n - 1) / 10) * CH, R = save.r[n];
      DS.rect(x, y, CW - 1, CH - 1, R && R.c ? "#0c5010" : (R && R.m ? "#401010" : "#141414"));
      DS.sys("" + n, x + 2, y + 1, 9, R && R.c ? "w" : "g");
      medal(x + CW - 9, y + 9, R);
      if (R && R.c) clears++; if (R && R.p) stars++;
      if (inGame(V) && n === V.round) { g.strokeStyle = DS.COLORS.y; g.strokeRect(x + 0.5, y + 0.5, CW - 2, CH - 2); }
      if (n === sel) { g.strokeStyle = DS.COLORS.c; g.strokeRect(x - 0.5, y - 0.5, CW, CH); }
      DS.hit("s:" + n, x, y, CW, CH);
    }
    var y2 = GY + 5 * CH + 3;
    DS.sys("緑＝クリア　数字＝まとめて閉じ込めた最高　★＝全員まとめて", 8, y2, 9, "g");
    DS.sys("クリア " + clears + " / 50　★ " + stars, 316, y2 + 13, 10, "w", "right");
    if (sel >= 1 && sel <= 50) {
      var R2 = save.r[sel];
      DS.sys(rname(sel), 8, y2 + 12, 13, "c");
      DS.sys(R2 ? "クリア " + R2.c + " 回　最高 " + R2.k + " 匹　ミス " + R2.m : "記録なし", 60, y2 + 14, 10, R2 && R2.c ? "n" : "g");
      var ok = canJump(V), on = arm === "go";
      sysButton("go", 8, y2 + 30, 150, 24, on ? "もう1回おすと 移動" : rname(sel) + " へ行く", on, !ok);
      DS.sysWrap(ok ? "残機・得点はそのままで移動します" : why(V), 166, y2 + 32, 150, 9, "g", 11);
    }
  }

  var DEF = { round: 0, lives: 0, left: 0, slo: 0, shi: 0, two: 0, e1: 0, e2: 0, e3: 0, e4: 0, e5: 0, e6: 0 };
  DS.dbg = function () { return { cur: cur, jump: jump, can: canJump(DS.V), why: why(DS.V), save: save, msg: msg, pend: pend }; };
  DS.start({
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      if (DS.q.get("fresh")) save = { r: {}, best: 0, trapped: 0, top: 0 };
      if (DS.q.get("cur")) { try { var c = JSON.parse(DS.q.get("cur")); DS._cur = c; } catch (e) {} }
    },
    update: function (V, first) { update(V, first); if (DS._cur) for (var k in DS._cur) cur[k] = DS._cur[k]; },
    draw: function (g, V) {
      if (armT > 0 && --armT === 0) arm = null;
      if (msgT > 0) msgT--;
      header(V);
      [drawNow, drawRounds][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      var V = DS.V;
      if (!id) { arm = null; return; }
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); arm = null; }
      else if (id.indexOf("s:") === 0) { sel = +id.slice(2); arm = null; }
      else if (id === "retry" || id === "go") {
        var n = id === "retry" ? V.round : sel;
        if (!canJump(V) || n < 1) { say(why(V)); arm = null; return; }
        if (arm === id) { arm = null; requestJump(V, n); }
        else { arm = id; armT = 45; }
      }
    }
  });
})();
