/* ドクターマリオ 2画面目
 *  PLAY  … ホールド／次のカプセル（大きく），レベル・スピード・得点，色ごとの残りウイルス，使ったカプセル，同時消し・連鎖
 *  BOTTLE… ビンの写し（落下予測つき），ウイルスごとの「あと何個で消えるか」，置けば消える場所，危なさ
 *  RECORD… 自己ベスト，面ごとの最少カプセル，最近のゲーム
 * ホールド（下画面のどこでもタッチ．タブ帯は除く）
 *  - しまってあるカプセルと，今落ちているカプセルを入れ替える．入れ替えたカプセルは上から出直す
 *  - 空のときは「次のカプセル」を出し，次のカプセルは下画面が選び直す
 *  - 1つ置くまでに1回だけ
 * 書き込みはプレイヤー1の控え（$0300〜）へ行う．
 * 順番：（次のカプセル2色）→今のカプセル2色→高さ→横位置→向き→落下タイマー．色を先にする理由は tryHold のコメント参照．
 */
(function () {
  "use strict";
  var W = 320, H = 240;
  var TABS = ["PLAY", "BOTTLE", "RECORD"], tab = +(DS.q.get("tab") || 0);
  // 色の番号：0=黄 1=赤 2=青（ゲームと同じ）
  var COLOR = ["#f8d038", "#f83830", "#3cbcfc"], CNAME = ["黄", "赤", "青"], SPEED = ["LOW", "MED", "HI"];
  var EMPTY = 0xFF, COLS = 8, ROWS = 16;
  var A = { Y: 0x306, X: 0x305, ROT: 0x325, FALL: 0x312, C1: 0x301, C2: 0x302, N1: 0x31A, N2: 0x31B };

  var save = DS.load("drmario_ds", null) || {};
  (function (d) { for (var k in d) if (!(k in save)) save[k] = d[k]; })(
    { best: { score: 0, level: -1, lines: 0, chain: 0 }, lv: {}, hist: [], games: 0, holds: 0, kills: 0, clears: 0 });
  var dirty = false, saveT = 0;

  var hold = null, used = false, pend = null, lastCnt = -1, flash = 0, msg = "", msgT = 0;
  var vy = [0, 0], lastY = { cnt: -1, y: 0 }, NOGUARD = !!DS.q.get("noguard");     // noguard は試験用（入れ違いをわざと起こす）
  var sess = null, an = null, turn = { lines: 0, chain: 0 };

  function say(s) { msg = s; msgT = 30; }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V) { var s = 0; for (var i = 6; i >= 0; i--) s = s * 10 + ((V["sc" + i] || 0) & 15); return s; }
  function rawPills(V) { return bcd(V.pills1) * 100 + bcd(V.pills0); }      // ゲームの数え方（出した数＋1．10 の倍数になると速くなる）
  function pills(V) { return Math.max(0, rawPills(V) - 1); }                   // 出したカプセルの数（落下中を含む）
  function inGame(V) { return V.mode === 4 && !V.demo; }
  function isDemo(V) { return V.mode === 4 && !!V.demo; }
  function fieldOf(V) { var f = V.field; return f && f.length === 128 ? f : null; }
  function colorOf(v) { return v === EMPTY ? -1 : (v & 15) < 3 ? v & 15 : -1; }
  function isVirus(v) { return v !== EMPTY && (v >> 4) === 0xD; }
  // 落下中のカプセルの2マス [行, 列, 色]．行は上が 0．向き 0＝横（1色目が左），1＝縦（1色目が下），2＝横（1色目が右），3＝縦（1色目が上）
  function cellsOf(x, y, rot, c1, c2) {
    var r = 15 - y;
    if (rot === 0) return [[r, x, c1], [r, x + 1, c2]];
    if (rot === 1) return [[r, x, c1], [r - 1, x, c2]];
    if (rot === 2) return [[r, x, c2], [r, x + 1, c1]];
    return [[r, x, c2], [r - 1, x, c1]];
  }
  function free(f, r, c) { return c >= 0 && c < COLS && r < ROWS && (r < 0 || f[r * COLS + c] === EMPTY); }
  function valid(f, x, y, rot) { var cs = cellsOf(x, y, rot, 0, 0); return free(f, cs[0][0], cs[0][1]) && free(f, cs[1][0], cs[1][1]); }
  function dropDist(f, x, y, rot) { var d = 0; while (d < 17 && y - d - 1 >= 0 && valid(f, x, y - d - 1, rot)) d++; return d; }
  function same(a, b) { return !!a && !!b && a[0] === b[0] && a[1] === b[1]; }

  // ---- ホールド ----
  function tryHold(V) {
    if (isDemo(V)) return say("デモ中は\nつかえません");
    if (!inGame(V)) return say("ゲームちゅうに\nつかえます");
    if (V.players === 2) return say("2人用では\nつかえません");
    if (used || pend) return say("つぎのカプセル\nまで まってね");
    if (V.step !== 0 || V.c1 > 2 || V.c2 > 2 || V.n1 > 2 || V.n2 > 2) return say("いまは\nできません");
    var f = fieldOf(V);
    // 置かれる瞬間と書き込みが入れ違うと，下画面の表示と実際がずれる．着地までの残り段数が「いまの落ちる速さで 0.3 秒ぶん＋1段」以下（止まっていても 1 段以下）なら断る
    if (f && !NOGUARD && valid(f, V.px, V.py, V.rot & 3) && dropDist(f, V.px, V.py, V.rot & 3) <= Math.max(1, Math.max(vy[0], vy[1]) * 3 + (vy[0] || vy[1] ? 1 : 0)))
      return say("ちゃくち寸前は\nできません");
    // 上へ戻す途中（高さだけ先に入った状態）で積んだカプセルに重ならないよう，いちばん上の段がどこか埋まっていたら断る（実測：重なったまま置かれて 1 マス消えた）
    if (f) for (var c0 = 0; c0 < COLS; c0++) if (f[c0] !== EMPTY) return say("うえが つまって\nいて だせません");
    var first = !hold, cur = [V.c1, V.c2], nx = [V.n1, V.n2], want = first ? nx : hold;
    // 色を先に書く：色が変わっても壁や積んだカプセルに食い込むことは無いので，途中の状態は「色が変わっただけ」で済む．
    // 上へ戻すのを先にすると，高く積んだビンでは戻した直後に置かれて，色の書き込みが間に合わないことがある（実測）
    var w = [];
    if (first) { w.push([A.N1, Math.floor(Math.random() * 3)]); w.push([A.N2, Math.floor(Math.random() * 3)]); }
    w.push([A.C1, want[0]]); w.push([A.C2, want[1]]);
    w.push([A.Y, 15]); w.push([A.X, 3]); w.push([A.ROT, 0]); w.push([A.FALL, 0]);
    pend = { first: first, cnt: V.cnt, was: hold, cur: cur, nx: nx, want: want, t: 0, t2: 0, tries: 0, w: w, age: 0, f0: f ? f.slice() : null };
    DS.writes(w);
    hold = cur; used = true; flash = 10;
    save.holds++; dirty = true; if (sess) sess.holds++;
  }
  // 書き込みが効いたかを数回あとの値で確かめる．入れ違いでカプセルが置かれていた場合は，実際に起きたことに合わせる
  function settle(V) {
    if (!pend) return;
    if (!inGame(V)) { pend = null; return; }
    pend.age++;
    if (V.step !== 0) {
      // 置かれた後〜次が出る前．色の番地だけでは「入れ替えてから置かれた」のか「置かれた後に色の書き込みが入った」のか区別できない
      // （高く積んだビンで下を押していると，上へ戻した直後に置かれることがある）ので，タッチした時のビンと比べ，増えたマスの色で判定する
      if (V.cnt !== pend.cnt) return;
      var f = fieldOf(V), f0 = pend.f0;
      if (f && f0) {
        var add = [], i;
        for (i = 0; i < 128; i++) if (f0[i] === EMPTY && f[i] !== EMPTY && colorOf(f[i]) >= 0) add.push(colorOf(f[i]));
        if (add.length === 1 || add.length === 2) {
          var w2 = pend.want.slice().sort(), a2 = add.sort();
          var okc = add.length === 2 ? a2[0] === w2[0] && a2[1] === w2[1] : a2[0] === w2[0] || a2[0] === w2[1];
          if (okc && V.c1 === pend.want[0] && V.c2 === pend.want[1]) pend = null;                              // 入れ替えたカプセルが置かれた → 成功
          else if (!okc) { hold = pend.was; used = false; pend = null; say("まにあいません\nでした"); }       // 元のカプセルのまま置かれた（残りの書き込みは次が出るときに上書きされる）
        }
      } else if (V.py === 15) { hold = pend.was; used = false; pend = null; say("まにあいません\nでした"); }  // ビンが読めないとき：高さの書き込みが置かれた後に入った（ゲームは次が出るまで高さを書き直さない）
      else if (pend.age >= 4 && V.c1 === pend.want[0] && V.c2 === pend.want[1]) pend = null;
      return;
    }
    var cur = [V.c1, V.c2];
    if (V.cnt === pend.cnt) {
      if (same(cur, pend.want)) pend = null;                                // 成功（すぐ置かれることもあるので，見えた時点で確定する）
      else if (++pend.t < 4) return;                                        // 約 0.4 秒待つ
      else if (pend.tries < 1) { pend.tries++; pend.t = 0; DS.writes(pend.w); }   // 届いていない → もう一度だけ
      else { hold = pend.was; used = false; pend = null; say("ホールド\nできませんでした"); }
      return;
    }
    if (++pend.t2 < 2) return;                        // 遅れた書き込みが入りきるのを少し待つ
    // 書き込みが入る前にカプセルが置かれ，次のカプセルが出ていた
    if (!pend.first && same(cur, pend.want)) hold = pend.nx;                // 出たばかりのカプセルと入れ替わった（か，たまたま同じ色が出た）
    else { hold = pend.was; used = false; }                                // 何も起きなかった
    lastCnt = V.cnt; pend = null;
  }

  // ---- ビンの分析 ----
  function run(f, r, c, dr, dc, col) {      // (r,c) のとなりから dr,dc の向きへ同じ色がいくつ続くか
    var n = 0; r += dr; c += dc;
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS && colorOf(f[r * COLS + c]) === col) { n++; r += dr; c += dc; }
    return n;
  }
  function hasVirus(f, r, c, dr, dc, col) {
    r += dr; c += dc;
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS && colorOf(f[r * COLS + c]) === col) { if (isVirus(f[r * COLS + c])) return true; r += dr; c += dc; }
    return false;
  }
  function analyze(V) {
    var f = fieldOf(V); if (!f) { an = null; return; }
    var need = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], vneed = {}, spots = [], h = [], junk = 0, r, c, col, k;
    for (c = 0; c < COLS; c++) { for (r = 0; r < ROWS && f[r * COLS + c] === EMPTY; r++); h.push(ROWS - r); }
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
      var v = f[r * COLS + c]; col = colorOf(v);
      if (isVirus(v) && col >= 0) {
        // このウイルスを含む同じ色の並び（横・縦の長いほう）．4 つで消えるので，あと 4−並び 個
        var len = Math.max(1 + run(f, r, c, 0, -1, col) + run(f, r, c, 0, 1, col), 1 + run(f, r, c, -1, 0, col) + run(f, r, c, 1, 0, col));
        k = Math.max(1, 4 - len); need[col][k - 1]++; vneed[r * COLS + c] = k;
      } else if (v !== EMPTY) junk++;
      else if (r >= ROWS - h[c] - 1 || h[c] === 0) {
        // 上が空いている空きマス（その列のいちばん上の空き）：ここに色を置くと 4 つ並ぶか
        if (r !== ROWS - h[c] - 1) continue;
        for (col = 0; col < 3; col++) {
          var hz = 1 + run(f, r, c, 0, -1, col) + run(f, r, c, 0, 1, col), vt = 1 + run(f, r, c, 1, 0, col);
          if (hz >= 4 || vt >= 4) {
            var kv = (hz >= 4 && (hasVirus(f, r, c, 0, -1, col) || hasVirus(f, r, c, 0, 1, col))) || (vt >= 4 && hasVirus(f, r, c, 1, 0, col));
            spots.push({ r: r, c: c, col: col, virus: kv });
          }
        }
      }
    }
    var can = false;
    if (inGame(V) && V.step === 0) for (k = 0; k < spots.length; k++) if (spots[k].col === V.c1 || spots[k].col === V.c2) can = true;
    an = { need: need, vneed: vneed, spots: spots, h: h, junk: junk, top: Math.max(h[3], h[4]), max: Math.max.apply(null, h), can: can };
  }

  // ---- 集計 ----
  function newSess(V) {
    return { level0: V.level, level: V.level, score: 0, pills: 0, lvPills: 0, holds: 0, maxLines: 0, maxChain: 0, kills: 0, clears: 0, over: false,
             virus: bcd(V.virus), init: [V.vy, V.vr, V.vb], cleared: false };
  }
  function finish() {
    if (!sess || sess.over) return;
    sess.over = true;
    if (sess.pills + sess.lvPills < 2 && sess.score === 0) return;
    save.games++;
    save.hist.unshift({ a: sess.level0, b: sess.level, s: sess.score, p: sess.pills + sess.lvPills, k: sess.kills, c: sess.maxChain });
    save.hist = save.hist.slice(0, 6);
    DS.save("drmario_ds", save); dirty = false;
  }
  function update(V, first) {
    // 落ちる速さ（1回の通知あたりの段数）．直近2回ぶんを持つ．高さは上が 15，底が 0
    vy[1] = vy[0]; vy[0] = V.cnt === lastY.cnt && V.step === 0 ? Math.max(0, lastY.y - V.py) : 0; lastY = { cnt: V.cnt, y: V.py };
    settle(V);
    if (V.mode === 8 || V.mode === 3) {               // 面の準備中：ホールドは持ち越す（1人用の同じゲームの間）
      used = false; pend = null; lastCnt = -1; turn = { lines: 0, chain: 0 };
      if (sess && !sess.over) { if (sess.cleared) { sess.pills += sess.lvPills; sess.cleared = false; } sess.lvPills = 0; sess.level = V.level; sess.virus = bcd(V.virus); sess.init = [V.vy, V.vr, V.vb]; }
      analyze(V); return;
    }
    if (!inGame(V)) {
      if (V.mode !== 4 || sess && !sess.over && V.demo) { finish(); hold = null; }
      if (V.mode === 5 || V.mode === 7) finish();
      used = false; pend = null; lastCnt = -1; analyze(V); return;
    }
    if (!sess || sess.over) { sess = newSess(V); hold = DS.q.get("hold") ? hold : null; used = false; pend = null; lastCnt = V.cnt; }
    if (lastCnt < 0) lastCnt = V.cnt;
    var vt = bcd(V.virus), i;
    for (i = 0; i < 3; i++) sess.init[i] = Math.max(sess.init[i], [V.vy, V.vr, V.vb][i]);
    if (!pend && V.cnt !== lastCnt) { lastCnt = V.cnt; used = false; turn = { lines: 0, chain: 0 }; }
    // 同時消し・連鎖：$30F は「このカプセルで消えた並びの数」．増えた回数＝連鎖の段数（同時に消えた並びは同じコマで増える）
    if (V.lines > turn.lines) {
      turn.chain++; turn.lines = V.lines;
      if (turn.lines > sess.maxLines) sess.maxLines = turn.lines;
      if (turn.chain > sess.maxChain) sess.maxChain = turn.chain;
      if (turn.lines > save.best.lines) { save.best.lines = turn.lines; dirty = true; }
      if (turn.chain > save.best.chain) { save.best.chain = turn.chain; dirty = true; }
      if (turn.chain >= 2) { say(turn.chain + " れんさ！"); flash = 10; }
    } else if (V.lines < turn.lines) turn.lines = V.lines;
    if (vt < sess.virus) { sess.kills += sess.virus - vt; save.kills += sess.virus - vt; dirty = true; }
    sess.virus = vt; sess.level = V.level; sess.lvPills = pills(V);
    sess.score = score(V);
    if (sess.score > save.best.score) { save.best.score = sess.score; dirty = true; }
    if (vt === 0 && !sess.cleared && sess.init[0] + sess.init[1] + sess.init[2] > 0) {       // 面クリア
      sess.cleared = true; sess.clears++; save.clears++;
      if (V.level > save.best.level) save.best.level = V.level;
      var key = V.level + "-" + V.speed, p = pills(V);
      if (!(save.lv[key] > 0) || p < save.lv[key]) save.lv[key] = p;
      say("クリア！ " + p + "個"); DS.save("drmario_ds", save); dirty = false;
    }
    analyze(V);
    if (V.lost) finish();
    if (dirty && ++saveT >= 20) { saveT = 0; dirty = false; DS.save("drmario_ds", save); }
  }

  DS.dbg = function () { return { hold: hold, used: used, pend: !!pend, sess: sess, turn: turn, an: an && { need: an.need, spots: an.spots.length, junk: an.junk, can: an.can }, msg: msgT > 0 ? msg : "" }; };   // 試験用（test_hold.py）

  // ---- 描画 ----
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    return "rgb(" + Math.round(r * k) + "," + Math.round(g * k) + "," + Math.round(b * k) + ")";
  }
  // カプセルの半分．kind：4＝上，5＝下，6＝左，7＝右，8＝ひとつ
  function half(x, y, s, col, kind, dim) {
    var g = DS.g, c = COLOR[col] || "#909090", e = Math.max(1, Math.round(s / 6));
    var base = dim ? shade(c, 0.5) : c, dark = dim ? shade(c, 0.3) : shade(c, 0.6);
    g.fillStyle = base; g.fillRect(x, y, s - 1, s - 1);
    g.fillStyle = "#000";                 // 丸みをつける角
    var tl = kind === 4 || kind === 6 || kind === 8, tr = kind === 4 || kind === 7 || kind === 8, bl = kind === 5 || kind === 6 || kind === 8, br = kind === 5 || kind === 7 || kind === 8;
    if (tl) g.fillRect(x, y, e, e); if (tr) g.fillRect(x + s - 1 - e, y, e, e);
    if (bl) g.fillRect(x, y + s - 1 - e, e, e); if (br) g.fillRect(x + s - 1 - e, y + s - 1 - e, e, e);
    if (s >= 6) {
      g.fillStyle = dark; g.fillRect(x + e, y + s - 1 - e, s - 1 - 2 * e, e);
      g.fillStyle = dim ? shade(c, 0.8) : "#fff"; g.fillRect(x + e, y + e, Math.max(1, s - 1 - 3 * e), e);
    }
  }
  function virus(x, y, s, col) {
    var g = DS.g, c = COLOR[col] || "#909090", e = Math.max(1, Math.round(s / 6)), blink = (DS.tick >> 3) & 1;
    g.fillStyle = shade(c, 0.75); g.fillRect(x + e, y, s - 1 - 2 * e, s - 1); g.fillRect(x, y + e, s - 1, s - 1 - 2 * e);
    g.fillStyle = c; g.fillRect(x + e, y + e, s - 1 - 2 * e, s - 1 - 2 * e);
    g.fillStyle = "#000";
    if (s >= 8) {
      g.fillRect(x + 2 * e, y + 2 * e, e, blink ? e : 2 * e); g.fillRect(x + s - 1 - 3 * e, y + 2 * e, e, blink ? e : 2 * e);
      g.fillRect(x + 2 * e, y + s - 1 - 2 * e, s - 1 - 4 * e, Math.max(1, e >> 1));
    } else { g.fillRect(x + 1, y + 1, 1, 1); g.fillRect(x + s - 3, y + 1, 1, 1); }
  }
  function cell(x, y, s, v) {
    var col = colorOf(v), kind = v >> 4;
    if (kind === 0xD) virus(x, y, s, col);
    else if (kind >= 4 && kind <= 8) half(x, y, s, col, kind, false);
    else { DS.g.strokeStyle = COLOR[col] || "#fff"; DS.g.lineWidth = 1; DS.g.strokeRect(x + 2.5, y + 2.5, s - 6, s - 6); }      // 消える演出の最中
  }
  // 横向きのカプセルを (cx, cy) を中心に描く
  function pill(p, cx, cy, s, dim) { var x = Math.round(cx - s), y = Math.round(cy - s / 2); half(x, y, s, p[0], 6, dim); half(x + s, y, s, p[1], 7, dim); }
  function box(x, y, w, h, title, c) { DS.frame(x, y, w, h, c || "w"); DS.text(title, x + 8, y + 6, c || "w"); }

  function drawPlay(V) {
    var on = inGame(V) || isDemo(V), i;
    var hc = flash > 0 && (flash & 2) ? "y" : used ? "g" : "c";
    box(4, 4, 100, 78, "HOLD", hc);
    if (hold) pill(hold, 54, 50, 24, used);
    else DS.sys("からっぽ", 54, 44, 11, "g", "center");
    if (used && hold) DS.rtext("USED", 96, 10, "g");
    box(4, 84, 100, 78, "NEXT", "w");
    if (on && V.n1 < 3 && V.n2 < 3) pill([V.n1, V.n2], 54, 130, 24, false);
    DS.frame(4, 164, 100, 48, "w");
    if (msgT > 0) DS.sysWrap(msg, 10, 171, 90, 11, "y", 14);
    else if (!inGame(V)) DS.sysWrap(isDemo(V) ? "デモ中" : "ゲームを\nはじめてね", 10, 171, 90, 11, "g", 14);
    else if (V.players === 2) DS.sysWrap("2人用は表示だけ\n（1P側）", 10, 171, 90, 10, "g", 14);
    else if (used) DS.sysWrap("つぎのカプセルで\nまた つかえます", 10, 171, 90, 10, "g", 14);
    else DS.sysWrap(!hold ? "画面にタッチで\nカプセルをしまう" : "画面にタッチで\nいれかえる", 10, 171, 90, 10, "w", 14);

    // 右上：レベル・スピード・得点
    DS.frame(108, 4, 208, 34, "w");
    DS.text("LEVEL " + DS.pad(V.level, 2, "0"), 116, 10, "w"); DS.text("SPEED " + (SPEED[V.speed] || "-"), 196, 10, "o");
    if (V.speedup) DS.sys("+" + V.speedup, 284, 8, 10, "y");
    DS.text("SCORE " + DS.pad(score(V), 7, "0"), 116, 23, "w");
    if (isDemo(V)) DS.text("DEMO", 276, 23, "r");

    // 色ごとの残りウイルス
    DS.frame(108, 40, 208, 62, "w");
    var n = [V.vy || 0, V.vr || 0, V.vb || 0], init = sess && !sess.over ? sess.init : n, tot = bcd(V.virus || 0);
    DS.text("VIRUS", 116, 46, "w"); DS.text(DS.pad(tot, 2, "0"), 164, 46, tot === 0 ? "n" : "y");
    if (sess && !sess.over) { DS.sys("この面で退治", 212, 44, 9, "g"); DS.rtext(DS.pad(init[0] + init[1] + init[2] - tot, 2), 308, 46, "n"); }
    for (i = 0; i < 3; i++) {
      var y = 58 + i * 14, mx = Math.max(1, init[i], n[i]);
      virus(116, y, 12, i); DS.text(DS.pad(n[i], 2, "0"), 134, y + 2, n[i] === 0 ? "g" : "w");
      DS.rect(156, y + 2, 100, 8, "#181818"); DS.rect(156, y + 2, Math.round(100 * n[i] / mx), 8, COLOR[i]);
      var e1 = an ? an.need[i][0] : 0;
      if (e1) { DS.sys("あと1個", 261, y + 1, 8, "y"); DS.rtext(String(e1), 310, y + 2, "y"); }
      else if (n[i] === 0 && init[i] > 0) DS.sys("全滅", 270, y + 1, 9, "n");
    }

    // カプセル
    DS.frame(108, 104, 208, 46, "w");
    var p = on ? pills(V) : 0, key = V.level + "-" + V.speed, bestP = save.lv[key];
    DS.sys("使ったカプセル", 116, 109, 10, "w"); DS.text(DS.pad(p, 3), 196, 110, "w"); DS.sys("個", 222, 109, 10, "w");
    DS.sys("ホールド " + (sess ? sess.holds : 0) + "回", 250, 109, 9, "g");
    DS.sys("この面の最少記録", 116, 124, 10, "w");
    if (bestP > 0) { DS.text(DS.pad(bestP, 3), 204, 125, p > bestP ? "g" : "y"); DS.sys("個", 230, 124, 10, "w"); }
    else DS.sys("まだクリアしていません", 204, 125, 9, "g");
    DS.sys("10個ごとに速くなる：あと " + (on ? 10 - rawPills(V) % 10 : 10) + " 個", 116, 137, 9, "g");

    // 同時消し・連鎖
    DS.frame(108, 152, 208, 60, "w");
    DS.sys("このカプセルで消した並び", 116, 157, 10, "w"); DS.rtext(DS.pad(turn.lines, 2), 308, 158, turn.lines >= 2 ? "y" : "w");
    DS.sys("連鎖", 116, 173, 10, "w"); DS.text(DS.pad(turn.chain, 2), 144, 174, turn.chain >= 2 ? "y" : "w");
    DS.sys("このゲームの最大", 176, 173, 9, "g"); DS.rtext(DS.pad(sess ? sess.maxChain : 0, 2), 308, 174, "c");
    DS.sys("最大連鎖の自己ベスト", 116, 190, 10, "w"); DS.rtext(DS.pad(save.best.chain, 2), 276, 191, "y"); DS.sys("連鎖", 280, 190, 9, "w");
  }

  function drawBottle(V) {
    var g = DS.g, f = fieldOf(V), S = 12, fx = 10, fy = 10, r, c, i;
    DS.rect(fx - 2, fy - 2, COLS * S + 4, ROWS * S + 4, an && an.top >= 12 ? "r" : "w"); DS.rect(fx, fy, COLS * S, ROWS * S, "#000");
    if (!f) DS.sysWrap("ビンのデータが届いていません", fx + 6, 90, 84, 10, "g");
    else {
      for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) { var v = f[r * COLS + c]; if (v !== EMPTY) cell(fx + c * S, fy + r * S, S, v); }
      if (an) {
        for (var k in an.vneed) { r = k >> 3; c = k & 7; DS.sys(String(an.vneed[k]), fx + c * S + S - 5, fy + r * S + S - 8, 8, an.vneed[k] === 1 ? "#fff" : "#000"); }
        for (i = 0; i < an.spots.length; i++) {       // 置けば消える場所：色つきの点（ウイルスごと消える場所は点滅）
          var sp = an.spots[i], px = fx + sp.c * S + 3 + (sp.col - 1) * 2, py = fy + sp.r * S + 4;
          if (!sp.virus || (DS.tick >> 2) & 1) { g.fillStyle = COLOR[sp.col]; g.fillRect(px, py, 4, 4); }
          g.strokeStyle = COLOR[sp.col]; g.lineWidth = 1; g.strokeRect(fx + sp.c * S + 0.5, fy + sp.r * S + 0.5, S - 2, S - 2);
        }
      }
      if (inGame(V) && V.step === 0 && V.c1 < 3 && V.c2 < 3) {
        var rot = V.rot & 3, cs = cellsOf(V.px, V.py, rot, V.c1, V.c2), kinds = rot & 1 ? [5, 4] : [6, 7];
        if (valid(f, V.px, V.py, rot)) {              // 落下予測（枠だけ）
          var d = dropDist(f, V.px, V.py, rot);
          for (i = 0; i < 2; i++) { var gr = cs[i][0] + d; if (gr >= 0) { g.strokeStyle = COLOR[cs[i][2]]; g.lineWidth = 1; g.strokeRect(fx + cs[i][1] * S + 2.5, fy + gr * S + 2.5, S - 6, S - 6); } }
        }
        for (i = 0; i < 2; i++) if (cs[i][0] >= 0 && cs[i][0] < ROWS && cs[i][1] >= 0 && cs[i][1] < COLS) half(fx + cs[i][1] * S, fy + cs[i][0] * S, S, cs[i][2], kinds[i], false);
      }
    }
    // 右：あと何個で消えるか
    DS.frame(114, 4, 202, 86, "w"); DS.sys("ウイルスが消えるまで", 122, 8, 10, "y");
    var heads = ["あと1個", "あと2個", "あと3個"];
    for (i = 0; i < 3; i++) DS.sys(heads[i], 166 + i * 48, 24, 9, i === 0 ? "y" : "g");
    for (c = 0; c < 3; c++) {
      var yy = 38 + c * 16; virus(124, yy, 12, c); DS.sys(CNAME[c], 140, yy + 1, 10, "w");
      for (i = 0; i < 3; i++) { var nn = an ? an.need[c][i] : 0; DS.text(DS.pad(nn, 2), 174 + i * 48, yy + 2, nn ? (i === 0 ? "y" : "w") : "d"); DS.sys("匹", 192 + i * 48, yy + 1, 9, nn ? "w" : "d"); }
    }
    DS.frame(114, 92, 202, 120, "w");
    var ns = an ? an.spots.length : 0, nv = 0; if (an) for (i = 0; i < ns; i++) if (an.spots[i].virus) nv++;
    DS.sys("置けば消える場所", 122, 97, 10, "w"); DS.rtext(DS.pad(ns, 2), 290, 98, ns ? "y" : "w"); DS.sys("か所", 292, 97, 9, "w");
    DS.sys("うちウイルスが消える", 122, 111, 10, "w"); DS.rtext(DS.pad(nv, 2), 290, 112, nv ? "n" : "w"); DS.sys("か所", 292, 111, 9, "w");
    DS.sys("残っているカプセルのかけら", 122, 125, 10, "w"); DS.rtext(DS.pad(an ? an.junk : 0, 3), 308, 126, an && an.junk > 30 ? "r" : "w");
    DS.sys("入口（中央2列）の高さ", 122, 139, 10, "w"); DS.rtext(DS.pad(an ? an.top : 0, 2), 290, 140, an && an.top >= 12 ? "r" : an && an.top >= 9 ? "y" : "n"); DS.sys("/16", 292, 139, 9, "g");
    if (an && an.top >= 12) DS.sys("あぶない！ 入口がふさがりそう", 122, 156, 11, (DS.tick >> 2) & 1 ? "r" : "y");
    else if (an && an.can) DS.sys("いまのカプセルで消せます！", 122, 156, 11, (DS.tick >> 2) & 1 ? "y" : "w");
    else if (an && hold && ns && an.spots.some(function (s) { return s.col === hold[0] || s.col === hold[1]; }) && !used && inGame(V)) DS.sys("ホールドのカプセルなら消せます", 122, 156, 10, "c");
    else DS.sys("色つきの枠＝その色を置くと4つ並ぶ", 122, 157, 9, "g");
    DS.sys("数字＝そのウイルスが消えるまでの個数", 122, 171, 9, "g");
    DS.sys("HOLD", 122, 192, 9, "g"); if (hold) pill(hold, 170, 197, 10, used); else DS.sys("なし", 156, 192, 9, "g");
    DS.sys("NEXT", 220, 192, 9, "g"); if ((inGame(V) || isDemo(V)) && V.n1 < 3 && V.n2 < 3) pill([V.n1, V.n2], 268, 197, 10, false);
  }

  function drawRecord(V) {
    var b = save.best, i;
    DS.frame(4, 4, 154, 98, "w"); DS.sys("自己ベスト", 12, 8, 10, "y");
    var rows = [["得点", DS.pad(b.score, 7, "0")], ["クリアした最高レベル", b.level < 0 ? "--" : DS.pad(b.level, 2, "0")], ["最大連鎖", DS.pad(b.chain, 2)], ["1個で消した並び", DS.pad(b.lines, 2)]];
    for (i = 0; i < rows.length; i++) { DS.sys(rows[i][0], 12, 26 + i * 18, 10, "w"); DS.rtext(rows[i][1], 150, 28 + i * 18, "w"); }
    DS.frame(162, 4, 154, 98, "w"); DS.sys("これまでの合計", 170, 8, 10, "y");
    var tr = [["ゲーム", save.games, "回"], ["クリアした面", save.clears, "面"], ["退治したウイルス", save.kills, "匹"], ["ホールド", save.holds, "回"]];
    for (i = 0; i < tr.length; i++) { DS.sys(tr[i][0], 170, 26 + i * 18, 10, "w"); DS.rtext(String(tr[i][1]), 292, 28 + i * 18, "w"); DS.sys(tr[i][2], 296, 26 + i * 18, 9, "w"); }
    DS.frame(4, 104, 312, 108, "w"); DS.sys("最近のゲーム", 12, 108, 10, "y");
    DS.sys("レベル", 92, 108, 9, "g"); DS.sys("得点", 150, 108, 9, "g"); DS.sys("カプセル", 204, 108, 9, "g"); DS.sys("退治", 252, 108, 9, "g"); DS.sys("連鎖", 286, 108, 9, "g");
    if (!save.hist.length) DS.sys("まだ記録がありません", 160, 150, 10, "g", "center");
    for (i = 0; i < save.hist.length; i++) {
      var e = save.hist[i], y = 124 + i * 14, best = e.s === b.score && e.s > 0;
      DS.text(DS.pad(i + 1, 1), 12, y, "g"); DS.text(DS.pad(e.a, 2, "0") + "-" + DS.pad(e.b, 2, "0"), 84, y, "o"); DS.text(DS.pad(e.s, 7, "0"), 136, y, best ? "y" : "w");
      DS.text(DS.pad(e.p, 4), 204, y, "w"); DS.text(DS.pad(e.k, 3), 250, y, "n"); DS.text(DS.pad(e.c || 0, 2), 290, y, "c");
      if (best) DS.text("!", 194, y, "y");
    }
  }

  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ-,\u0000\u0000\u0000\u0000."], daku: "none" },
    init: function (V) {
      var d = { mode: 0, players: 1, demo: 0, step: 0, px: 3, py: 15, rot: 0, c1: 3, c2: 3, n1: 3, n2: 3, cnt: 0, level: 0, speed: 1, speedup: 0, virus: 0, vy: 0, vr: 0, vb: 0, pills0: 0, pills1: 0, lines: 0, lost: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("hold")) hold = DS.q.get("hold").split("").map(Number);
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      if (flash > 0) flash--;
      DS.rect(0, 0, W, H, "#000");
      [drawPlay, drawBottle, drawRecord][tab](V);
      DS.hit("hold", 0, 0, W, H - DS.TAB_H);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id && id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "hold") tryHold(DS.V);
    }
  });
})();
