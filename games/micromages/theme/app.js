/* Micro Mages 2画面目（1人用．土台は kit.js）
 * カメラの縦位置（上へ行くほど減る 16 ビットの数）から「のぼった高さ」を出し，塔の図に いまの高さ・最高記録・やられた高さを描く． */
(function () {
  "use strict";
  var K = KIT, STAGES = [], BLOCK = 16;
  for (var t = 1; t <= 4; t++) for (var s = 1; s <= 3; s++) STAGES.push("タワー " + t + "-" + s);
  function playing(V) { return V.mode === 0 && V.lv < 12; }
  // カメラの縦位置：$CE は「$CC から 16 を引いた数」の上位バイトとして動く（$CC が $10→$0F のとき $CE が 1 減る）
  function camOf(ch, cl) { return ch * 256 + ((cl - 16) & 255); }
  function cam(V) { return camOf(V.ch, V.cl); }
  var base = -1, baseLv = -1, restart = true;                     // その面でいちばん下にいたときのカメラ位置（＝出発点）
  function height(V) { return base < 0 ? 0 : Math.max(0, base - cam(V)); }
  function m(px) { return Math.floor(px / BLOCK); }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function score(V) { return bcd(V.s2) * 10000 + bcd(V.s1) * 100; }      // 1P の得点：BCD 2 けたずつ（万・千の位／百・十の位…ではなく，上 2 けたと中 2 けた．下 2 けたは画面でいつも 00）
  var DIFF = { 0: ["ふつう", "w"], 128: ["ハード", "o"], 192: ["ヘル", "r"] };
  K.start({
    key: "micromages_ds", stageWord: "面",
    defaults: { mode: 3, lives: 3, lv: 0, diff: 0, chest: 0, fairy: 1, cl: 0x10, ch: 0xFF, s1: 0, s2: 0 },
    stages: STAGES,
    stage: function (V) { return V.lv < 12 ? V.lv : -1; },
    playing: playing,
    lives: function (V) { return V.lives; },
    fresh: function () { return { best: [], marks: [], last: [], hi: 0 }; },
    onDeath: function (lastV, K) {
      var lv = lastV.lv, h = Math.max(0, base - camOf(lastV.ch, lastV.cl)), a = K.save.marks[lv] || (K.save.marks[lv] = []);
      a.push(h); if (a.length > 40) a.shift();
      K.save.last[lv] = h; K.persist(); K.say("やられた！ 高さ " + m(h) + " ブロック", 60);
    },
    head: function (V) {
      if (!playing(V)) return [["Micro Mages", "y"]];
      return [[STAGES[V.lv], "c"], ["のこり " + V.lives, V.lives <= 1 ? "r" : "w"], ["高さ " + m(height(V)), "y"]];
    },
    update: function (V, first, K) {
      if (!playing(V)) { restart = true; return; }      // base は消さない（やられた高さの計算に使う．kit は次のプレイ開始時に onDeath を呼ぶ）
      var c = cam(V);
      if (restart || base < 0 || baseLv !== V.lv || c > base) { base = c; baseLv = V.lv; restart = false; }
      var h = height(V), sc = score(V);
      if (sc > K.save.hi && sc < 1000000) { K.save.hi = sc; K.persist(); }
      if (h > (K.save.best[V.lv] || 0)) { K.save.best[V.lv] = h; K.dirty = (K.dirty || 0) + 1; if (K.dirty >= 20) { K.dirty = 0; K.persist(); } }
    },
    record: function (K) {
      var top = 0, tl = -1; K.save.best.forEach(function (b, i) { if (b > top) { top = b; tl = i; } });
      return [["最高得点", K.save.hi], ["いちばん高くのぼった", tl < 0 ? "――" : STAGES[tl] + " で " + m(top) + " ブロック"]];
    },
    tabs: [{
      name: "のぼり",
      draw: function (V) {
        var on = playing(V) && !restart, lv = Math.min(11, V.lv), h = on ? height(V) : 0, best = K.save.best[lv] || 0, marks = K.save.marks[lv] || [];
        // 塔の図（下が出発点．目盛りは最高記録に合わせてのびる）
        var top = Math.max(best, h, 20 * BLOCK) * 1.15, x = 14, y0 = 40, y1 = K.VB - 12, w = 96;
        function yy(px) { return Math.round(y1 - (y1 - y0) * px / top); }
        K.panel(2, 24, 126, K.VB - 26, STAGES[lv] + " の塔");
        DS.rect(x + 20, y0, w - 40, y1 - y0, "#202848"); DS.rect(x + 20, y0, 1, y1 - y0, "c"); DS.rect(x + w - 21, y0, 1, y1 - y0, "c"); DS.rect(x + 14, y1, w - 28, 2, "c");
        var step = top / BLOCK > 120 ? 50 : top / BLOCK > 50 ? 20 : 10;
        for (var b = 0; b * BLOCK < top; b += step) { DS.rect(x + 20, yy(b * BLOCK), 5, 1, "g"); DS.sys(b + "", x + 16, yy(b * BLOCK) - 5, 8, "g", "right"); }
        if (best) { DS.rect(x + 20, yy(best), w - 40, 1, "n"); DS.sys("最高 " + m(best), x + w - 18, yy(best) - 5, 8, "n"); }
        marks.forEach(function (d) { var y = yy(d); DS.rect(x + 28 + (d * 7 % (w - 60)), y - 1, 3, 3, "r"); });
        if (on) { var py = yy(h); DS.rect(x + 22, py - 1, w - 44, 3, K.blink() ? "y" : "o"); DS.sys("▶", x + 6, py - 5, 9, "y"); }
        // 右：数字
        K.panel(130, 24, 188, 58, "高さ（ブロック）");
        DS.sys(on ? m(h) + "" : "―", 186, 40, 26, "y", "right"); DS.sys("いま", 190, 56, 9, "g");
        K.line("この面の最高", m(best), 228, 44, "n", 84); K.line("前回やられた高さ", K.save.last[lv] === undefined ? "―" : m(K.save.last[lv]), 228, 60, "o", 84);
        K.panel(130, 84, 188, 46, "のこり");
        K.hearts(140, 104, Math.min(V.lives, 9), Math.max(3, Math.min(V.lives, 9)), V.lives <= 1 && K.blink() ? "y" : "r", 2);
        DS.sys(V.fairy === 2 ? "妖精あり（1回まもる）" : "妖精なし", 310, 89, 10, V.fairy === 2 ? "c" : "g", "right");
        K.panel(130, 132, 188, K.VB - 134, "この面");
        var d = DIFF[V.diff] || ["？", "g"];
        K.line("得点", score(V), 138, 147, "y", 172); K.line("むずかしさ", d[0], 138, 160, d[1], 172); K.line("あけた宝箱", bcd(V.chest), 138, 173, "w", 172);
        K.line("ここでやられた回数", K.save.deaths[lv] || 0, 138, 186, "w", 172);
        DS.sys("赤い点＝やられた高さ", 138, 199, 8, "r");
      }
    }]
  });
})();
