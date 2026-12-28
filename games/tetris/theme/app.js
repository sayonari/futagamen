/* テトリス（任天堂版）2画面目：夕暮れのモスクワふうの町と，宝石のようなブロック
 *  あそぶ … ホールド（いちばん大きく），盤面の写し（落ちる位置つき），次のブロック，レベル・得点，長い棒が来ない数，消したラインの内訳
 *  分析   … 種類ごとの出現数，列ごとの高さ，すきまの数，「棒で何列消せるか」
 *  記録   … 自己ベスト，最近のゲーム
 * ホールド（下画面のどこでもタッチ．タブ帯は除く）
 *  - しまってあるブロックと，今落ちているブロックを入れ替える．入れ替えたブロックは上から出直す
 *  - 空のときは「次のブロック」を出し，次のブロックは下画面が選び直す
 *  - 1つ置くまでに1回だけ
 * 書き込みはプレイヤー1用の控え（$60〜）へ行う．ゲームは毎コマ $60〜 → $40〜 に写してから処理するので，$40〜 に書いても消える．
 * 順番：高さ→横位置→落下タイマー→（次のブロック）→ブロックの種類．種類を最後にすることで，途中の状態は「今のブロックが上に戻っただけ」になる．
 */
(function () {
  "use strict";
  var W = 320, H = 240, K = window.DK;
  var TABS = ["あそぶ", "分析", "記録"], tab = +(DS.q.get("tab") || 0);
  // 種類の番号：0=T 1=J 2=Z 3=O 4=S 5=L 6=I（ゲームの統計の並びと同じ）
  var SPAWN = [2, 7, 8, 10, 11, 14, 18];                       // 出てくるときの向き番号
  var TYPE = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 4, 5, 5, 5, 5, 6, 6];
  var COLOR = ["#c060ff", "#4478ff", "#ff4848", "#ffd030", "#40dc50", "#ff9830", "#30dcff"];
  var LETTER = ["T", "J", "Z", "O", "S", "L", "I"];
  // 向き番号ごとの4マス [dy, dx]（中心からのずれ）．games/tetris/verify_shapes.py で実測と照合済み
  var SHAPE = [
    [[-1, 0], [0, -1], [0, 0], [0, 1]], [[-1, 0], [0, 0], [0, 1], [1, 0]], [[0, -1], [0, 0], [0, 1], [1, 0]], [[-1, 0], [0, -1], [0, 0], [1, 0]],
    [[-1, 0], [0, 0], [1, -1], [1, 0]], [[-1, -1], [0, -1], [0, 0], [0, 1]], [[-1, 0], [-1, 1], [0, 0], [1, 0]], [[0, -1], [0, 0], [0, 1], [1, 1]],
    [[0, -1], [0, 0], [1, 0], [1, 1]], [[-1, 1], [0, 0], [0, 1], [1, 0]],
    [[0, -1], [0, 0], [1, -1], [1, 0]],
    [[0, 0], [0, 1], [1, -1], [1, 0]], [[-1, 0], [0, 0], [0, 1], [1, 1]],
    [[-1, 0], [0, 0], [1, 0], [1, 1]], [[0, -1], [0, 0], [0, 1], [1, -1]], [[-1, -1], [-1, 0], [0, 0], [1, 0]], [[-1, 1], [0, -1], [0, 0], [0, 1]],
    [[-2, 0], [-1, 0], [0, 0], [1, 0]], [[0, -2], [0, -1], [0, 0], [0, 1]]
  ];
  var EMPTY = 0xEF, A = { Y: 0x61, X: 0x60, FALL: 0x65, PIECE: 0x62, NEXT: 0xBF, STATS: 0x3F0 };

  var save = DS.load("tetris_ds", null) || {};
  (function (d) { for (var k in d) if (!(k in save)) save[k] = d[k]; })(
    { a: { score: 0, lines: 0, level: 0, tetris: 0, drought: 0 }, b: { score: 0, clears: 0 }, hist: [], games: 0, holds: 0, cl: [0, 0, 0, 0] });
  var dirty = false, saveT = 0;

  var hold = -1, used = false, pend = null, lastCnt = -1, flash = 0, msg = "", msgT = 0;
  var vy = [0, 0], lastY = { cnt: -1, y: 0 }, NOGUARD = !!DS.q.get("noguard");     // noguard は試験用（入れ違いをわざと起こす）
  var sess = null, an = null;      // sess＝今のゲームの集計，an＝盤面の分析

  function say(s) { msg = s; msgT = 30; }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function stat(V, i) { var v = V["st" + i] || 0; return bcd(v >> 8) * 100 + bcd(v & 255); }
  function lines(V) { return bcd(V.lines1) * 100 + bcd(V.lines0); }
  function score(V) { return bcd(V.score2) * 10000 + bcd(V.score1) * 100 + bcd(V.score0); }
  function typeOf(id) { return id <= 18 ? TYPE[id] : -1; }
  function inGame(V) { return V.mode === 4; }
  function fieldOf(V) { var f = V.field; return f && f.length === 200 ? f : null; }
  function blocked(f, r, c) { return c < 0 || c > 9 || r > 19 || (r >= 0 && f[r * 10 + c] !== EMPTY); }
  function valid(f, id, x, y) { var s = SHAPE[id]; for (var i = 0; i < 4; i++) if (blocked(f, y + s[i][0], x + s[i][1])) return false; return true; }
  function dropDist(f, id, x, y) { var d = 0; while (d < 22 && valid(f, id, x, y + d + 1)) d++; return d; }

  // ---- ホールド ----
  function tryHold(V) {
    if (V.mode === 5) return say("デモ中は\nつかえません");
    if (!inGame(V)) return say("ゲームちゅうに\nつかえます");
    var cur = typeOf(V.piece), nx = typeOf(V.next), f = fieldOf(V);
    if (used || pend) return say("つぎのブロック\nまで まってね");
    if (V.pstate !== 1 || cur < 0 || nx < 0) return say("いまは\nできません");
    // 置かれる瞬間と書き込みが入れ違うと，ブロックが上で固まったり，そろった段が消えなかったりする（実測）．
    // 着地までの残り段数が「いまの落ちる速さで 0.3 秒ぶん＋1段」以下なら断る
    if (f && !NOGUARD && valid(f, V.piece, V.px, V.py) && dropDist(f, V.piece, V.px, V.py) <= Math.max(vy[0], vy[1]) * 3 + (vy[0] || vy[1] ? 1 : 0))
      return say("ちゃくち寸前は\nできません");
    var first = hold < 0, want = first ? nx : hold;
    if (f && !valid(f, SPAWN[want], 5, 0)) return say("うえが つまって\nいて だせません");
    var w = [[A.Y, 0], [A.X, 5], [A.FALL, 0]];
    if (first) {
      var r = Math.floor(Math.random() * 7); if (r === want) r = Math.floor(Math.random() * 7);    // ゲームと同じく，同じ種類なら1回だけ選び直す
      w.push([A.NEXT, SPAWN[r]]);
    }
    w.push([A.PIECE, SPAWN[want]]);
    pend = { first: first, cnt: V.cnt, was: hold, cur: cur, nx: nx, want: want, t: 0, t2: 0, tries: 0, w: w };
    DS.writes(w);
    hold = cur; used = true; flash = 10;
    save.holds++; dirty = true; if (sess) sess.holds++;
  }
  // 書き込みが効いたかを数回あとの値で確かめる．入れ違いでブロックが置かれていた場合は，実際に起きたことに合わせる
  function settle(V) {
    if (!pend) return;
    if (!inGame(V)) { pend = null; return; }
    if (V.pstate !== 1) return;                       // 置いている最中〜次が出るまでは判定しない（種類の番地は次が出るときに上書きされる）
    var cur = typeOf(V.piece);
    if (V.cnt === pend.cnt) {
      if (cur === pend.want) {                                              // 成功（すぐ置かれることもあるので，見えた時点で確定する）
        if (pend.first) {
          // 次のブロックを自分で出したので，ゲームの統計（ブロックが出るときに数える）に足しておく．下2けただけ．99 のときは足さない
          var lo = (V["st" + pend.want] || 0) & 255;
          if ((lo & 15) < 9) DS.write(A.STATS + pend.want * 2, lo + 1); else if (lo < 0x99) DS.write(A.STATS + pend.want * 2, (lo & 0xF0) + 0x10);
        }
        pend = null;
      }
      else if (++pend.t < 4) return;                                        // 約 0.4 秒待つ
      else if (pend.tries < 1) { pend.tries++; pend.t = 0; DS.writes(pend.w); }   // 届いていない → もう一度だけ
      else { hold = pend.was; used = false; pend = null; say("ホールド\nできませんでした"); }
      return;
    }
    if (++pend.t2 < 2) return;                        // 遅れた書き込みが入りきるのを少し待つ
    // 書き込みが入る前にブロックが置かれ，次のブロックが出ていた
    if (!pend.first && cur === pend.want) hold = pend.nx;                   // 出たばかりのブロックと入れ替わった（か，たまたま同じ種類が出た）
    else { hold = pend.was; used = false; }                                // 何も起きなかった
    lastCnt = V.cnt; pend = null;
  }

  // ---- 集計 ----
  function newSess(V) {
    var tot = 0; for (var i = 0; i < 7; i++) tot += stat(V, i);
    return { cl: [0, 0, 0, 0], lines: lines(V), tot: tot, I: stat(V, 6), drought: 0, maxDrought: 0, holds: 0, over: false, type: V.gtype, score: 0, level: 0, maxH: 0 };
  }
  function finish(V) {
    if (!sess || sess.over) return;
    sess.over = true;
    if (sess.tot < 2 && sess.score === 0) return;
    save.games++;
    save.hist.unshift({ t: sess.type, s: sess.score, l: sess.type ? 25 - sess.lines : sess.lines, v: sess.level, q: sess.cl[3] });
    save.hist = save.hist.slice(0, 6);
    DS.save("tetris_ds", save); dirty = false;
  }
  function analyze(V) {
    var f = fieldOf(V); if (!f) { an = null; return; }
    var h = [], holes = 0, c, r, top;
    for (c = 0; c < 10; c++) {
      for (top = 0; top < 20 && f[top * 10 + c] === EMPTY; top++);
      h.push(20 - top);
      for (r = top + 1; r < 20; r++) if (f[r * 10 + c] === EMPTY) holes++;
    }
    // 棒を立てて入れたとき何列消えるか：その列だけ空いていて他の9マスが埋まっている段が，列の底から何段つづくか
    var best = 0, bestC = -1;
    for (c = 0; c < 10; c++) {
      var n = 0;
      for (r = 19 - h[c]; r >= 0 && n < 4; r--) {
        var full = true; for (var k = 0; k < 10; k++) if (k !== c && f[r * 10 + k] === EMPTY) { full = false; break; }
        if (!full) break; n++;
      }
      if (n > best) { best = n; bestC = c; }
    }
    an = { h: h, holes: holes, max: Math.max.apply(null, h), well: best, wellC: bestC };
  }
  function update(V, first) {
    // 落ちる速さ（1回の通知あたりの段数）．直近2回ぶんを持つ
    vy[1] = vy[0]; vy[0] = V.cnt === lastY.cnt && V.pstate === 1 ? Math.max(0, V.py - lastY.y) : 0; lastY = { cnt: V.cnt, y: V.py };
    settle(V);
    if (!inGame(V)) {
      finish(V); hold = -1; used = false; pend = null;
      lastCnt = -1; analyze(V); return;
    }
    var tot = 0, i; for (i = 0; i < 7; i++) tot += stat(V, i);
    if (!sess || sess.over && V.pstate !== 10 && tot <= 1 || tot < sess.tot) { if (sess) { hold = -1; used = false; pend = null; } sess = newSess(V); lastCnt = V.cnt; }
    if (lastCnt < 0) lastCnt = V.cnt;
    if (!pend && V.cnt !== lastCnt) { lastCnt = V.cnt; used = false; }
    // 日照り：長い棒（I）が出ないまま出たブロックの数
    var dI = stat(V, 6) - sess.I, dT = tot - sess.tot;
    if (dI > 0) sess.drought = 0; else if (dT > 0) sess.drought += dT;
    sess.I = stat(V, 6); sess.tot = tot;
    if (sess.drought > sess.maxDrought) sess.maxDrought = sess.drought;
    // 消したラインの内訳：ライン数の変化（B-TYPE は減っていく）
    var ln = lines(V), d = Math.abs(ln - sess.lines);
    if (d >= 1 && d <= 4) { sess.cl[d - 1]++; save.cl[d - 1]++; dirty = true; if (d === 4) { say("テトリス！"); flash = 10; } }
    sess.lines = ln; sess.score = score(V); sess.level = V.level; sess.type = V.gtype;
    analyze(V);
    if (an && V.pstate === 1 && an.max > sess.maxH) sess.maxH = an.max;
    // 自己ベスト
    if (V.gtype === 0) {
      var a = save.a;
      if (sess.score > a.score) { a.score = sess.score; dirty = true; }
      if (ln > a.lines) { a.lines = ln; dirty = true; }
      if (V.level > a.level && ln > 0) { a.level = V.level; dirty = true; }
      if (sess.cl[3] > a.tetris) { a.tetris = sess.cl[3]; dirty = true; }
      if (sess.maxDrought > a.drought) { a.drought = sess.maxDrought; dirty = true; }
    } else {
      if (sess.score > save.b.score) { save.b.score = sess.score; dirty = true; }
      if (ln === 0 && d > 0 && !sess.cleared) { sess.cleared = true; save.b.clears++; dirty = true; }
    }
    if (V.pstate === 10) finish(V);
    if (dirty && ++saveT >= 20) { saveT = 0; dirty = false; DS.save("tetris_ds", save); }
  }

  DS.dbg = function () { return { hold: hold, used: used, pend: !!pend, sess: sess, an: an, msg: msgT > 0 ? msg : "" }; };   // 試験用（games/tetris/test_hold.py）

  // ---- 描画 ----
  var G = { gold: "#ffd878", dim: "#b89ad0", white: "#fff8ec" };
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), f = function (v) { return Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1)); };
    return "rgb(" + f(n >> 16) + "," + f(n >> 8 & 255) + "," + f(n & 255) + ")";
  }
  // 宝石のように面取りしたブロック（種類・大きさごとに一度だけ描く）
  function block(x, y, s, c, dim) {
    var g = DS.g, k = "blk" + [Math.round(s * 3), c, dim ? 1 : 0].join("_");
    g.drawImage(K.tex(k, s, s, function (g) {
      var e = s * 0.17, z = dim ? 0.42 : 1, P = function (a, col) { g.fillStyle = col; g.beginPath(); a.forEach(function (q, i) { i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fill(); }, m = s - 0.35;
      g.fillStyle = "#0c0418"; g.fillRect(0, 0, s, s); P([[0, 0], [m, 0], [m - e, e], [e, e]], shade(c, dim ? 0.6 : 1.55)); P([[0, 0], [e, e], [e, m - e], [0, m]], shade(c, dim ? 0.5 : 1.28)); P([[m, 0], [m, m], [m - e, m - e], [m - e, e]], shade(c, 0.6 * z)); P([[0, m], [e, m - e], [m - e, m - e], [m, m]], shade(c, 0.4 * z));
      g.fillStyle = K.grad(g, 0, e, 0, m - e, [shade(c, dim ? 0.5 : 1.18), shade(c, 0.86 * z)]); g.fillRect(e, e, m - 2 * e, m - 2 * e); if (!dim && s > 6) { g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(e * 1.35, e * 1.35, s * 0.17, s * 0.09); g.fillRect(e * 1.35, e * 1.35, s * 0.09, s * 0.17); }
    }), x, y, s, s);
  }
  // 種類 t のブロックを (cx, cy) を中心に描く
  function piece(t, cx, cy, s, dim) {
    var sh = SHAPE[SPAWN[t]], x0 = 9, x1 = -9, y0 = 9, y1 = -9, i;
    for (i = 0; i < 4; i++) { x0 = Math.min(x0, sh[i][1]); x1 = Math.max(x1, sh[i][1]); y0 = Math.min(y0, sh[i][0]); y1 = Math.max(y1, sh[i][0]); }
    var ox = Math.round((cx - (x1 - x0 + 1) * s / 2) * 3) / 3, oy = Math.round((cy - (y1 - y0 + 1) * s / 2) * 3) / 3;
    for (i = 0; i < 4; i++) block(ox + (sh[i][1] - x0) * s, oy + (sh[i][0] - y0) * s, s, COLOR[t], dim);
  }
  // 夕暮れの町（自作の絵．一度だけ描く）
  function town(g, w, h) {
    var R = K.rnd(21), i, x, y;
    g.fillStyle = K.grad(g, 0, 0, 0, 200, ["#1c1450", "#4a2080", "#a83488", "#f06058", "#ffa848", "#ffe08c"]); g.fillRect(0, 0, w, h);
    for (i = 0; i < 60; i++) { g.globalAlpha = 0.25 + R() * 0.7; g.fillStyle = "#fff"; g.beginPath(); g.arc(R() * w, R() * 62, R() * 0.7 + 0.2, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = K.rad(g, 184, 168, 6, 150, ["rgba(255,250,200,1)", "rgba(255,210,110,.75)", "rgba(255,130,70,.28)", "rgba(255,80,80,0)"]); g.fillRect(0, 0, w, h); g.fillStyle = "#fffbe0"; g.beginPath(); g.arc(184, 168, 22, 0, 7); g.fill();
    for (i = 0; i < 16; i++) { x = R() * w; y = 40 + R() * 116; g.globalAlpha = 0.16 + R() * 0.24; g.fillStyle = y > 95 ? "#ffe0a0" : "#ff90a8"; g.beginPath(); g.ellipse(x, y, 34 + R() * 46, 1.6 + R() * 3.4, 0, 0, 7); g.fill(); g.globalAlpha *= 0.8; g.fillStyle = "#6a2878"; g.beginPath(); g.ellipse(x + 8, y + 2.6, 30 + R() * 30, 1.4 + R() * 2, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
    // 遠くの家なみ
    g.fillStyle = "#8a3070"; for (x = -4; x < w; x += 9 + R() * 12) { y = 186 - R() * 16; g.fillRect(x, y, 16, 60); if (R() < 0.4) { g.beginPath(); g.moveTo(x - 1, y); g.lineTo(x + 8, y - 9 - R() * 9); g.lineTo(x + 17, y); g.fill(); } }
    // 玉ねぎ形の屋根の塔：中心 x，屋根の下の高さ y，半径 r，塔の幅 b，しま模様の2色
    function tower(x, y, r, b, c1, c2, pat, wall) {
      g.fillStyle = K.grad(g, x - b, 0, x + b, 0, [wall || "#5c2050", "#b84868", "#ffb070"]); g.fillRect(x - b, y + r * 0.2, b * 2, h - y); g.fillStyle = "rgba(255,230,160,.9)"; for (var k = y + r * 0.7; k < 232; k += 15) { g.beginPath(); g.arc(x - b * 0.42, k, b * 0.16, Math.PI, 0); g.fillRect(x - b * 0.58, k, b * 0.32, b * 0.42); g.fill(); g.beginPath(); g.arc(x + b * 0.42, k, b * 0.16, Math.PI, 0); g.fillRect(x + b * 0.26, k, b * 0.32, b * 0.42); g.fill(); }
      g.fillStyle = "#ffd070"; g.fillRect(x - b * 1.14, y + r * 0.1, b * 2.28, r * 0.17); g.fillStyle = "#7a2c58"; g.fillRect(x - b * 1.05, y + r * 0.27, b * 2.1, r * 0.1);
      function onion() { g.beginPath(); g.moveTo(x - r * 0.62, y + r * 0.12); g.bezierCurveTo(x - r * 1.35, y - r * 0.55, x - r * 0.78, y - r * 1.12, x - r * 0.3, y - r * 1.5); g.quadraticCurveTo(x - r * 0.06, y - r * 1.72, x, y - r * 2.1); g.quadraticCurveTo(x + r * 0.06, y - r * 1.72, x + r * 0.3, y - r * 1.5); g.bezierCurveTo(x + r * 0.78, y - r * 1.12, x + r * 1.35, y - r * 0.55, x + r * 0.62, y + r * 0.12); g.closePath(); }
      g.save(); onion(); g.fillStyle = c1; g.fill(); g.clip(); g.fillStyle = c2; var j, m;
      if (pat === 0) for (j = -4; j < 9; j++) { g.beginPath(); g.moveTo(x - r * 1.4, y - r * 2 + j * r * 0.5); g.quadraticCurveTo(x, y - r * 1.6 + j * r * 0.5, x + r * 1.4, y - r * 2.5 + j * r * 0.5); g.lineTo(x + r * 1.4, y - r * 2.27 + j * r * 0.5); g.quadraticCurveTo(x, y - r * 1.37 + j * r * 0.5, x - r * 1.4, y - r * 1.77 + j * r * 0.5); g.fill(); }
      else if (pat === 1) for (j = -2; j <= 2; j++) { g.beginPath(); g.moveTo(x, y - r * 2.1); g.bezierCurveTo(x + (j - 0.24) * r * 0.62, y - r * 1.2, x + (j - 0.24) * r * 0.62, y - r * 0.6, x + (j - 0.24) * r * 0.36, y + r * 0.15); g.lineTo(x + (j + 0.24) * r * 0.36, y + r * 0.15); g.bezierCurveTo(x + (j + 0.24) * r * 0.62, y - r * 0.6, x + (j + 0.24) * r * 0.62, y - r * 1.2, x, y - r * 2.1); g.fill(); }
      else for (j = 0; j < 8; j++) for (m = -4; m < 5; m++) { var X = x + (m + (j & 1) / 2) * r * 0.4, Y = y - j * r * 0.26; g.beginPath(); g.moveTo(X, Y - r * 0.2); g.lineTo(X + r * 0.15, Y); g.lineTo(X, Y + r * 0.2); g.lineTo(X - r * 0.15, Y); g.fill(); }
      g.fillStyle = K.grad(g, x - r, 0, x + r, 0, ["rgba(30,4,50,.72)", "rgba(60,10,60,.12)", "rgba(255,220,140,.55)"]); g.fillRect(x - r * 1.5, y - r * 2.2, r * 3, r * 2.5); g.restore();
      g.strokeStyle = "#ffe8a0"; g.lineWidth = r * 0.07; g.beginPath(); g.moveTo(x, y - r * 2.05); g.lineTo(x, y - r * 2.55); g.stroke(); g.fillStyle = "#fff0b0"; g.beginPath(); g.arc(x, y - r * 2.55, r * 0.11, 0, 7); g.fill();
    }
    tower(10, 170, 11, 7, "#2c8a78", "#e8f0c8", 0); tower(128, 172, 11, 7, "#c03038", "#ffd070", 1); tower(30, 128, 17, 10, "#d84838", "#fff0d0", 1); tower(108, 126, 17, 10, "#2858b0", "#ffe080", 2); tower(69, 106, 25, 14, "#e8a828", "#c03848", 0);
    tower(246, 180, 11, 7, "#c83c48", "#ffe8c0", 0); tower(304, 146, 16, 9, "#2c9080", "#ffe080", 2); tower(272, 122, 20, 11, "#3858c0", "#f0f0ff", 1);
    // 手前の城壁
    g.fillStyle = K.grad(g, 0, 196, 0, h, ["#54164c", "#260a30"]); g.fillRect(0, 204, w, 40); for (x = 0; x < w; x += 10) { g.beginPath(); g.moveTo(x + 1, 205); g.lineTo(x + 1, 198); g.lineTo(x + 3, 195.5); g.lineTo(x + 4.5, 198); g.lineTo(x + 6, 195.5); g.lineTo(x + 8, 198); g.lineTo(x + 8, 205); g.fill(); }
  }
  function backdrop() { K.put("town", 0, 0, 320, 240, town); }
  // 金の細工のふちが付いた，すける暗い板
  function glass(x, y, w, h, key, a, hot) {
    DS.g.drawImage(K.tex("gl" + [w, h, key || "", a || "", hot || ""].join("_"), w + 12, h + 12, function (g) {
      g.translate(6, 6); g.save(); g.shadowColor = hot ? hot : "rgba(10,0,30,.8)"; g.shadowBlur = hot ? 18 : 9; g.shadowOffsetY = hot ? 0 : 4; K.rr(g, 0, 0, w, h, 6); g.strokeStyle = "#3a1030"; g.lineWidth = 3; g.stroke(); g.restore();
      K.rr(g, 0, 0, w, h, 6); g.fillStyle = "rgba(18,6,42," + (a || 0.62) + ")"; g.fill(); g.lineWidth = 2.4; g.strokeStyle = K.grad(g, 0, 0, w, h, ["#fff0b8", "#d89830", "#8a4c14", "#f0c050", "#fff0b8"]); K.rr(g, 1.2, 1.2, w - 2.4, h - 2.4, 5); g.stroke(); g.lineWidth = 0.6; g.strokeStyle = "rgba(255,220,130,.55)"; K.rr(g, 4, 4, w - 8, h - 8, 3); g.stroke();
      [[1.2, 1.2], [w - 1.2, 1.2], [1.2, h - 1.2], [w - 1.2, h - 1.2]].forEach(function (p) { g.fillStyle = "#8a1c34"; g.beginPath(); g.moveTo(p[0], p[1] - 4.2); g.lineTo(p[0] + 4.2, p[1]); g.lineTo(p[0], p[1] + 4.2); g.lineTo(p[0] - 4.2, p[1]); g.closePath(); g.fill(); g.strokeStyle = "#ffe8a0"; g.lineWidth = 0.9; g.stroke(); });
    }), x - 6, y - 6, w + 12, h + 12);
  }
  function lab(s, x, y, z, c, al, mx) { K.fitx(s, x, y, z || 10, c || G.gold, al || "left", mx || 90, true); }

  function field(V, fx, fy, S) {
    var g = DS.g, f = fieldOf(V), r, c, i, tint = { 0x7B: "#f0e8ff", 0x7C: "#48c8ff", 0x7D: "#5078ff" };
    g.fillStyle = "rgba(255,255,255,.055)"; for (c = 0; c < 10; c += 2) g.fillRect(fx + c * S, fy, S, 20 * S);
    if (!f) { K.wrap("盤面のデータが届いていません", fx + 6, fy + 60, 10 * S - 12, 10, G.dim, 14); return; }
    var chance = an && an.well >= 4 && inGame(V), base = chance ? 20 - an.h[an.wellC] : 0;
    if (chance) { var q = K.pulse(14); g.fillStyle = "rgba(80,230,255," + (0.16 + q * 0.22) + ")"; g.fillRect(fx + an.wellC * S, fy, S, base * S); g.fillStyle = "rgba(80,230,255," + (0.35 + q * 0.4) + ")"; g.fillRect(fx + an.wellC * S, fy + (base - 4) * S, S, 4 * S); }
    for (r = 0; r < 20; r++) for (c = 0; c < 10; c++) { var v = f[r * 10 + c]; if (v !== EMPTY) block(fx + c * S, fy + r * S, S, tint[v] || "#909090", false); }
    if (chance) { g.fillStyle = "rgba(255,255,255," + (K.pulse(14) * 0.16) + ")"; g.fillRect(fx, fy + (base - 4) * S, 10 * S, 4 * S); }
    if (inGame(V) && V.pstate === 1 && typeOf(V.piece) >= 0) {
      var sh = SHAPE[V.piece], col = COLOR[typeOf(V.piece)];
      if (valid(f, V.piece, V.px, V.py)) {            // 落ちる位置
        var d = dropDist(f, V.piece, V.px, V.py);
        for (i = 0; i < 4; i++) { var gr = V.py + d + sh[i][0], gc = V.px + sh[i][1]; if (gr >= 0) { g.globalAlpha = 0.34; g.fillStyle = col; g.fillRect(fx + gc * S, fy + gr * S, S, S); g.globalAlpha = 1; g.strokeStyle = "#fff"; g.lineWidth = 0.9; g.strokeRect(fx + gc * S + 0.8, fy + gr * S + 0.8, S - 1.6, S - 1.6); } }
      }
      for (i = 0; i < 4; i++) { var pr = V.py + sh[i][0], pc = V.px + sh[i][1]; if (pr >= 0 && pr < 20 && pc >= 0 && pc < 10) block(fx + pc * S, fy + pr * S, S, col, false); }
    }
  }

  function drawPlay(V) {
    var g = DS.g, on = inGame(V) || V.mode === 5, i, ready = inGame(V) && !used && !pend, chance = an && an.well >= 4 && inGame(V), best = chance && hold === 6;
    // ホールド
    glass(6, 6, 126, 146, "hold", 0.22, flash > 0 && (flash & 2) ? "#ffffff" : ready ? "#ffc850" : ""); K.num("HOLD", 69, 13, 2, used ? G.dim : "#fff2c0", { al: "center", sh: "#5a1030" });
    if (hold >= 0) {
      var hc = COLOR[hold], up = used ? 0 : Math.sin(DS.tick * 0.14) * 1.6; if (!used) { g.save(); g.translate(69, 74); g.scale(1.4, 1); g.fillStyle = K.rad(g, 0, 0, 4, 42, [shade(hc, 1.3).replace("rgb", "rgba").replace(")", ",.65)"), shade(hc, 1).replace("rgb", "rgba").replace(")", ",0)")]); g.fillRect(-42, -42, 84, 84); g.restore(); }
      piece(hold, 69, 74 + up, hold === 6 ? 26 : hold === 3 ? 30 : 28, used);
      if (used) { K.rr(g, 34, 65, 70, 18, 9); g.fillStyle = "rgba(20,6,40,.82)"; g.fill(); lab("つかいました", 69, 69, 10, G.white, "center", 62); }
      else if (hold === 6) for (i = 0; i < 3; i++) K.glint([24, 70, 112][i], [58, 92, 62][i], K.pulse(16 + i * 5) * 6, "#fff");
    } else { g.setLineDash([4, 3]); g.strokeStyle = "rgba(255,220,140,.6)"; g.lineWidth = 1.2; g.strokeRect(17, 61, 104, 26); g.setLineDash([]); lab("からっぽ", 69, 68.5, 11, G.gold, "center", 90); }
    // 押す所
    var bt = !inGame(V) ? (V.mode === 5 ? "デモ中" : "ゲームを はじめてね") : used ? "つぎのブロックで また つかえます" : hold < 0 ? "タッチで しまう" : "タッチで いれかえる", px = ready ? K.pulse(18) : 0;
    K.card(12, 121, 114, 25, ready ? { c: px > 0.5 ? "#fff4c0" : "#ffe48c", c2: "#e89828", line: "#fff8d8", r: 12, key: "go" } : { c: "#4a3460", c2: "#33204a", line: "#7a609a", r: 12, key: "no" }); K.fitx(bt, 69, 126.5, 13.5, ready ? "#5a1420" : "#c0a8d8", "center", 104, true);
    // 長い棒が来ない数
    var dr = sess ? sess.drought : 0, md = sess ? sess.maxDrought : 0, dc = dr >= 13 ? "#ff5a48" : dr >= 8 ? "#ffd040" : "#7cf090"; glass(6, 158, 126, 52, "dr", 0.55); for (i = 0; i < 4; i++) block(13 + i * 8, 166, 8, COLOR[6], false); lab("が 来ない", 48, 165, 10, G.white, "left", 40);
    K.num(dr, 112, 163, 2, dc, { al: "right", sh: "#200830" }); lab("個", 114, 166, 10, G.white, "left", 11); K.rr(g, 14, 184, 110, 7, 3); g.fillStyle = "rgba(0,0,0,.6)"; g.fill(); if (dr) { K.rr(g, 14, 184, Math.min(110, Math.max(7, dr * 5)), 7, 3); g.fillStyle = dc; g.fill(); } DS.sys("このゲームの最長 " + md, 124, 195, 9, G.dim, "right");
    // 盤面
    glass(138, 6, 98, 204, "fd", 0.78, chance ? "#50e0ff" : ""); if (on || V.mode === 4) field(V, 142, 10, 9); else K.wrap("ここに 盤面と 落ちる位置が うつります", 150, 92, 76, 10, G.gold, 15);
    var ln = lines(V); lab(V.gtype ? "のこり" : "ライン", 146, 194.5, 10, G.gold, "left", 34); K.num(ln, 228, 194, 1.333, G.white, { al: "right" });
    // 次
    glass(242, 6, 72, 74, "nx", 0.4); K.num("NEXT", 278, 13, 1.333, "#fff2c0", { al: "center", sh: "#5a1030" }); if (on && typeOf(V.next) >= 0) { var nt = typeOf(V.next); piece(nt, 278, 50, nt === 6 ? 15 : nt === 3 ? 20 : 19, false); }
    // レベルと得点
    glass(242, 86, 72, 68, "sc", 0.5); lab(V.gtype ? "B-TYPE" : "A-TYPE", 278, 91, 9, "#ffb060", "center", 60); lab("レベル", 249, 105, 9, G.gold, "left", 30); K.num(V.level, 307, 102, 2, G.white, { al: "right", sh: "#5a1030" }); lab("得点", 249, 124, 9, G.gold, "left", 30); K.num(DS.pad(score(V), 6, "0"), 278, 137, 1, G.white, { al: "center", sh: "#5a1030" });
    // 消したラインの内訳
    var cl = sess ? sess.cl : [0, 0, 0, 0], sum = cl[0] + cl[1] * 2 + cl[2] * 3 + cl[3] * 4, rate = sum ? Math.round(400 * cl[3] / sum) : 0; glass(242, 160, 72, 50, "cl", 0.55); lab("テトリス", 249, 166, 9.5, "#7ce8ff", "left", 38); K.num(cl[3], 307, 164.5, 1.667, "#7ce8ff", { al: "right", sh: "#5a1030" });
    lab("消した割合", 249, 181, 8.5, G.dim, "left", 36); K.num(rate, 299, 181, 1, "#ffd040", { al: "right" }); DS.sys("%", 300, 180, 9, "#ffd040"); DS.sys("1列" + cl[0] + " 2列" + cl[1] + " 3列" + cl[2], 278, 195, 8.5, G.white, "center");
    if (chance) {                                    // 4列消せる
      var z = K.pulse(12); K.card(140, 24 - z * 1.5, 94, 32, { c: "#fff6c8", c2: "#ffb838", line: "#a01c30", lw: 2, r: 8, key: "ch" }); K.fitx("4列 消せる！", 187, 28 - z * 1.5, 14, "#a01428", "center", 86, true); K.fitx(typeOf(V.piece) === 6 ? "光る所へ 立てて 落とそう" : best ? "ホールドの棒を 出そう" : "長い棒を まとう", 187, 43.5 - z * 1.5, 8.5, "#5a1420", "center", 86, true);
      if (best && ready) { var hx = 134 + z * 5; g.fillStyle = "#fff6c0"; g.strokeStyle = "#a01c30"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(hx - 8, 69); g.lineTo(hx, 69); g.lineTo(hx, 62); g.lineTo(hx + 12, 74); g.lineTo(hx, 86); g.lineTo(hx, 79); g.lineTo(hx - 8, 79); g.closePath(); g.fill(); g.stroke(); }
    }
    if (msgT > 0) { var m = String(msg).replace(/\n/g, " "); if (msg === "テトリス！") { serif2(m, 187, 78, 25, "#fff2a0", "#a01428"); for (i = 0; i < 7; i++) K.glint(150 + i * 13, 70 + (i * 37 % 50), K.pulse(8 + i) * 8, "#fff"); } else { K.card(14, 92, 110, 24, { c: "#fff4dc", c2: "#ffd8a0", line: "#a01c30", r: 6, key: "msg" }); K.fitx(m, 69, 98.5, 11, "#8a1428", "center", 102, true); } }
  }
  function serif2(s, x, y, z, c, e) { var g = DS.g, t = DS.tr(s); g.font = "900 " + z + "px 'Hiragino Mincho ProN','Noto Serif CJK JP','Hiragino Kaku Gothic ProN','Noto Sans CJK JP',serif"; g.textAlign = "center"; g.textBaseline = "top"; g.lineJoin = "round"; g.strokeStyle = e; g.lineWidth = 5; g.strokeText(t, x, y, 104); g.fillStyle = c; g.fillText(t, x, y, 104); g.textAlign = "left"; }

  function drawField(V) {
    var g = DS.g, i, c, on = inGame(V) || V.mode === 5, tot = 0, mx = 1, n = [], h = an ? an.h : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], max = an ? an.max : 0;
    glass(6, 6, 150, 204, "st", 0.72); lab("出てきた数", 81, 12, 12, "#fff2c0", "center", 120); for (i = 0; i < 7; i++) { n.push(stat(V, i)); tot += n[i]; mx = Math.max(mx, n[i]); }
    for (i = 0; i < 7; i++) {
      var y = 32 + i * 25, cur = on && typeOf(V.piece) === i && V.pstate === 1; if (cur) { K.rr(g, 10, y - 2, 142, 24, 4); g.fillStyle = "rgba(255,220,120,.22)"; g.fill(); }
      piece(i, 30, y + 10, 8, false); K.num(n[i], 82, y + 4, 1.333, cur ? "#ffe070" : G.white, { al: "right" }); K.rr(g, 88, y + 5, 36, 9, 3); g.fillStyle = "rgba(0,0,0,.55)"; g.fill(); if (n[i]) { K.rr(g, 88, y + 5, Math.max(4, 36 * n[i] / mx), 9, 3); g.fillStyle = COLOR[i]; g.fill(); } DS.sys((tot ? Math.round(100 * n[i] / tot) : 0) + "%", 150, y + 4, 10, G.dim, "right");
    }
    glass(162, 6, 152, 112, "hg", 0.72); lab("列ごとの高さ", 170, 12, 11, "#fff2c0", "left", 90); lab("最大", 258, 13, 9, G.dim, "left", 22); K.num(max, 306, 12, 1.333, max >= 15 ? "#ff5a48" : max >= 10 ? "#ffd040" : G.white, { al: "right" });
    var gx = 171, gy = 30, gh = 80; g.fillStyle = "rgba(255,90,72,.8)"; g.fillRect(gx - 2, gy + 20, 137, 0.8);                   // 高さ 15 の線（ここから上は危ない）
    for (c = 0; c < 10; c++) {
      var bh = h[c] * 4, x = gx + c * 13.4, well = an && an.well > 0 && an.wellC === c; g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(x, gy, 11.6, gh); g.fillStyle = K.grad(g, 0, gy, 0, gy + gh, ["#ff5a48", "#ffb040", "#70e080", "#38a8e0"]); g.fillRect(x, gy + gh - bh, 11.6, bh);
      if (well) { g.fillStyle = (DS.tick >> 2) & 1 ? "#7cf0ff" : "#28a0c0"; g.fillRect(x, gy + gh - bh - an.well * 4, 11.6, an.well * 4); }
    }
    glass(162, 124, 152, 86, "an", 0.72); lab("すきま（上がふさがった穴）", 170, 132, 10, G.white, "left", 108); K.num(an ? an.holes : 0, 306, 131, 1.333, an && an.holes > 6 ? "#ff5a48" : an && an.holes ? "#ffd040" : "#7cf090", { al: "right" });
    lab("棒を立てて消せる列", 170, 150, 10, G.white, "left", 108); K.num(an ? an.well : 0, 306, 149, 1.333, an && an.well >= 4 ? "#7ce8ff" : G.white, { al: "right" });
    if (an && an.well >= 4) { lab("テトリスのチャンス！", 238, 170, 14, (DS.tick >> 2) & 1 ? "#7cf0ff" : "#fff", "center", 138); if (hold === 6) lab("ホールドに棒があります", 238, 190, 10, "#ffd878", "center", 138); }
    else if (an && an.max >= 15) lab("あぶない！ 高く積みすぎ", 238, 176, 13, (DS.tick >> 2) & 1 ? "#ff6a58" : "#ffd040", "center", 138);
    else { lab("水色の点滅＝棒を入れると消える深さ", 238, 172, 9, G.dim, "center", 138); lab("画面にタッチ＝ホールド", 238, 189, 10, G.gold, "center", 138); }
    if (msgT > 0) { K.card(60, 92, 200, 26, { c: "#fff4dc", c2: "#ffd8a0", line: "#a01c30", r: 8, key: "msg2" }); K.fitx(String(msg).replace(/\n/g, " "), 160, 98.5, 13, "#8a1428", "center", 186, true); }
  }

  function drawRecord(V) {
    var a = save.a, b = save.b, i, y; function row(n, v, x, y, w, c) { lab(n, x, y, 10, G.white, "left", w - 58); K.num(v, x + w, y, 1.333, c || G.white, { al: "right" }); }
    glass(6, 6, 151, 98, "ra", 0.74); lab("A-TYPE 自己ベスト", 81, 12, 11, "#ffb060", "center", 130);
    [["得点", DS.pad(a.score, 6, "0"), "#ffe070"], ["ライン", a.lines], ["レベル", a.level], ["1ゲームのテトリス", a.tetris], ["日照りの最長", a.drought]].forEach(function (r, i) { row(r[0], r[1], 15, 28 + i * 14.5, 134, r[2]); });
    glass(163, 6, 151, 98, "rb", 0.74); lab("B-TYPE", 238, 12, 11, "#f8a0ff", "center", 130); row("得点", DS.pad(b.score, 6, "0"), 172, 28, 134, "#ffe070"); row("クリアした回数", b.clears, 172, 42.5, 134);
    lab("これまでの合計", 172, 60, 10, G.gold, "left", 130); DS.sys("ゲーム " + save.games + " 回 / ホールド " + save.holds + " 回", 172, 74, 9, G.white); DS.sys("1列" + save.cl[0] + " 2列" + save.cl[1] + " 3列" + save.cl[2] + " 4列" + save.cl[3], 172, 87, 9, G.white);
    glass(6, 110, 308, 100, "rh", 0.74); lab("最近のゲーム", 15, 115, 11, "#fff2c0", "left", 80); [["得点", 142], ["ライン", 196], ["レベル", 244], ["テトリス", 300]].forEach(function (q) { lab(q[0], q[1], 116, 9, G.dim, "right", 44); });
    if (!save.hist.length) lab("まだ記録がありません", 160, 152, 12, G.dim, "center", 200);
    for (i = 0; i < save.hist.length; i++) { var e = save.hist[i], best = e.t === 0 && e.s === a.score && e.s > 0; y = 130 + i * 13; if (best) K.star(77, y + 4.5, 5, "#ffd040"); DS.text(e.t ? "B-TYPE" : "A-TYPE", 16, y, e.t ? "#f8a0ff" : "#ffb060"); DS.text(DS.pad(e.s, 6, "0"), 94, y, best ? "#ffe070" : "w"); K.num(e.l, 196, y, 1, G.white, { al: "right" }); K.num(e.v, 244, y, 1, G.white, { al: "right" }); K.num(e.q || 0, 300, y, 1, "#7ce8ff", { al: "right" }); }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ-,'→!♥"], daku: "none" },
    init: function (V) {
      var d = { mode: 0, gtype: 0, pstate: 0, px: 5, py: 0, piece: 19, level: 0, lines0: 0, lines1: 0, score0: 0, score1: 0, score2: 0, next: 19, cnt: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("hold")) hold = +DS.q.get("hold");
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      if (flash > 0) flash--;
      backdrop();
      [drawPlay, drawField, drawRecord][tab](V);
      DS.hit("hold", 0, 0, W, H - DS.TAB_H);
      K.tabs(TABS, tab, { on: "#fff0c0", on2: "#f0b850", off: "#5c2458", off2: "#3a1040", inkOn: "#7a1428", inkOff: "#ffe0b0", bg: "#1a0624", line: "#d89830", z: 13 });
    },
    tap: function (id) {
      if (id && id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "hold") tryHold(DS.V);
    }
  });
})();
