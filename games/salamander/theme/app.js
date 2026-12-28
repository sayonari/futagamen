/* 沙羅曼蛇 2画面目
 *  GAUGE  … パワーアップゲージを大きく表示．光っている所をタッチすると装備が付く（メモリへ書く）．
 *            カプセルのストック，やられる直前の装備と復活ナビ
 *  STAGE  … 6 面の帯：今の位置と，面ごとの自己最長到達（遊ぶほど帯が正確になる），やられた場所
 *  RECORD … 自己ベスト，最近のゲーム，直前の装備の履歴
 * 上の GAME の表がゲームごとの違い（番地は profile.json）．書き込みの中身はゲーム自身のパワーアップ処理と同じ（NOTES.md）
 */
(function () {
  "use strict";
  var GAME = {
    key: "salamander_ds", stockMax: 3, gaugeAddr: 0x68,
    cells: [["SPEED", "スピード"], ["MISSILE", "ミサイル"], ["RIPPLE", "リップル"], ["LASER", "レーザー"], ["OPTION", "オプション"], ["FORCE", "フォース"]],
    stages: ["細胞（横）", "火山（縦）", "炎（横）", "細胞2（縦）", "神殿（横）", "要塞（縦）"],
    restartNote: "その場で復活",
    playing: function (V) { return V.mode === 5 && V.pstate >= 1 && V.pstate <= 5; },
    alive: function (V) { return V.mode === 5 && V.pstate === 3; },
    dying: function (V) { return V.pstate === 4 || V.pstate === 5; },
    // ゲームが受け付けない（マスが空白になっている）装備：$78 のビット
    have: function (V, i) { return (V.mask >> (i - 1) & 1) === 1 || (i === 5 && V.os0 && V.os1 && V.os2 ? true : false); },
    status: function (V, i) {
      if (i === 1) return ["X" + V.speed, V.speed ? "w" : "d"];
      if (i === 2) return [V.missile ? "LV" + V.missile : "--", V.missile ? "w" : "d"];
      if (i === 3) return [V.weapon === 1 ? "ON" : "--", V.weapon === 1 ? "w" : "d"];
      if (i === 4) return [V.weapon >= 2 ? "LV" + (V.weapon - 1) : "--", V.weapon >= 2 ? "w" : "d"];
      if (i === 5) return [V.option + "/3", V.option ? "w" : "d"];
      return [V.shield ? String(V.shield) : "--", V.shield ? "c" : "d"];
    },
    // 光っている所 p の装備を付ける書き込み（ゲージを消すのが先）
    equip: function (V, p) {
      var m = V.mask, w = [[0x68, 0]], y;
      if (p === 1) { w.push([0x70, V.speed + 1]); if (V.speed + 1 >= 10) w.push([0x78, m | 1]); }
      else if (p === 2) { w.push([0x76, V.missile + 1]); if (V.missile + 1 >= 2) w.push([0x78, m | 2]); }
      else if (p === 3) w.push([0x66, 1], [0x78, (m | 4) & ~8]);
      else if (p === 4) { if (V.weapon === 2) w.push([0x66, 3], [0x78, (m | 8) & ~4]); else w.push([0x66, 2], [0x78, m & ~4]); }
      else if (p === 5) {
        y = !V.os2 ? 2 : !V.os1 ? 1 : !V.os0 ? 0 : -1; if (y < 0) return null;
        w.push([0x83 + y, V.option], [0x7A, V.option + 1], [0x80 + y, 1]);
      } else w.push([0x72, 5], [0x78, m | 0x20]);
      return w;
    },
    // 書き込みが届いたかの判定
    done: function (V, p, before) {
      return p === 1 ? V.speed > before.sp : p === 2 ? V.missile > before.ms : p === 3 ? V.weapon === 1 : p === 4 ? V.weapon >= 2 && V.weapon !== before.wp : p === 5 ? V.option > before.op : V.shield > 0;
    },
    eq: function (V) { return { sp: V.speed, ms: V.missile, wp: V.weapon, op: V.option, sh: V.shield, g: V.gauge }; },
    eqText: function (e) {
      return "速さ" + e.sp + (e.ms ? "・ミサイルLV" + e.ms : "") + (e.wp === 1 ? "・リップル" : e.wp >= 2 ? "・レーザーLV" + (e.wp - 1) : "") + (e.op ? "・オプション" + e.op : "") + (e.sh ? "・フォース" + e.sh : "") + (e.g ? "　ゲージ" + e.g : "");
    },
    navi: function (V, e) {
      var lack = [], n = 0;
      if (V.speed < e.sp) { lack.push("速さ×" + (e.sp - V.speed)); n += e.sp - V.speed; }
      if (V.missile < e.ms) { lack.push("ミサイル×" + (e.ms - V.missile)); n += (e.ms - V.missile) * 2; }
      if (e.op > V.option) { lack.push("オプション×" + (e.op - V.option)); n += (e.op - V.option) * 5; }
      if (e.wp === 1 && V.weapon !== 1) { lack.push("リップル"); n += 3; }
      if (e.wp >= 2 && V.weapon < e.wp) { lack.push("レーザー"); n += 4 * (e.wp - Math.max(1, V.weapon)); }
      return lack.length ? "復活ナビ：" + lack.join("・") + "（カプセル " + n + " 個ぶん）" : "直前の装備まで戻りました！";
    }
  };

  var W = 320, H = 240, NC = GAME.cells.length, NS = GAME.stages.length;
  var TABS = ["GAUGE", "STAGE", "RECORD"], tab = +(DS.q.get("tab") || 0);
  function blank() { return { deaths: {}, far: {}, total: 0, best: 0, bestStage: 0, games: [], hist: [], stock: 0, touch: 0, stocked: 0 }; }
  var save = DS.load(GAME.key, blank());
  var prev = null, eqPrev = null, eqPrev2 = null, sess = null, expect = null, msg = "", msgT = 0, flash = 0, capsules = 0;

  function persist() { DS.save(GAME.key, save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V, p) { return (bcd(V[p + "2"]) * 10000 + bcd(V[p + "1"]) * 100 + bcd(V[p + "0"])) * 10; }
  function need(p, i) { return i > p ? i - p : i + NC - p; }
  function jp(i) { return GAME.cells[i - 1][1]; }

  function equip(V) {
    var p = V.gauge, w;
    if (!GAME.alive(V)) return say("自機が動かせるときだけ使えます");
    if (p < 1 || p > NC) return say("カプセルを取ると光ります");
    if (GAME.have(V, p)) return say(jp(p) + " はこれ以上付けられません");
    if (expect) return;
    w = GAME.equip(V, p); if (!w) return say(jp(p) + " はこれ以上付けられません");
    DS.writes(w);
    expect = { kind: "equip", p: p, before: GAME.eq(V), n: 0 }; flash = 10; save.touch++; persist();
    say(jp(p) + " を付けました");
  }
  function stockIn(V) {
    if (!GAME.alive(V)) return say("自機が動かせるときだけ使えます");
    if (V.gauge < 1) return say("ためるカプセルがありません");
    if (save.stock >= GAME.stockMax) return say("ストックは " + GAME.stockMax + " 個までです");
    if (expect) return;
    DS.write(GAME.gaugeAddr, V.gauge - 1);
    expect = { kind: "in", g: V.gauge - 1, n: 0 };
    save.stock++; save.stocked++; persist(); say("カプセルを 1 個ためました");
  }
  function advance(V, i) {
    var n = i - V.gauge;
    if (!GAME.alive(V)) return say("自機が動かせるときだけ使えます");
    if (n <= 0) return say("光より右のマスだけ選べます");
    if (save.stock < n) return say("ストックが足りません（あと " + (n - save.stock) + " 個）");
    if (expect) return;
    DS.write(GAME.gaugeAddr, i);
    expect = { kind: "out", g: i, used: n, n: 0 };
    save.stock -= n; persist(); say("ストック " + n + " 個で " + jp(i) + " まで進めました");
  }
  function tapCell(V, i) {
    if (i === V.gauge) equip(V);
    else if (i > V.gauge && save.stock > 0) advance(V, i);
    else if (!GAME.alive(V)) say("自機が動かせるときだけ使えます");
    else say(jp(i) + " まであと " + need(V.gauge, i) + " 個");
  }
  function undo() {
    if (expect.kind === "in") save.stock = Math.max(0, save.stock - 1);
    if (expect.kind === "out") save.stock = Math.min(GAME.stockMax, save.stock + expect.used);
    persist();
  }

  function update(V, first) {
    var play = GAME.playing(V), sc = score(V, "sc");
    if (expect) {
      var ok = expect.kind === "equip" ? V.gauge === 0 && GAME.done(V, expect.p, expect.before) : V.gauge === expect.g;
      if (ok) expect = null;
      else if (!GAME.alive(V) || ++expect.n > 8) { undo(); expect = null; say("書き込みが間に合いませんでした"); }
    }
    if (prev) {
      if (play && !prev.play) { sess = { score: 0, stage: 0, deaths: 0 }; save.stock = 0; capsules = 0; persist(); }
      if (play && prev.play && !expect && GAME.alive(V) && prev.alive && (V.gauge === prev.gauge + 1 || (prev.gauge === NC && V.gauge === 1))) capsules++;
      if (play && GAME.dying(V) && prev.alive) {
        var k = String(V.stage), e = eqPrev2 || eqPrev || GAME.eq(V);
        (save.deaths[k] = save.deaths[k] || []).push(V.pos); if (save.deaths[k].length > 40) save.deaths[k].shift();
        save.total++;
        save.hist.unshift({ st: V.stage, pos: V.pos, e: e }); save.hist.length = Math.min(save.hist.length, 8);
        if (sess) sess.deaths++;
        capsules = 0; persist();
      }
      if (prev.play && !play && sess) {
        save.games.unshift({ score: sess.score, stage: sess.stage, deaths: sess.deaths }); save.games.length = Math.min(save.games.length, 6);
        sess = null; save.stock = 0; persist();
      }
    }
    if (play) {
      if (!sess) sess = { score: 0, stage: 0, deaths: 0 };
      sess.score = sc; sess.stage = V.stage;
      var ch = false;
      if (sc > save.best) { save.best = sc; ch = true; }
      if (V.stage + 1 > save.bestStage && V.stage < NS) { save.bestStage = V.stage + 1; ch = true; }
      if (V.stage < NS && V.pos < 0x80 && V.pos > (save.far[V.stage] || 0)) { save.far[V.stage] = V.pos; ch = true; }
      if (ch) persist();
    }
    if (GAME.alive(V)) { eqPrev2 = eqPrev; eqPrev = GAME.eq(V); }
    prev = { play: play, alive: GAME.alive(V), gauge: V.gauge };
  }
  DS.dbg = function () { return { stock: save.stock, expect: expect, msg: msg, total: save.total, hist: save.hist, deaths: save.deaths, far: save.far, capsules: capsules, games: save.games }; };

  // ---- 描画（字は本体フォント．数字は太字で大きく） ----
  function num(str, x, y, size, c, align) {
    var g = DS.g; g.font = "bold " + size + "px 'Menlo','Courier New',monospace"; g.textBaseline = "top"; g.textAlign = align || "left";
    g.fillStyle = DS.COLORS[c] || c; g.fillText(str, x, y); g.textAlign = "left";
  }
  function header(V) {
    var play = GAME.playing(V);
    DS.rect(0, 0, W, 24, "#000");
    DS.sys("SCORE", 4, 1, 8, "c"); num(DS.pad(score(V, "sc"), 7, "0"), 34, 0, 11, "w");
    DS.sys("HI", 4, 12, 8, "r"); num(DS.pad(score(V, "hi"), 7, "0"), 34, 11, 11, "w");
    DS.sys("残機", 96, 2, 10, "c"); num(play ? String(V.lives) : "-", 120, 2, 18, "w");
    DS.sys("STAGE", 146, 1, 8, "c"); num(play && V.stage < NS ? String(V.stage + 1) : "-", 204, 2, 18, "w");
    DS.sys(play ? GAME.stages[V.stage] || "" : "", 146, 12, 8, "g");
    DS.sys("ミス", 250, 2, 10, "c"); num(String(save.total), 314, 2, 12, "w", "right");
    DS.rect(0, 24, W, 1, "#404040");
  }
  function drawGauge(V) {
    var play = GAME.playing(V), ok = GAME.alive(V), p = play ? V.gauge : 0, i, x, y = 28, blink = (DS.tick >> 2) & 1, cw = Math.floor(312 / NC);
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    for (i = 1; i <= NC; i++) {
      x = 4 + (i - 1) * cw;
      var lit = p === i, got = GAME.have(V, i), reach = !lit && i > p && save.stock >= i - p && ok;
      DS.frame(x, y, cw, 66, lit ? (flash > 0 && blink ? "w" : "y") : reach ? "n" : "w", lit ? "#402000" : "#000");
      DS.rect(x + 4, y + 5, cw - 8, 14, lit ? "#fca044" : got ? "#202060" : "#2038ec");
      if (lit || !got) DS.sys(GAME.cells[i - 1][0], x + cw / 2, y + 7, 9, lit ? "k" : "w", "center");
      var st = GAME.status(V, i); num(st[0], x + cw / 2, y + 23, 18, lit && got ? "g" : st[1], "center");
      if (lit) DS.sys(got ? "これ以上不可" : "タッチで装備", x + cw / 2, y + 45, 8, got ? "g" : blink ? "y" : "w", "center");
      else if (play) DS.sys("あと " + need(p, i) + " 個", x + cw / 2, y + 45, 8, reach ? "n" : "g", "center");
      DS.sys(jp(i), x + cw / 2, y + 55, 7, "g", "center");
      DS.hit("cell:" + i, x, y, cw, 66);
    }
    if (flash > 0) flash--;
    y = 98;
    DS.frame(4, y, 196, 38, "w");
    DS.sys("カプセルのストック", 12, y + 5, 10, "c");
    for (i = 0; i < GAME.stockMax; i++) { DS.rect(118 + i * 16, y + 5, 12, 10, i < save.stock ? "#f83800" : "#303030"); DS.rect(120 + i * 16, y + 7, 4, 3, i < save.stock ? "#fca044" : "#404040"); }
    DS.sys(save.stock ? "緑のマスをタッチ → そこまで光が進む" : "光を1つ戻してためる．やられても残る", 12, y + 21, 9, "g");
    var can = ok && V.gauge >= 1 && save.stock < GAME.stockMax;
    DS.frame(204, y, 112, 38, can ? "n" : "d", can ? "#082008" : "#000");
    DS.sys("ためる", 260, y + 6, 13, can ? "w" : "d", "center"); DS.sys("光を1つ戻す", 260, y + 23, 9, can ? "n" : "d", "center");
    DS.hit("stock", 204, y, 112, 38);
    y = 140;
    DS.frame(4, y, 312, 56, "w");
    var h = save.hist[0];
    if (h) {
      DS.sys("やられる直前の装備", 12, y + 5, 10, "r"); DS.sys("STAGE " + (h.st + 1), 118, y + 6, 9, "g");
      DS.sys(GAME.eqText(h.e), 12, y + 21, 10, "w");
      DS.sys(GAME.navi(V, h.e), 12, y + 38, 10, "y");
    } else {
      DS.sys("やられたとき，直前の装備をここに記録します", 12, y + 6, 10, "w");
      DS.sys("光っているマスをタッチ ＝ パワーアップボタンと同じ", 12, y + 22, 10, "g");
      DS.sys("この自機で取ったカプセル " + capsules + " 個", 12, y + 38, 10, "g");
    }
    if (msgT > 0) DS.sys(msg, 160, 200, 11, "y", "center");
    else if (!play) DS.sys("ゲームを始めると使えます", 160, 200, 11, "g", "center");
    else if (h) DS.sys("この自機で取ったカプセル " + capsules + " 個　タッチ装備 " + save.touch + " 回", 160, 200, 10, "g", "center");
  }

  function drawStage(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var play = GAME.playing(V), bx = 104, bw = 180, i, k, y, rh = Math.floor(168 / NS);
    for (i = 0; i < NS; i++) {
      y = 29 + i * rh;
      var here = play && V.stage === i, far = save.far[i] || 0, d = save.deaths[i] || [], max = Math.max(far, here ? V.pos : 0, 1);
      num(String(i + 1), 6, y, 18, here ? "y" : "w");
      DS.sys(GAME.stages[i], 26, y + 5, 9, here ? "y" : "g");
      DS.rect(bx, y + 3, bw, 14, here ? "#fff" : "#7c7c7c"); DS.rect(bx + 1, y + 4, bw - 2, 12, "#000");
      if (far) DS.rect(bx + 1, y + 4, Math.round((bw - 2) * far / max), 12, "#303030");
      if (here) DS.rect(bx + 1, y + 4, Math.round((bw - 2) * Math.min(V.pos, max) / max), 12, "#0058f8");
      for (k = 0; k < d.length; k++) DS.rect(bx + 1 + Math.min(bw - 3, Math.round((bw - 2) * d[k] / max)), y + 4, 2, 12, "#f83800");
      if (here && (DS.tick >> 2) & 1) DS.rect(bx + Math.round((bw - 2) * Math.min(V.pos, max) / max), y + 1, 3, 18, "#f8d878");
      num(far ? String(far) : "-", 302, y + 4, 10, far ? "w" : "d", "right");
      num(String(d.length), 314, y + 4, 10, d.length ? "r" : "d", "right");
    }
    DS.sys("帯の長さ＝その面で自分が進めた最長（区間の数）．灰色＝自己最長，青＝今回，赤＝やられた場所", 6, 199, 7, "g");
    DS.sys("最長", 290, 26, 7, "w", "center"); DS.sys("ミス", 310, 26, 7, "r", "center");
  }

  function drawRecord(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 154, 66, "w");
    DS.sys("自己ベスト", 12, 33, 10, "c"); num(DS.pad(save.best, 7, "0"), 12, 46, 20, "y");
    DS.sys(save.bestStage ? "最高到達 STAGE " + save.bestStage : "最高到達 −", 12, 70, 10, "w");
    DS.sys("ミスの合計 " + save.total + "　ストック " + save.stocked + " 回", 12, 82, 9, "g");
    DS.frame(162, 28, 154, 66, "w");
    DS.sys("最近のゲーム", 170, 33, 10, "c");
    for (var i = 0; i < 4; i++) {
      var gm = save.games[i]; if (!gm) break;
      num(DS.pad(gm.score, 7, "0"), 170, 46 + i * 11, 10, "w"); DS.sys("ST" + (gm.stage + 1) + " ミス" + gm.deaths, 232, 46 + i * 11, 9, "g");
    }
    if (!save.games.length) DS.sys("まだありません", 170, 48, 9, "d");
    DS.frame(4, 98, 312, 114, "w");
    DS.sys("やられる直前の装備（新しい順）", 12, 103, 10, "r");
    for (var k = 0; k < 6; k++) {
      var h = save.hist[k], y = 118 + k * 15; if (!h) break;
      DS.sys("ST" + (h.st + 1), 12, y, 9, "y"); DS.sys(GAME.eqText(h.e), 40, y, 9, "w");
    }
    if (!save.hist.length) DS.sys("まだありません", 12, 120, 9, "d");
    DS.hit("reset", 250, 100, 62, 14); DS.sys("記録を消す", 310, 103, 8, "d", "right");
  }

  var resetArm = 0;
  DS.start({
    assets: {},
    init: function (V) {
      var d = { mode: 0, pstate: 0, lives: 0, stage: 0, pos: 0, gauge: 0, speed: 0, missile: 0, weapon: 0, option: 0, shield: 0, mask: 0, os0: 0, os1: 0, os2: 0,
                sc0: 0, sc1: 0, sc2: 0, hi0: 0, hi1: 0, hi2: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank();
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawGauge, drawStage, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("cell:") === 0) tapCell(DS.V, +id.slice(5));
      else if (id === "stock") stockIn(DS.V);
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { save = blank(); persist(); resetArm = 0; } else { resetArm = DS.tick; say("もう一度タッチすると記録を消します"); tab = 0; } }
    }
  });
})();
