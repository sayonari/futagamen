/* バイナリィランド 2画面目
 *  ずめん … くもの巣につかまったときの知らせ，迷路の写し（ブロック・くもの巣・ゴール），グリン（右・緑）とマロン（左・ピンク）の位置，まん中の線で折り返した相手の位置（うすい色），
 *            左右対称からのずれ，十字キーを押したとき 2 羽それぞれが進めるか
 *  きろく … 面ごとのクリア（残りタイムの最高）・ミスの回数
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var TABS = ["ずめん", "きろく"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("binaryland_ds", null) || { r: {}, top: 0, miss: 0 };
  var prev = null, lastTime = 0, resetArm = 0;
  var MW = 17, MH = 12;                 // 迷路の写し：$0400 から 17 列×12 行（外わくを含む．中は 15×10）

  function persist() { DS.save("binaryland_ds", save); }
  function timeOf(V) { return V.t2 * 100 + V.t1 * 10 + V.t0; }
  function hasMap(V) { return V.map && V.map.length >= MW * MH; }
  function inGame(V) { return V.lives >= 1 && V.lives <= 9 && V.round >= 1 && V.round <= 99 && (!hasMap(V) || V.map[0] === 4); }
  function cellAt(V, r, c) { return (r < 0 || r >= MH || c < 0 || c >= MW) ? 4 : V.map[r * MW + c]; }
  // 画面上の位置 → マス（外わくこみの番号．中のマスは 列 1〜15，行 1〜10）
  function colOf(x) { return Math.floor((x - 8) / 16) + 1; }
  function rowOf(y) { return Math.floor((y - 16) / 16) + 1; }
  function open(v) { return v === 0 || v === 2 || v === 3 || v === 8; }       // 進めるマス：通路・くもの巣・ゴール
  function rec(n) { return save.r[n] || (save.r[n] = { c: 0, t: -1, m: 0 }); }
  // 十字キーを押したとき，グリンはそのまま，マロンは左右が逆に動く
  var DIRS = [["↑", -1, 0], ["↓", 1, 0], ["←", 0, -1], ["→", 0, 1]];
  function canMove(V, who, d) {
    if (who ? V.ms : V.gs) return false;                       // くもの巣につかまっている間は動けない
    var r = rowOf(who ? V.my : V.gy), c = colOf(who ? V.mx : V.gx), dc = who ? -DIRS[d][2] : DIRS[d][2];
    return open(cellAt(V, r + DIRS[d][1], c + dc));
  }

  function update(V, first) {
    var ok = inGame(V), t = timeOf(V);
    if (ok && prev && prev.ok && !first) {
      if (V.round === prev.round + 1) { var R = rec(prev.round); R.c++; if (lastTime > R.t) R.t = lastTime; persist(); }
      if (V.lives === prev.lives - 1 && V.round === prev.round) { rec(V.round).m++; save.miss++; persist(); }
    }
    if (ok) {
      if (V.round > save.top) { save.top = V.round; persist(); }
      if (t > 0 && (!prev || t <= prev.t || t >= 800)) lastTime = t;
    }
    prev = { ok: ok, round: V.round, lives: V.lives, t: t };
  }

  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function header(V) {
    DS.rect(0, 0, 320, 240, "k");
    if (!inGame(V)) {
      DS.sys("BINARY LAND", 8, 3, 13, "p");
      DS.sys("ゲームが始まると，ここに面の情報が出ます", 8, 18, 9, "g");
    } else {
      var t = timeOf(V);
      DS.sys("ROUND", 4, 5, 9, "c"); DS.sys(DS.pad(V.round, 2, "0"), 38, 1, 15, "w");
      DS.sys("TIME", 70, 5, 9, "p"); DS.sys("" + t, 96, 1, 15, t < 200 ? "r" : "w");
      DS.sys("のこり", 136, 5, 9, "o"); DS.sys("" + V.lives, 166, 1, 15, "w");
      var R = save.r[V.round];
      DS.sys(R && R.c ? "この面：クリア " + R.c + " 回（最高 " + R.t + "）" : "この面：まだクリアなし", 316, 4, 9, R && R.c ? "n" : "g", "right");
      // ずれ
      var dx = (colOf(V.gx) - 8) - (8 - colOf(V.mx)), dy = rowOf(V.gy) - rowOf(V.my);
      if (V.gs || V.ms) DS.sys((V.gs ? "グリン" : "マロン") + "が くもの巣につかまった！ もう 1 羽で助ける（A）", 4, 17, 9, (DS.tick >> 2) & 1 ? "r" : "y");
      else DS.sys(dx === 0 && dy === 0 ? "2 羽は左右対称の位置" : "対称からのずれ：横 " + Math.abs(dx) + " マス，縦 " + Math.abs(dy) + " マス", 4, 17, 9, dx === 0 && dy === 0 ? "n" : "y");
    }
    DS.rect(0, 29, 320, 1, "d");
  }

  // ---- ずめん ----
  function penguin(x, y, c, ghost) {
    var g = DS.g;
    g.globalAlpha = ghost ? 0.35 : 1;
    DS.rect(x - 4, y - 5, 8, 10, c); DS.rect(x - 2, y - 2, 4, 6, "w"); DS.rect(x - 2, y - 4, 1, 1, "k"); DS.rect(x + 1, y - 4, 1, 1, "k");
    g.globalAlpha = 1;
  }
  function drawMap(V) {
    if (!inGame(V)) { DS.sysWrap("グリン（緑）とマロン（ピンク）は，左右が逆に動きます．2 羽を同時にゴールのハートへ．下画面には迷路の写しと，まん中で折り返した相手の位置が出ます．", 10, 46, 300, 11, "w", 16); return; }
    if (!hasMap(V)) { DS.sysWrap("この機械では迷路の並びを受け取れませんでした（まとめ読みに未対応）．", 10, 60, 300, 11, "w", 15); return; }
    var g = DS.g, S = 13, X0 = 6, Y0 = 36, r, c, blink = (DS.tick >> 2) & 1;
    for (r = 0; r < MH; r++) for (c = 0; c < MW; c++) {
      var v = V.map[r * MW + c], x = X0 + c * S, y = Y0 + r * S;
      if (v === 4 || v === 5) DS.rect(x, y, S, S, v === 5 ? "#787878" : "#a04820");
      else if (v === 1) { DS.rect(x, y, S, S, "#184800"); DS.rect(x + 1, y + 1, S - 2, S - 2, "#58b818"); }
      else if (v === 2) { g.strokeStyle = "#d0d0d0"; g.lineWidth = 1; g.beginPath(); g.arc(x + S / 2, y + S / 2, 5, 0, 7); g.stroke(); g.beginPath(); g.arc(x + S / 2, y + S / 2, 2, 0, 7); g.stroke(); }
      else if (v === 3) { DS.rect(x + 1, y + 1, S - 2, S - 2, "#600000"); DS.sys("♥", x + S / 2, y, 11, blink ? "r" : "p", "center"); }
    }
    // まん中の線（ここで左右を折り返す）
    g.strokeStyle = "rgba(255,255,255,.5)"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X0 + 8.5 * S, Y0 + S); g.lineTo(X0 + 8.5 * S, Y0 + 11 * S); g.stroke(); g.setLineDash([]);
    function px(x) { return X0 + ((x - 8) / 16 + 1) * S; }
    function py(y) { return Y0 + ((y - 16) / 16 + 1.5) * S; }
    // 折り返した相手（うすい色）：重なれば左右対称
    penguin(px(256 - V.mx), py(V.my), "p", true); penguin(px(256 - V.gx), py(V.gy), "n", true);
    // くも
    if (V.objs && V.objs.length >= 48) for (var i = 0; i < 6; i++) {
      if (!V.objs[i * 8]) continue;
      var ex = px(V.objs[i * 8 + 2]), ey = py(V.objs[i * 8 + 3]);
      DS.rect(ex - 3, ey - 3, 6, 6, "c"); DS.rect(ex - 5, ey - 1, 10, 1, "c"); DS.rect(ex - 1, ey - 1, 2, 2, "k");
    }
    penguin(px(V.gx), py(V.gy), "n"); penguin(px(V.mx), py(V.my), "p");
    // 右がわ：十字キーごとの動き
    var lx = 234, ly = 36;
    DS.sys("十字キーを押すと", lx, ly, 10, "c");
    DS.rect(lx + 28, ly + 16, 8, 8, "n"); DS.sys("グリン", lx + 22, ly + 26, 8, "n"); DS.rect(lx + 62, ly + 16, 8, 8, "p"); DS.sys("マロン", lx + 56, ly + 26, 8, "p");
    for (var d = 0; d < 4; d++) {
      var y2 = ly + 40 + d * 19, a = canMove(V, 0, d), b = canMove(V, 1, d), marr = d === 2 ? "→" : d === 3 ? "←" : DIRS[d][0];
      DS.sys(DIRS[d][0], lx + 4, y2, 13, "w");
      DS.sys(a ? DIRS[d][0] : "×", lx + 32, y2, 13, a ? "n" : "r", "center");
      DS.sys(b ? marr : "×", lx + 66, y2, 13, b ? "p" : "r", "center");
    }
    DS.sysWrap("× は かべで進めない向き．片方だけ進めると，ずれを直せます", lx, ly + 120, 84, 8, "g", 10);
    DS.sys("うすい色＝まん中で折り返した相手．重なれば左右対称", 6, 198, 9, "g");
  }

  // ---- きろく ----
  function drawRecord(V) {
    var GX = 10, GY = 34, CW = 30, CH = 15, clears = 0;
    for (var n = 1; n <= 99; n++) {
      var x = GX + ((n - 1) % 10) * CW, y = GY + Math.floor((n - 1) / 10) * CH, R = save.r[n];
      DS.rect(x, y, CW - 1, CH - 1, R && R.c ? "#0c5010" : (R && R.m ? "#401010" : "#141414"));
      DS.sys("" + n, x + 2, y + 2, 8, R && R.c ? "g" : "d");
      if (R && R.c) { clears++; DS.sys("" + R.t, x + CW - 3, y + 2, 9, "w", "right"); }
      else if (R && R.m) DS.sys("×" + R.m, x + CW - 3, y + 2, 9, "r", "right");
      if (inGame(V) && n === V.round) { DS.g.strokeStyle = DS.COLORS.y; DS.g.strokeRect(x + 0.5, y + 0.5, CW - 2, CH - 2); }
    }
    var y2 = GY + 10 * CH + 3;
    DS.sys("緑＝クリア（数字は残りタイムの最高）　赤＝ミスだけ", 8, y2, 9, "g");
    DS.sys("クリア " + clears + " 面　いちばん先 ROUND " + save.top + "　ミス " + save.miss + " 回", 8, y2 + 13, 10, "w");
    sysButton("reset", 240, y2 + 9, 76, 18, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
  }

  var DEF = { round: 0, lives: 0, t2: 0, t1: 0, t0: 0, gx: 174, gy: 160, mx: 82, my: 160, gs: 0, ms: 0 };
  DS.dbg = function () { var V = DS.V; return { g: [rowOf(V.gy), colOf(V.gx)], m: [rowOf(V.my), colOf(V.mx)], mv: [0, 1, 2, 3].map(function (d) { return [canMove(V, 0, d), canMove(V, 1, d)]; }), save: save, time: timeOf(V), lastTime: lastTime }; };
  DS.start({
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      if (DS.q.get("fresh")) save = { r: {}, top: 0, miss: 0 };
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      header(V);
      [drawMap, drawRecord][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "reset") {
        if (resetArm > 0) { save = { r: {}, top: 0, miss: 0 }; resetArm = 0; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
