/* ボンバーマンII 2画面目
 *  そうび … 火力・爆弾の数・壁抜け・爆弾通過・リモコン，今の面のブロックの残り，アイテムと出口の状態
 *  ちず   … 面の全体図（ブロック・自分），かくれたアイテムと出口の位置（「ヒントをかくす／見せる」），今の場所に爆弾を置いたときの爆風の届く範囲
 *  きろく … 面ごとのクリア（残りタイムの最高）・やられた回数・こわしたブロックの数
 *  パス   … ゲームオーバー画面に出たパスワードの控え
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 * 全メモリ対応時は $6314 の盤面と敵表を直接読む．旧環境は属性表と面開始時の作業用出口を使う．
 */
(function () {
  "use strict";
  var TABS = ["そうび", "ちず", "きろく", "パス"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("bomberman2_ds", null) || { hide: false, rec: {}, bricks: 0, deaths: 0, pw: [] };
  var BRICK = [3, 2, 3, 2, 3, 3];        // エリアごとの，ブロックに使われる背景パレットの番号（実測）
  var ROWS = 11, prev = null, resetArm = 0, reveal = {};
  // 今の面の状態（面を始めるたびに作り直す）
  var cur = { key: "", exit: null, exitKnown: false, mid: false, taken: false, broken: 0, bricks: -1, lastTime: 0, pts0: 0 };

  function persist() { DS.save("bomberman2_ds", save); }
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
    if(enemyPrev&&V.alive===1&&prev&&prev.alive===1) for(var i=0;i<10;i++) {
      if(enemyPrev[i]===1&&enemyStates(V)[i]!==1) {defeated++;var R=rec(cur.key);R.defeated=(R.defeated||0)+1;persist();}
    }
    enemyPrev=enemyStates(V);
  }
  function update(V, first) {
    var now = { play: V.play, alive: V.alive, idx: idx(V), lives: V.lives };
    if (inGame(V) && V.play === 1) {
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
      if (it && !cur.taken && !isBrick(V, it.r, it.c) && p.r === it.r && p.c === it.c && V.alive === 1) cur.taken = true;
      if (V.alive === 1) cur.lastTime = timeOf(V);
      // やられた
      if (prev && prev.alive === 1 && V.alive === 0 && prev.play === 1) { rec(cur.key).deaths++; save.deaths++; persist(); }
    }
    // 面クリア：1 つ先の面へ進んだ
    if (prev && inGame(V) && cur.key && now.idx === prev.idx + 1 && cur.key !== key(V) && !cur.cleared) {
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

  // ---- 部品 ----
  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function header(V) {
    DS.rect(0, 0, 320, 240, "k");
    if (!inGame(V) || (V.play !== 1 && !cur.key)) {
      DS.sys("BOMBER MAN II", 8, 4, 12, "o");
      DS.sys("ゲームが始まると，ここに面の情報が出ます", 8, 18, 9, "g");
      DS.rect(0, 29, 320, 1, "d"); return;
    }
    var t = timeOf(V);
    DS.sys("AREA", 4, 2, 9, "o"); DS.sys(key(V), 32, 0, 13, "w");
    DS.sys("TIME", 70, 2, 9, "o"); DS.sys("" + t, 98, 0, 13, t <= 30 ? "r" : "w");
    DS.sys("のこり", 136, 2, 9, "o"); DS.sys("" + V.lives, 166, 0, 13, "w");
    DS.sys("SCORE", 190, 2, 9, "o"); DS.sys("" + scoreOf(V), 316, 0, 13, "w", "right");
    var is = itemState(V), es = exitState(V);
    DS.sys("アイテム", 4, 16, 9, "g"); DS.sys(["ブロックの中", "出ている！", "取った", "不明"][is], 44, 16, 9, ["w", "y", "n", "g"][is]);
    DS.sys("出口", 108, 16, 9, "g"); DS.sys(["ブロックの中", "出ている", "", "不明"][es], 130, 16, 9, ["w", "c", "w", "g"][es]);
    DS.sys("ブロック " + (cur.bricks >= 0 ? cur.bricks : "?") + "（こわした " + cur.broken + "）", 316, 16, 9, "g", "right");
    DS.rect(0, 29, 320, 1, "d");
  }

  // ---- そうび ----
  function gauge(x, y, label, n, max, c, note) {
    DS.frame(x, y, 150, 44, "w");
    DS.sys(label, x + 8, y + 6, 11, c);
    DS.sys("" + n, x + 142, y + 3, 18, "w", "right");
    for (var i = 0; i < max; i++) DS.rect(x + 8 + i * 13, y + 26, 11, 10, i < n ? c : "#282828");
    if (note) DS.sys(note, x + 8, y + 26, 9, "g");
  }
  function flag(x, y, label, on) {
    DS.frame(x, y, 100, 28, on ? "n" : "d");
    DS.sys(label, x + 8, y + 8, 11, on ? "n" : "g");
    DS.sys(on ? "あり" : "なし", x + 92, y + 8, 11, on ? "n" : "g", "right");
  }
  function drawStatus(V) {
    if (!inGame(V)) { DS.sysWrap("火力・爆弾の数などの装備と，今の面のアイテム・出口の状態が出ます．", 10, 60, 300, 12, "w", 17); return; }
    gauge(6, 36, "火力（爆風の長さ）", V.fire + 1, 10, "o");
    gauge(164, 36, "爆弾（同時に置ける数）", V.bombs + 1, 10, "c");
    flag(6, 84, "壁抜け", V.wallp & 1); flag(110, 84, "爆弾通過", V.bombp & 1); flag(214, 84, "リモコン", V.remote & 1);
    // 今の面
    var y = 122, is = itemState(V), es = exitState(V), it = itemCell(V), hid = hidden();
    DS.sys("今の面  AREA " + key(V),8,y,11,"y"); if(direct(V))DS.sys("移動速度 段階 "+V.moveSpeed,310,y,10,"c","right"); y += 16;
    function where(p) { return "左から " + (p.c + 1) + "，上から " + (p.r + 1); }
    DS.sys("アイテム", 8, y, 10, "c");
    DS.sys(is === 3 ? "位置は不明" : is === 2 ? "取った" : (hid && is === 0 ? "かくしてあります（ちず で見られます）" : where(it) + (is === 1 ? "（出ている）" : "（ブロックの中）")), 60, y, 10, is === 2 ? "n" : "w"); y += 14;
    DS.sys("出口", 8, y, 10, "c");
    DS.sys(es === 3 ? (cur.mid ? "不明（面の途中から見はじめた）" : "不明（読み取れなかった）") : (hid && es === 0 ? "かくしてあります（ちず で見られます）" : where(cur.exit) + (es === 1 ? "（出ている）" : "（ブロックの中）")), 60, y, 10, "w"); y += 14;
    if(direct(V)) DS.sys("敵の残り "+enemyStates(V).filter(function(x){return x===1;}).length+"　倒した数 "+defeated+"（観測中）",8,193,10,"y");
    var R = save.rec[key(V)];
    DS.sys("この面の記録", 8, y, 10, "c");
    DS.sys(R ? "クリア " + R.clear + " 回" + (R.best >= 0 ? "（残りタイム最高 " + R.best + "）" : "") + "　やられた " + R.deaths + " 回" : "まだありません", 76, y, 10, "w");
  }

  // ---- ちず ----
  function drawMap(V) {
    sysButton("hide", 232, 32, 86, 20, save.hide ? "ヒントを見せる" : "ヒントをかくす", save.hide);
    if (!inGame(V) || V.play !== 1 && !cur.key) { DS.sys("面が始まると，ここに全体図が出ます", 10, 70, 12, "w"); return; }
    if (!hasAttr(V)) { DS.sysWrap("この機械ではブロックの並びを受け取れませんでした（まとめ読みに未対応）．アイテムの位置は そうび の画面に数字で出ます．", 10, 70, 300, 11, "w", 15); return; }
    var g = DS.g, W = cols(V), big = W <= 13, S = big ? 13 : 10, X0 = big ? 10 : Math.round((320 - W * S) / 2), Y0 = big ? 58 : 60, r, c;
    var hid = hidden(), blink = (DS.tick >> 2) & 1;
    DS.sys(big ? "1 画面の面（13 マス）" : "横に長い面（29 マス）", 6, 37, 10, "g");
    DS.rect(X0 - 4, Y0 - 4, W * S + 8, ROWS * S + 8, "#7c7c7c");
    DS.rect(X0, Y0, W * S, ROWS * S, "#2c3c00");
    for (r = 0; r < ROWS; r++) for (c = 0; c < W; c++) {
      var x = X0 + c * S, y = Y0 + r * S;
      if (isHard(r, c)) { DS.rect(x, y, S, S, "#bcbcbc"); DS.rect(x + 1, y + 1, S - 2, S - 2, "#e8e8e8"); }
      else if (isBrick(V, r, c)) { DS.rect(x, y, S, S, "#a81000"); DS.rect(x, y + (S >> 1), S, 1, "#500000"); DS.rect(x + (S >> 1), y, 1, S >> 1, "#500000"); }
    }
    // 爆風の届く範囲（今のマスに置いたとき）
    var b = blast(V);
    g.fillStyle = "rgba(252,160,68,.45)";
    b.fire.forEach(function (p) { g.fillRect(X0 + p.c * S + 1, Y0 + p.r * S + 1, S - 2, S - 2); });
    g.strokeStyle = DS.COLORS.y; g.lineWidth = 1;
    b.hit.forEach(function (p) { g.strokeRect(X0 + p.c * S + 0.5, Y0 + p.r * S + 0.5, S - 1, S - 1); });
    // アイテムと出口
    var it = itemCell(V), is = itemState(V), es = exitState(V);
    function mark(p, c1, ch, open) {
      var x = X0 + p.c * S, y = Y0 + p.r * S;
      DS.rect(x + 1, y + 1, S - 2, S - 2, open ? c1 : (blink ? c1 : "#000"));
      DS.sys(ch, x + S / 2, y + (S - 9) / 2 - 1, 9, open ? "k" : (blink ? "k" : c1), "center");
    }
    if (it && is < 2 && (!hid || is === 1)) mark(it, DS.COLORS.y, "ア", is === 1);
    if (cur.exit && es !== 3 && (!hid || es === 1)) mark(cur.exit, DS.COLORS.c, "出", es === 1);
    // 自分
    var p = me(V);
    if (inField(V, p.r, p.c)) { var px = X0 + p.c * S, py = Y0 + p.r * S; DS.rect(px + 2, py + 2, S - 4, S - 4, "k"); DS.rect(px + 3, py + 3, S - 6, S - 6, blink ? "w" : "p"); }
    // 凡例（1 画面の面は右がわ，横に長い面は下）
    var hits = b.hit.length, bonus = "";
    if (!hid) b.hit.forEach(function (q) {
      if (it && is === 0 && q.r === it.r && q.c === it.c) bonus += " アイテムが出る！";
      if (cur.exit && es === 0 && q.r === cur.exit.r && q.c === cur.exit.c) bonus += " 出口が出る！";
    });
    var note = es === 3 ? (cur.mid ? "出口：面の途中からは不明" : "出口：不明") : "";
    if (big) {
      var lx = 192, ly = 62;
      DS.rect(lx, ly + 2, 7, 7, "p"); DS.sys("自分", lx + 11, ly, 10, "w");
      DS.rect(lx, ly + 16, 7, 7, "y"); DS.sys("アイテム", lx + 11, ly + 14, 10, "w");
      DS.rect(lx, ly + 30, 7, 7, "c"); DS.sys("出口", lx + 11, ly + 28, 10, "w");
      g.fillStyle = "rgba(252,160,68,.6)"; g.fillRect(lx, ly + 44, 7, 7); DS.sys("ここに置いたときの", lx + 11, ly + 42, 10, "w"); DS.sys("爆風", lx + 11, ly + 54, 10, "w");
      DS.sys("こわせるブロック " + hits + " 個", lx, ly + 74, 10, "g");
      if (bonus) DS.sysWrap(bonus.slice(1), lx, ly + 88, 126, 10, "y", 13);
      if (hid && (is === 0 || es === 0)) sysButton("reveal", lx, 176, 100, 20, "この面だけ見る");
      else if (note) DS.sys(note, lx, 180, 9, "g");
    } else {
      var ly2 = Y0 + ROWS * S + 7;
      DS.rect(6, ly2 + 2, 7, 7, "p"); DS.sys("自分", 16, ly2, 10, "w");
      DS.rect(46, ly2 + 2, 7, 7, "y"); DS.sys("アイテム", 56, ly2, 10, "w");
      DS.rect(104, ly2 + 2, 7, 7, "c"); DS.sys("出口", 114, ly2, 10, "w");
      g.fillStyle = "rgba(252,160,68,.6)"; g.fillRect(144, ly2 + 2, 7, 7); DS.sys("ここに置いたときの爆風", 154, ly2, 10, "w");
      DS.sys("こわせるブロック " + hits + " 個" + bonus, 6, ly2 + 14, 10, bonus ? "y" : "g");
      if (hid && (is === 0 || es === 0)) sysButton("reveal", 222, ly2 + 9, 96, 18, "この面だけ見る");
      else if (note) DS.sys(note, 316, ly2 + 14, 9, "g", "right");
    }
  }

  // ---- きろく ----
  function drawRecord(V) {
    var GX = 30, GY = 44, CW = 35, CH = 20, a, s, clears = 0;
    DS.sys("白＝クリアしたときの残りタイム（最高）　赤＝やられた回数", 6, 33, 9, "g");
    for (s = 0; s < 8; s++) DS.sys("" + (s + 1), GX + s * CW + CW / 2, GY - 1, 9, "g", "center");
    for (a = 0; a < 6; a++) {
      DS.sys("A" + (a + 1), 8, GY + 12 + a * CH, 10, "o");
      for (s = 0; s < 8; s++) {
        var k = (a + 1) + "-" + (s + 1), R = save.rec[k], x = GX + s * CW, y = GY + 9 + a * CH, here = inGame(V) && V.area === a && V.stage === s;
        DS.rect(x, y, CW - 1, CH - 1, R && R.clear ? "#102810" : "#0c0c0c");
        if (R && R.clear) { clears++; DS.sys("" + (R.best >= 0 ? R.best : "○"), x + CW - 3, y, 10, "w", "right"); }
        if (R && R.deaths) DS.sys("×" + Math.min(R.deaths, 99), x + 2, y + 10, 8, "r");
        if (here) { DS.g.strokeStyle = DS.COLORS.y; DS.g.strokeRect(x + 0.5, y + 0.5, CW - 2, CH - 2); }
      }
    }
    var y2 = GY + 9 + 6 * CH + 3;
    DS.sys("クリアした面 " + clears + " / 48　こわしたブロック " + save.bricks + " 個　やられた " + save.deaths + " 回", 6, y2, 10, "w");
    var R2 = inGame(V) && save.rec[key(V)];
    if (R2) DS.sys("今の面：ブロック " + R2.bricks + " 個" + (R2.pts ? "　得点の最高 " + R2.pts : ""), 6, y2 + 15, 9, "c");
    sysButton("reset", 232, y2 + 13, 86, 18, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
  }

  // ---- パス ----
  function drawPass(V) {
    DS.sys("パスワードの控え", 8, 36, 12, "y");
    DS.sys("ゲームオーバーの画面に出たパスワードを自動で控えます（新しい順）", 8, 52, 9, "g");
    if (!save.pw.length) { DS.sysWrap("まだ控えがありません．ゲームオーバーの画面が出ると，自動で保存します．", 10, 84, 300, 11, "w", 16); return; }
    save.pw.forEach(function (e, i) {
      var y = 70 + i * 23;
      DS.frame(6, y, 308, 22, i ? "d" : "w");
      DS.sys(e.p.split("").join(" "), 14, y + 4, i ? 12 : 14, i ? "w" : "y");
      DS.sys("AREA " + e.k + "　" + e.s + " 点", 308, y + 6, 9, "g", "right");
    });
  }

  var DEF = { area: 0, stage: 0, play: 0, alive: 0, wide: 0, lives: 255, t2: 0, t1: 0, t0: 0, fire: 0, bombs: 0, wallp: 0, bombp: 0, remote: 0, cx: 1, cy: 1, ix: 0, iy: 0, ea: 0, ex: 0, ey: 0 };
  DS.dbg = function () { return { defeated:defeated, enemyLeft:direct(DS.V)?enemyStates(DS.V).filter(function(x){return x===1;}).length:null, score: scoreOf(DS.V), time: timeOf(DS.V), key: key(DS.V), cur: cur, item: itemCell(DS.V), is: itemState(DS.V), es: exitState(DS.V), bricks: countBricks(DS.V), blast: blast(DS.V), save: save }; };
  DS.start({
    init: function (V) {
      var k;
      for (k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (var i = 0; i < 8; i++) { if (!(("s" + i) in V)) V["s" + i] = 0; if (!(("pw" + i) in V)) V["pw" + i] = 0; }
      if (DS.q.get("hide")) save.hide = DS.q.get("hide") === "1";
      if (DS.q.get("fresh")) save = { hide: save.hide, rec: {}, bricks: 0, deaths: 0, pw: [] };
      if (DS.q.get("cur")) { try { var c = JSON.parse(DS.q.get("cur")); for (k in c) cur[k] = c[k]; DS._cur = c; } catch (e) {} }
    },
    update: function (V, first) {
      update(V, first);
      if (DS._cur) { for (var k in DS._cur) cur[k] = DS._cur[k]; }     // 撮影用：?cur={…} で面の状態を固定する
    },
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      header(V);
      [drawStatus, drawMap, drawRecord, drawPass][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "hide") { save.hide = !save.hide; reveal = {}; persist(); }
      else if (id === "reveal") reveal[cur.key] = true;
      else if (id === "reset") {
        if (resetArm > 0) { save.rec = {}; save.bricks = 0; save.deaths = 0; resetArm = 0; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
