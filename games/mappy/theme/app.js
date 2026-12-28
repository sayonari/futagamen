/* マッピー 2画面目
 *  いま   … 面・残機・得点，残りの盗品の数，屋敷ぜんたいのレーダー（マッピー・ニャームコ・ミューキーズの位置．上の画面は屋敷の一部しか映らない）
 *  きろく … 面ごとのクリア回数・その面での最高得点・ミスの回数
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var TABS = ["いま", "きろく"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("mappy_ds", null) || { r: {}, top: 0, hi: 0, miss: 0 };
  var prev = null, resetArm = 0, roundStart = 0;

  function persist() { DS.save("mappy_ds", save); }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function scoreOf(V) { return bcd(V.sc2) * 10000 + bcd(V.sc1) * 100 + bcd(V.sc0); }
  function objs(V) {
    var a = [];
    for (var i = 0; i < 6; i++) { var x = V["o" + i + "x"], y = V["o" + i + "y"], k = V["o" + i + "k"]; if (x || y) a.push({ i: i, x: x, y: y, k: i === 0 ? 0 : k }); }
    return a;
  }
  function inGame(V) { return V.round >= 1 && V.round <= 99 && V.lives <= 9 && V.items <= 10 && (V.o0x || V.o0y); }
  function rec(n) { return save.r[n] || (save.r[n] = { c: 0, s: 0, m: 0 }); }
  function floorOf(y) { return Math.max(0, Math.min(4, Math.round((0x1a - y) / 4))); }       // 0＝1階（地面）…4＝5階

  function update(V, first) {
    var ok = inGame(V), sc = scoreOf(V);
    if (ok) {
      // prev は「最後にゲーム中だったとき」の値（ミスの瞬間はマッピーが一時いなくなるので，その間は比べない）
      if (!prev || first) roundStart = sc;
      else {
        if (V.round === prev.round + 1) { var R = rec(prev.round); R.c++; var got = prev.sc - roundStart; if (got > R.s) R.s = got; roundStart = sc; persist(); }
        // 残機（画面の MP）は「新しいマッピーが出るとき」に 1 へる：ゲーム開始の 1 回目（得点 0・面 1・2→1）はミスではない
        if (V.lives === prev.lives - 1 && V.round === prev.round && !(prev.lives === 2 && sc === 0 && V.round === 1)) { rec(V.round).m++; save.miss++; persist(); }
        if (sc < prev.sc) roundStart = sc;                       // ゲームをやり直した
      }
      if (V.round > save.top) { save.top = V.round; persist(); }
      if (sc > save.hi) { save.hi = sc; persist(); }
      prev = { round: V.round, lives: V.lives, sc: sc };
    }
  }

  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function header(V) {
    DS.rect(0, 0, 320, 240, "k");
    if (!inGame(V)) {
      DS.sys("MAPPY", 8, 3, 13, "c");
      DS.sys("ゲームが始まると，ここに面の情報が出ます", 8, 18, 9, "g");
    } else {
      DS.sys("ROUND", 4, 5, 9, "c"); DS.sys("" + V.round, 38, 1, 15, "w");
      DS.sys("のこり", 64, 5, 9, "c"); DS.sys("" + V.lives, 94, 1, 15, "w");
      DS.sys("SCORE", 118, 5, 9, "r"); DS.sys("" + scoreOf(V), 218, 1, 15, "w", "right");
      DS.sys("盗品 あと " + V.items, 316, 3, 11, V.items <= 2 ? "y" : "w", "right");
      for (var i = 0; i < 10; i++) DS.rect(4 + i * 12, 19, 10, 7, i < V.items ? "y" : "#282828");
      DS.sys(V.items === 0 ? "ぜんぶ取り返した！" : "取り返した " + (10 - V.items) + " / 10", 130, 17, 9, "g");
    }
    DS.rect(0, 29, 320, 1, "d");
  }

  // ---- いま：屋敷のレーダー ----
  function drawNow(V) {
    if (!inGame(V)) { DS.sysWrap("屋敷は上の画面より横に広く，敵が画面の外にいることがあります．下画面には屋敷ぜんたいと，マッピー・ニャームコ・ミューキーズの位置が出ます．", 10, 46, 300, 11, "w", 16); return; }
    var g = DS.g, X0 = 14, Y0 = 44, SX = 5, SY = 6.5, W = 58, f, blink = (DS.tick >> 2) & 1;
    function px(x) { return X0 + x * SX; }
    function py(y) { return Y0 + (y - 8) * SY; }
    DS.rect(X0 - 4, Y0 - 8, W * SX + 8, 19 * SY + 16, "#101018");
    g.fillStyle = "#903020"; g.beginPath(); g.moveTo(X0 - 4, Y0 + 2); g.lineTo(X0 + 12, Y0 - 8); g.lineTo(X0 + W * SX - 8, Y0 - 8); g.lineTo(X0 + W * SX + 4, Y0 + 2); g.fill();
    for (f = 0; f < 5; f++) {
      var yy = py(0x1a - f * 4) + 7;
      DS.rect(X0, yy, W * SX, 2, "#a05828");
      DS.sys((f + 1) + "階", X0 - 2, yy - 12, 8, "g", "right");
    }
    var os = objs(V), me = null, cnt = [0, 0, 0, 0, 0], near = 99;
    os.forEach(function (o) { if (o.k === 0) me = o; });
    os.forEach(function (o) {
      var x = px(o.x), y = py(o.y);
      if (o.k === 0) { DS.rect(x - 4, y - 5, 9, 11, blink ? "w" : "c"); DS.rect(x - 2, y - 3, 5, 4, "k"); }
      else if (o.k === 2) { DS.rect(x - 5, y - 6, 11, 12, "o"); DS.rect(x - 3, y - 3, 2, 2, "k"); DS.rect(x + 2, y - 3, 2, 2, "k"); cnt[floorOf(o.y)]++; }
      else { DS.rect(x - 3, y - 4, 7, 9, "p"); DS.rect(x - 2, y - 2, 1, 1, "k"); DS.rect(x + 1, y - 2, 1, 1, "k"); cnt[floorOf(o.y)]++; }
      if (o.k !== 0 && me && floorOf(o.y) === floorOf(me.y)) near = Math.min(near, Math.abs(o.x - me.x));
    });
    // 上の画面に映っている範囲（マッピーを中心に 32 マスぶん．目安）
    if (me) { var cx = Math.max(16, Math.min(W - 16, me.x)); g.strokeStyle = "rgba(255,255,255,.35)"; g.setLineDash([2, 2]); g.strokeRect(px(cx - 16) + 0.5, Y0 - 6.5, 32 * SX, 19 * SY + 12); g.setLineDash([]); }
    var ly = 190;
    DS.rect(8, ly + 1, 7, 8, "c"); DS.sys("マッピー", 18, ly, 9, "w");
    DS.rect(64, ly, 9, 9, "o"); DS.sys("ニャームコ", 76, ly, 9, "w");
    DS.rect(130, ly + 1, 6, 8, "p"); DS.sys("ミューキーズ", 139, ly, 9, "w");
    DS.sys("点線＝上の画面の範囲（目安）", 316, ly, 8, "g", "right");
    if (me) {
      var same = cnt[floorOf(me.y)];
      DS.sys(same ? "同じ階に敵 " + same + " 匹（いちばん近い敵まで " + near + " マス）" : "同じ階に敵はいません", 8, ly + 12, 10, same ? (near <= 8 ? "r" : "y") : "n");
    }
  }

  // ---- きろく ----
  function drawRecord(V) {
    var GX = 8, GY = 46, CW = 38, CH = 20, clears = 0;
    DS.sys("面ごとの記録：緑＝クリア（数字はその面でかせいだ得点の最高）　赤＝ミスの回数", 6, 33, 8, "g");
    for (var n = 1; n <= 48; n++) {
      var x = GX + ((n - 1) % 8) * CW, y = GY + Math.floor((n - 1) / 8) * CH, R = save.r[n];
      DS.rect(x, y, CW - 1, CH - 1, R && R.c ? "#0c5010" : (R && R.m ? "#401010" : "#141414"));
      DS.sys("" + n, x + 2, y + 1, 8, R && R.c ? "g" : "d");
      if (R && R.c) { clears++; DS.sys("" + R.s, x + CW - 3, y + 8, 9, "w", "right"); }
      if (R && R.m) DS.sys("×" + R.m, x + CW - 3, y, 8, "r", "right");
      if (inGame(V) && n === V.round) { DS.g.strokeStyle = DS.COLORS.y; DS.g.strokeRect(x + 0.5, y + 0.5, CW - 2, CH - 2); }
    }
    var y2 = GY + 6 * CH + 4;
    DS.sys("クリア " + clears + " 面　いちばん先 ROUND " + save.top + "　最高得点 " + save.hi + "　ミス " + save.miss, 8, y2, 10, "w");
    sysButton("reset", 240, y2 + 14, 76, 18, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
  }

  var DEF = { lives: 0, round: 0, items: 0, sc2: 0, sc1: 0, sc0: 0 };
  DS.dbg = function () { return { objs: objs(DS.V), score: scoreOf(DS.V), save: save, ok: inGame(DS.V) }; };
  DS.start({
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (var i = 0; i < 6; i++) ["x", "y", "k"].forEach(function (s) { if (!(("o" + i + s) in V)) V["o" + i + s] = 0; });
      if (DS.q.get("fresh")) save = { r: {}, top: 0, hi: 0, miss: 0 };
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
        if (resetArm > 0) { save = { r: {}, top: 0, hi: 0, miss: 0 }; resetArm = 0; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
