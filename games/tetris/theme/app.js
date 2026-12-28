/* テトリス（任天堂版）2画面目
 *  PLAY  … ホールド／次のブロック（大きく），レベル・得点，ブロックごとの出現数，長い棒の日照り，消したラインの内訳
 *  FIELD … 盤面の写し（落下予測つき），列ごとの高さグラフ，すきまの数，「棒で何列消せるか」
 *  RECORD… 自己ベスト，最近のゲーム
 * ホールド（下画面のどこでもタッチ．タブ帯は除く）
 *  - しまってあるブロックと，今落ちているブロックを入れ替える．入れ替えたブロックは上から出直す
 *  - 空のときは「次のブロック」を出し，次のブロックは下画面が選び直す
 *  - 1つ置くまでに1回だけ
 * 書き込みはプレイヤー1用の控え（$60〜）へ行う．ゲームは毎コマ $60〜 → $40〜 に写してから処理するので，$40〜 に書いても消える．
 * 順番：高さ→横位置→落下タイマー→（次のブロック）→ブロックの種類．種類を最後にすることで，途中の状態は「今のブロックが上に戻っただけ」になる．
 */
(function () {
  "use strict";
  var W = 320, H = 240;
  var TABS = ["PLAY", "FIELD", "RECORD"], tab = +(DS.q.get("tab") || 0);
  // 種類の番号：0=T 1=J 2=Z 3=O 4=S 5=L 6=I（ゲームの統計の並びと同じ）
  var SPAWN = [2, 7, 8, 10, 11, 14, 18];                       // 出てくるときの向き番号
  var TYPE = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 4, 5, 5, 5, 5, 6, 6];
  var COLOR = ["#b85cf8", "#4070f8", "#f83830", "#f8d038", "#48d848", "#fc9838", "#3cd8fc"];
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
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    return "rgb(" + Math.round(r * k) + "," + Math.round(g * k) + "," + Math.round(b * k) + ")";
  }
  function block(x, y, s, c, dim) {
    var g = DS.g;
    g.fillStyle = "#000"; g.fillRect(x, y, s, s);
    g.fillStyle = dim ? shade(c, 0.5) : c; g.fillRect(x, y, s - 1, s - 1);
    if (s >= 6) {
      var e = s >= 12 ? 2 : 1;
      g.fillStyle = dim ? shade(c, 0.3) : shade(c, 0.55); g.fillRect(x, y + s - 1 - e, s - 1, e); g.fillRect(x + s - 1 - e, y, e, s - 1);
      g.fillStyle = dim ? shade(c, 0.75) : "#fff"; g.fillRect(x, y, e, e); g.fillRect(x + e, y + e, e, e); if (s >= 12) g.fillRect(x + 2 * e, y + e, e, e), g.fillRect(x + e, y + 2 * e, e, e);
    }
  }
  // 種類 t のブロックを (cx, cy) を中心に描く
  function piece(t, cx, cy, s, dim) {
    var sh = SHAPE[SPAWN[t]], x0 = 9, x1 = -9, y0 = 9, y1 = -9, i;
    for (i = 0; i < 4; i++) { x0 = Math.min(x0, sh[i][1]); x1 = Math.max(x1, sh[i][1]); y0 = Math.min(y0, sh[i][0]); y1 = Math.max(y1, sh[i][0]); }
    var ox = Math.round(cx - (x1 - x0 + 1) * s / 2), oy = Math.round(cy - (y1 - y0 + 1) * s / 2);
    for (i = 0; i < 4; i++) block(ox + (sh[i][1] - x0) * s, oy + (sh[i][0] - y0) * s, s, COLOR[t], dim);
  }
  function box(x, y, w, h, title, c) { DS.frame(x, y, w, h, c || "w"); DS.text(title, x + 8, y + 6, c || "w"); }

  function drawPlay(V) {
    var on = inGame(V) || V.mode === 5, i;
    // 左：ホールドと次
    var hc = flash > 0 && (flash & 2) ? "y" : used ? "g" : "c";
    box(4, 4, 100, 78, "HOLD", hc);
    if (hold >= 0) piece(hold, 54, 50, 16, used);
    else DS.sys("からっぽ", 54, 44, 11, "g", "center");
    if (used && hold >= 0) DS.rtext("USED", 96, 10, "g");
    box(4, 84, 100, 78, "NEXT", "w");
    if (on && typeOf(V.next) >= 0) piece(typeOf(V.next), 54, 130, 16, false);
    DS.frame(4, 164, 100, 48, "w");
    if (msgT > 0) DS.sysWrap(msg, 10, 171, 90, 11, "y", 14);
    else if (!inGame(V)) DS.sysWrap(V.mode === 5 ? "デモ中" : "ゲームを\nはじめてね", 10, 171, 90, 11, "g", 14);
    else if (used) DS.sysWrap("つぎのブロックで\nまた つかえます", 10, 171, 90, 10, "g", 14);
    else DS.sysWrap(hold < 0 ? "画面にタッチで\nブロックをしまう" : "画面にタッチで\nいれかえる", 10, 171, 90, 10, "w", 14);

    // 右上：レベルと得点
    DS.frame(108, 4, 208, 34, "w");
    DS.text(V.gtype ? "B-TYPE" : "A-TYPE", 116, 10, "o"); DS.text("LEVEL " + DS.pad(V.level, 2, "0"), 180, 10, "w");
    if (V.mode === 5) DS.text("DEMO", 276, 10, "r");
    DS.text("SCORE " + DS.pad(score(V), 6, "0"), 116, 23, "w"); DS.text("LINES " + DS.pad(lines(V), 3, "0"), 228, 23, "n");

    // 出現数
    DS.frame(108, 40, 208, 88, "w");
    var tot = 0, mx = 1, n = []; for (i = 0; i < 7; i++) { n.push(stat(V, i)); tot += n[i]; mx = Math.max(mx, n[i]); }
    for (i = 0; i < 7; i++) {
      var y = 46 + i * 11, isCur = on && typeOf(V.piece) === i && V.pstate === 1;
      var sh = SHAPE[SPAWN[i]];
      for (var k = 0; k < 4; k++) block(116 + (sh[k][1] + (i === 6 ? 2 : 1)) * 5, y + sh[k][0] * 5 - (i === 6 ? -2 : 0), 5, COLOR[i], false);
      DS.text(DS.pad(n[i], 3, "0"), 142, y + 1, isCur ? "y" : "w");
      DS.rect(172, y + 1, 100, 8, "#181818"); DS.rect(172, y + 1, Math.round(100 * n[i] / mx), 8, COLOR[i]);
      DS.rtext(tot ? DS.pad(Math.round(100 * n[i] / tot), 2) : " 0", 300, y + 1, "g"); DS.sys("%", 301, y, 9, "g");
    }

    // 日照り
    DS.frame(108, 130, 208, 30, "w");
    var dr = sess ? sess.drought : 0, md = sess ? sess.maxDrought : 0, dc = dr >= 13 ? "r" : dr >= 8 ? "y" : "n";
    DS.sys("長い棒が来ない", 116, 135, 10, "w"); DS.text(DS.pad(dr, 2), 196, 136, dc); DS.sys("個", 214, 135, 10, "w");
    DS.text("MAX " + DS.pad(md, 2), 260, 136, "g");
    DS.rect(116, 149, 192, 6, "#181818"); DS.rect(116, 149, Math.min(192, dr * 8), 6, dc);

    // 消したラインの内訳
    DS.frame(108, 162, 208, 50, "w");
    var cl = sess ? sess.cl : [0, 0, 0, 0], sum = cl[0] + cl[1] * 2 + cl[2] * 3 + cl[3] * 4;
    var names = ["1列", "2列", "3列", "4列"], cc = ["w", "n", "o", "c"];
    for (i = 0; i < 4; i++) {
      var x = 114 + i * 50;
      DS.sys(names[i], x + 4, 167, 10, cc[i]); DS.text(DS.pad(cl[i], 3), x + 20, 169, "w");
    }
    DS.text("TETRIS", 116, 183, "c"); DS.sys("で消した割合", 166, 181, 10, "w");
    var rate = sum ? Math.round(100 * cl[3] * 4 / sum) : 0;
    DS.rtext(DS.pad(rate, 3), 292, 183, "y"); DS.sys("%", 293, 182, 9, "y");
    DS.rect(116, 197, 192, 6, "#181818"); DS.rect(116, 197, Math.round(192 * rate / 100), 6, "c");
  }

  function drawField(V) {
    var g = DS.g, f = fieldOf(V), S = 10, fx = 8, fy = 8, r, c, i;
    DS.rect(fx - 2, fy - 2, 10 * S + 4, 20 * S + 4, "w"); DS.rect(fx, fy, 10 * S, 20 * S, "#000");
    if (!f) { DS.sysWrap("盤面のデータが届いていません", fx + 6, 90, 90, 10, "g"); }
    else {
      var tint = { 0x7B: "#f8f8f8", 0x7C: "#3cbcfc", 0x7D: "#4070f8" };
      for (r = 0; r < 20; r++) for (c = 0; c < 10; c++) { var v = f[r * 10 + c]; if (v !== EMPTY) block(fx + c * S, fy + r * S, S, tint[v] || "#909090", false); }
      if (inGame(V) && V.pstate === 1 && typeOf(V.piece) >= 0) {
        var sh = SHAPE[V.piece], col = COLOR[typeOf(V.piece)];
        if (valid(f, V.piece, V.px, V.py)) {            // 落下予測（枠だけ）
          var d = dropDist(f, V.piece, V.px, V.py);
          g.strokeStyle = col; g.lineWidth = 1;
          for (i = 0; i < 4; i++) { var gr = V.py + d + sh[i][0], gc = V.px + sh[i][1]; if (gr >= 0) g.strokeRect(fx + gc * S + 1.5, fy + gr * S + 1.5, S - 4, S - 4); }
        }
        for (i = 0; i < 4; i++) { var pr = V.py + sh[i][0], pc = V.px + sh[i][1]; if (pr >= 0 && pr < 20 && pc >= 0 && pc < 10) block(fx + pc * S, fy + pr * S, S, col, false); }
      }
    }
    // 右：高さグラフ
    DS.frame(118, 4, 198, 112, "w"); DS.sys("列ごとの高さ", 126, 8, 10, "y");
    var h = an ? an.h : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], max = an ? an.max : 0;
    DS.text("MAX " + DS.pad(max, 2), 252, 10, max >= 15 ? "r" : max >= 10 ? "y" : "w");
    var gx = 130, gy = 24, gh = 80;
    DS.rect(gx - 1, gy + 5 * 4, 174, 1, "#602020");                   // 高さ 15 の線（ここから上は危ない）
    for (c = 0; c < 10; c++) {
      var bh = h[c] * 4, well = an && an.well > 0 && an.wellC === c;
      DS.rect(gx + c * 17, gy, 15, gh, "#101010");
      DS.rect(gx + c * 17, gy + gh - bh, 15, bh, h[c] >= 15 ? "r" : h[c] >= 10 ? "y" : "n");
      if (well) { DS.rect(gx + c * 17, gy + gh - bh - an.well * 4, 15, an.well * 4, (DS.tick >> 2) & 1 ? "c" : "#186078"); }
    }
    DS.frame(118, 118, 198, 94, "w");
    DS.sys("すきま（上がふさがった穴）", 126, 124, 10, "w"); DS.rtext(DS.pad(an ? an.holes : 0, 3), 306, 126, an && an.holes > 6 ? "r" : an && an.holes ? "y" : "n");
    DS.sys("棒を立てて消せる列", 126, 142, 10, "w"); DS.rtext(DS.pad(an ? an.well : 0, 3), 306, 144, an && an.well >= 4 ? "c" : "w");
    if (an && an.well >= 4) { DS.sys("テトリスのチャンス！", 126, 160, 12, (DS.tick >> 2) & 1 ? "c" : "w"); if (hold === 6) DS.sys("ホールドに棒があります", 126, 176, 10, "y"); }
    else if (an && an.max >= 15) DS.sys("あぶない！ 高く積みすぎ", 126, 160, 12, (DS.tick >> 2) & 1 ? "r" : "y");
    else DS.sys("水色の点滅＝棒を入れると消える深さ", 126, 160, 9, "g");
    DS.sys("HOLD", 126, 193, 9, "g"); if (hold >= 0) piece(hold, 172, 197, 6, used); else DS.sys("なし", 160, 193, 9, "g");
    DS.sys("NEXT", 220, 193, 9, "g"); if (typeOf(V.next) >= 0 && (inGame(V) || V.mode === 5)) piece(typeOf(V.next), 268, 197, 6, false);
  }

  function drawRecord(V) {
    var a = save.a, b = save.b, i;
    DS.frame(4, 4, 154, 98, "w"); DS.text("A-TYPE", 12, 10, "o"); DS.sys("自己ベスト", 68, 8, 10, "y");
    var rows = [["得点", DS.pad(a.score, 6, "0")], ["ライン", DS.pad(a.lines, 3)], ["レベル", DS.pad(a.level, 2)], ["1ゲームのテトリス", DS.pad(a.tetris, 2)], ["日照りの最長", DS.pad(a.drought, 2)]];
    for (i = 0; i < rows.length; i++) { DS.sys(rows[i][0], 12, 24 + i * 15, 10, "w"); DS.rtext(rows[i][1], 150, 26 + i * 15, "w"); }
    DS.frame(162, 4, 154, 98, "w"); DS.text("B-TYPE", 170, 10, "o");
    DS.sys("得点", 170, 24, 10, "w"); DS.rtext(DS.pad(b.score, 6, "0"), 308, 26, "w");
    DS.sys("クリアした回数", 170, 39, 10, "w"); DS.rtext(DS.pad(b.clears, 3), 308, 41, "w");
    DS.sys("これまでの合計", 170, 56, 10, "y");
    DS.sys("ゲーム " + save.games + " 回 / ホールド " + save.holds + " 回", 170, 70, 9, "w");
    DS.sys("1列" + save.cl[0] + " 2列" + save.cl[1] + " 3列" + save.cl[2] + " 4列" + save.cl[3], 170, 84, 9, "w");
    DS.frame(4, 104, 312, 108, "w"); DS.sys("最近のゲーム", 12, 108, 10, "y");
    DS.sys("得点", 96, 108, 9, "g"); DS.sys("ライン", 160, 108, 9, "g"); DS.sys("レベル", 206, 108, 9, "g"); DS.sys("テトリス", 258, 108, 9, "g");
    if (!save.hist.length) DS.sys("まだ記録がありません", 160, 150, 10, "g", "center");
    for (i = 0; i < save.hist.length; i++) {
      var e = save.hist[i], y = 124 + i * 14, best = e.t === 0 && e.s === a.score && e.s > 0;
      DS.text(e.t ? "B-TYPE" : "A-TYPE", 12, y, e.t ? "p" : "o"); DS.text(DS.pad(e.s, 6, "0"), 88, y, best ? "y" : "w");
      DS.text(DS.pad(e.l, 3), 160, y, "w"); DS.text(DS.pad(e.v, 2), 214, y, "w"); DS.text(DS.pad(e.q || 0, 2), 270, y, "c");
      if (best) DS.text("!", 140, y, "y");
    }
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
      DS.rect(0, 0, W, H, "#000");
      [drawPlay, drawField, drawRecord][tab](V);
      DS.hit("hold", 0, 0, W, H - DS.TAB_H);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id && id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "hold") tryHold(DS.V);
    }
  });
})();
