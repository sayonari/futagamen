/* テトリス2＋ボンブリス 2画面目
 *  PLAY  … テトリス側：ホールド／次のブロック（大きく），タイプ・レベル・得点，種類ごとの出現数，長い棒の日照り，消したラインの内訳
 *          ボンブリス側：面，残りピース，爆弾の数（小・大），残りブロック，面ごとの記録
 *  FIELD … 盤面の写し（落下予測つき），列ごとの高さ，すきま，「棒で何列消せるか」／ボンブリスでは爆弾の位置
 *  RECORD… 自己ベスト（A・B・C タイプ，ボンブリスの面ごと），最近のゲーム
 * ホールド（テトリス側の 1 人用だけ．下画面のどこでもタッチ．タブ帯は除く）
 *  - しまってあるブロックと，今落ちているブロックを入れ替える．入れ替えたブロックは上から出直す
 *  - 空のときは，下画面が選んだブロックを出す（ゲームの「次のブロック」はそのまま．理由は NOTES.md）
 *  - 1つ置くまでに1回だけ
 * 書き込みの順番：高さ→横位置→高さ→形の表の位置（1〜2 バイト）→高さ→向き→種類→描き直しの合図（高さを何度も書く理由は tryHold のコメント）．
 */
(function () {
  "use strict";
  var W = 320, H = 240;
  var TABS = ["PLAY", "FIELD", "RECORD"], tab = +(DS.q.get("tab") || 0);
  // 種類の番号（ゲームと同じ）：0=I 1=O 2=Z 3=S 4=J 5=L 6=T
  var COLOR = ["#3cd8fc", "#f8d038", "#f83830", "#48d848", "#4070f8", "#fc9838", "#b85cf8"];
  // 種類・向きごとの 4 マス [dy, dx]（中心からのずれ）．games/tetris2bombliss/verify_shapes.py で実測と照合済み
  var SHAPE = [
    [[[0, -1], [0, 0], [0, 1], [0, 2]], [[-1, 1], [0, 1], [1, 1], [2, 1]], [[1, 2], [1, 1], [1, 0], [1, -1]], [[2, 0], [1, 0], [0, 0], [-1, 0]]],
    [[[0, 0], [0, 1], [1, 0], [1, 1]], [[0, 1], [1, 1], [0, 0], [1, 0]], [[1, 1], [1, 0], [0, 1], [0, 0]], [[1, 0], [0, 0], [1, 1], [0, 1]]],
    [[[0, -1], [0, 0], [1, 0], [1, 1]], [[-1, 0], [0, 0], [0, -1], [1, -1]], [[0, 1], [0, 0], [-1, 0], [-1, -1]], [[1, 0], [0, 0], [0, 1], [-1, 1]]],
    [[[1, -1], [1, 0], [0, 0], [0, 1]], [[-1, -1], [0, -1], [0, 0], [1, 0]], [[-1, 1], [-1, 0], [0, 0], [0, -1]], [[1, 1], [0, 1], [0, 0], [-1, 0]]],
    [[[0, -1], [0, 0], [0, 1], [1, 1]], [[-1, 0], [0, 0], [1, 0], [1, -1]], [[0, 1], [0, 0], [0, -1], [-1, -1]], [[1, 0], [0, 0], [-1, 0], [-1, 1]]],
    [[[1, -1], [0, -1], [0, 0], [0, 1]], [[-1, -1], [-1, 0], [0, 0], [1, 0]], [[-1, 1], [0, 1], [0, 0], [0, -1]], [[1, 1], [1, 0], [0, 0], [-1, 0]]],
    [[[0, -1], [0, 0], [0, 1], [1, 0]], [[-1, 0], [0, 0], [1, 0], [0, -1]], [[0, 1], [0, 0], [0, -1], [-1, 0]], [[1, 0], [0, 0], [-1, 0], [0, 1]]]
  ];
  var EMPTY = 0x10, COLS = 10, ROWS = 22, PTR0 = 0xE3AF, FREE_ROWS = 6;
  var A = { Y: 0xBD, X: 0xBB, ROT: 0xB9, TYPE: 0xB7, PLO: 0xBF, PHI: 0xC1, FLAG: 0xB1 };
  var TNAME = ["A-TYPE", "B-TYPE", "C-TYPE"];

  var save = DS.load("tetris2bombliss_ds", null) || {};
  (function (d) { for (var k in d) if (!(k in save)) save[k] = d[k]; })(
    { t: [{ score: 0, lines: 0, level: 0, tetris: 0, drought: 0 }, { score: 0, clears: 0 }, { score: 0, lines: 0, level: 0 }], bomb: {}, bombClears: 0, hist: [], games: 0, holds: 0, cl: [0, 0, 0, 0] });
  var dirty = false, saveT = 0;

  var hold = -1, used = false, pend = null, lastCnt = -1, flash = 0, msg = "", msgT = 0;
  var vy = [0, 0], lastY = { cnt: -1, y: 0 }, NOGUARD = !!DS.q.get("noguard");
  var sess = null, an = null, bs = null, idle = 0;      // sess＝今のゲームの集計，an＝盤面の分析，bs＝ボンブリスの集計

  function say(s) { msg = s; msgT = 30; }
  function isTetris(V) { return (V.a4 & 0x80) !== 0; }
  function isBomb(V) { return (V.a4 & 0x80) === 0 && (V.a4 & 0x30) !== 0 && (V.a4 & 0x04) === 0; }
  function gtype(V) { return Math.min(2, V.a4 & 3); }
  function score(V) { return V.sc0 + V.sc1 * 256 + V.sc2 * 65536; }
  function lines(V) { return V.ln0 + V.ln1 * 256; }
  function nextType(V) { var n = (V.next - 12) / 5; return V.next >= 12 && n <= 6 && n === Math.floor(n) ? n : -1; }
  // 盤面：プレイ中は 0x10（空）〜0x23 の値だけ．結果画面などではこの領域が別の用途に使われるので，範囲外の値があれば「無い」とみなす
  function fieldOf(V) {
    var f = V.field; if (!f || f.length !== 220) return null;
    for (var i = 0; i < 220; i++) if (f[i] < 0x10 || f[i] > 0x23) return null;
    return f;
  }
  // 落下中ブロックの中心のマス．横＝(X−$48)/8−1，縦＝(Y−7)/8−1（盤面のいちばん上の段が 0）
  function cxOf(V) { return ((V.bx - 0x48) >> 3) - 1; }
  function cyOf(V) { return ((V.by - 7) >> 3) - 1; }
  function blocked(f, r, c) { return c < 0 || c >= COLS || r >= ROWS || (r >= 0 && f[r * COLS + c] !== EMPTY); }
  function valid(f, t, rot, cx, cy) { var s = SHAPE[t][rot & 3]; for (var i = 0; i < 4; i++) if (blocked(f, cy + s[i][0], cx + s[i][1])) return false; return true; }
  function dropDist(f, t, rot, cx, cy) { var d = 0; while (d < 24 && valid(f, t, rot, cx, cy + d + 1)) d++; return d; }
  function controllable(V) { return isTetris(V) && !(V.a4 & 0x40) && V.cls === 4 && V.type <= 6 && (V.b1 & 0x80) !== 0; }

  // ---- ホールド ----
  function tryHold(V) {
    if (isBomb(V)) return say("ボンブリスでは\nつかえません");
    if (!isTetris(V)) return say("テトリスの\nゲームちゅうに\nつかえます");
    if (V.a4 & 0x40) return say("2人用では\nつかえません");
    if (used || pend) return say("つぎのブロック\nまで まってね");
    // $B1 が $80 ちょうど＝落下中で，横すべり・回転の途中でない（着地すると最上位ビットが落ち，20 コマの猶予のあと置かれる）．形の表の位置が種類と合っていることも確かめる
    if (V.b1 !== 0x80 || V.cls !== 4 || V.type > 6 || V.plo + V.phi * 256 !== PTR0 + 20 * V.type) return say("いまは\nできません");
    var f = fieldOf(V), cur = V.type, i;
    if (f && !NOGUARD) {
      var cx = cxOf(V), cy = cyOf(V);
      // 置かれる瞬間と書き込みが入れ違うと困るので，着地している／着地まで「いまの速さで 0.3 秒ぶん＋1段」以内なら断る
      if (valid(f, cur, V.rot, cx, cy) && dropDist(f, cur, V.rot, cx, cy) * 8 - ((V.by - 7) & 7) <= Math.max(vy[0], vy[1]) * 3 + 8) return say("ちゃくち寸前は\nできません");
      // 書きかえの途中で積んだブロックに届かないよう，上の 6 段が空いていることを求める（書き込みの順番のコメント参照）
      for (i = 0; i < FREE_ROWS * COLS; i++) if (f[i] !== EMPTY) return say("うえが つまって\nいて だせません");
    }
    var first = hold < 0, want = hold;
    if (first) { want = Math.floor(Math.random() * 7); if (want === cur) want = Math.floor(Math.random() * 7); }
    // 下を押していると 1 コマに約 1 段落ちる．形が変わる書き込み（横位置・形の表の位置・向き）のたびに，その直前で高さを上へ戻し直す．
    // こうすると，どの書き込みの時点でもブロックは上から 2〜3 段以内にいて，上の 6 段が空いていれば積んだブロックに重ならない．
    // （実測：戻すのが最初の 1 回だけだと，下を押しながらのホールドで，形が変わった瞬間に重なって 1〜2 マス欠けて置かれた）
    // 形の表の位置は 2 バイト．上位が変わるときは，途中の値が表の中に収まる順（上がるときは上位→下位，下がるときは下位→上位）で書く
    var p = PTR0 + 20 * want, lo = [A.PLO, p & 255], hi = [A.PHI, p >> 8], top = [A.Y, want === 0 ? 0x0F : 0x07];
    var w = [top, [A.X, 0x70], top];
    if (hi[1] > V.phi) w.push(hi, top, lo); else if (hi[1] < V.phi) w.push(lo, top, hi); else w.push(lo);
    w.push(top, [A.ROT, 0], [A.TYPE, want], [A.FLAG, 0xA0]);    // $B1=$A0 は「回転し終わった」の合図．ゲームが落下中ブロックの絵を作り直す
    pend = { first: first, cnt: V.cnt, was: hold, cur: cur, nx: nextType(V), want: want, t: 0, t2: 0, tries: 0, w: w };
    DS.writes(w);
    hold = cur; used = true; flash = 10;
    save.holds++; dirty = true; if (sess) sess.holds++;
  }
  function settle(V) {
    if (!pend) return;
    if (!isTetris(V)) { pend = null; return; }
    if (V.cnt === pend.cnt) {
      if (!(V.b1 & 0x80)) {
        // 置かれた後〜次が出る前．高さの書き込み（最初の 1 バイト）が置かれた後に入ったなら，高さは出現位置のまま（ゲームは次が出るまで書き直さない）
        if (V.by <= 0x0F) { hold = pend.was; used = false; pend = null; say("まにあいません\nでした"); }
        else if (V.type === pend.want && ++pend.t >= 3) { if (pend.first) arrived(pend.want); pend = null; }
        return;
      }
      if (V.type === pend.want && V.plo + V.phi * 256 === PTR0 + 20 * pend.want) {       // 成功
        if (pend.first) arrived(pend.want);
        // 横すべりの途中で書き込みが入ると，横位置が 8 の倍数からずれたまま止まることがある → そろえ直す
        if (V.b1 === 0x80 && ((V.bx - 0x48) & 7)) DS.writes([[A.X, ((V.bx - 0x48 + 4) & 0xF8) + 0x48], [A.FLAG, 0xA0]]);
        pend = null;
      }
      else if (++pend.t < 4) return;
      else if (pend.tries < 1) { pend.tries++; pend.t = 0; DS.writes(pend.w); }
      else { hold = pend.was; used = false; pend = null; say("ホールド\nできませんでした"); }
      return;
    }
    if (!(V.b1 & 0x80) || ++pend.t2 < 2) return;
    // 書き込みが入る前にブロックが置かれ，次のブロックが出ていた
    arrived(pend.nx);
    if (V.type === pend.want && pend.nx !== pend.want) hold = pend.nx;      // 出たばかりのブロックと入れ替わった
    else { hold = pend.was; used = false; }                                // 何も起きなかった
    lastCnt = V.cnt; pend = null;
  }

  // ---- 集計 ----
  function newSess(V) {
    return { type: gtype(V), n: [0, 0, 0, 0, 0, 0, 0], cl: [0, 0, 0, 0], lines: lines(V), drought: 0, maxDrought: 0, holds: 0, over: false, score: score(V), level: V.level, cleared: false };
  }
  function arrived(t) {          // ブロックが 1 つ来た
    if (!sess || t < 0 || t > 6) return;
    sess.n[t]++;
    if (t === 0) sess.drought = 0; else sess.drought++;
    if (sess.drought > sess.maxDrought) sess.maxDrought = sess.drought;
  }
  function finish() {
    if (!sess || sess.over) return;
    sess.over = true;
    var tot = 0; for (var i = 0; i < 7; i++) tot += sess.n[i];
    if (tot < 2 && sess.score === 0) return;
    save.games++;
    save.hist.unshift({ t: sess.type, s: sess.score, l: sess.type === 1 ? 25 - sess.lines : sess.lines, v: sess.level, q: sess.cl[3] });
    save.hist = save.hist.slice(0, 6);
    DS.save("tetris2bombliss_ds", save); dirty = false;
  }
  function analyze(V) {
    var f = fieldOf(V); if (!f) { an = null; return; }
    var h = [], holes = 0, c, r, top, n = 0, small = 0, big = 0;
    for (r = 0; r < ROWS * COLS; r++) { var v = f[r]; if (v !== EMPTY) n++; if (v === 0x14) small++; else if (v === 0x20) big++; }
    for (c = 0; c < COLS; c++) {
      for (top = 0; top < ROWS && f[top * COLS + c] === EMPTY; top++);
      h.push(ROWS - top);
      for (r = top + 1; r < ROWS; r++) if (f[r * COLS + c] === EMPTY) holes++;
    }
    var best = 0, bestC = -1;
    for (c = 0; c < COLS; c++) {
      var k = 0;
      for (r = ROWS - 1 - h[c]; r >= 0 && k < 4; r--) {
        var full = true; for (var j = 0; j < COLS; j++) if (j !== c && f[r * COLS + j] === EMPTY) { full = false; break; }
        if (!full) break; k++;
      }
      if (k > best) { best = k; bestC = c; }
    }
    an = { h: h, holes: holes, max: Math.max.apply(null, h), well: best, wellC: bestC, cells: n, small: small, big: big };
  }
  function updateBomb(V) {
    var stage = V.level & 0x7F, f = fieldOf(V);
    if (!bs || bs.a4 !== V.a4 || bs.stage !== stage) bs = { a4: V.a4, stage: stage, left: V.sc0, cells0: 0, had: false, done: false };
    if (f && an && an.cells > 0) { bs.left = V.sc0; bs.had = true; bs.done = false; if (an.cells > bs.cells0) bs.cells0 = an.cells; }
    else if (!f && bs.had && !bs.done && V.a4 === 0x20) {
      // 盤面の領域が結果画面に使われた＝面クリア（ゲームオーバーのときは空の盤面に戻る）．得点＝残りピース
      bs.done = true; save.bombClears++;
      if (!(save.bomb[stage] >= bs.left)) save.bomb[stage] = bs.left;
      say("クリア！ " + bs.left); DS.save("tetris2bombliss_ds", save);
    } else if (f && an && an.cells === 0) bs.had = false;
  }
  function update(V, first) {
    vy[1] = vy[0]; vy[0] = V.cnt === lastY.cnt && (V.b1 & 0x80) ? Math.max(0, V.by - lastY.y) : 0; lastY = { cnt: V.cnt, y: V.by };      // 落ちる速さ（0.1 秒あたりのドット数）
    settle(V);
    analyze(V);
    if (isBomb(V)) { finish(); hold = -1; used = false; pend = null; lastCnt = -1; updateBomb(V); return; }
    if (!isTetris(V)) { finish(); hold = -1; used = false; pend = null; lastCnt = -1; return; }
    var sc = score(V), ln = lines(V);
    // ゲームオーバー：盤面が下から埋められ，いちばん上の段まで全部埋まる（GAME OVER の札の所だけ空く）．
    // 盤面が読めないときは，落下中でない状態が 4 秒つづいたら終わりとみなす
    idle = V.b1 & 0x80 ? 0 : idle + 1;
    var over = idle > 40, f0 = fieldOf(V);
    if (f0) { over = true; for (var c0 = 0; c0 < COLS; c0++) if (f0[c0] === EMPTY) over = false; }
    if (!sess || sess.type !== gtype(V) || sc < sess.score || (sess.over && !over && (V.b1 & 0x80))) {
      finish(); sess = newSess(V); hold = DS.q.get("hold") && first ? hold : -1; used = false; pend = null; lastCnt = -1;
    }
    if (over) { finish(); return; }
    if (lastCnt < 0) { lastCnt = V.cnt; if (controllable(V)) arrived(V.type); }
    if (!pend && V.cnt !== lastCnt && controllable(V)) { lastCnt = V.cnt; used = false; arrived(V.type); }
    var d = Math.abs(ln - sess.lines);
    if (d >= 1 && d <= 4) { sess.cl[d - 1]++; save.cl[d - 1]++; dirty = true; if (d === 4) { say("テトリス！"); flash = 10; } }
    sess.lines = ln; sess.score = sc; sess.level = V.level;
    var b = save.t[sess.type];
    if (sc > b.score) { b.score = sc; dirty = true; }
    if (sess.type === 1) { if (ln === 0 && d > 0 && !sess.cleared) { sess.cleared = true; b.clears++; dirty = true; } }
    else {
      if (ln > b.lines) { b.lines = ln; dirty = true; }
      if (V.level > b.level && ln > 0) { b.level = V.level; dirty = true; }
      if (sess.type === 0) {
        if (sess.cl[3] > b.tetris) { b.tetris = sess.cl[3]; dirty = true; }
        if (sess.maxDrought > b.drought) { b.drought = sess.maxDrought; dirty = true; }
      }
    }
    if (dirty && ++saveT >= 20) { saveT = 0; dirty = false; DS.save("tetris2bombliss_ds", save); }
  }

  DS.dbg = function () { return { hold: hold, used: used, pend: !!pend, sess: sess, an: an, bs: bs, msg: msgT > 0 ? msg : "" }; };   // 試験用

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
      g.fillStyle = dim ? shade(c, 0.75) : "#fff"; g.fillRect(x, y, e, e); g.fillRect(x + e, y + e, e, e);
    }
  }
  function bomb(x, y, s, big) {
    var g = DS.g; g.fillStyle = "#000"; g.fillRect(x, y, s, s);
    g.fillStyle = big ? "#f878f8" : "#f83800"; g.fillRect(x + 1, y + 2, s - 3, s - 4); g.fillRect(x + 2, y + 1, s - 5, s - 2);
    g.fillStyle = "#fff"; g.fillRect(x + 2, y + 2, 2, 2);
  }
  function piece(t, cx, cy, s, dim) {
    var sh = SHAPE[t][0], x0 = 9, x1 = -9, y0 = 9, y1 = -9, i;
    for (i = 0; i < 4; i++) { x0 = Math.min(x0, sh[i][1]); x1 = Math.max(x1, sh[i][1]); y0 = Math.min(y0, sh[i][0]); y1 = Math.max(y1, sh[i][0]); }
    var ox = Math.round(cx - (x1 - x0 + 1) * s / 2), oy = Math.round(cy - (y1 - y0 + 1) * s / 2);
    for (i = 0; i < 4; i++) block(ox + (sh[i][1] - x0) * s, oy + (sh[i][0] - y0) * s, s, COLOR[t], dim);
  }
  function box(x, y, w, h, title, c) { DS.frame(x, y, w, h, c || "w"); DS.text(title, x + 8, y + 6, c || "w"); }

  function drawBombPlay(V) {
    var contest = V.a4 === 0x20, stage = V.level & 0x7F, i;
    box(4, 4, 312, 34, "BOMBLISS", "o"); DS.text(contest ? "CONTEST" : "PUZZLE", 88, 10, "w");
    DS.text("STAGE " + DS.pad(stage, 2), 116, 23, "y");
    box(4, 40, 152, 84, contest ? "PIECES" : "", "w");
    if (contest) {
      DS.sys("残りピース", 76, 8 + 40, 10, "w");
      var left = V.sc0, g = DS.g; g.font = "bold 40px sans-serif"; g.textBaseline = "top"; g.textAlign = "center"; g.fillStyle = left <= 10 ? "#f83800" : left <= 30 ? "#f8d878" : "#fff"; g.fillText(String(left), 80, 66); g.textAlign = "left";
      DS.sys("クリアすると これが得点", 14, 109, 9, "g");
    } else DS.sysWrap("パズルは 盤面と爆弾の数だけ表示します", 14, 60, 130, 10, "g", 14);
    box(160, 40, 156, 84, "BOMB", "w");
    bomb(172, 58, 14, false); DS.sys("小さい爆弾", 192, 59, 10, "w"); DS.rtext(DS.pad(an ? an.small : 0, 2), 306, 61, "y");
    bomb(170, 78, 18, true); DS.sys("大きい爆弾", 192, 81, 10, "w"); DS.rtext(DS.pad(an ? an.big : 0, 2), 306, 83, "p");
    DS.sys(an ? "そろえた列の爆弾が爆発する" : "盤面のデータが届いていません", 170, 104, 9, "g");
    DS.frame(4, 126, 312, 40, "w");
    var cells = an ? an.cells : 0, c0 = bs && bs.cells0 ? bs.cells0 : cells;
    DS.sys("残りブロック（爆弾をふくむ）", 12, 131, 10, "w"); DS.rtext(DS.pad(cells, 3), 306, 133, cells === 0 ? "n" : "w");
    DS.rect(12, 150, 296, 8, "#181818"); DS.rect(12, 150, c0 ? Math.round(296 * Math.min(1, cells / c0)) : 0, 8, "c");
    DS.frame(4, 168, 312, 44, "w");
    if (msgT > 0) DS.sys(msg.replace("\n", " "), 12, 174, 12, "y");
    else if (contest) {
      DS.sys("この面の自己ベスト", 12, 173, 10, "w");
      if (save.bomb[stage] >= 0) { DS.text(DS.pad(save.bomb[stage], 2), 120, 175, "y"); DS.sys("ピース残し", 140, 173, 10, "w"); } else DS.sys("まだクリアしていません", 120, 174, 9, "g");
      DS.sys("クリアした面の合計 " + save.bombClears, 12, 191, 10, "g");
    } else DS.sys("ホールドはテトリス側だけで使えます", 12, 180, 10, "g");
  }

  function drawPlay(V) {
    if (isBomb(V)) return drawBombPlay(V);
    var on = isTetris(V), i, nt = nextType(V);
    var hc = flash > 0 && (flash & 2) ? "y" : used ? "g" : "c";
    box(4, 4, 100, 78, "HOLD", hc);
    if (hold >= 0) piece(hold, 54, 50, 16, used);
    else DS.sys("からっぽ", 54, 44, 11, "g", "center");
    if (used && hold >= 0) DS.rtext("USED", 96, 10, "g");
    box(4, 84, 100, 78, "NEXT", "w");
    if (on && nt >= 0) piece(nt, 54, 130, 16, false);
    DS.frame(4, 164, 100, 48, "w");
    if (msgT > 0) DS.sysWrap(msg, 10, 169, 90, 11, "y", 14);
    else if (!on) DS.sysWrap("テトリスを\nはじめてね", 10, 171, 90, 11, "g", 14);
    else if (V.a4 & 0x40) DS.sysWrap("2人用は表示だけ", 10, 171, 90, 10, "g", 14);
    else if (used) DS.sysWrap("つぎのブロックで\nまた つかえます", 10, 171, 90, 10, "g", 14);
    else DS.sysWrap(hold < 0 ? "画面にタッチで\nブロックをしまう" : "画面にタッチで\nいれかえる", 10, 171, 90, 10, "w", 14);

    DS.frame(108, 4, 208, 34, "w");
    DS.text(on ? TNAME[gtype(V)] : "TETRIS", 116, 10, "o"); DS.text("LEVEL " + DS.pad(on ? V.level : 0, 2, "0"), 180, 10, "w");
    DS.text("SCORE " + DS.pad(on ? score(V) : 0, 6, "0"), 116, 23, "w"); DS.text("LINES " + DS.pad(on ? lines(V) : 0, 3, "0"), 228, 23, "n");

    DS.frame(108, 40, 208, 88, "w");
    var n = sess ? sess.n : [0, 0, 0, 0, 0, 0, 0], tot = 0, mx = 1; for (i = 0; i < 7; i++) { tot += n[i]; mx = Math.max(mx, n[i]); }
    for (i = 0; i < 7; i++) {
      var y = 46 + i * 11, isCur = on && V.type === i && (V.b1 & 0x80), sh = SHAPE[i][0];
      for (var k = 0; k < 4; k++) block(116 + (sh[k][1] + 1) * 5, y + sh[k][0] * 5 + (i === 0 ? 2 : 0), 5, COLOR[i], false);
      DS.text(DS.pad(n[i], 3, "0"), 142, y + 1, isCur ? "y" : "w");
      DS.rect(172, y + 1, 100, 8, "#181818"); DS.rect(172, y + 1, Math.round(100 * n[i] / mx), 8, COLOR[i]);
      DS.rtext(tot ? DS.pad(Math.round(100 * n[i] / tot), 2) : " 0", 300, y + 1, "g"); DS.sys("%", 301, y, 9, "g");
    }

    DS.frame(108, 130, 208, 30, "w");
    var dr = sess ? sess.drought : 0, md = sess ? sess.maxDrought : 0, dc = dr >= 13 ? "r" : dr >= 8 ? "y" : "n";
    DS.sys("長い棒が来ない", 116, 135, 10, "w"); DS.text(DS.pad(dr, 2), 196, 136, dc); DS.sys("個", 214, 135, 10, "w");
    DS.text("MAX " + DS.pad(md, 2), 260, 136, "g");
    DS.rect(116, 149, 192, 6, "#181818"); DS.rect(116, 149, Math.min(192, dr * 8), 6, dc);

    DS.frame(108, 162, 208, 50, "w");
    var cl = sess ? sess.cl : [0, 0, 0, 0], sum = cl[0] + cl[1] * 2 + cl[2] * 3 + cl[3] * 4;
    var names = ["1列", "2列", "3列", "4列"], cc = ["w", "n", "o", "c"];
    for (i = 0; i < 4; i++) { var x = 114 + i * 50; DS.sys(names[i], x + 4, 167, 10, cc[i]); DS.text(DS.pad(cl[i], 3), x + 20, 169, "w"); }
    DS.text("TETRIS", 116, 183, "c"); DS.sys("で消した割合", 166, 181, 10, "w");
    var rate = sum ? Math.round(100 * cl[3] * 4 / sum) : 0;
    DS.rtext(DS.pad(rate, 3), 292, 183, "y"); DS.sys("%", 293, 182, 9, "y");
    DS.rect(116, 197, 192, 6, "#181818"); DS.rect(116, 197, Math.round(192 * rate / 100), 6, "c");
  }

  function drawField(V) {
    var g = DS.g, f = fieldOf(V), S = 9, fx = 10, fy = 8, r, c, i, bm = isBomb(V);
    DS.rect(fx - 2, fy - 2, COLS * S + 4, ROWS * S + 4, "w"); DS.rect(fx, fy, COLS * S, ROWS * S, "#000");
    if (!f) DS.sysWrap(V.field ? "いまは盤面がありません" : "盤面のデータが届いていません", fx + 6, 90, 80, 10, "g");
    else {
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
        var v = f[r * COLS + c]; if (v === EMPTY) continue;
        if (v === 0x14) bomb(fx + c * S, fy + r * S, S, false);
        else if (v >= 0x20) { if (v === 0x20) bomb(fx + c * S, fy + r * S, S * 2, true); }
        else block(fx + c * S, fy + r * S, S, bm ? "#58a0f8" : "#909090", false);
      }
      if (isTetris(V) && V.cls === 4 && V.type <= 6 && valid(f, V.type, V.rot, cxOf(V), cyOf(V))) {      // 置かれた後は盤面のブロックと重なるので描かない
        var t = V.type, rot = V.rot & 3, sh = SHAPE[t][rot], col = COLOR[t], cx = cxOf(V), cy = cyOf(V);
        {
          var d = dropDist(f, t, rot, cx, cy);
          g.strokeStyle = col; g.lineWidth = 1;
          for (i = 0; i < 4; i++) { var gr = cy + d + sh[i][0], gc = cx + sh[i][1]; if (gr >= 0) g.strokeRect(fx + gc * S + 1.5, fy + gr * S + 1.5, S - 4, S - 4); }
        }
        for (i = 0; i < 4; i++) { var pr = cy + sh[i][0], pc = cx + sh[i][1]; if (pr >= 0 && pr < ROWS && pc >= 0 && pc < COLS) block(fx + pc * S, fy + pr * S, S, col, false); }
      }
    }
    DS.frame(108, 4, 208, 112, "w"); DS.sys("列ごとの高さ", 116, 8, 10, "y");
    var h = an ? an.h : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], max = an ? an.max : 0;
    DS.text("MAX " + DS.pad(max, 2), 252, 10, max >= 17 ? "r" : max >= 11 ? "y" : "w");
    var gx = 120, gy = 22, gh = 88;
    DS.rect(gx - 1, gy + 5 * 4, 184, 1, "#602020");
    for (c = 0; c < COLS; c++) {
      var bh = h[c] * 4, well = !bm && an && an.well > 0 && an.wellC === c;
      DS.rect(gx + c * 18, gy, 16, gh, "#101010");
      DS.rect(gx + c * 18, gy + gh - bh, 16, bh, h[c] >= 17 ? "r" : h[c] >= 11 ? "y" : "n");
      if (well) DS.rect(gx + c * 18, gy + gh - bh - an.well * 4, 16, an.well * 4, (DS.tick >> 2) & 1 ? "c" : "#186078");
    }
    DS.frame(108, 118, 208, 94, "w");
    DS.sys("すきま（上がふさがった穴）", 116, 124, 10, "w"); DS.rtext(DS.pad(an ? an.holes : 0, 3), 306, 126, an && an.holes > 6 ? "r" : an && an.holes ? "y" : "n");
    if (bm) {
      DS.sys("小さい爆弾", 116, 142, 10, "w"); DS.rtext(DS.pad(an ? an.small : 0, 3), 200, 144, "y");
      DS.sys("大きい爆弾", 212, 142, 10, "w"); DS.rtext(DS.pad(an ? an.big : 0, 3), 306, 144, "p");
      DS.sys("残りブロック", 116, 160, 10, "w"); DS.rtext(DS.pad(an ? an.cells : 0, 3), 306, 162, "w");
      DS.sys("赤＝小さい爆弾　桃色＝大きい爆弾", 116, 180, 9, "g");
    } else {
      DS.sys("棒を立てて消せる列", 116, 142, 10, "w"); DS.rtext(DS.pad(an ? an.well : 0, 3), 306, 144, an && an.well >= 4 ? "c" : "w");
      if (an && an.well >= 4) { DS.sys("テトリスのチャンス！", 116, 160, 12, (DS.tick >> 2) & 1 ? "c" : "w"); if (hold === 0) DS.sys("ホールドに棒があります", 116, 176, 10, "y"); }
      else if (an && an.max >= 17) DS.sys("あぶない！ 高く積みすぎ", 116, 160, 12, (DS.tick >> 2) & 1 ? "r" : "y");
      else if (an && an.max > ROWS - FREE_ROWS) DS.sys("上 6 段に積むとホールドは使えません", 116, 161, 9, "y");
      else DS.sys("水色の点滅＝棒を入れると消える深さ", 116, 161, 9, "g");
      DS.sys("HOLD", 116, 193, 9, "g"); if (hold >= 0) piece(hold, 162, 197, 6, used); else DS.sys("なし", 150, 193, 9, "g");
      DS.sys("NEXT", 212, 193, 9, "g"); if (nextType(V) >= 0 && isTetris(V)) piece(nextType(V), 260, 197, 6, false);
    }
  }

  function drawRecord(V) {
    var a = save.t[0], b = save.t[1], c = save.t[2], i;
    DS.frame(4, 4, 104, 98, "w"); DS.text("A-TYPE", 12, 10, "o");
    var rows = [["得点", DS.pad(a.score, 6, "0")], ["ライン", DS.pad(a.lines, 3)], ["レベル", DS.pad(a.level, 2)], ["テトリス", DS.pad(a.tetris, 2)], ["日照り", DS.pad(a.drought, 2)]];
    for (i = 0; i < rows.length; i++) { DS.sys(rows[i][0], 12, 24 + i * 15, 10, "w"); DS.rtext(rows[i][1], 100, 26 + i * 15, "w"); }
    DS.frame(110, 4, 100, 98, "w"); DS.text("B-TYPE", 118, 10, "o");
    DS.sys("得点", 118, 24, 10, "w"); DS.rtext(DS.pad(b.score, 6, "0"), 202, 26, "w");
    DS.sys("クリア", 118, 39, 10, "w"); DS.rtext(DS.pad(b.clears, 3), 202, 41, "w");
    DS.text("C-TYPE", 118, 56, "o");
    DS.sys("得点", 118, 70, 10, "w"); DS.rtext(DS.pad(c.score, 6, "0"), 202, 72, "w");
    DS.sys("ライン", 118, 85, 10, "w"); DS.rtext(DS.pad(c.lines, 3), 202, 87, "w");
    DS.frame(212, 4, 104, 98, "w"); DS.text("BOMBLISS", 220, 10, "p");
    var st = Object.keys(save.bomb).map(Number).sort(function (x, y) { return y - x; });
    DS.sys("クリアした面 " + save.bombClears, 220, 24, 9, "w");
    if (!st.length) DS.sys("記録なし", 220, 44, 9, "g");
    for (i = 0; i < Math.min(4, st.length); i++) { DS.sys("面" + st[i], 220, 40 + i * 14, 10, "w"); DS.rtext(DS.pad(save.bomb[st[i]], 2), 290, 42 + i * 14, "y"); DS.sys("残", 294, 40 + i * 14, 9, "g"); }
    DS.frame(4, 104, 312, 108, "w"); DS.sys("最近のゲーム", 12, 108, 10, "y");
    DS.sys("得点", 96, 108, 9, "g"); DS.sys("ライン", 160, 108, 9, "g"); DS.sys("レベル", 206, 108, 9, "g"); DS.sys("テトリス", 258, 108, 9, "g");
    DS.sys("ゲーム" + save.games + "回・ホールド" + save.holds + "回", 12, 196, 9, "g");
    if (!save.hist.length) DS.sys("まだ記録がありません", 160, 150, 10, "g", "center");
    for (i = 0; i < Math.min(5, save.hist.length); i++) {
      var e = save.hist[i], y = 124 + i * 14, best = e.s === save.t[e.t].score && e.s > 0;
      DS.text(TNAME[e.t], 12, y, e.t ? "p" : "o"); DS.text(DS.pad(e.s, 6, "0"), 88, y, best ? "y" : "w");
      DS.text(DS.pad(e.l, 3), 160, y, "w"); DS.text(DS.pad(e.v, 2), 214, y, "w"); DS.text(DS.pad(e.q || 0, 2), 270, y, "c");
      if (best) DS.text("!", 140, y, "y");
    }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ !?.-/"], daku: "none" },
    init: function (V) {
      var d = { a4: 0, level: 0, b1: 0, bx: 0x70, by: 7, rot: 0, type: 7, cls: 0, plo: 0, phi: 0, next: 0, cnt: 0, sc0: 0, sc1: 0, sc2: 0, ln0: 0, ln1: 0 };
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
