/* ボンバーマンII 2画面目 ―― 作戦ばん
 *  あそぶ … 面の全体図（本物の絵．横に長い面も全部），敵の居場所と性格，かくれた品と出口，置いてある爆弾の火がとどく所（赤）と，いまのマスに置いたときの火（黄）．
 *           「ここに置くと にげられない」「にげろ →」「ここに置くと 品が出る」
 *  てき   … 16種の敵の速さと性格（どれも動かして計った）．いまの面にいる敵は光る
 *  どうぐ … 10種のアイテムの効き目と，やられても のこる物・なくなる物
 *  きろく … 面ごとの記録      パス … ゲームオーバーに出るパスワードの控え
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md
 */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0);
  var save = DS.load("bomberman2_ds", null) || { hide: false, rec: {}, bricks: 0, deaths: 0, pw: [] };
  var BRICK = [3, 2, 3, 2, 3, 3];        // エリアごとの，ブロックに使われる背景パレットの番号（実測）
  var ROWS = 11, prev = null, resetArm = 0, reveal = {};
  // 今の面の状態（面を始めるたびに作り直す）
  var cur = { key: "", exit: null, exitKnown: false, mid: false, taken: false, broken: 0, bricks: -1, lastTime: 0, pts0: 0 };

  function persist() { DS.save("bomberman2_ds", save); }
  function bonus(V) { return DS.ext && V.ticket === 1 && V.play === 1 && V.stage === 7 && V.bombs === 8; }      // 顔のマークを取って出口に入ると行く 30 秒のおまけの面（面の番号は 1-8 のまま）
  function key(V) { return (V.area + 1) + "-" + (V.stage + 1); }
  function idx(V) { return V.area * 8 + V.stage; }
  function inGame(V) { return V.area <= 5 && V.stage <= 7 && V.lives <= 99; }
  function timeOf(V) { return V.t2 * 100 + V.t1 * 10 + V.t0; }
  function scoreOf(V) { var s = 0; for (var i = 7; i >= 0; i--) s = s * 10 + (V["s" + i] % 10); return s; }
  function cols(V) { return V.wide === 1 ? 29 : 13; }
  function direct(V){return DS.ext && Array.isArray(V.board) && V.board.length===352;}
  function hasAttr(V) { return direct(V) || V.attr && V.attr.length >= 128; }
  // 画面の色分けの写し：左の画面＝$0420〜，右の画面＝$0460〜．1 バイトに 2×2 マスぶん
  function attr(V, row, col) {
    var b = V.attr[(col >= 16 ? 64 : 0) + (row >> 1) * 8 + ((col & 15) >> 1)];
    return (b >> (((row & 1) * 2 + (col & 1)) * 2)) & 3;
  }
  function inField(V, r, c) { return r >= 0 && r < ROWS && c >= 0 && c < cols(V); }
  function isHard(r, c) { return (r & 1) === 1 && (c & 1) === 1; }
  function isBrick(V, r, c) { return hasAttr(V) && inField(V,r,c) && (direct(V) ? (V.board[r*32+c]&240)===32 : !isHard(r,c) && attr(V,r+3,c+1)===BRICK[V.area]); }
  function countBricks(V) {
    if (!hasAttr(V)) return -1;
    var n = 0, W = cols(V);
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < W; c++) if (isBrick(V, r, c)) n++;
    return n;
  }
  function itemCell(V) { return V.ix >= 1 && V.iy >= 1 ? { r: V.iy - 1, c: V.ix - 1 } : null; }
  function me(V) { return { r: V.cy - 1, c: V.cx - 1 }; }
  // アイテムの状態：0=ブロックの中 1=出ている 2=取った 3=不明．取ったかどうかは「出ているアイテムのマスに自分が重なった」で判定する
  //（アイテムが残っているかを表す番地は見つかっていない．爆風で消えた場合は「出ている」のままになる）
  function itemState(V) {
    var it = itemCell(V);
    if (!it || !inField(V, it.r, it.c) || !hasAttr(V)) return 3;
    if (cur.taken) return 2;
    return isBrick(V, it.r, it.c) ? 0 : 1;
  }
  // 出口の状態：0=ブロックの中 1=出ている 3=不明
  function exitState(V) {
    if (!cur.exit || !hasAttr(V)) return 3;
    return isBrick(V, cur.exit.r, cur.exit.c) ? 0 : 1;
  }
  function hidden() { return save.hide && !reveal[cur.key]; }
  function rec(k) { return save.rec[k] || (save.rec[k] = { clear: 0, best: -1, deaths: 0, bricks: 0, pts: 0 }); }

  // 今いるマスに爆弾を置いたとき，爆風が届くマスと，こわれるブロック
  function blast(V) {
    var p = me(V), out = { fire: [], hit: [] }, D = [[-1, 0], [1, 0], [0, -1], [0, 1]], n = V.fire + 1;
    if (!inField(V, p.r, p.c)) return out;
    out.fire.push(p);
    D.forEach(function (d) {
      for (var k = 1; k <= n; k++) {
        var r = p.r + d[0] * k, c = p.c + d[1] * k;
        if (!inField(V, r, c) || isHard(r, c)) break;
        if (isBrick(V, r, c)) { out.hit.push({ r: r, c: c }); break; }
        out.fire.push({ r: r, c: c });
      }
    });
    return out;
  }

  // ---- 値が届くたび ----
  function newRound(V, mid) {
    cur = { key: key(V), exit: null, exitKnown: false, mid: mid, taken: false, broken: 0, bricks: countBricks(V), lastTime: timeOf(V), pts0: scoreOf(V) };
    reveal = {};
    if (!mid && hasAttr(V)) {
      // 出口の位置：面を作った直後だけ，最後に計算した「画面の番地」の作業用の値に残っている（NOTES.md）
      var r = (V.ey >> 1) - 3, c = V.ex - 1 + ((V.ea & 4) ? 16 : 0);
      if (isBrick(V, r, c)) { cur.exit = { r: r, c: c }; cur.exitKnown = true; }
    }
  }
  function scanExit(V) {
    if(!direct(V)) return;
    cur.exit=null;cur.exitKnown=false;
    for(var r=0;r<ROWS;r++)for(var c=0;c<cols(V);c++)if((V.board[r*32+c]&15)===2){cur.exit={r:r,c:c};cur.exitKnown=true;return;}
  }
  function enemyStates(V){return (V.enemies||[]).map(function(s,i){return V.enemyTypes&&V.enemyTypes[i]>=16?0:s;});}
  var enemyPrev=null, enemyRound="", defeated=0;
  function updateEnemies(V) {
    if(!direct(V)||V.play!==1||!Array.isArray(V.enemies)){enemyPrev=null;return;}
    if(enemyRound!==cur.key||!prev||prev.play!==1){defeated=0;enemyPrev=null;enemyRound=cur.key;}
    if(enemyPrev&&(V.alive&1)&&prev&&(prev.alive&1)) for(var i=0;i<10;i++) {
      if(enemyPrev[i]===1&&enemyStates(V)[i]!==1) {defeated++;var R=rec(cur.key);R.defeated=(R.defeated||0)+1;persist();}
    }
    enemyPrev=enemyStates(V);
  }
  function update(V, first) {
    var now = { play: V.play, alive: V.alive, idx: idx(V), lives: V.lives };
    if (inGame(V) && V.play === 1 && !bonus(V)) {
      if (!prev || first) newRound(V, true);
      else if (prev.play !== 1 || prev.idx !== now.idx) newRound(V, false);
      scanExit(V);
      updateEnemies(V);
      // こわしたブロック
      var n = countBricks(V);
      if (n >= 0 && cur.bricks >= 0 && n < cur.bricks && cur.bricks - n <= 8) {
        var d = cur.bricks - n; cur.broken += d; save.bricks += d; rec(cur.key).bricks += d; persist();
      }
      if (n >= 0) cur.bricks = n;
      // アイテムを取った：出ているアイテムのマスに自分が重なった
      var it = itemCell(V), p = me(V);
      if (it && !cur.taken && !isBrick(V, it.r, it.c) && p.r === it.r && p.c === it.c && (V.alive & 1)) cur.taken = true;
      if ((V.alive & 1)) cur.lastTime = timeOf(V);
      // やられた
      if (prev && (prev.alive & 1) && !(V.alive & 1) && prev.play === 1) { rec(cur.key).deaths++; save.deaths++; persist(); }
    }
    // 面クリア：1 つ先の面へ進んだ
    if (prev && !bonus(V) && inGame(V) && cur.key && now.idx === prev.idx + 1 && cur.key !== key(V) && !cur.cleared) {
      var R = rec(cur.key); R.clear++; if (cur.lastTime > R.best) R.best = cur.lastTime;
      var pts = scoreOf(V) - cur.pts0; if (pts > R.pts) R.pts = pts;
      cur.cleared = true; persist();
    }
    // パスワード：ゲームオーバーの画面で $0538〜$053F に英字 8 文字が入る
    var pw = "";
    for (var i = 0; i < 8; i++) { var ch = V["pw" + i]; if (ch >= 0x41 && ch <= 0x5A || DS.tag === "us" && ch >= 0x30 && ch <= 0x39) pw += String.fromCharCode(ch); }
    if (pw.length === 8 && V.area <= 5 && V.stage <= 7 && (!save.pw.length || save.pw[0].p !== pw)) {
      save.pw.unshift({ p: pw, k: key(V), s: scoreOf(V) }); save.pw = save.pw.slice(0, 6); persist();
    }
    if(V.play!==1) enemyPrev=null;
    prev = now;
  }

  // ---- 敵とアイテム ----  速さ＝1コマに進むドットの平均，chase＝広い面で まっすぐ寄ってくる，wall＝こわせる壁の中を通る（計り方は NOTES.md）
  var FOE = [["ふうせん", 2, 0, 0], ["コイン", 4, 1, 0], ["ロボ", 4, 1, 0], ["あおイヌ", 2, 1, 1], ["トラ", 5, 1, 0], ["ゼリー", 2, 0, 1], ["カエル", 3, 1, 0], ["あおガニ", 4, 0, 1], ["とり", 1, 0, 1], ["はっぱ", 2, 0, 1], ["ネコ", 2, 0, 0], ["ワニ", 2, 0, 0], ["大口ワニ", 3, 0, 0], ["ゆうれい", 1, 0, 0], ["フクロ", 1, 0, 0], ["ひとつ目", 5, 0, 0]];
  // $04E3＝この面の品の種類．[絵, 名前, 効き目, やられても残るか, いま持っているか]
  var ITEM = [["bomb", "ばくだん", "いちどに 置ける数 +1", 1], ["fire", "ファイヤー", "火が 1マス のびる", 1], ["remote", "リモコン", "B で 好きなときに 爆発", 0], ["speed", "スケート", "足が 速くなる", 0], ["vest", "ベスト", "24秒 やられない", 0], ["invinc", "むてき", "16秒 やられない", 0], ["wallp", "壁ぬけ", "こわせる 壁の 中を 歩ける", 0], ["bombp", "ばくだんぬけ", "置いた ばくだんを 通れる", 0], ["ticket", "おまけ券", "出口の あとに 30秒の おまけ面", 0], ["money", "おかね", "点が 入る", 0]];
  var AR = [{ n: "工場", f: "#8a8a8a", d: "#b81a10" }, { n: "森", f: "#2a9a18", d: "#8a4a10" }, { n: "しげみ", f: "#4ab82a", d: "#a05a10" }, { n: "水べ", f: "#f0a030", d: "#3a3ae0" }, { n: "岩山", f: "#a0b030", d: "#5a5a5a" }, { n: "あれた工場", f: "#9a9aa0", d: "#6a1010" }];
  function foes(V) { var L = []; if (!direct(V)) return L; for (var i = 0; i < 10; i++) if (V.enemies[i] === 1) { var t = V.enemyTypes[i]; L.push({ i: i, t: t, x: V.epos ? (V.epos[i] + 256 * V.epos[10 + i] - 24) / 16 : -9, y: V.epos ? (V.epos[20 + i] - 24) / 16 : -9 }); } return L; }
  function bombs(V) { var L = []; if (V.bomb && V.play === 1) for (var i = 0; i < 24; i++) if (V.bomb[i] === 1) L.push({ r: V.bomb[48 + i] - 1, c: V.bomb[24 + i] - 1, t: V.bomb[96 + i] }); return L; }      // $6000＋i 有り，$6018 列+1，$6030 行+1，$6060 爆発までの数（1 で 2 コマ）
  function cross(V, p, n) { var o = [p]; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { for (var k = 1; k <= n; k++) { var r = p.r + d[0] * k, c = p.c + d[1] * k; if (!inField(V, r, c) || isHard(r, c)) break; o.push({ r: r, c: c }); if (isBrick(V, r, c)) break; } }); return o; }
  function id(p) { return p.r * 32 + p.c; }
  function danger(V, extra) { var D = {}; bombs(V).concat(extra || []).forEach(function (b) { cross(V, b, V.fire + 1).forEach(function (q) { D[id(q)] = 1; }); }); return D; }
  // いまのマスから，火のとどかないマスまでの道（壁ぬけ・ばくだんぬけも見る）
  function escape(V, extra) {
    var D = danger(V, extra), p = me(V), B = {}, Q = [[p, null, 0]], S = {}; if (!inField(V, p.r, p.c)) return { ok: true, in: false }; if (!D[id(p)]) return { ok: true, in: false }; bombs(V).concat(extra || []).forEach(function (b) { B[id(b)] = 1; }); S[id(p)] = 1;
    while (Q.length) { var q = Q.shift(); if (!D[id(q[0])]) return { ok: true, in: true, first: q[1], n: q[2], to: q[0] }; if (q[2] > 12) continue; [[0, 1, "→"], [0, -1, "←"], [1, 0, "↓"], [-1, 0, "↑"]].forEach(function (d) { var e = { r: q[0].r + d[0], c: q[0].c + d[1] }; if (!inField(V, e.r, e.c) || isHard(e.r, e.c) || S[id(e)] || isBrick(V, e.r, e.c) && !(V.wallp & 1) || B[id(e)] && !(V.bombp & 1)) return; S[id(e)] = 1; Q.push([e, q[1] || d[2], q[2] + 1]); }); }
    return { ok: false, in: true };
  }
  function enemyLeft(V) { return direct(V) ? enemyStates(V).filter(function (x) { return x === 1; }).length : -1; }
  function dirTo(V, q) { var p = me(V), dx = q.c - p.c, dy = q.r - p.r; return (dy < 0 ? "上へ" + -dy : dy > 0 ? "下へ" + dy : "") + (dx && dy ? " " : "") + (dx < 0 ? "左へ" + -dx : dx > 0 ? "右へ" + dx : "") || "ここ"; }

  // ---- 絵 ----
  function bg(a) { var C = AR[a] || AR[0]; K.draw(K.cache("bg" + a, 320, 240, function (g) { var q = g.createLinearGradient(0, 0, 0, 240); q.addColorStop(0, "#4ab0f0"); q.addColorStop(1, "#bfe8ff"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(255,255,255,.55)"; [[30, 24, 16], [52, 20, 20], [74, 26, 14], [230, 14, 14], [252, 10, 18], [276, 16, 13], [150, 40, 12], [168, 36, 15]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, 7); g.fill(); }); g.fillStyle = C.f; g.globalAlpha = 0.35; for (var x = 0; x < 320; x += 20) for (var y = 150; y < 240; y += 20) if ((x + y) / 20 & 1) g.fillRect(x, y, 20, 20); g.globalAlpha = 1; }), 0, 0); }
  function card(x, y, w, h, fill, line, lw) { K.box(x, y + 1.5, w, h, 7, "rgba(10,30,80,.35)"); K.box(x, y, w, h, 7, fill || "#fff", line || "#2a5ac0", lw || 1.8); }
  var bd = document.createElement("canvas"), bh = "";
  function board(V, X0, Y0, S) {
    var W = cols(V), r, c, g, a = V.area, h = a + "|" + W + "|" + (direct(V) ? V.board.join("") : countBricks(V)); if (h !== bh && K.has("floor0")) { bh = h; bd.width = W * 16; bd.height = ROWS * 16; g = bd.getContext("2d"); g.imageSmoothingEnabled = false; for (r = 0; r < ROWS; r++) for (c = 0; c < W; c++) K.spr((isHard(r, c) ? "hard" : isBrick(V, r, c) ? "soft" : "floor") + a, c * 16, r * 16, 1, { g: g }); }
    var C = AR[a] || AR[0]; g = DS.g; K.box(X0 - 5, Y0 - 5, W * S + 10, ROWS * S + 10, 5, C.f, "#fff", 1.6); g.fillStyle = "#101010"; g.fillRect(X0 - 1, Y0 - 1, W * S + 2, ROWS * S + 2); if (bd.width) { g.imageSmoothingEnabled = true; g.drawImage(bd, X0, Y0, W * S, ROWS * S); g.imageSmoothingEnabled = false; }
  }
  function door(x, y, s, open) { var g = DS.g; K.box(x - s * 0.42, y - s * 0.46, s * 0.84, s * 0.92, 2, open ? "#ffe23c" : "#8a4a18", "#fff", 1); g.fillStyle = open ? "#e07000" : "#ffe23c"; g.beginPath(); g.arc(x + s * 0.2, y + s * 0.04, s * 0.09, 0, 7); g.fill(); if (open) { g.fillStyle = "#3a1a00"; g.fillRect(x - s * 0.24, y - s * 0.3, s * 0.34, s * 0.72); } }
  function tag(x, y, s, col) { var w = K.tw(s, 8.5) + 6; K.box(x - w / 2, y, w, 10.5, 4, col, "#fff", 0.8); K.t(s, x, y + 1, 8.5, "#fff", { a: "c" }); }
  function kindOf(V) { return DS.ext && ITEM[V.kind] ? ITEM[V.kind] : null; }
  function drawBoard(V) {
    var W = cols(V), wide = W > 13, S = wide ? 10.6 : 12.4, X0 = wide ? 6.4 : 8, Y0 = 8, g = DS.g, t = DS.tick, X = function (c) { return X0 + (c + 0.5) * S; }, Y = function (r) { return Y0 + (r + 0.5) * S; }, D = danger(V), k, p = me(V), hid = hidden(); board(V, X0, Y0, S);
    for (k in D) { g.fillStyle = "rgba(255,40,20," + (0.42 + 0.2 * Math.sin(t * 0.7)) + ")"; g.fillRect(X0 + (k & 31) * S, Y0 + (k >> 5) * S, S, S); }
    if (V.play === 1 && (V.alive & 1)) { var b = blast(V); b.fire.forEach(function (q) { if (D[id(q)]) return; g.fillStyle = "rgba(255,226,60,.42)"; g.fillRect(X0 + q.c * S + 0.6, Y0 + q.r * S + 0.6, S - 1.2, S - 1.2); }); b.hit.forEach(function (q) { g.strokeStyle = t >> 2 & 1 ? "#ffe23c" : "#ff7a1a"; g.lineWidth = 1.8; g.strokeRect(X0 + q.c * S + 1, Y0 + q.r * S + 1, S - 2, S - 2); }); }
    bombs(V).forEach(function (q) { var s = S / 16 * (1 + 0.12 * Math.sin(t * 0.8)); g.fillStyle = "#101018"; g.beginPath(); g.arc(X(q.c), Y(q.r) + 0.6, S * 0.42 * (1 + 0.1 * Math.sin(t * 0.8)), 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(X(q.c) - S * 0.14, Y(q.r) - S * 0.12, S * 0.1, 0, 7); g.fill(); });
    var it = itemCell(V), is = itemState(V), es = exitState(V), I = kindOf(V); if (!bonus(V) && it && is < 2 && (!hid || is === 1) && inField(V, it.r, it.c)) { ring(X(it.c), Y(it.r), S, "#ff5ab0"); if (I) K.spr(I[0], X(it.c), Y(it.r), S / 16 * 1.05, { c: 1 }); else { K.box(X(it.c) - S / 2, Y(it.r) - S / 2, S, S, 2, "#ff5ab0"); K.t("?", X(it.c), Y(it.r) - S * 0.5, S * 0.95, "#fff", { a: "c" }); } }
    if (!bonus(V) && cur.exit && es !== 3 && (!hid || es === 1)) { ring(X(cur.exit.c), Y(cur.exit.r), S, "#ffe23c"); door(X(cur.exit.c), Y(cur.exit.r), S * 1.05, es === 1); }
    foes(V).forEach(function (f) { var F = FOE[f.t] || FOE[0], x = X(f.x), y = Y(f.y); if (F[2]) { g.fillStyle = "rgba(255,50,30,.55)"; g.beginPath(); g.arc(x, y, S * 0.66 + (t >> 2 & 1), 0, 7); g.fill(); } else if (F[3]) { g.fillStyle = "rgba(160,70,255,.5)"; g.beginPath(); g.arc(x, y, S * 0.64, 0, 7); g.fill(); } K.spr("e" + f.t, x, y, S / 16 * 1.02, { c: 1 }); });
    if (inField(V, p.r, p.c)) { var px = DS.ext && V.pxl !== undefined ? (V.pxl + 256 * V.pxh - 24) / 16 : p.c, py = DS.ext && V.pyl !== undefined ? (V.pyl - 24) / 16 : p.r; g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.arc(X(px), Y(py), S * 0.72 + (t >> 2 & 1), 0, 7); g.fill(); K.spr("bomber", X(px), Y(py), S / 16 * 1.05, { c: 1, al: V.alive & 1 ? 1 : 0.4 }); K.arrow(g, X(px), Y(py) - S * 0.95 - (t >> 2 & 1), 1.57, 4, "#ff2a1a"); }
    return wide;
  }
  function ring(x, y, S, col) { var g = DS.g; g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, S * 0.74 + (DS.tick >> 2 & 1), 0, 7); g.stroke(); }
  function strip(y, a, b, col, art) { K.box(2, y + 1.5, 316, 30, 8, "rgba(10,20,60,.45)"); K.box(2, y, 316, 30, 8, col, "#fff", 2); if (art && K.has(art)) K.spr(art, 20, y + 15, Math.min(1.45, 24 / ART[art][3]), { c: 1 }); var w = Math.min(b ? 184 : 272, K.tw(a, 18)); K.t(a, 38, y + 6, 18, "#fff", { w: w + 1, o: "rgba(20,0,20,.45)", ow: 2.6 }); if (b) K.p(b, 46 + w, y + 2, 267 - w, 26, 12.5, "#fff", { v: "m", lh: 1.12 }); }
  function near(V) { var p = me(V), L = foes(V).filter(function (f) { return Math.abs(f.x - p.c) + Math.abs(f.y - p.r) < (FOE[f.t] && FOE[f.t][2] ? 4.5 : 2.3); }); return L[0]; }
  function coach(V, y) {
    var red = DS.tick >> 1 & 1 ? "#ff3a1a" : "#c01808", hid = hidden(), e, I = kindOf(V), it = itemCell(V), is = itemState(V), es = exitState(V), n = enemyLeft(V), t = timeOf(V); if (bonus(V)) return strip(y, "おまけの 面！", "30秒 やられない．ふうせんを たくさん たおそう", "#e0208a", "e0");
    if (!(V.alive & 1)) return strip(y, "やられた…", "火力と ばくだんは のこる", "#5a5a7a", "bomber"); if (V.play !== 1) return strip(y, "エリア" + (V.area + 1) + " ステージ" + (V.stage + 1), AR[V.area].n, "#2a5ac0", "bomber"); var safe = V.alive & 64;
    if (safe) return strip(y, "いまは むてき！", "", "#e08a00", "invinc"); e = escape(V); if (e.in) return e.ok ? strip(y, "にげろ！ " + e.first, e.n + "マス 先が 安全", red, "fire") : strip(y, "にげ道が ない！", V.remote & 1 ? "爆発させない" : "", red, "fire");
    var q = near(V); if (q) return strip(y, FOE[q.t][0] + "が 近い", FOE[q.t][2] ? "追ってくる 敵．ばくだんを 置いて 曲がる" : FOE[q.t][3] ? "壁の 中を 通ってくる" : "", "#d0401a", "e" + q.t); if (t <= 30 && t > 0) return strip(y, "あと " + t + "秒！", "いそいで 出口へ", red, "bomber");
    var b = blast(V); if (!bombs(V).length && b.hit.length) { var me1 = me(V), es2 = escape(V, [{ r: me1.r, c: me1.c, t: 72 }]); if (!es2.ok) return strip(y, "ここは にげられない", "置くと 火に はさまれる", "#a01868", "bomb"); if (!hid) { var gi = it && is === 0 && b.hit.some(function (h) { return h.r === it.r && h.c === it.c; }), ge = cur.exit && es === 0 && b.hit.some(function (h) { return h.r === cur.exit.r && h.c === cur.exit.c; }); if (gi) return strip(y, "ここに 置け！", (I ? I[1] : "品") + "が 出る", "#e0408a", I ? I[0] : "bomb"); if (ge) return strip(y, "ここに 置け！", "出口が 出る", "#d08a00", "bomb"); } }
    if (is === 1 && it) return strip(y, I ? I[1] + "！" : "品が 出た！", dirTo(V, it) + "．火を 当てると 消える", "#e0408a", I ? I[0] : "bomb"); if (n === 0) return es === 1 ? strip(y, "出口へ！", dirTo(V, cur.exit), "#1a9a4a", "bomber") : strip(y, "出口を さがせ", cur.exit && !hid ? dirTo(V, cur.exit) + "の 壁の 下" : "壁の 下に ある", "#1a9a4a", "bomber");
    if (b.hit.length) return strip(y, "壁が " + b.hit.length + "つ こわれる", "にげ道は ある", "#2a7ad0", "bomb"); if (is === 0 && it && !hid) return strip(y, (I ? I[1] : "品") + "が かくれている", dirTo(V, it), "#2a5ac0", I ? I[0] : "bomb"); return strip(y, n > 0 ? "のこり " + n + "ひき" : "エリア" + (V.area + 1) + " ステージ" + (V.stage + 1), "ぜんぶ たおして 出口へ", "#2a5ac0", "bomber");
  }
  function small(x, w, art, val, sub, on) { card(x, 178, w, 33, on ? "#fff" : "#dfe6f2", on ? "#2a5ac0" : "#a8b4cc", 1.5); K.spr(art, x + 14, 194.5, 1.2, { c: 1, al: on ? 1 : 0.35 }); K.t(val, x + 26, 181, 15, on ? "#1a2a6a" : "#8a96b0", { w: w - 29 }); K.t(sub, x + 26, 197, 9, on ? "#5a6a9a" : "#98a4bc", { w: w - 29 }); }
  function side(V) {                       // 1画面の面：右がわ
    var x = 174, n = enemyLeft(V), I = kindOf(V), is = itemState(V), es = exitState(V), hid = hidden(), C = {}, it = itemCell(V); card(x, 3, 143, 21, "#1a2a6a", "#ffe23c"); K.t(bonus(V) ? "おまけ面" : key(V), x + 8, 5.5, 14.5, "#ffe23c", { w: 52 }); K.t("" + timeOf(V), x + 136, 5, 15, timeOf(V) <= 30 ? "#ff7a5a" : "#fff", { a: "r" }); K.t("時間", x + 77, 8, 10, "#a8c0ff", { w: 24 });
    card(x, 28, 143, 34); if (I && !(hid && is === 0) && is !== 2) K.spr(I[0], x + 18, 45, 1.5, { c: 1 }); else K.t(is === 2 ? "✓" : "？", x + 18, 33, 21, "#e0408a", { a: "c" }); K.t(is === 2 ? "取った" : hid && is === 0 ? "かくしてある" : I ? I[1] : "品", x + 35, 31, 13, "#e0408a", { w: 104 }); K.t(is === 0 ? hid ? "壁の 下" : "壁の 下 " + dirTo(V, it) : is === 1 ? "出ている " + dirTo(V, it) : "", x + 35, 47, 10.5, "#3a4a7a", { w: 104 });
    card(x, 66, 143, 30); door(x + 18, 81, 21, es === 1 && n === 0); K.t(es === 1 ? "出口は 出ている" : "出口", x + 35, 69, 12, "#b07000", { w: 104 }); K.t(es === 3 ? "不明" : hid && es === 0 ? "かくしてある" : es === 0 ? "壁の 下 " + dirTo(V, cur.exit) : n > 0 ? "敵が あと " + n + "ひき" : dirTo(V, cur.exit), x + 35, 82.5, 10.5, "#3a4a7a", { w: 104 }); card(x, 100, 143, 41); foeRow(V, x + 5, 103, 133);
  }
  function foeRow(V, x, y, w) { var C = {}, L = foes(V), T = []; L.forEach(function (f) { if (!C[f.t]) T.push(f.t); C[f.t] = (C[f.t] || 0) + 1; }); if (!T.length) return K.t(direct(V) ? "敵は もう いない！" : "敵", x + w / 2, y + 11, 13, "#1a9a4a", { a: "c", w: w }); var st = Math.min(45, w / T.length); T.forEach(function (t, k) { var F = FOE[t] || FOE[0], cx = x + st * (k + 0.5); K.spr("e" + t, cx - (C[t] > 1 ? 5 : 0), y + 11, 1.15, { c: 1 }); if (C[t] > 1) K.t("×" + C[t], cx + 5, y + 7, 11, "#1a2a6a"); if (T.length > 4) return; if (F[2]) tag(cx, y + 24, "追う", "#e0301a"); else if (F[3]) tag(cx, y + 24, "壁の中", "#8a3ae0"); else if (F[1] >= 4) tag(cx, y + 24, "速い", "#e08a00"); }); }
  function drawPlay(V) {
    if (!inGame(V) || V.play !== 1 && !cur.key || !hasAttr(V)) return drawTitle(V); var wide = drawBoard(V); coach(V, 145); var is = itemState(V), es = exitState(V); if (wide) { K.t(bonus(V) ? "おまけ面" : key(V), 6, 131, 12, "#1a2a6a", { w: 48 }); var C = {}, L = foes(V), T = []; L.forEach(function (f) { if (!C[f.t]) T.push(f.t); C[f.t] = (C[f.t] || 0) + 1; }); var x = 58; T.forEach(function (t) { var F = FOE[t] || FOE[0]; if (F[2] || F[3]) { DS.g.fillStyle = F[2] ? "#ff5a3a" : "#a060ff"; DS.g.beginPath(); DS.g.arc(x + 7, 137.5, 8.2, 0, 7); DS.g.fill(); } K.spr("e" + t, x + 7, 137.5, 0.84, { c: 1 }); K.t("×" + C[t], x + 17, 131.5, 11, "#1a2a6a"); x += Math.min(36, 196 / T.length); }); if (!T.length && direct(V)) K.t("敵は もう いない！", 48, 131, 12, "#0a7a3a", { w: 120 }); K.t("時間 " + timeOf(V), 314, 131, 12.5, timeOf(V) <= 30 ? "#e0200a" : "#1a2a6a", { a: "r" }); } else side(V);
    small(2, 55, "fire", "" + (V.fire + 1), "マス", 1); small(59, 55, "bomb", "" + (V.bombs + 1), "個", 1); if (DS.ext) small(116, 52, "speed", "" + V.moveSpeed, "速さ", V.moveSpeed > 0); [["remote", V.remote], ["wallp", V.wallp], ["bombp", V.bombp], ["ticket", V.ticket]].forEach(function (q, k) { var xx = 170 + k * 28, on = q[1] & 1; card(xx, 178, 26, 33, on ? "#ffe9a0" : "#dfe6f2", on ? "#e08a00" : "#a8b4cc", 1.4); K.spr(q[0], xx + 13, 194.5, 1.15, { c: 1, al: on ? 1 : 0.3 }); });
    K.btn("hide", 283, 179, 35, 31, save.hide ? "見せる" : "かくす", save.hide ? "#1a9a4a" : "#7a86a8", "#fff", 11); if (hidden() && (is === 0 || es === 0)) { DS.hit("reveal", 2, 2, wide ? 316 : 168, wide ? 126 : 140); K.box(24, 54, 124, 20, 8, "rgba(20,30,90,.85)", "#fff", 1.4); K.t("さわると 品と 出口が 見える", 86, 58, 10.5, "#fff", { a: "c", w: 116 }); }
  }
  function drawTitle(V) { var t = DS.tick, i; K.t("ボンバーマンII", 160, 22, 34, "#fff", { a: "c", o: "#e0301a", ow: 8, f: "round", b: 900, w: 300 }); for (i = 0; i < 16; i++) K.spr("e" + i, 22 + (i % 8) * 39.5, 96 + (i / 8 | 0) * 34 + Math.abs(Math.sin(t * 0.12 + i)) * -6, 1.6, { c: 1 }); K.spr("bomber", 160 + Math.sin(t * 0.05) * 110, 168, 2, { c: 1 }); card(20, 186, 280, 26, "#1a2a6a", "#ffe23c"); K.t(V.area === 6 && V.play === 1 ? "対戦中！" : V.area < 6 && V.lives > 99 ? "ゲームオーバー．パスは 自動で ひかえた" : "START で はじまる", 160, 191, 15, "#fff", { a: "c", w: 260 }); }
  // ---- てき ----
  function drawFoes(V) { var C = {}; foes(V).forEach(function (f) { C[f.t] = (C[f.t] || 0) + 1; }); FOE.forEach(function (F, t) { var x = 3 + (t % 4) * 79, y = 3 + (t / 4 | 0) * 52.5, on = C[t], k; card(x, y, 76, 49, on ? "#fff3a8" : "#fff", on ? "#e0301a" : "#2a5ac0", on ? 2.6 : 1.4); K.spr("e" + t, x + 16, y + 17, 1.55, { c: 1 }); K.t(F[0], x + 31, y + 4, 11, "#1a2a6a", { w: 43 }); if (on) K.t("×" + on, x + 73, y + 17, 12, "#e0301a", { a: "r" }); K.t("速さ", x + 5, y + 35, 8.5, "#6a7aa8", { w: 17 }); for (k = 0; k < 5; k++) { DS.g.fillStyle = k < F[1] ? F[1] > 3 ? "#ff4a2a" : "#ffb020" : "#dfe4f0"; DS.g.fillRect(x + 23 + k * 5, y + 36, 4, 7); } if (F[2]) tag(x + 62, y + 34.5, "追う", "#e0301a"); else if (F[3]) tag(x + 61, y + 34.5, "壁の中", "#8a3ae0"); }); }
  // ---- どうぐ ----
  function drawItems(V) { var g1 = inGame(V), have = [V.bombs, V.fire, V.remote & 1, V.moveSpeed || 0, 0, V.alive & 64 ? 1 : 0, V.wallp & 1, V.bombp & 1, V.ticket & 1, 0]; ITEM.forEach(function (q, i) { var x = 3 + (i & 1) * 158.5, y = 3 + (i >> 1) * 42, here = g1 && DS.ext && V.play === 1 && V.kind === i && itemState(V) < 2, on = g1 && have[i]; card(x, y, 155.5, 39, here ? "#ffe0ee" : on ? "#fff3a8" : "#fff", here ? "#e0408a" : on ? "#e08a00" : "#2a5ac0", here || on ? 2.4 : 1.4); K.spr(q[0], x + 19, y + 20, 1.7, { c: 1 }); K.t(q[1], x + 37, y + 3.5, 13, "#1a2a6a", { w: 74 }); K.t(q[2], x + 37, y + 20, 11, "#4a5a8a", { w: 114 }); if (q[3]) tag(x + 131, y + 4, "のこる", "#1a9a4a"); else if ([2, 3, 6, 7].indexOf(i) >= 0) tag(x + 129, y + 4, "なくなる", "#8a8a9a"); if (here) tag(x + 131, y + 31, "この面", "#e0408a"); else if (on && have[i] > 1) K.t("×" + have[i], x + 150, y + 27, 11, "#e07000", { a: "r" }); }); }
  // ---- きろく ----
  function drawRecord(V) {
    var a, s, clears = 0; for (s = 0; s < 8; s++) K.t("" + (s + 1), 46 + s * 34 + 16, 2, 12, "#1a2a6a", { a: "c" }); for (a = 0; a < 6; a++) { card(2, 17 + a * 26, 40, 24, AR[a].f, "#fff"); K.spr("soft" + a, 13, 29 + a * 26, 0.95, { c: 1 }); K.t("" + (a + 1), 32, 20 + a * 26, 16, "#fff", { a: "c", o: "#1a2a4a", ow: 3 }); for (s = 0; s < 8; s++) { var R = save.rec[(a + 1) + "-" + (s + 1)], x = 46 + s * 34, y = 17 + a * 26, here = inGame(V) && V.area === a && V.stage === s && !bonus(V); card(x, y, 32, 24, R && R.clear ? "#d8ffd8" : "#fff", here ? "#e0301a" : "#8aa0d0", here ? 2.6 : 1.2); if (R && R.clear) { clears++; K.t("" + (R.best >= 0 ? R.best : "○"), x + 29, y + 2, 12.5, "#0a7a3a", { a: "r" }); } if (R && R.deaths) K.t("×" + Math.min(R.deaths, 99), x + 3, y + 12, 10, "#e0301a"); } }
    K.t("クリア " + clears + "/48", 6, 179, 13, "#0a5a2a", { w: 90 }); K.t("のこり時間の 最高と ミス", 6, 196, 10.5, "#1a2a6a", { w: 130 }); K.t("こわした 壁 " + save.bricks, 142, 179, 12, "#1a2a6a", { w: 90 }); K.t("ミス " + save.deaths, 142, 195, 12, "#c01808", { w: 80 }); K.btn("reset", 232, 181, 86, 25, resetArm ? "もう一度で 消す" : "記録を 消す", resetArm ? "#e0301a" : "#5a6a9a", "#fff", 11.5);
  }
  function drawPass(V) { K.t("パスワードの ひかえ", 160, 5, 17, "#1a2a6a", { a: "c", o: "#fff", ow: 4 }); if (!save.pw.length) { card(20, 70, 280, 60); K.p("ゲームオーバーに 出る パスワードを ここに 自動で ひかえる", 32, 76, 256, 48, 14.5, "#1a2a6a", { v: "m", a: "c" }); return; } save.pw.forEach(function (e, i) { var y = 29 + i * 30.5; card(4, y, 312, 28, i ? "#fff" : "#fff3a8", i ? "#8aa0d0" : "#e0301a", i ? 1.4 : 2.4); K.t(e.p.split("").join(" "), 14, y + 5, 17, "#1a2a6a", { w: 170, b: 800 }); K.t("ステージ " + e.k, 308, y + 3.5, 11.5, "#e0301a", { a: "r", w: 90 }); K.t(e.s + "点", 308, y + 15.5, 10, "#6a7aa8", { a: "r", w: 90 }); }); }

  var DEF = { area: 0, stage: 0, play: 0, alive: 0, wide: 0, lives: 255, t2: 0, t1: 0, t0: 0, fire: 0, bombs: 0, wallp: 0, bombp: 0, remote: 0, cx: 1, cy: 1, ix: 0, iy: 0, ea: 0, ex: 0, ey: 0 }, TABV = [["あそぶ", "bomber"], ["てき", "e0"], ["どうぐ", "fire"], ["きろく", "money"], ["パス", "ticket"]];
  DS.dbg = function () { var V = DS.V; return { defeated: defeated, enemyLeft: direct(V) ? enemyLeft(V) : null, score: scoreOf(V), time: timeOf(V), key: key(V), cur: cur, item: itemCell(V), is: itemState(V), es: exitState(V), bricks: countBricks(V), blast: blast(V), save: save, esc: escape(V), escHere: escape(V, [{ r: me(V).r, c: me(V).c, t: 72 }]), bombs: bombs(V), foes: foes(V), kind: V.kind, bonus: bonus(V), danger: Object.keys(danger(V)).map(Number) }; };
  DS.start({
    assets: { art: "assets/art.png" },
    init: function (V) {
      var k; for (k in DEF) if (!(k in V)) V[k] = DEF[k]; for (var i = 0; i < 8; i++) { if (!(("s" + i) in V)) V["s" + i] = 0; if (!(("pw" + i) in V)) V["pw" + i] = 0; }
      if (DS.q.get("hide")) save.hide = DS.q.get("hide") === "1"; if (DS.q.get("fresh")) save = { hide: save.hide, rec: {}, bricks: 0, deaths: 0, pw: [] };
    },
    update: update,
    draw: function (g, V) { if (resetArm > 0) resetArm--; K.begin(); bg(inGame(V) ? V.area : 0); [drawPlay, drawFoes, drawItems, drawRecord, drawPass][tab](V); K.tabs(TABV, tab, { bg: "#1a2a6a", on: "#ffe23c", onT: "#a01808", off: "#2a6ad0", offT: "#fff", line: "#fff" }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "hide") { save.hide = !save.hide; reveal = {}; persist(); } else if (id === "reveal") reveal[cur.key] = true; else if (id === "reset") { if (resetArm > 0) { save.rec = {}; save.bricks = 0; save.deaths = 0; resetArm = 0; persist(); } else resetArm = 45; } }
  });
})();
