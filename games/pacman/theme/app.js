/* パックマン 2画面目
 *  いま   … 面・残機・得点，残りのえさ（192 個中），パワーの残り時間，モンスター 4 匹の状態（ふつう／いじけ）とパックマンからの距離・方角，
 *            今回のパワーで食べた数と「次に食べると何点」
 *  きろく … 面ごとのクリア回数・ミスの回数，最高得点，食べたモンスターの数
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var TABS = ["いま", "きろく"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("pacman_ds", null) || { r: {}, top: 0, hi: 0, miss: 0, eaten: 0, best4: 0 };
  var GH = [["アカベエ", "r"], ["ピンキー", "p"], ["アオスケ", "c"], ["グズタ", "o"]];
  var prev = null, resetArm = 0, chain = 0, powMax = 7;

  function persist() { DS.save("pacman_ds", save); }
  function scoreOf(V) { var s = 0; for (var i = 5; i >= 0; i--) s = s * 10 + (V["s" + i] % 10); return s * 10; }
  function inGame(V) { return V.lives >= 1 && V.lives <= 9 && V.px !== 0 && V.dots <= 192; }
  function power(V) { return V.pow !== 0xFF && V.pow <= 30 ? V.pow : -1; }          // $89：パワー中は残り時間（約 1 秒きざみ），ふだんは $FF
  function scared(V, i) { return power(V) >= 0 && ((V.fr >> i) & 1) === 1; }        // $87 の下位 4 ビット：いじけているモンスター
  function rec(n) { return save.r[n] || (save.r[n] = { c: 0, m: 0 }); }

  function update(V, first) {
    var ok = inGame(V), sc = scoreOf(V), pw = power(V);
    if (ok) {
      if (prev && !first) {
        if (V.level === prev.level + 1) { rec(prev.level).c++; persist(); }
        if (V.lives === prev.lives - 1 && V.level === prev.level) { rec(V.level).m++; save.miss++; persist(); }
        // モンスターを食べた：パワー中に 200 点きざみで得点がふえた（200・400・800・1600）
        var d = sc - prev.sc;
        if ((pw >= 0 || prev.pw >= 0) && (d === 200 || d === 400 || d === 800 || d === 1600 || d === 210 || d === 410 || d === 810 || d === 1610)) {
          chain++; save.eaten++; if (chain > save.best4) save.best4 = chain; persist();
        }
        if (pw < 0 && prev.pw < 0) chain = 0;
        if (pw > prev.pw && prev.pw < 0) { chain = 0; powMax = Math.max(1, pw); }       // 新しいパワーえさ
      }
      if (V.level + 1 > save.top) { save.top = V.level + 1; persist(); }
      if (sc > save.hi) { save.hi = sc; persist(); }
      prev = { level: V.level, lives: V.lives, sc: sc, pw: pw };
    }
  }

  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function ghost(x, y, c, s, blue) {
    var g = DS.g; g.fillStyle = blue ? "#2038ec" : DS.COLORS[c];
    g.fillRect(x + s, y, 5 * s, s); g.fillRect(x, y + s, 7 * s, 5 * s); g.fillRect(x, y + 6 * s, s, s); g.fillRect(x + 2 * s, y + 6 * s, s, s); g.fillRect(x + 4 * s, y + 6 * s, s, s); g.fillRect(x + 6 * s, y + 6 * s, s, s);
    g.fillStyle = "#fff"; g.fillRect(x + s, y + 2 * s, 2 * s, 2 * s); g.fillRect(x + 4 * s, y + 2 * s, 2 * s, 2 * s);
  }
  function header(V) {
    DS.rect(0, 0, 320, 240, "k");
    if (!inGame(V)) {
      DS.sys("PAC-MAN", 8, 3, 13, "y");
      DS.sys("ゲームが始まると，ここに面の情報が出ます", 8, 18, 9, "g");
    } else {
      DS.sys("面", 4, 4, 10, "c"); DS.sys("" + (V.level + 1), 18, 1, 15, "w");
      DS.sys("のこり", 44, 5, 9, "c"); DS.sys("" + V.lives, 74, 1, 15, "w");
      DS.sys("SCORE", 96, 5, 9, "r"); DS.sys("" + scoreOf(V), 196, 1, 15, "w", "right");
      DS.sys("えさ あと " + V.dots, 316, 3, 11, V.dots <= 20 ? "y" : "w", "right");
      DS.rect(4, 20, 312, 6, "#202020"); DS.rect(4, 20, Math.round(312 * (192 - V.dots) / 192), 6, "y");
    }
    DS.rect(0, 29, 320, 1, "d");
  }

  // ---- いま ----
  function drawNow(V) {
    if (!inGame(V)) { DS.sysWrap("モンスター 4 匹の状態と，パックマンからの距離・方角，パワーえさの残り時間が出ます．", 10, 46, 300, 11, "w", 16); return; }
    var pw = power(V), y = 34, i;
    // パワー
    DS.frame(4, y, 312, 34, pw >= 0 ? "c" : "d");
    DS.sys("パワー", 12, y + 4, 10, pw >= 0 ? "c" : "g");
    if (pw >= 0) {
      DS.sys("あと " + pw, 12, y + 17, 12, pw <= 2 && (DS.tick >> 1) & 1 ? "r" : "w");
      for (i = 0; i < powMax; i++) DS.rect(70 + i * 17, y + 6, 15, 10, i < pw ? "c" : "#282828");
      DS.sys("今回 " + chain + " 匹　次に食べると " + (chain < 4 ? 200 << chain : 0) + " 点", 70, y + 20, 10, "y");
    } else DS.sys("パワーえさを食べると，ここに残り時間が出ます", 70, y + 11, 10, "g");
    // モンスター
    y = 74;
    for (i = 0; i < 4; i++) {
      var x = 4 + i * 79, sc = scared(V, i), gx = V["g" + i + "x"], gy = V["g" + i + "y"], dx = gx - V.px, dy = gy - V.py, dist = Math.round((Math.abs(dx) + Math.abs(dy)) / 8);
      var danger = !sc && dist <= 6;
      DS.frame(x, y, 76, 72, danger ? "r" : (sc ? "c" : "d"), danger && (DS.tick >> 2) & 1 ? "#300000" : "#000");
      ghost(x + 8, y + 8, GH[i][1], 3, sc);
      DS.sys(GH[i][0], x + 34, y + 6, 9, GH[i][1]);
      DS.sys(sc ? "いじけ" : "ふつう", x + 34, y + 19, 10, sc ? "c" : "w");
      DS.sys("距離 " + dist, x + 8, y + 36, 11, danger ? "r" : "w");
      var arrow = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "→" : "←") : (dy > 0 ? "↓" : "↑");
      DS.sys((dist ? arrow : "●") + (sc ? " 追える" : (danger ? " 近い！" : "")), x + 8, y + 52, 11, sc ? "c" : (danger ? "r" : "g"));
    }
    // 位置の図（迷路は描かない．方角の目安）
    var X0 = 8, Y0 = 152, W = 150, H = 54;
    DS.rect(X0, Y0, W, H, "#080830");
    function px(v) { return X0 + 3 + (v - 16) / 176 * (W - 6); }
    function py(v) { return Y0 + 3 + (v - 16) / 208 * (H - 6); }
    for (i = 0; i < 4; i++) DS.rect(px(V["g" + i + "x"]) - 2, py(V["g" + i + "y"]) - 2, 5, 5, scared(V, i) ? "#2038ec" : GH[i][1]);
    DS.rect(px(V.px) - 3, py(V.py) - 3, 6, 6, (DS.tick >> 2) & 1 ? "y" : "w");
    DS.sys("位置の図（迷路なし）", X0 + W + 8, Y0 + 2, 9, "g");
    DS.sys("距離＝パックマンからのマス数（8 ドット）", X0 + W + 8, Y0 + 16, 8, "g");
    DS.sys("赤わく＝6 マス以内", X0 + W + 8, Y0 + 28, 8, "r");
    DS.sys("これまでに食べた数 " + save.eaten + "　1 回で最高 " + save.best4 + " 匹", X0 + W + 8, Y0 + 42, 8, "w");
  }

  // ---- きろく ----
  function drawRecord(V) {
    var GX = 8, GY = 46, CW = 38, CH = 20, clears = 0;
    DS.sys("面ごとの記録：緑＝クリア（回数）　赤＝ミスの回数", 6, 33, 9, "g");
    for (var n = 0; n < 48; n++) {
      var x = GX + (n % 8) * CW, y = GY + Math.floor(n / 8) * CH, R = save.r[n];
      DS.rect(x, y, CW - 1, CH - 1, R && R.c ? "#0c5010" : (R && R.m ? "#401010" : "#141414"));
      DS.sys("" + (n + 1), x + 2, y + 1, 8, R && R.c ? "g" : "d");
      if (R && R.c) { clears++; DS.sys("○" + R.c, x + CW - 3, y + 8, 9, "w", "right"); }
      if (R && R.m) DS.sys("×" + R.m, x + CW - 3, y, 8, "r", "right");
      if (inGame(V) && n === V.level) { DS.g.strokeStyle = DS.COLORS.y; DS.g.strokeRect(x + 0.5, y + 0.5, CW - 2, CH - 2); }
    }
    var y2 = GY + 6 * CH + 4;
    DS.sys("クリア " + clears + " 面　いちばん先 " + save.top + " 面　最高得点 " + save.hi + "　ミス " + save.miss, 8, y2, 10, "w");
    DS.sys("食べたモンスター " + save.eaten + " 匹（1 回で最高 " + save.best4 + " 匹）", 8, y2 + 15, 10, "c");
    sysButton("reset", 240, y2 + 12, 76, 18, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
  }

  var DEF = { lives: 0, level: 0, dots: 0, pow: 255, fr: 0, px: 0, py: 0 };
  DS.dbg = function () { var V = DS.V; return { ok: inGame(V), score: scoreOf(V), power: power(V), scared: [0, 1, 2, 3].map(function (i) { return scared(V, i); }), chain: chain, save: save }; };
  DS.start({
    init: function (V) {
      var i;
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (i = 0; i < 6; i++) if (!(("s" + i) in V)) V["s" + i] = 0;
      for (i = 0; i < 4; i++) ["x", "y", "p"].forEach(function (s) { if (!(("g" + i + s) in V)) V["g" + i + s] = 0; });
      if (DS.q.get("fresh")) save = { r: {}, top: 0, hi: 0, miss: 0, eaten: 0, best4: 0 };
      if (DS.q.get("chain")) chain = +DS.q.get("chain");
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      header(V);
      [drawNow, drawRecord][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "reset") {
        if (resetArm > 0) { save = { r: {}, top: 0, hi: 0, miss: 0, eaten: 0, best4: 0 }; resetArm = 0; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
