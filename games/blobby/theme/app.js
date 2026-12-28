/* ふしぎなブロビー ブロバニアの危機 2画面目（土台は kit.js）
 *  あじ   … キャンディー 14 種の残り数と「何に変身するか」．タッチでその味を選ぶ（$99 へ 1 バイト書く）
 *  ちず   … 歩いた画面（横の列）の自動地図．やられた列に赤い印
 *  きろく … やられた回数，味ごとの使った数
 */
(function () {
  "use strict";
  var K = KIT;
  // 変身の名前は，ゲームが食べた直後に下の欄へ出す表示（「あっぷる ＝ はしご」）を実機で読んだもの
  var F = [
    { n: "あっぷる", t: "はしご", e: "上の足場へ のぼれる" },
    { n: "なし", t: "はし", e: "すきまに かかる橋" },
    { n: "ここなっつ", t: "ここなっつ", e: "ころがして先のようすを見る" },
    { n: "こーら", t: "ふうせん", e: "中に入って ふわふわ進む（水の中も）" },
    { n: "かれー", t: "がすばーなー", e: "火が出る" },
    { n: "にっき", t: "じゃっき", e: "物を持ち上げる" },
    { n: "かき", t: "かぎ", e: "かぎの かかった所を開ける" },
    { n: "きのこ", t: "かさ", e: "ゆっくり落ちる．落ちてくる物をよける" },
    { n: "ぷりん", t: "とらんぽりん", e: "高くとびはねる" },
    { n: "しゃんぺん", t: "ろけっと", e: "のって空へ飛ぶ" },
    { n: "はにー", t: "はみんぐばーど", e: "鳥になって ついてくる" },
    { n: "こーひー", t: "（変身しない）", e: "名前の表示は出ない．はなれたブロビーを呼ぶ味" },
    { n: "どーなつ", t: "あな", e: "床に穴をあける" },
    { n: "おれんじ", t: "びたぶらすたー", e: "ビタミンを撃つ道具" }
  ];
  function bcd(x) { return (x >> 4) * 10 + (x & 15); }
  function cnt(V, i) { var v = V["c" + i]; return (v & 15) > 9 || (v >> 4) > 9 ? 0 : bcd(v); }
  function playing(V) { return V.lives >= 1 && V.lives <= 9 && V.col > 0; }
  var info = -1, lastC = null;
  function choose(V, i) {
    info = i;
    if (!playing(V)) { K.say("いまは 選べません"); return; }
    if (cnt(V, i) === 0) { K.say(F[i].n + " は 1 つも持っていません"); return; }
    if (V.sel === i) return;
    DS.write(0x99, i); K.save.taps++; K.persist(); K.say(F[i].n + " ＝ " + F[i].t + " を選んだ");
  }
  var d0 = {}; for (var i = 0; i < 14; i++) d0["c" + i] = 0;
  d0.lives = 0; d0.sel = 0; d0.takara = 0; d0.col = 0;
  var map = K.mapTab("ちず", {
    key: function () { return "w"; },
    cell: function (V) { return [V.col, 0]; },
    title: function () { return "横の列 " + DS.V.col; },
    marks: function (V, put) { for (var k in K.save.dcol) put(+k, 0, "r"); }
  });
  K.start({
    key: "blobby_ds", stageWord: "場所",
    defaults: d0,
    stages: ["ぼうけん全体"],
    stage: function () { return 0; },
    playing: playing,
    lives: function (V) { return V.lives; },
    fresh: function () { var u = []; for (var i = 0; i < 14; i++) u.push(0); return { used: u, taps: 0, dcol: {}, minT: 99 }; },
    onDeath: function (lastV, K) { K.save.dcol[lastV.col] = (K.save.dcol[lastV.col] || 0) + 1; K.persist(); K.say("やられた！（横の列 " + lastV.col + "）", 60); },
    head: function (V) {
      if (!playing(V)) return [["ふしぎなブロビー", "y"]];
      return [["たから のこり " + V.takara, "y"], ["のこり " + V.lives + " 人", "w"], [F[V.sel] ? F[V.sel].n + " " + cnt(V, V.sel) : "", "c"]];
    },
    update: function (V, first, K) {
      if (!playing(V)) { lastC = null; return; }
      var c = []; for (var i = 0; i < 14; i++) c.push(cnt(V, i));
      if (lastC) for (var j = 0; j < 14; j++) if (c[j] === lastC[j] - 1) { K.save.used[j]++; K.persist(); }
      lastC = c;
      if (V.takara < K.save.minT) { K.save.minT = V.takara; K.persist(); }
    },
    record: function (K) {
      var most = 0; for (var i = 1; i < 14; i++) if (K.save.used[i] > K.save.used[most]) most = i;
      var tot = 0; K.save.used.forEach(function (u) { tot += u; });
      return [["使ったキャンディー", tot + " 個"], ["いちばん使った味", tot ? F[most].n + "（" + K.save.used[most] + "）" : "―"],
              ["タッチで選んだ回数", K.save.taps], ["宝の残り（最少）", K.save.minT === 99 ? "―" : K.save.minT]];
    },
    tabs: [{
      name: "あじ",
      draw: function (V) {
        var on = playing(V);
        for (var i = 0; i < 14; i++) {
          var x = 2 + (i % 2) * 159, y = 24 + (i >> 1) * 23, c = cnt(V, i), cur = on && V.sel === i, has = c > 0;
          DS.rect(x, y, 157, 22, cur ? "#303000" : "#101018");
          DS.rect(x, y, 157, 1, cur ? "y" : "d"); DS.rect(x, y + 21, 157, 1, cur ? "y" : "d"); DS.rect(x, y, 1, 22, cur ? "y" : "d"); DS.rect(x + 156, y, 1, 22, cur ? "y" : "d");
          DS.sys(F[i].n, x + 5, y + 2, 9, cur ? "y" : has ? "c" : "g");
          DS.sys("＝" + F[i].t, x + 5, y + 11, 10, cur ? "y" : has ? "w" : "g");
          DS.sys(c + "", x + 152, y + 4, 14, c === 0 ? "d" : c <= 3 ? "r" : cur ? "y" : "w", "right");
          DS.hit("f:" + i, x, y, 157, 22);
        }
        var s = info >= 0 ? info : on ? V.sel : 0, f = F[s] || F[0];
        DS.sys(f.n + "：" + f.e, 6, 188, 10, "w");
        DS.sys("タッチで味を選ぶ（セレクトの代わり）．赤い数字＝残り 3 個以下", 6, 201, 8, "g");
      },
      tap: function (id, V) { if (id.indexOf("f:") === 0) choose(V, +id.slice(2)); }
    }, map]
  });
})();
