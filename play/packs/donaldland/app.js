/* ドナルドランド 2画面目（土台は kit.js） */
(function () {
  "use strict";
  var K = KIT;
  // ワールド名はゲームの「○○ WORLD　GET READY!!」の表示のまま
  var WORLDS = ["HOME TOWN", "LAKE SIDE", "FOREST", "SKY", "OASIS", "CAVE", "POND", "HARBOR", "OCEAN", "GHOST TOWN", "DARK FOREST", "CASTLE"];
  var COL = ["#f8b800", "#3cbcfc", "#58d854", "#a4e4fc", "#fca044", "#ac7c00", "#00a8a8", "#6888fc", "#0058f8", "#b8b8b8", "#007800", "#f878f8"];
  function playing(V) { return V.mode === 5 || V.mode === 4; }      // 5＝ワールドの中，4＝GET READY／GAME OVER の画面
  function inStage(V) { return V.mode === 5; }
  function score(V) { return (V.sc0 + V.sc1 * 256 + V.sc2 * 65536) * 10; }
  function time(V) { return V.t0 + V.t1 * 256; }
  function life(V) { return V.life > 5 ? 0 : V.life; }             // やられている間は 255
  function world(V) { return V.world >= 1 && V.world <= 12 ? V.world - 1 : -1; }
  var tmax = 300;
  function drawStatus(V) {
    var lf = life(V), t = time(V), low = lf <= 1 && inStage(V), w = world(V);
    K.panel(2, 24, 316, 44, "ライフ");
    K.cells(70, 38, lf, 5, low && K.blink() ? "y" : "o", 26, 16);
    DS.sys(lf + " / 5", 306, 40, 12, low ? "r" : "w", "right");
    if (low) DS.sys("あと1回で やられる！", 198, 57, 9, "r", "right");
    K.panel(2, 70, 316, 62, "のこり時間");
    var hurry = t <= 50 && inStage(V), tc = hurry ? (K.blink() ? "r" : "y") : "w";
    DS.sys(String(t), 66, 86, 26, tc, "right"); DS.sys("びょう", 70, 100, 10, "g");
    DS.bar(112, 92, 194, 14, Math.min(t, tmax), tmax, hurry ? "r" : "n");
    DS.sys(hurry ? "いそいで！ 0 で やられる" : "1 へるのに 1 びょう．0 で やられる", 112, 112, 9, hurry ? "r" : "g");
    K.panel(2, 134, 316, 78, "あつめた もの");
    DS.sys("Ｍ", 16, 154, 22, "y"); DS.sys("× " + V.m, 46, 158, 16, V.m ? "w" : "g");
    DS.sys("得点", 150, 152, 10, "g"); DS.sys(String(score(V)), 304, 148, 18, "w", "right");
    DS.sys("のこり", 150, 180, 10, "g"); DS.sys("× " + V.lives, 304, 176, 16, V.lives <= 1 ? "r" : "w", "right");
    DS.sys(V.lives <= 1 ? "これが さいごの 1 人" : "", 16, 190, 10, "r");
  }
  // 12 ワールドを 4 つずつ 3 段に，行って帰っての道順で並べる
  function pos(i) { var r = (i / 4) | 0, c = i % 4; if (r & 1) c = 3 - c; return [44 + c * 78, 58 + r * 54]; }
  function drawMap(V) {
    var cur = world(V), reached = K.save.reached, i, p, q;
    K.panel(2, 24, 316, 188, "ドナルドランド たびの地図");
    DS.sys(cur >= 0 ? (cur + 1) + " / 12 ワールドめ" : "", 310, 29, 10, "y", "right");
    for (i = 0; i < 11; i++) {
      p = pos(i); q = pos(i + 1); var done = i < Math.max(cur, reached);
      if (p[1] === q[1]) DS.rect(Math.min(p[0], q[0]), p[1] - 1, 78, 3, done ? "n" : "#404040");
      else DS.rect(p[0] - 1, p[1], 3, 54, done ? "n" : "#404040");
    }
    for (i = 0; i < 12; i++) {
      p = pos(i); var here = i === cur, seen = i <= Math.max(cur, reached), d = K.save.deaths[i] || 0;
      DS.rect(p[0] - 9, p[1] - 9, 18, 18, here ? (K.blink() ? "#fff" : "y") : seen ? COL[i] : "#303030");
      DS.rect(p[0] - 7, p[1] - 7, 14, 14, seen ? COL[i] : "#181818");
      DS.sys(String(i + 1), p[0], p[1] - 6, 11, seen ? "k" : "g", "center");
      DS.sys(WORLDS[i], p[0], p[1] + 12, 8, here ? "y" : seen ? "w" : "g", "center");
      if (d) DS.sys("×" + d, p[0] + 12, p[1] - 13, 10, "r");
      if (here) { DS.rect(p[0] - 3, p[1] - 22, 6, 6, "r"); DS.rect(p[0] - 2, p[1] - 16, 4, 5, "y"); }   // ドナルドの目印
    }
    DS.sys("赤い数字＝そのワールドで やられた回数", 10, 198, 9, "g");
  }
  K.start({
    key: "donaldland_ds", stageWord: "ワールド",
    defaults: { mode: 5, pause: 0, world: 1, life: 3, lives: 3, m: 0, sc0: 0, sc1: 0, sc2: 0, t0: 44, t1: 1 },
    stages: WORLDS.map(function (w, i) { return (i + 1) + " " + w; }),
    stage: world,
    playing: playing,
    lives: null,
    died: function (V, L) { return V.lives === L.lives - 1; },     // 残機 1→0（ゲームオーバー）も画面が切り替わる時に見える
    fresh: function () { return { best: 0, bestM: 0 }; },
    head: function (V) {
      var w = world(V), a = [[w >= 0 ? (w + 1) + " " + WORLDS[w] : "―", "c"], ["のこり " + V.lives, "w"], ["TIME " + time(V), time(V) <= 50 ? "r" : "y"]];
      if (V.pause && inStage(V)) a.push(["ポーズ", "o"]);
      return a;
    },
    update: function (V, first, K) {
      if (!playing(V)) return;
      var t = time(V); if (t > tmax) tmax = t;
      var sc = score(V), ch = false;
      if (sc > K.save.best) { K.save.best = sc; ch = true; }
      if (V.m > K.save.bestM) { K.save.bestM = V.m; ch = true; }
      if (ch) K.persist();
    },
    tabs: [{ name: "じょうたい", draw: drawStatus }, { name: "ちず", draw: drawMap }],
    record: function (K) { return [["さいこう得点", K.save.best], ["Ｍ さいだい", K.save.bestM]]; }
  });
})();
