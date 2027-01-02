/* フラッピー 2画面目
 *  いま       … 面・残りタイム・残機・得点，この面の歩数と記録，この面のキーワード，「この面をやり直す」（残機は減らない）
 *  めん       … 200 面の一覧（クリア済み＝緑）．タッチで選んで「この面へ行く」
 *  キーワード … 5 面ごとのキーワードの控え（たどり着いた所まで）
 * メモリへの書き込み：面の移動・やり直しのときだけ．$30（面）と $31（残機＋1）を書き，次に値が届いたとき書けていれば $74（ミスの合図）を 1 にする．
 *   ゲームは「残機を 1 へらして $30 の面を読み直す」ので，残機はもとのまま，得点もそのままで面だけが変わる（NOTES.md）．
 */
(function () {
  "use strict";
  var KW = window.FLAPPY_KEYWORDS || [];
  var TABS = ["いま", "めん", "キーワード"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("flappy_ds", null) || { sides: {}, top: 0 };
  var sel = +(DS.q.get("sel") || 0), arm = null, armT = 0, msg = "", msgT = 0, resetArm = 0;
  var prev = null, still = 99, jump = null;
  var cur = { side: 0, steps: 0, done: false, lastTime: 1500, cx: -1, cy: -1 };

  function persist() { DS.save("flappy_ds", save); }
  function timeOf(V) { return V.tlo + V.thi * 256; }
  function scoreOf(V) { return (V.slo + V.shi * 256) * 10; }
  function hiOf(V) { return (V.hlo + V.hhi * 256) * 10; }
  function sideOf(V) { return V.bonus ? V.bside : V.side; }
  function inGame(V) { var s = sideOf(V); return V.demo === 0 && V.lives >= 1 && V.lives <= 99 && s >= 1 && s <= 200; }
  function running() { return still < 12; }                    // 残りタイムが動いている＝面を遊んでいる最中（ポーズ・面の切りかえ中ではない）
  function rec(n) { return save.sides[n] || (save.sides[n] = { c: 0, s: 0, t: 0, m: 0 }); }
  function kwOf(n) { return KW[Math.floor((n - 1) / 5)] || ""; }
  function say(s) { msg = s; msgT = 40; }
  // 面を移動してよい条件：1人用，ボーナス面でない，クリア・ミスの処理中でない，タイムが動いている
  function canJump(V) { return inGame(V) && !V.bonus && !V.two && V.clr === 0 && V.dead === 0 && running() && !jump; }
  function why(V) {
    if (!inGame(V)) return "ゲーム中だけ使えます";
    if (V.two) return "2人用では使えません";
    if (V.bonus) return "ボーナス面では使えません";
    if (jump) return "移動中…";
    if (V.clr || V.dead) return "面の切りかえ中です";
    if (!running()) return "ポーズ中・切りかえ中は使えません";
    return "";
  }
  function requestJump(V, n) {
    if (!canJump(V) || n < 1 || n > 200) { say(why(V) || "移動できません"); return; }
    jump = { n: n, L: V.lives, old: V.side, phase: 1, t: 0 };
    DS.writes([[0x30, n], [0x31, V.lives + 1]]);               // 面と「残機＋1」．この 2 つだけではゲームは何も変わらない
  }

  function abortJump(V) {
    var J = jump, back = [];
    if (V.lives === J.L + 1) back.push([0x31, J.L]);
    if (V.side === J.n && J.n !== J.old) back.push([0x30, J.old]);
    if (back.length) DS.writes(back);
    jump = null; say("移動できませんでした");
  }
  function update(V, first) {
    var t = timeOf(V), s = sideOf(V);
    if (prev && prev.t === t) still++; else still = 0;
    if (first) still = 99;
    // ---- 面の移動の続き ----
    if (jump) {
      var J = jump; J.t++;
      if (J.phase === 1) {
        if (V.clr !== 0 || V.bonus) abortJump(V);                  // クリアと入れちがった → やめて元へ戻す
        else if (V.side === J.n && V.lives === J.L + 1 && V.dead === 0) {
          DS.writes([[0x74, 1]]); J.phase = 2; J.t = 0;            // ミスの合図：残機−1 して面を読み直させる
        } else if (J.t > 5) abortJump(V);                          // 書けていない／状況が変わった
      } else {
        if (V.clr !== 0 && V.side === J.n && V.lives === J.L + 1 && J.n !== J.old && !J.fixed) { DS.writes([[0x30, J.old]]); J.fixed = true; }   // 合図より先にクリアになった：面番号を戻す
        if (V.lives === J.L && V.dead === 0 && V.clr === 0 && J.t >= 2) { say(J.fixed ? "移動できませんでした" : "面 " + V.side + " へ移動しました"); jump = null; }
        else if (V.lives === J.L + 1 && V.dead === 0 && V.clr === 0 && J.t >= 20 && running()) { DS.writes([[0x31, J.L]]); jump = null; say("移動できませんでした"); }   // 合図が消えた：ふやした残機を戻す
        else if (J.t > 300) jump = null;
      }
    }
    if (inGame(V)) {
      // 面の始まり：面が変わった，またはタイムが増えた（読み直し）
      if (cur.side !== s || (prev && t > prev.t + 20)) cur = { side: s, steps: 0, done: false, lastTime: t, cx: V.x >> 3, cy: V.y >> 3 };
      if (!sel) sel = s;
      if (s > save.top && !V.bonus) { save.top = s; persist(); }
      if (V.clr === 0 && V.dead === 0 && !V.bonus) {
        if (running()) {
          var cx = V.x >> 3, cy = V.y >> 3;
          var dist = Math.abs(cx - cur.cx) + Math.abs(cy - cur.cy);
          if (cur.cx >= 0 && dist > 0 && dist <= 3) cur.steps += dist;      // 1 回の読み取りで 4 マス以上動くのは面の読み直し（数えない）
          cur.cx = cx; cur.cy = cy; cur.lastTime = t;
        }
      }
      // クリア：$82 が立った
      if (prev && prev.clr === 0 && V.clr !== 0 && !cur.done && !V.bonus && prev.side === V.side) {
        var R = rec(s), used = 1500 - cur.lastTime;
        R.c++; if (!R.s || cur.steps < R.s) R.s = cur.steps; if (!R.t || used < R.t) R.t = used;
        cur.done = true; persist();
      }
      // ミス：残機がへった（下画面からの移動のときは数えない）
      if (prev && !jump && prev.lives === V.lives + 1 && prev.side === V.side && prev.ok) { rec(s).m++; persist(); }
    }
    prev = { t: t, clr: V.clr, lives: V.lives, side: V.side, ok: inGame(V) };
  }

  // ---- 部品 ----
  function sysButton(id, x, y, w, h, label, on, dim) {
    DS.frame(x, y, w, h, dim ? "d" : (on ? "y" : "w"), on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 11) / 2 - 1, 11, dim ? "g" : (on ? "y" : "w"), "center");
    DS.hit(id, x, y, w, h);
  }
  function p3(n) { return DS.pad(n, 3, "0"); }
  function header(V) {
    DS.rect(0, 0, 320, 240, "k");
    if (!inGame(V)) {
      DS.text("FLAPPY", 8, 6, "c");
      DS.sys(V.demo ? "デモ中です．ゲームが始まると面の情報が出ます" : "ゲームが始まると，ここに面の情報が出ます", 8, 17, 9, "g");
    } else {
      var t = timeOf(V);
      DS.text(V.bonus ? "BONUS" : "SIDE " + p3(V.side), 4, 4, "y");
      DS.text("TIME", 84, 4, "o"); DS.text(DS.pad(t, 4), 120, 4, t < 300 ? "r" : "w");
      DS.sys("のこり", 162, 3, 9, "o"); DS.text("" + V.lives, 192, 4, "w");
      DS.text("SCORE", 212, 4, "o"); DS.rtext(DS.pad(scoreOf(V), 6, "0"), 316, 4, "w");
      DS.sys("歩数 " + cur.steps, 4, 16, 9, "g"); DS.sys("HIGH " + hiOf(V), 316, 16, 9, "g", "right");
      if (msgT > 0) DS.sys(msg, 160, 16, 9, "y", "center");
    }
    DS.rect(0, 29, 320, 1, "d");
  }

  // ---- いま ----
  function drawNow(V) {
    if (!inGame(V)) {
      DS.sysWrap("面えらび（めん のタブ）と「やり直し」は，ゲームが始まってから使えます．タイトルで SELECT を押すと，キーワードを入れて途中の面から始められます．", 10, 46, 300, 11, "w", 16);
      return;
    }
    var s = sideOf(V), R = save.sides[s], y = 36;
    DS.sys("面", 8, y + 8, 12, "g"); DS.sys(V.bonus ? "ボーナス" : "" + s, 30, y, 26, "y");
    DS.sys("/ 200", 30 + DS.sysW(V.bonus ? "ボーナス" : "" + s, 26) + 6, y + 12, 11, "g");
    DS.sys("この面の歩数", 170, y + 2, 10, "c"); DS.sys("" + cur.steps, 312, y - 2, 18, "w", "right");
    DS.sys("使ったタイム", 170, y + 22, 10, "c"); DS.sys("" + (1500 - cur.lastTime), 312, y + 18, 18, "w", "right");
    y = 80;
    DS.frame(4, y, 312, 40, "d");
    DS.sys("この面の記録", 12, y + 5, 10, "c");
    if (R && R.c) {
      DS.sys("クリア " + R.c + " 回", 12, y + 21, 11, "n");
      DS.sys("いちばん少ない歩数 " + R.s, 96, y + 21, 11, "w"); DS.sys("いちばん短いタイム " + R.t, 308, y + 5, 10, "w", "right");
    } else DS.sys("まだクリアしていません", 12, y + 21, 11, "g");
    if (R && R.m) DS.sys("ミス " + R.m + " 回", 308, y + 21, 11, "r", "right");
    y = 126;
    var k = kwOf(s), g0 = Math.floor((s - 1) / 5) * 5 + 1;
    DS.sys("キーワード", 8, y + 4, 10, "c");
    if (k) { DS.text(k.split("").join(" "), 72, y + 4, "y"); DS.sys("面 " + g0 + "〜" + (g0 + 4) + " から始められます", 316, y + 4, 9, "g", "right"); }
    else DS.sys("（この機械には表がありません）", 72, y + 4, 9, "g");
    y = 148;
    var ok = canJump(V), on = arm === "retry";
    sysButton("retry", 8, y, 150, 30, on ? "もう1回おすと やり直し" : "この面をやり直す", on, !ok);
    DS.sysWrap(ok ? "残機はへりません．石がはまって動けなくなったときに．得点はそのまま，タイムは最初から．" : why(V), 166, y + 1, 150, 9, "g", 11);
    DS.sys("クリアした面 " + count() + " / 200　いちばん先 " + save.top, 8, 186, 10, "w");
    DS.sys("ほかの面へは「めん」のタブから", 8, 200, 9, "g");
  }
  function count() { var n = 0; for (var k in save.sides) if (save.sides[k].c) n++; return n; }

  // ---- めん ----
  var GX = 10, GY = 34, CW = 15, CH = 13;
  function drawSides(V) {
    var s = inGame(V) ? sideOf(V) : 0, g = DS.g;
    for (var n = 1; n <= 200; n++) {
      var x = GX + ((n - 1) % 20) * CW, y = GY + Math.floor((n - 1) / 20) * CH, R = save.sides[n];
      DS.rect(x, y, CW - 1, CH - 1, R && R.c ? "#0c5010" : (R && R.m ? "#401010" : "#141414"));
      if ((n - 1) % 5 === 0) DS.rect(x, y, 1, CH - 1, "#505050");
      if (n === s) { g.strokeStyle = DS.COLORS.y; g.strokeRect(x + 0.5, y + 0.5, CW - 2, CH - 2); }
      if (n === sel) { g.strokeStyle = DS.COLORS.c; g.strokeRect(x - 0.5, y - 0.5, CW, CH); }
      if (n % 10 === 0 || n === 1) DS.sys("" + n, x + CW / 2 - 0.5, y + 2, 7, R && R.c ? "w" : "g", "center");
      DS.hit("s:" + n, x, y, CW, CH);
    }
    var y2 = GY + 10 * CH + 3;
    if (sel >= 1 && sel <= 200) {
      var R2 = save.sides[sel], k = kwOf(sel);
      DS.sys("面 " + sel, 8, y2, 13, "c");
      DS.sys(R2 && R2.c ? "クリア " + R2.c + " 回　歩数 " + R2.s + "　タイム " + R2.t : "まだクリアしていません", 62, y2 + 2, 10, R2 && R2.c ? "n" : "g");
      if (R2 && R2.m) DS.sys("ミス " + R2.m, 316, y2 + 2, 10, "r", "right");
      var ok = canJump(V), on = arm === "go";
      sysButton("go", 8, y2 + 18, 150, 26, on ? "もう1回おすと 移動" : (sel === s ? "この面をやり直す" : "面 " + sel + " へ行く"), on, !ok);
      DS.sysWrap(ok ? "残機・得点はそのままで移動します" : why(V), 166, y2 + 19, 150, 9, "g", 11);
    } else DS.sys("マスをタッチして面を選びます", 8, y2 + 4, 11, "g");
    DS.rect(250, y2 + 36, 7, 7, "#0c5010"); DS.sys("クリア", 260, y2 + 34, 8, "g"); DS.rect(288, y2 + 36, 7, 7, "#401010"); DS.sys("ミス", 298, y2 + 34, 8, "g");
  }

  // ---- キーワード ----
  function drawKw(V) {
    var top = Math.max(save.top, inGame(V) ? sideOf(V) : 0);
    DS.sys("キーワードの控え（タイトルで SELECT → INPUT KEYWORD）", 6, 33, 9, "g");
    if (!KW.length) { DS.sys("この機械にはキーワードの表がありません", 10, 70, 11, "w"); return; }
    for (var k = 0; k < 40; k++) {
      var x = 4 + Math.floor(k / 10) * 79, y = 46 + (k % 10) * 15, n0 = k * 5 + 1, open = top >= n0, here = inGame(V) && Math.floor((sideOf(V) - 1) / 5) === k;
      if (here) DS.rect(x - 1, y - 2, 78, 13, "#303030");
      DS.text(p3(n0), x + 2, y, here ? "y" : "g");
      DS.text(open ? KW[k] : "?????", x + 32, y, open ? (here ? "y" : "w") : "d");
    }
    DS.sys("たどり着いた面までのキーワードが出ます．入力のあと，その 5 面の中から選べます", 6, 200, 8, "g");
  }

  var DEF = { side: 0, lives: 0, tlo: 0, thi: 0, slo: 0, shi: 0, hlo: 0, hhi: 0, clr: 0, dead: 0, bonus: 0, bside: 0, two: 0, demo: 0, x: 0, y: 0 };
  DS.dbg = function () { return { cur: cur, jump: jump, running: running(), can: canJump(DS.V), why: why(DS.V), save: save, sel: sel, msg: msg }; };
  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: [" !\"#$%&'()*+,-./", "0123456789:;<=>?", "@ABCDEFGHIJKLMNO", "PQRSTUVWXYZ[\\]^_"], daku: "none" },
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      if (DS.q.get("fresh")) save = { sides: {}, top: 0 };
      if (DS.q.get("run")) still = 0;
    },
    update: function (V, first) { update(V, first); if (DS.q.get("run")) still = 0; if (DS.q.get("steps")) cur.steps = +DS.q.get("steps"); },
    draw: function (g, V) {
      if (armT > 0 && --armT === 0) arm = null;
      if (msgT > 0) msgT--;
      header(V);
      [drawNow, drawSides, drawKw][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      var V = DS.V;
      if (!id) { arm = null; return; }
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); arm = null; }
      else if (id.indexOf("s:") === 0) { sel = +id.slice(2); arm = null; }
      else if (id === "retry" || id === "go") {
        if (!canJump(V)) { say(why(V)); arm = null; return; }
        if (arm === id) { arm = null; requestJump(V, id === "retry" ? V.side : sel); }
        else { arm = id; armT = 45; }
      }
    }
  });
})();
