/* ワギャンランド3 2画面目
 *  ワギャン … 声の段階（Pow），残機，面，やられた回数
 *  しりとり … しりとりの助っ人．盤面 24 枚の絵と読み，今つなぐ文字，つながるパネル，
 *             「それを出すと相手は何枚で返せるか」，「ん」で終わって負けになる読みの注意．ヒントは3段階（かくす／よみだけ／ぜんぶ）
 *  しんけい … 神経衰弱の記録係．一度めくられたカードの絵と場所を表示する．ヒントは3段階（かくす／きろく／ペアも）
 *  すうじ   … 数字さがしの先読み．今さがす数字と，その次・次の次の数字の場所を出す（かくす／いまだけ／さきも）
 *  きろく   … 面ごとのやられた回数，ミニゲームで遊んだ回数，絵ずかん
 * ボス戦（または たいせんモード）が始まると，そのゲームのタブへ自動で切りかわる．
 * メモリへの書き込みはしない（読むだけ）．番地と仕組みは NOTES.md．
 */
(function () {
  "use strict";
  var W = 320, H = 240, VIEW_H = H - DS.TAB_H;
  var D = window.WAGYAN_DATA || { words: [], letters: {} };
  // 場面 $60：8/9＝しりとり（ボス／たいせん），10/11＝神経衰弱，12/13＝数字さがし
  var SC = { TITLE: 1, HOUSE: 2, PLAY: 4, MAP: 14, OVER: 15 };
  var EMPTY = 0x48, SPECIAL = 0x49, N_END = 0x2D;
  var TABS = ["ワギャン", "しりとり", "しんけい", "すうじ", "きろく"], tab = +(DS.q.get("tab") || 0);
  var KEY = "wagyan3_ds";
  var save = DS.load(KEY, { hintS: 0, hintM: 1, hintN: 0, deaths: {}, total: 0, shiri: 0, shinkei: 0, num: 0, seen: {} });
  if (DS.q.get("hint") !== null) { save.hintS = save.hintM = save.hintN = +DS.q.get("hint"); }
  var HINT_S = ["かくす", "よみだけ", "ぜんぶ"], HINT_M = ["かくす", "きろく", "ペアも"], HINT_N = ["かくす", "いまだけ", "さきも"];
  var prevKind = 0, lastLives = -1, sel = -1, selCursor = -1, mem = [], resetArm = 0;
  for (var i0 = 0; i0 < 24; i0++) mem.push(-1);

  function persist() { DS.save(KEY, save); }
  function board(V) { var b = []; for (var i = 0; i < 24; i++) b.push(V["b" + i] | 0); return b; }
  function kind(V) { return V.scene >= 8 && V.scene <= 13 ? ((V.scene - 8) >> 1) + 1 : 0; }     // 1＝しりとり 2＝神経衰弱 3＝数字さがし
  function versus(V) { return V.scene >= 8 && V.scene <= 13 && (V.scene & 1) === 1; }           // たいせんモード
  function stageNo(V) { return (V.cleared | 0) + 1; }
  function letterOf(code) { return D.letters[code] || "?"; }
  function wordsOf(pic) { return D.words[pic] || []; }
  function inGame(V) { return V.scene !== SC.TITLE && V.scene !== 0; }

  // ---- しりとり：つながるパネルを調べる（ゲームと同じ決まり：読みの頭の文字＝つなぐ文字 $C0） ----
  // 読みを上から順に見て最初に合ったものが使われる（ゲームの判定 $B5F1 と同じ）
  function matchWord(pic, letter) {
    var ws = wordsOf(pic);
    for (var k = 0; k < ws.length; k++) if (ws[k][1] === letter) return k;
    return -1;
  }
  function analyse(V) {
    var b = board(V), L = V.letter, out = [];
    for (var i = 0; i < 24; i++) {
      var e = { pic: b[i], used: b[i] >= EMPTY, k: -1, next: 0, opp: 0, lose: false };
      if (!e.used) {
        e.k = matchWord(b[i], L);
        if (e.k >= 0) {
          e.next = wordsOf(b[i])[e.k][2]; e.lose = e.next === N_END;
          for (var j = 0; j < 24; j++) if (j !== i && b[j] < EMPTY && matchWord(b[j], e.next) >= 0) e.opp++;
        }
      }
      out.push(e);
    }
    return out;
  }

  // ---- 神経衰弱：一度めくられたカードは，ゲーム自身が $04C0〜 に絵の番号を書きこむ（相手の記憶）．それを写して覚える ----
  function remember(V) {
    for (var i = 0; i < 24; i++) { var m = V["m" + i]; if (m !== 0xFF && m !== EMPTY && m <= SPECIAL) mem[i] = m; }
  }
  function taken(V, i) { return V["b" + i] === EMPTY || V["m" + i] === EMPTY; }
  function pairs(V) {
    var by = {}, out = [];
    for (var i = 0; i < 24; i++) if (!taken(V, i) && mem[i] >= 0) (by[mem[i]] = by[mem[i]] || []).push(i);
    for (var k in by) if (by[k].length >= 2) out.push(by[k]);
    return out;
  }

  function update(V, first) {
    var kd = kind(V);
    if (first) { lastLives = V.lives; prevKind = kd; }
    if (kd !== prevKind) {
      if (kd === 1) { tab = 1; sel = -1; save.shiri++; persist(); }
      else if (kd === 2) { tab = 2; for (var i = 0; i < 24; i++) mem[i] = -1; save.shinkei++; persist(); }
      else if (kd === 3) { tab = 3; save.num++; persist(); }
      else if (tab >= 1 && tab <= 3) tab = 0;
      prevKind = kd;
    }
    if (kd === 2) { if (V.sub < 3) for (var j = 0; j < 24; j++) mem[j] = -1; else remember(V); }
    if (V.cursor !== selCursor) { selCursor = V.cursor; sel = -1; }
    // やられた回数（通常面で残機が 1 減った）
    if (lastLives >= 0 && V.lives === lastLives - 1 && V.scene === SC.PLAY) {
      var s = stageNo(V); save.deaths[s] = (save.deaths[s] || 0) + 1; save.total++; persist();
    }
    lastLives = V.lives;
    if (V.scene === SC.PLAY && !save.seen[stageNo(V)]) { save.seen[stageNo(V)] = 1; persist(); }
  }

  // ---- 描画の部品 ----
  var GX = 4, GY = 42, CW = 52, CH = 32;
  function cellXY(i) { return [GX + (i % 6) * CW, GY + ((i / 6) | 0) * CH]; }
  function pic(id, x, y) {
    if (id === SPECIAL) { DS.rect(x, y, 24, 24, "#302800"); DS.sys("★", x + 12, y + 4, 14, "y", "center"); return; }
    if (id >= D.words.length) return;
    DS.g.drawImage(DS.img.panels, (id % 16) * 24, ((id / 16) | 0) * 24, 24, 24, x, y, 24, 24);
  }
  function box(x, y, w, h, c, t) { t = t || 1; DS.rect(x, y, w, t, c); DS.rect(x, y + h - t, w, t, c); DS.rect(x, y, t, h, c); DS.rect(x + w - t, y, t, h, c); }
  function hintButton(id, names, cur) {
    DS.frame(W - 104, 21, 102, 19, cur ? "y" : "w", cur ? "#302800" : "#000");
    DS.sys("ヒント：" + names[cur], W - 53, 25, 10, cur ? "y" : "w", "center");
    DS.hit(id, W - 104, 20, 102, 21);
  }
  // 読みを，幅に収まるように単語ごとに折り返して描く（濁点は上の段に出るので 16 ドット間隔）
  function wordLines(ws, hi, x, y, maxW, maxLines) {
    var cx = x, line = 0;
    for (var k = 0; k < ws.length; k++) {
      var w = DS.textW(ws[k][0]);
      if (cx + w > x + maxW && cx > x) { cx = x; line++; if (line >= maxLines) { DS.sys("…", x + maxW - 8, y + (line - 1) * 16, 8, "g"); return; } }
      var c = hi === -2 ? ws[k][3] : (k === hi ? (ws[k][2] === N_END ? "r" : "y") : "w");
      DS.text(ws[k][0], cx, y + line * 16, c);
      cx += w + 8;
    }
  }
  function powN(V) { return V.pow <= 8 ? V.pow : 0; }

  function header(V) {
    DS.rect(0, 0, W, 20, "#000");
    if (!inGame(V)) { DS.text("ワギャンランド", 6, 8, "n"); DS.sys("3", 120, 4, 12, "n"); return; }
    if (versus(V)) { DS.text("たいせん", 6, 8, "c"); DS.sys(["", "しりとり", "神経衰弱", "数字さがし"][kind(V)], 80, 5, 10, "w"); return; }
    DS.text("ステージ", 6, 8, "w"); DS.sys(String(stageNo(V)), 72, 4, 12, "y");
    DS.text("のこり", 100, 8, "w"); DS.sys(String(V.lives), 150, 4, 12, "y");
    var n = powN(V);
    DS.sys("Pow", 176, 5, 10, "w");
    for (var i = 0; i < 4; i++) { box(200 + i * 9, 5, 7, 10, "g"); if (i < n) DS.rect(201 + i * 9, 6, 5, 8, "r"); }
    if (kind(V) && kind(V) !== 3) { DS.text("じかん", 246, 8, "w"); DS.sys(String(V.time), W - 4, 4, 12, V.time <= 10 ? "r" : "y", "right"); }
  }

  function drawMain(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    DS.frame(4, 24, 312, 78, "n");
    var n = powN(V);
    DS.text("こえのつよさ", 14, 40, "n"); DS.sys("(Pow)", 112, 37, 9, "g");
    for (var i = 0; i < 4; i++) {
      DS.frame(150 + i * 34, 30, 30, 22, i < n ? "r" : "d", i < n ? "#501000" : "#000");
      if (i < n) DS.sys("♪", 165 + i * 34, 33, 14, "o", "center");
    }
    DS.sys(n === 0 ? "まだ取っていません（取ると声が強くなる．やられると 0 に戻る）" : "声の強さ " + n + " だんかい", 14, 58, 10, n ? "w" : "g");
    DS.text("のこり", 14, 84, "w"); DS.sys(inGame(V) ? String(V.lives) : "-", 66, 76, 18, "y");
    DS.text("ステージ", 110, 84, "w"); DS.sys(inGame(V) ? String(stageNo(V)) : "-", 180, 76, 18, "y");
    DS.frame(4, 106, 312, 52, "w");
    var d = save.deaths[stageNo(V)] || 0;
    DS.text("やられたかいすう", 14, 122, "w");
    DS.sys("このステージ " + d + " 回", 150, 116, 11, d ? "o" : "w"); DS.sys("ぜんぶで " + save.total + " 回", 150, 132, 11, "w");
    DS.frame(4, 162, 312, 50, "c");
    DS.sys("ボスの部屋に入ると，下画面が自動で切りかわります", 12, 168, 10, "c");
    DS.sys("しりとり：読みとつながる絵　神経衰弱：めくられたカード", 12, 182, 10, "w");
    DS.sys("数字さがし：数字の場所（たいせんモードでも使えます）", 12, 196, 10, "w");
  }

  function drawShiri(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    var on = kind(V) === 1, hint = save.hintS;
    hintButton("hintS", HINT_S, hint);
    if (!on) {
      DS.sys("しりとりのボス戦で使います", 8, 25, 10, "g");
      DS.sysWrap("ボス戦が始まると，盤面の絵 24 枚がここに並びます．「よみだけ」は カーソルを合わせた絵（またはタッチした絵）の読みを全部，「ぜんぶ」は つながるパネルと，それを出したあと相手が返せる枚数まで表示します．「ん」で終わる読みは負けになるので赤で示します．", 12, 60, 296, 11, "w", 16);
      DS.sysWrap("絵ずかん：下の きろく タブから，全部の絵の読みを見られます．", 12, 160, 296, 10, "c", 14);
      return;
    }
    var A = analyse(V), L = V.letter, canShow = L !== 0xFF && V.sub >= 4;
    DS.text("つぎは", 6, 28, "w");
    DS.frame(56, 20, 24, 22, "y", "#302800");
    if (canShow) { var ch = letterOf(L), nf = ch.normalize("NFD"); DS.text(ch, 64, nf.length > 1 ? 31 : 27, "y"); }
    var cnt = A.filter(function (e) { return e.k >= 0 && !e.lose; }).length;
    if (hint === 2 && canShow) DS.sys("つながる " + cnt + " まい", 86, 25, 10, cnt ? "y" : "r");
    for (var i = 0; i < 24; i++) {
      var e = A[i], p = cellXY(i), x = p[0], y = p[1];
      DS.rect(x, y, CW - 2, CH - 2, "#181818");
      if (e.used) { box(x, y, CW - 2, CH - 2, "d"); continue; }
      pic(e.pic, x + 3, y + 3);
      var good = hint === 2 && canShow && e.k >= 0;
      if (hint === 2 && canShow && !good) { DS.g.fillStyle = "rgba(0,0,0,0.62)"; DS.g.fillRect(x, y, CW - 2, CH - 2); }
      if (good) {
        var win = e.opp === 0 && !e.lose;
        box(x, y, CW - 2, CH - 2, e.lose ? "r" : win ? "n" : "y", 2);
        DS.sys("→", x + 29, y + 2, 8, "g");
        var nl = letterOf(e.next), d2 = nl.normalize("NFD").length > 1;
        DS.text(nl, x + 38, y + (d2 ? 10 : 4), e.lose ? "r" : "w");
        DS.sys(e.lose ? "まけ" : win ? "相手×" : "相手" + e.opp, x + 39, y + 19, 8, e.lose ? "r" : win ? "n" : "g", "center");
      } else box(x, y, CW - 2, CH - 2, "d");
      if (i === V.cursor && (DS.tick >> 2) & 1) box(x - 1, y - 1, CW, CH, "r", 1);
      if (i === sel) box(x - 1, y - 1, CW, CH, "c", 1);
      DS.hit("p:" + i, x, y, CW - 2, CH - 2);
    }
    DS.frame(2, 170, 316, 43, "w");
    if (hint === 0) { DS.sys("ヒントは かくしてあります（右上のボタンで切りかえ）", 160, 185, 10, "g", "center"); return; }
    var t = sel >= 0 ? sel : V.cursor, te = A[t];
    if (hint === 2 && canShow && sel < 0) {
      var list = [];
      A.forEach(function (e) { if (e.k >= 0) list.push([wordsOf(e.pic)[e.k][0], 0, 0, e.lose ? "r" : e.opp === 0 ? "n" : "y"]); });
      if (!list.length) { DS.sys("つながる絵がありません", 160, 185, 10, "r", "center"); return; }
      wordLines(list, -2, 8, 182, 304, 2);
      return;
    }
    if (!te || te.used) { DS.sys("カーソルを絵に合わせるか，絵をタッチすると読みが出ます", 160, 185, 10, "g", "center"); return; }
    pic(te.pic, 6, 180);
    wordLines(wordsOf(te.pic), hint === 2 && canShow ? te.k : -1, 36, 182, 276, 2);
  }

  function drawShinkei(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    var on = kind(V) === 2, hint = save.hintM;
    hintButton("hintM", HINT_M, hint);
    if (!on) {
      DS.sys("神経衰弱のボス戦で使います", 8, 25, 10, "g");
      DS.sysWrap("ボス戦が始まると，カード 24 枚がここに並びます．自分や相手が一度めくったカードの絵と場所を表示します（記録係）．「ペアも」にすると，場所が分かっている同じ絵どうしに同じ色の印が付きます．★はスペシャルカードです．", 12, 60, 296, 11, "w", 16);
      return;
    }
    var P = hint === 2 ? pairs(V) : [], mark = {}, COL = ["n", "c", "o", "p", "y", "b"];
    P.forEach(function (ix, n) { ix.forEach(function (i) { mark[i] = n; }); });
    var known = 0, left = 0, up = [V.pick1, V.pick2];
    for (var i = 0; i < 24; i++) {
      var p = cellXY(i), x = p[0], y = p[1], tk = taken(V, i), isUp = up.indexOf(i) >= 0 && V.sub !== 5;
      if (!tk) { left++; if (mem[i] >= 0) known++; }
      DS.rect(x, y, CW - 2, CH - 2, tk ? "#000" : "#181828");
      if (tk) { box(x, y, CW - 2, CH - 2, "d"); DS.sys("とった", x + 25, y + 10, 8, "d", "center"); continue; }
      if (hint >= 1 && mem[i] >= 0) {
        pic(mem[i], x + 13, y + 3);
        if (i in mark) { box(x, y, CW - 2, CH - 2, COL[mark[i] % 6], 2); DS.sys(String(mark[i] + 1), x + 4, y + 3, 9, COL[mark[i] % 6]); }
        else box(x, y, CW - 2, CH - 2, "g");
      } else {
        for (var yy = 4; yy < CH - 6; yy += 4) for (var xx = 4 + (yy & 4); xx < CW - 6; xx += 8) DS.rect(x + xx, y + yy, 2, 2, "#404868");
        box(x, y, CW - 2, CH - 2, "d");
      }
      if (isUp) box(x - 1, y - 1, CW, CH, "y", 2);
      else if (i === V.cursor && (DS.tick >> 2) & 1) box(x - 1, y - 1, CW, CH, "r", 1);
    }
    DS.frame(2, 170, 316, 43, "w");
    if (hint === 0) { DS.sys("きろくは かくしてあります（右上のボタンで切りかえ）", 160, 185, 10, "g", "center"); return; }
    DS.sys("のこり " + left + " まい　めくられたカード " + known + " まい", 10, 176, 10, "w");
    if (hint === 2) DS.sys(P.length ? "そろえられるペア " + P.length + " くみ（同じ色・同じ番号）" : "場所が分かっているペアは まだありません", 10, 192, 10, P.length ? "y" : "g");
    else { var c = mem[V.cursor]; if (c >= 0 && !taken(V, V.cursor) && wordsOf(c)[0]) { DS.sys("カーソルのカード：", 10, 192, 10, "g"); DS.text(wordsOf(c)[0][0], 100, 196, "w"); } }
  }

  // ---- 数字さがし：盤面 8×5（$0540〜．値＋1 が数字）と，今さがす数字（$BB＋1） ----
  function drawNum(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    var on = kind(V) === 3, hint = save.hintN || 0, vs = versus(V);
    hintButton("hintN", HINT_N, hint);
    if (!on) {
      DS.sys("数字さがしのボス戦で使います", 8, 25, 10, "g");
      DS.sysWrap("1 から順に数字をさがして，相手より先に見つける勝負です．下画面には盤面の数字がそのまま並び，「いまだけ」は 今さがす数字の場所，「さきも」は その次・次の次の数字の場所まで光らせます（先回りできます）．", 12, 60, 296, 11, "w", 16);
      return;
    }
    var n = (V.num | 0) + 1, ready = V.sub >= 4 && n <= 40;
    DS.text("さがすのは", 6, 28, "w");
    DS.frame(90, 20, 34, 22, "y", "#302800"); if (ready) DS.sys(String(n), 107, 23, 14, "y", "center");
    if (hint === 2 && !vs) { DS.rect(132, 27, 8, 8, "c"); DS.sys("つぎ", 143, 26, 9, "c"); DS.rect(168, 27, 8, 8, "b"); DS.sys("そのつぎ", 179, 26, 9, "b"); }
    var cw = 39, chh = 30, x0 = 4, y0 = 44, where = {};
    for (var i = 0; i < 40; i++) where[V["g" + i] + 1] = i;
    for (var k = 0; k < 40; k++) {
      var v = (V["g" + k] | 0) + 1, x = x0 + (k % 8) * cw, y = y0 + ((k / 8) | 0) * chh, d = v - n;
      var lvl = !ready || hint === 0 ? -1 : d === 0 ? 0 : (hint === 2 && !vs && (d === 1 || d === 2)) ? d : -1;
      var done = ready && !vs && v < n;
      DS.rect(x, y, cw - 2, chh - 2, lvl === 0 ? "#584800" : lvl === 1 ? "#003838" : lvl === 2 ? "#101838" : "#101010");
      box(x, y, cw - 2, chh - 2, lvl === 0 ? "y" : lvl === 1 ? "c" : lvl === 2 ? "b" : "d", lvl >= 0 ? 2 : 1);
      if (lvl === 0 && (DS.tick >> 2) & 1) box(x - 1, y - 1, cw, chh, "w", 1);
      DS.sys(String(v), x + (cw - 2) / 2, y + 6, lvl === 0 ? 16 : 13, lvl === 0 ? "y" : lvl === 1 ? "c" : lvl === 2 ? "b" : done ? "d" : "w", "center");
      if (!vs && k === V.cursor && (DS.tick >> 2) & 1) box(x + 2, y + 2, cw - 6, chh - 6, "r", 1);
    }
    DS.frame(2, 194, 316, 19, "w");
    if (hint === 0) DS.sys("ヒントは かくしてあります（盤面の数字だけ表示）", 160, 198, 10, "g", "center");
    else if (ready && n in where) {
      var p = where[n];
      DS.sys(n + " は 上から " + (((p / 8) | 0) + 1) + " だんめ・左から " + ((p % 8) + 1) + " ばんめ", 160, 198, 10, "y", "center");
    }
  }

  var page = +(DS.q.get("page") || 0), PER = 5;
  function drawRecord(V) {
    DS.rect(0, 20, W, VIEW_H - 20, "#000");
    if (page === 0) {
      DS.frame(4, 22, 312, 116, "w");
      DS.sys("ステージごとの やられた回数", 12, 27, 10, "y");
      for (var s = 1; s <= 24; s++) {
        var x = 12 + ((s - 1) % 6) * 51, y = 44 + (((s - 1) / 6) | 0) * 22, d = save.deaths[s] || 0, cur = stageNo(V) === s && inGame(V);
        DS.sys(String(s), x + 14, y, 10, cur ? "y" : save.seen[s] ? "w" : "d", "right");
        DS.sys(save.seen[s] || d ? d + "回" : "--", x + 20, y, 10, d ? "o" : save.seen[s] ? "w" : "d");
      }
      DS.frame(4, 140, 312, 44, "w");
      DS.sys("やられた回数（合計） " + save.total, 12, 146, 10, "w");
      DS.sys("しりとり " + save.shiri + "　神経衰弱 " + save.shinkei + "　数字さがし " + save.num + "（回）", 12, 162, 10, "w");
      DS.button("zukan", 4, 188, 150, 22, "", false, "c"); DS.sys("絵ずかん（読み一覧）", 79, 193, 10, "c", "center");
      DS.button("reset", 190, 188, 126, 22, "", resetArm > 0, "g"); DS.sys(resetArm > 0 ? "もう一度押すと消えます" : "記録を消す", 253, 193, 10, resetArm > 0 ? "y" : "g", "center");
    } else {
      var n = D.words.length, pages = Math.ceil(n / PER), pg = page - 1;
      for (var k = 0; k < PER; k++) {
        var id = pg * PER + k; if (id >= n) break;
        var yy = 22 + k * 34;
        DS.rect(4, yy, 312, 32, "#101010"); pic(id, 8, yy + 4);
        if (wordsOf(id).length) wordLines(wordsOf(id), -1, 40, yy + 9, 272, 2); else DS.sys("（なし）", 40, yy + 10, 10, "d");
      }
      DS.button("zprev", 4, 192, 70, 20, "", false, "w"); DS.sys("◀ まえ", 39, 196, 10, "w", "center");
      DS.sys((pg + 1) + " / " + pages, 160, 196, 10, "y", "center");
      DS.button("znext", 184, 192, 70, 20, "", false, "w"); DS.sys("つぎ ▶", 219, 196, 10, "w", "center");
      DS.button("zback", 258, 192, 58, 20, "", false, "c"); DS.sys("もどる", 287, 196, 10, "c", "center");
    }
    if (resetArm > 0) resetArm--;
  }

  DS.start({
    assets: { font: "assets/font.png", panels: "assets/panels.png" },
    font: { rows: ["あいうえおかきくけこさしすせそた", "ちつてとなにぬねのはひふへほまみ", "むめもやゆよらりるれろわをんっゃ", "ゅょ012P.\u0000「」。\u0000…?!ー",
                   "アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフヘホマミ", "ムメモヤユヨラリルレロワヲンッャ", "ュョァィゥェォT4AC"],
            daku: "above", dakuIdx: 0x37, handakuIdx: 0x3B, alias: { "？": "?", "！": "!" } },
    init: function (V) {
      var d = { scene: 1, sub: 0, lives: 2, pow: 0, cleared: 0, area: 0, gtype: 0, level: 0, letter: 0xFF, cursor: 0, turn: 0, input: 0, time: 0, pick1: 0xFF, pick2: 0xFF, num: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      for (var gi = 0; gi < 40; gi++) if (!(("g" + gi) in V)) V["g" + gi] = gi;
      for (var j = 0; j < 24; j++) { if (!(("b" + j) in V)) V["b" + j] = EMPTY; if (!(("m" + j) in V)) V["m" + j] = 0xFF; }
    },
    update: update,
    draw: function (g, V) {
      [drawMain, drawShiri, drawShinkei, drawNum, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      var pages = Math.ceil(D.words.length / PER);
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); page = 0; }
      else if (id === "hintS") { save.hintS = (save.hintS + 1) % 3; persist(); }
      else if (id === "hintM") { save.hintM = (save.hintM + 1) % 3; persist(); }
      else if (id === "hintN") { save.hintN = ((save.hintN || 0) + 1) % 3; persist(); }
      else if (id.indexOf("p:") === 0) { var i = +id.slice(2); sel = sel === i ? -1 : i; }
      else if (id === "zukan") page = 1;
      else if (id === "zback") page = 0;
      else if (id === "znext") page = page % pages + 1;
      else if (id === "zprev") page = (page + pages - 2) % pages + 1;
      else if (id === "reset") {
        if (resetArm > 0) { save.deaths = {}; save.total = 0; save.shiri = 0; save.shinkei = 0; save.num = 0; save.seen = {}; persist(); resetArm = 0; }
        else resetArm = 45;
      }
    }
  });
  DS.dbg = function () { return { tab: tab, mem: mem.slice(), hintS: save.hintS, hintM: save.hintM }; };
})();
