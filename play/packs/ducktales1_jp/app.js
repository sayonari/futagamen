/* わんぱくダック夢冒険（欧州版 DuckTales） 2画面目（土台は kit.js） */
(function () {
  "use strict";
  var K = KIT, LANDS = ["アマゾン", "トランシルバニア", "アフリカの鉱山", "ヒマラヤ", "月"], SHORT = ["アマゾン", "トランシル", "鉱山", "ヒマラヤ", "月"];
  var BL = 0x24, GOAL = 10000000;
  function num(V, p, n) { var v = 0; for (var i = 0; i < n; i++) { var d = V[p + i]; v = v * 10 + (d >= 0 && d <= 9 ? d : 0); } return v; }
  function money(V) { return num(V, "m", 7); }
  function total(V) { return num(V, "t", 8); }
  function yen(n) { return "$" + String(n).replace(/\B(?=(\d{3})+$)/g, ","); }
  // 体力の玉は HUD のスプライト表（Y, タイル, 色, X の4バイト×最大5つ．Y=$FF で終わり．色 0＝残っている）
  function hpMax(V) { var n = 0; while (n < 5 && V["hy" + n] < 0xF0) n++; return n; }
  function hp(V) { var m = hpMax(V), n = 0; for (var i = 0; i < m; i++) if (V["ha" + i] === 0) n++; return n; }
  function lives(V) { return V.lt <= 9 ? V.lt : 0; }
  function playing(V) { return V.stage < 5 && V.mode === V.stage && V.hy0 < 0xF0; }
  function inGame(V) { return V.mode !== 7; }
  function bits(v) { var n = 0; for (var i = 0; i < 7; i++) if (v >> i & 1) n++; return n; }
  function ending(V, tot) {
    if ((V.tre & 0x7F) === 0x7F && tot >= GOAL) return ["最高のエンディング", "y"];
    if (tot === 0) return ["$0 のエンディング", "p"];
    return ["ふつうのエンディング", "w"];
  }
  var HINTS = [
    { name: "きほん", stage: -1, hints: [
      { t: "ステッキで はねる", h: "ジャンプ中に 下＋B．敵をふめるし，トゲの上も はねて渡れる．" },
      { t: "かくれた宝箱", h: "何もない所で はねたり歩いたりすると，宝箱やダイヤが出る場所がある．" },
      { t: "エンディングは3種類", h: "宝7つ（かくし宝2つをふくむ）と合計1000万ドル以上で最高．合計0ドルだと別のエンディング．" }] },
    { name: LANDS[1], stage: 1, hints: [
      { t: "鏡", h: "鏡に入ると 別の場所へワープする．" },
      { t: "通れる壁", h: "見た目は壁でも 通りぬけられる所がある．" }] },
    { name: LANDS[2], stage: 2, hints: [
      { t: "入り口のカギ", h: "鉱山に入るにはカギがいる．カギは トランシルバニアにある．" },
      { t: "かくし宝", h: "この面のどこかに かくし宝が1つある．" }] },
    { name: LANDS[3], stage: 3, hints: [
      { t: "雪の上", h: "雪の上では ステッキがささって はねられない．" }] },
    { name: LANDS[4], stage: 4, hints: [
      { t: "こわせない壁", h: "UFO の中でリモコンを取ってくると，ガジェットが壁をこわしてくれる．" },
      { t: "かくし宝", h: "この面のどこかに かくし宝が1つある．" }] }
  ];
  K.start({
    key: "ducktales1_ds", stageWord: "面",
    defaults: { mode: 7, stage: 0, tre: 0, ly: 0x20, lt: 2, cxl: 0, cxp: 0, cyl: 0, cyp: 1,
      hy0: 0x20, hy1: 0x20, hy2: 0x20, hy3: 0xFF, hy4: 0xFF, ha0: 0, ha1: 0, ha2: 0, ha3: 0, ha4: 0,
      m0: BL, m1: BL, m2: BL, m3: BL, m4: BL, m5: BL, m6: 0, t0: BL, t1: BL, t2: BL, t3: BL, t4: BL, t5: BL, t6: BL, t7: 0 },
    stages: LANDS,
    stage: function (V) { return V.stage < 5 ? V.stage : -1; },
    playing: playing,
    lives: lives,
    fresh: function () { return { best: [0, 0, 0, 0, 0] }; },
    head: function (V) {
      if (!inGame(V)) return [["わんぱくダック夢冒険", "y"]];
      if (!playing(V) && V.mode === 5) return [["行き先をえらぶ", "c"], ["のこり " + lives(V), "w"], ["合計 " + yen(total(V)), "y"]];
      return [[LANDS[V.stage] || "？", "c"], ["のこり " + lives(V), "w"], [yen(money(V)), "y"]];
    },
    update: function (V, first, K) {
      if (playing(V)) { var m = money(V), s = V.stage; if (m > (K.save.best[s] || 0)) { K.save.best[s] = m; K.persist(); } }
    },
    record: function (K) { return [["1回でかせいだ最高額", yen(Math.max.apply(null, K.save.best))]]; },
    tabs: [{
      name: "じょうたい",
      draw: function (V) {
        var h = hp(V), mx = hpMax(V), m = money(V), tot = total(V), on = playing(V);
        K.panel(2, 24, 156, 44, "体力");
        K.hearts(12, 44, h, mx, h <= 1 && K.blink() ? "y" : "r", 2);
        if (on && h <= 1) DS.sys("あと1回！", 150, 29, 10, "r", "right");
        K.panel(162, 24, 156, 44, "お金");
        K.line("この面", yen(m), 170, 39, "y", 140); K.line("合計", yen(tot), 170, 52, "w", 140);
        // 宝
        var n = bits(V.tre);
        K.panel(2, 70, 316, 62, "宝  " + n + " / 7");
        for (var i = 0; i < 5; i++) {
          var x = 8 + i * 62, got = V.tre >> i & 1, cur = on && V.stage === i;
          DS.frame(x, 86, 58, 26, got ? "y" : cur ? "c" : "g", got ? "#403000" : "#000");
          DS.sys(SHORT[i], x + 29, 88, 9, got ? "y" : cur ? "c" : "g", "center");
          DS.sys(got ? "◆ 入手" : "――", x + 29, 99, 10, got ? "y" : "g", "center");
        }
        for (var j = 0; j < 2; j++) {
          var g2 = V.tre >> (5 + j) & 1;
          DS.sys((g2 ? "◆" : "◇") + " かくし宝 " + (j + 1) + (g2 ? " 入手" : ""), 12 + j * 150, 116, 10, g2 ? "y" : "g");
        }
        // エンディング予報
        var after = tot + (on ? m : 0), e = ending(V, after);
        K.panel(2, 134, 316, VBH() - 136, "エンディング予報");
        DS.sys(e[0], 310, 139, 11, e[1], "right");
        var need = Math.max(0, GOAL - after);
        DS.sys("合計 1000万ドルまで", 10, 155, 10, "g"); DS.sys(need ? "あと " + yen(need) : "達成！", 310, 155, 10, need ? "w" : "n", "right");
        DS.bar(10, 169, 300, 6, Math.min(after, GOAL), GOAL, need ? "y" : "n");
        DS.sys("宝 7つまで", 10, 179, 10, "g"); DS.sys(n < 7 ? "あと " + (7 - n) + " つ" : "達成！", 310, 179, 10, n < 7 ? "w" : "n", "right");
        if (on && m) DS.sys("（この面をクリアしたときの合計 " + yen(after) + " で計算）", 10, 193, 9, "g");
      }
    },
    K.mapTab("ちず", {
      key: function (V) { return "s" + V.stage; },
      title: function (V) { return LANDS[V.stage] || ""; },
      cell: function (V) { return playing(V) && hp(V) > 0 ? [V.cxp + (V.cxl >= 128 ? 1 : 0), V.cyp + (V.cyl >= 128 ? 1 : 0)] : null; }
    }),
    K.hintTab("ヒント", HINTS)]
  });
  function VBH() { return K.VB; }
})();
