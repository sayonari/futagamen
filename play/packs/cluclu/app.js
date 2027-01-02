/* クルクルランド 2画面目
 *  プレイ  … 面，残り時間（大きく），金塊の残りと見つけた数，かくれている絵柄のヒント（「みせる／かくす」をタッチで切り替え．最初はかくしてある）
 *  きろく  … 記録帳（得点はプレイ中に読めないので，見つけた金塊の数で記録する）      めんべつ … 面ごとの記録
 * 読むだけ（書き込みなし）．絵柄は build.py が手元の ROM から作る assets/patterns.js．番地は games/cluclu/NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, TABS = ["プレイ", "きろく", "めんべつ"], tab = +(DS.q.get("tab") || 0);
  var save = REC.init({ key: "cluclu_ds", hiLabel: "金塊の最高（1ゲーム）", scoreLabel: "金塊", gainLabel: "金塊の最高" });
  var PAT = window.CLU_PATTERNS || [], show = DS.q.get("show") ? true : !!save.x.show, total = 0, lastPrev = -1, patPrev = -1;

  function on(V) { return V.ingame === 1 && V.demo === 0 && V.pat < 20; }
  function time(V) { return (V.t1 & 15) * 100 + REC.bcd(V.t0); }
  function update(V) {
    var o = on(V), last = REC.bcd(V.last);
    if (!o) { total = REC.sess ? total : 0; lastPrev = -1; }
    else {
      if (!REC.sess) total = 0;
      if (lastPrev >= 0 && V.pat === patPrev && last < lastPrev) { total += lastPrev - last; REC.add("gold", lastPrev - last); }
      lastPrev = last; patPrev = V.pat;
    }
    REC.feed({ on: o, score: total, order: V.stage, stage: V.stage, name: "ステージ " + (V.stage + 1), lives: V.lives, keep: true });
    if (o && REC.sess) REC.max("stage", V.stage + 1);
  }
  function drawPlay(V) {
    var o = on(V), s = REC.sess, live = V.ingame === 1 && V.pat < 20, i, g = DS.g, t = time(V), last = REC.bcd(V.last);
    REC.box(4, 4, 152, 58, "のこり時間");
    var low = live && t <= 200;
    REC.rbig(live ? DS.pad(t, 3, "0") : "---", 146, 20, 4, !live ? "g" : low ? ((DS.tick >> 2) & 1 ? "r" : "y") : "c");
    REC.box(4, 64, 152, 62, "金塊");
    var cnt = PAT[V.pat] ? PAT[V.pat].filter(function (e) { return e[0] < 2; }).length : 0;
    DS.sys("のこり", 12, 82, 10, "w"); REC.rbig(live ? String(last) : "-", 100, 80, 3, "y");
    DS.sys("この面で", 108, 82, 9, "g"); DS.sys("見つけた", 108, 93, 9, "g"); DS.rtext(String(live ? V.found : 0), 146, 108, "n");
    if (live) DS.bar(12, 110, 88, 10, V.found, Math.max(1, V.found + last), "y");
    REC.box(4, 128, 152, 84, "");
    DS.sys("ステージ", 12, 134, 10, "o"); DS.rtext(String(V.stage + 1), 100, 136, "o"); DS.sys(V.demo ? "デモ中" : "", 108, 134, 9, "g");
    REC.row("のこり", V.lives, 12, 148, 136, "w");
    REC.row("このゲームの金塊", s ? total : 0, 12, 161, 136, "y");
    REC.row("やられた", s ? s.deaths : 0, 12, 174, 136, s && s.deaths ? "r" : "w");
    REC.row("この面のタイム", o ? REC.time(REC.stageTime()) : "-", 12, 187, 136, "w");
    // 絵柄のヒント
    REC.box(160, 4, 156, 208, "かくれている絵");
    DS.button("show", 256, 7, 54, 16, "", show); DS.sys(show ? "かくす" : "みせる", 283, 9, 10, show ? "y" : "w", "center");
    var bx = 166, by = 34, k = 6, p = PAT[V.pat];
    DS.rect(bx, by, 24 * k, 22 * k, "#180818");
    if (!PAT.length) DS.sysWrap("絵柄のデータがありません（build.py で ROM から作ります）", bx + 8, by + 40, 120, 10, "g");
    else if (!live || !p) DS.sys("ゲームがはじまると出ます", bx + 72, by + 60, 10, "g", "center");
    else if (!show) { REC.cbig("?", bx + 72, by + 40, 5, "d"); DS.sys("「みせる」でヒント", bx + 72, by + 96, 10, "g", "center"); }
    else {
      for (i = 0; i < p.length; i++) {
        var e = p[i], x = bx + (e[1] - 4) * k, y = by + (e[2] - 4) * k, trap = e[0] >= 2;
        g.fillStyle = trap ? "#3cbcfc" : "#f8d878";
        if (e[0] & 1) g.fillRect(x + 1, y, k - 2, 2 * k); else g.fillRect(x, y + 1, 2 * k, k - 2);
      }
    }
    if (show && live && p) { DS.rect(bx, by + 22 * k + 4, 8, 6, "y"); DS.sys("金塊", bx + 12, by + 22 * k + 1, 9, "w"); DS.rect(bx + 76, by + 22 * k + 4, 8, 6, "c"); DS.sys("ゴムのわな?", bx + 88, by + 22 * k + 1, 9, "w"); }
    DS.sys("絵柄 " + (live ? V.pat + 1 : "-") + " / 20", bx, 198, 9, "g");
  }
  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], alias: { "?": "?" }, daku: "none" },
    init: function (V) {
      var d = { t1: 0, t0: 0, ingame: 0, last: 0, demo: 0, lives: 0, pat: 20, stage: 0, found: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      DS.rect(0, 0, W, H, "#000");
      if (tab === 0) drawPlay(V);
      else if (tab === 1) REC.drawSummary([["見つけた金塊の合計", save.x.gold || 0, "y"], ["最高ステージ", save.x.stage || 0, "c"]]);
      else REC.drawStages("ステージべつの記録", on(V) ? V.stage : undefined);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id && id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "show") { show = !show; save.x.show = show; REC.flush(); }
      else REC.tap(id);
    }
  });
})();
