/* キラキラスターナイト AC（2017 RIKI／コロンバスサークル）2画面目
 *  プレイ … のこり時間（大きく），集めた星／ノルマ（棒と「あと何個」），いまのペースで時間内に足りるか，得点
 *  きろく … 記録帳（ハイスコア，プレイ回数，最近のゲーム），星の最高記録
 * 読むだけ（書き込みなし）．番地は games/kksn/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "kksn_ds", stages: [{ k: 0, name: "ゲーム" }], offWait: 8 });
  var t0 = -1;
  function bcd2(lo, hi) { return REC.bcd(hi) * 100 + REC.bcd(lo); }
  function time(V) { return bcd2(V.t0, V.t1); }
  function stars(V) { return bcd2(V.st0, V.st1); }
  function quota(V) { return bcd2(V.q0, V.q1); }
  function score(V) { return REC.bcd(V.s2) * 10000 + REC.bcd(V.s1) * 100 + REC.bcd(V.s0); }
  function on(V) { return V.play === 1; }
  function update(V) {
    var o = on(V);
    if (o && t0 < 0) t0 = time(V);
    if (!o) t0 = -1;
    REC.feed({ on: o, score: score(V), order: 0, stage: 0, name: "★" + stars(V) });
    if (o) REC.max("stars", stars(V));
  }
  function drawPlay(V) {
    var o = on(V), t = time(V), st = stars(V), q = quota(V) || 80, left = Math.max(0, q - st);
    var low = o && t <= 100, tc = !o ? "g" : low ? ((DS.tick >> 2) & 1 ? "r" : "y") : "c";
    REC.box(4, 4, 152, 76, "のこり時間");
    DS.sys(o ? String(t) : "---", 80, 22, 38, tc, "center");
    REC.box(160, 4, 156, 76, "得点");
    DS.sys(DS.pad(score(V), 5, "0"), 238, 26, 28, o ? "w" : "g", "center");
    DS.sys("ベスト " + save.hi, 308, 62, 10, "y", "right");
    REC.box(4, 82, 312, 78, "集めた星");
    DS.sys(o ? String(st) : "-", 110, 98, 30, st >= q ? "n" : "y", "right"); DS.sys("/ " + q, 116, 112, 14, "w");
    DS.sys(!o ? "" : left ? "あと " + left + " こ" : "ノルマ達成！", 308, 106, 16, left ? "w" : "n", "right");
    DS.bar(12, 140, 296, 12, o ? Math.min(st, q) : 0, q, st >= q ? "n" : "y");
    REC.box(4, 162, 312, 50, "ペース");
    if (o && t0 > t + 20 && left > 0) {
      var rate = st / (t0 - t), proj = Math.round(st + rate * t), ok = proj >= q;      // このままのペースで時間切れまでに集まる数
      DS.sys("このままだと 時間切れまでに", 12, 180, 10, "w"); DS.sys(proj + " こ", 240, 176, 16, ok ? "n" : "r", "right");
      DS.sys(ok ? "間に合う" : "足りない", 308, 180, 10, ok ? "n" : "r", "right");
    } else DS.sys(o ? (left ? "計測中…" : "ノルマは達成済み．得点をのばそう") : "コインを入れて（SELECT）START", 12, 180, 10, "g");
    DS.sys("星の最高記録 " + (save.x.stars || 0) + " こ", 12, 196, 9, "g");
  }
  DS.start({
    init: function (V) { var d = { play: 0, t0: 0, t1: 0, st0: 0, st1: 0, q0: 0x80, q1: 0, s0: 0, s1: 0, s2: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V); else REC.drawSummary([["星の最高記録", save.x.stars || 0, "y"]]);
      DS.tabs(TABS, tab);
    },
    tap: function (id) { if (id && id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
