/* グラディウス（アルキメンデス編） 2画面目
 *  GAUGE  … パワーアップゲージを大きく表示．光っている所をタッチすると装備が付く（メモリへ書く）．
 *            カプセルのストック（光を1つ戻してためておき，あとで好きな所まで光を進める）．やられる直前の装備と復活ナビ
 *  STAGE  … 7 面の帯：今の位置，復活地点，やられた場所の印
 *  RECORD … 自己ベスト，面ごとのミス，最近のゲーム，やられる直前の装備の履歴
 * 書き込みの中身はゲーム自身のパワーアップ処理（$899A〜）と同じ（くわしくは NOTES.md）
 */
(function () {
  "use strict";
  var W = 320, H = 240, ROM = window.GR_ROM || { len: [14, 14, 14, 14, 14, 14, 14] };
  var A = { gauge: 0x42, speed: 0x40, missile: 0x41, weapon: 0x44, option: 0x45, shield: 0x46 };
  var CELLS = ["SPEED UP", "MISSILE", "DOUBLE", "LASER", "OPTION", "?"];
  var CELLJ = ["スピードアップ", "ミサイル", "ダブル", "レーザー", "オプション", "バリア"];
  var STAGES = ["火山", "ストーンヘンジ", "モアイ", "逆火山", "触手", "細胞", "要塞"];
  var STOCK_MAX = 3, KEY = "gradius_ds";
  var TABS = ["GAUGE", "STAGE", "RECORD"], tab = +(DS.q.get("tab") || 0);
  function blank() { return { deaths: {}, total: 0, best: 0, bestStage: 0, games: [], hist: [], stock: 0, touch: 0, stocked: 0 }; }
  var save = DS.load(KEY, blank());
  var prev = null, eqPrev = null, eqPrev2 = null, sess = null, expect = null, msg = "", msgT = 0, flash = 0, capsules = 0;

  function persist() { DS.save(KEY, save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V, p) { return (bcd(V[p + "2"]) * 10000 + bcd(V[p + "1"]) * 100 + bcd(V[p + "0"])) * 10; }
  function playing(V) { return V.mode === 5 && V.lives < 0x80; }
  function alive(V) { return playing(V) && V.pstate === 1; }
  function eq(V) { return { sp: V.speed, ms: V.missile, wp: V.weapon, op: V.option, sh: V.shield, g: V.gauge }; }
  function pos(V) { return V.posh * 256 + V.posl; }
  function stageLen(s) { return (ROM.len[s] || 14) * 256; }
  function boss(V) { return V.phase > 0x80 && V.phase < 0xA0; }
  // 光が p のとき，マス i（1〜6）まであと何個か
  function need(p, i) { return i > p ? i - p : i + 6 - p; }
  // ゲームが「もう付いている」として受け付けない装備か
  function have(V, i) {
    return (i === 2 && V.missile) || (i === 3 && V.weapon === 2) || (i === 4 && V.weapon === 1) || (i === 5 && V.option >= 2) || (i === 6 && V.shield) ? true : false;
  }

  // ---- 書き込み ----
  // 光っている所の装備を付ける：ゲージを消す → 装備の値（今の値から計算した絶対値）の順
  function equip(V) {
    var p = V.gauge, w;
    if (!alive(V)) return say("自機が動かせるときだけ使えます");
    if (p < 1 || p > 6) return say("カプセルを取ると光ります");
    if (have(V, p)) return say(CELLJ[p - 1] + " はもう付いています");
    if (expect) return;
    w = p === 1 ? [A.speed, V.speed + 1] : p === 2 ? [A.missile, 1] : p === 3 ? [A.weapon, 2] : p === 4 ? [A.weapon, 1] : p === 5 ? [A.option, V.option + 1] : [A.shield, 5];
    DS.writes([[A.gauge, 0], w]);
    expect = { kind: "equip", g: 0, a: w, n: 0 }; flash = 10; save.touch++; persist();
    say(CELLJ[p - 1] + " を付けました");
  }
  function stockIn(V) {
    if (!alive(V)) return say("自機が動かせるときだけ使えます");
    if (V.gauge < 1) return say("ためるカプセルがありません");
    if (save.stock >= STOCK_MAX) return say("ストックは " + STOCK_MAX + " 個までです");
    if (expect) return;
    DS.write(A.gauge, V.gauge - 1);
    expect = { kind: "in", g: V.gauge - 1, from: V.gauge, n: 0 };
    save.stock++; save.stocked++; persist(); say("カプセルを 1 個ためました");
  }
  function advance(V, i) {
    var p = V.gauge, n = i - p;
    if (!alive(V)) return say("自機が動かせるときだけ使えます");
    if (n <= 0) return say("光より右のマスだけ選べます");
    if (save.stock < n) return say("ストックが足りません（あと " + (n - save.stock) + " 個）");
    if (expect) return;
    DS.write(A.gauge, i);
    expect = { kind: "out", g: i, from: p, used: n, n: 0 };
    save.stock -= n; persist(); say("ストック " + n + " 個で " + CELLJ[i - 1] + " まで進めました");
  }
  function tapCell(V, i) {
    if (i === V.gauge) equip(V);
    else if (i > V.gauge && save.stock > 0) advance(V, i);
    else if (!alive(V)) say("自機が動かせるときだけ使えます");
    else say(CELLJ[i - 1] + " まであと " + need(V.gauge, i) + " 個");
  }

  function update(V, first) {
    var play = playing(V), sc = score(V, "sc");
    // 書き込みの確認（届かなかったら 1 回だけやり直し，だめならストックの勘定を戻す）
    if (expect) {
      var ok = V.gauge === expect.g && (!expect.a || V[expect.a[0] === A.speed ? "speed" : expect.a[0] === A.missile ? "missile" : expect.a[0] === A.weapon ? "weapon" : expect.a[0] === A.option ? "option" : "shield"] >= expect.a[1] || (expect.a && expect.a[0] === A.weapon && V.weapon === expect.a[1]));
      if (expect.a && expect.a[0] === A.weapon) ok = V.gauge === expect.g && V.weapon === expect.a[1];
      if (ok || !alive(V)) {
        if (!ok && expect.kind === "in") save.stock = Math.max(0, save.stock - 1);
        if (!ok && expect.kind === "out") save.stock = Math.min(STOCK_MAX, save.stock + expect.used);
        if (!ok) { persist(); say("書き込みが間に合いませんでした"); }
        expect = null;
      } else if (++expect.n > 8) {
        if (expect.kind === "in") save.stock = Math.max(0, save.stock - 1);
        if (expect.kind === "out") save.stock = Math.min(STOCK_MAX, save.stock + expect.used);
        persist(); expect = null; say("書き込めませんでした");
      }
    }
    if (prev) {
      // ゲーム開始
      if (play && !prev.play) { sess = { score: 0, stage: 0, loop: 0, deaths: 0 }; save.stock = 0; capsules = 0; persist(); }
      // カプセルを取った（光が 1 つ進んだ）
      if (play && prev.play && !expect && V.pstate === 1 && prev.pstate === 1 && (V.gauge === prev.gauge + 1 || (prev.gauge === 6 && V.gauge === 1))) capsules++;
      // やられた：自機の状態が 1→2．直前の装備は 2 回前の値（やられた瞬間の値はまだ残っているが念のため）
      if (play && V.pstate === 2 && prev.pstate === 1) {
        var k = String(V.stage), e = eqPrev2 || eqPrev || eq(V);
        (save.deaths[k] = save.deaths[k] || []).push(pos(V)); if (save.deaths[k].length > 40) save.deaths[k].shift();
        save.total++;
        save.hist.unshift({ st: V.stage, lp: V.loop, pos: pos(V), e: e }); save.hist.length = Math.min(save.hist.length, 8);
        if (sess) sess.deaths++;
        capsules = 0; persist();
      }
      // ゲームオーバー（残機が $FF）またはプレイ終了
      if (prev.play && !play && sess) {
        save.games.unshift({ score: sess.score, stage: sess.stage, loop: sess.loop, deaths: sess.deaths }); save.games.length = Math.min(save.games.length, 6);
        sess = null; save.stock = 0; persist();
      }
    }
    if (play) {
      if (!sess) sess = { score: 0, stage: 0, loop: 0, deaths: 0 };
      sess.score = sc; sess.stage = V.stage; sess.loop = V.loop;
      var reach = V.loop * 7 + V.stage + 1;
      if (sc > save.best || reach > save.bestStage) { save.best = Math.max(save.best, sc); save.bestStage = Math.max(save.bestStage, reach); persist(); }
    }
    if (V.pstate === 1) { eqPrev2 = eqPrev; eqPrev = eq(V); }
    prev = { play: play, pstate: V.pstate, gauge: V.gauge };
  }
  DS.dbg = function () { return { stock: save.stock, expect: expect, msg: msg, total: save.total, hist: save.hist, deaths: save.deaths, capsules: capsules, games: save.games }; };

  // ---- 描画 ----
  function big(str, x, y, c, s) { var g = DS.g; s = s || 2; g.save(); g.translate(x, y); g.scale(s, s); DS.text(str, 0, 0, c); g.restore(); }
  function cbig(str, cx, y, c, s) { s = s || 2; big(str, Math.round(cx - DS.textW(str) * s / 2), y, c, s); }
  function label(i, x, y, c, s) {      // ゲージの見出しの絵（32×8）を色つきで
    var g = DS.g, im = DS.img.labels; s = s || 1;
    if (!im || !im.naturalWidth) { DS.sys(CELLS[i], x, y - 1, 8, c); return; }
    var t = document.createElement("canvas"); t.width = 32; t.height = 8; var x2 = t.getContext("2d");
    x2.drawImage(im, i * 32, 0, 32, 8, 0, 0, 32, 8); x2.globalCompositeOperation = "source-in"; x2.fillStyle = DS.COLORS[c] || c; x2.fillRect(0, 0, 32, 8);
    g.drawImage(t, x, y, 32 * s, 8 * s);
  }
  function header(V) {
    DS.rect(0, 0, W, 24, "#000");
    DS.text("SC", 4, 3, "c"); DS.text(DS.pad(score(V, "sc"), 7, "0"), 24, 3, "w");
    DS.text("HI", 4, 13, "r"); DS.text(DS.pad(score(V, "hi"), 7, "0"), 24, 13, "w");
    DS.sys("残機", 92, 2, 10, "c"); big(playing(V) ? String(V.lives) : "-", 116, 4, "w");
    DS.text("STAGE", 142, 3, "c"); big(playing(V) ? String(V.stage + 1) : "-", 186, 4, "w");
    if (V.loop) DS.sys((V.loop + 1) + "周目", 204, 12, 9, "y");
    DS.sys(STAGES[V.stage] || "", 142, 13, 9, "g");
    DS.sys("ミス", 250, 2, 10, "c"); DS.text(DS.pad(save.total, 4), 276, 4, "w");
    if (playing(V) && boss(V)) DS.sys("ボス戦", 250, 13, 9, (DS.tick >> 2) & 1 ? "r" : "y");
    DS.rect(0, 24, W, 1, "#404040");
  }
  function cellStatus(V, i) {          // マスの下に出す今の状態
    if (i === 1) return ["X" + V.speed, V.speed ? "w" : "d"];
    if (i === 2) return [V.missile ? "ON" : "--", V.missile ? "w" : "d"];
    if (i === 3) return [V.weapon === 2 ? "ON" : "--", V.weapon === 2 ? "w" : "d"];
    if (i === 4) return [V.weapon === 1 ? "ON" : "--", V.weapon === 1 ? "w" : "d"];
    if (i === 5) return [V.option + "/2", V.option ? "w" : "d"];
    return [V.shield ? String(V.shield) : "--", V.shield ? "c" : "d"];
  }
  function drawPower(V) {
    var ok = alive(V), p = ok || playing(V) ? V.gauge : 0, i, x, y = 28, blink = (DS.tick >> 2) & 1;
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    for (i = 1; i <= 6; i++) {
      x = 4 + (i - 1) * 52;
      var lit = p === i, got = have(V, i), reach = !lit && i > p && save.stock >= i - p && ok;
      DS.frame(x, y, 52, 66, lit ? (flash > 0 && blink ? "w" : "y") : reach ? "n" : "w", lit ? "#402000" : "#000");
      DS.rect(x + 4, y + 5, 44, 14, lit ? "#fca044" : got ? "#202060" : "#2038ec");
      if (i === 6) DS.sys("?", x + 26, y + 6, 11, lit ? "k" : "w", "center");
      else if (!(got && !lit)) label(i - 1, x + 10, y + 8, lit ? "k" : "w");
      var st = cellStatus(V, i); cbig(st[0], x + 26, y + 25, lit && got ? "g" : st[1]);
      if (lit) DS.sys(got ? "装備ずみ" : "タッチで装備", x + 26, y + 47, 8, got ? "g" : blink ? "y" : "w", "center");
      else if (playing(V)) DS.sys("あと " + need(p, i) + " 個", x + 26, y + 47, 8, reach ? "n" : "g", "center");
      DS.sys(CELLJ[i - 1], x + 26, y + 56, 7, "g", "center");
      DS.hit("cell:" + i, x, y, 52, 66);
    }
    if (flash > 0) flash--;
    // ストック
    y = 98;
    DS.frame(4, y, 196, 38, "w");
    DS.sys("カプセルのストック", 12, y + 5, 10, "c");
    for (i = 0; i < STOCK_MAX; i++) { DS.rect(118 + i * 16, y + 5, 12, 10, i < save.stock ? "#f83800" : "#303030"); DS.rect(120 + i * 16, y + 7, 4, 3, i < save.stock ? "#fca044" : "#404040"); }
    DS.sys(save.stock ? "緑のマスをタッチ → そこまで光が進む" : "光を1つ戻してためる．やられても残る", 12, y + 21, 9, "g");
    var can = ok && V.gauge >= 1 && save.stock < STOCK_MAX;
    DS.frame(204, y, 112, 38, can ? "n" : "d", can ? "#082008" : "#000");
    DS.sys("ためる", 260, y + 6, 13, can ? "w" : "d", "center"); DS.sys("光を1つ戻す", 260, y + 23, 9, can ? "n" : "d", "center");
    DS.hit("stock", 204, y, 112, 38);
    // 直前の装備と復活ナビ
    y = 140;
    DS.frame(4, y, 312, 56, "w");
    var h = save.hist[0];
    if (h) {
      DS.sys("やられる直前の装備", 12, y + 5, 10, "r");
      DS.sys("STAGE " + (h.st + 1) + "（" + Math.min(99, Math.round(h.pos * 100 / stageLen(h.st))) + "%）", 118, y + 6, 9, "g");
      eqLine(h.e, 12, y + 20);
      DS.sys(navi(V, h.e), 12, y + 38, 10, "y");
    } else {
      DS.sys("やられたとき，直前の装備をここに記録します", 12, y + 6, 10, "w");
      DS.sys("光っているマスをタッチ ＝ パワーアップボタン（B）と同じ", 12, y + 22, 10, "g");
      DS.sys("この自機で取ったカプセル " + capsules + " 個", 12, y + 38, 10, "g");
    }
    if (msgT > 0) { DS.rect(0, 198, W, 15, "#000"); DS.sys(msg, 160, 200, 11, "y", "center"); }
    else if (!playing(V)) DS.sys("ゲームを始めると使えます", 160, 200, 11, "g", "center");
    else if (h) DS.sys("この自機で取ったカプセル " + capsules + " 個　タッチ装備 " + save.touch + " 回", 160, 200, 10, "g", "center");
  }
  function eqLine(e, x, y) {
    DS.sys("速さ", x, y, 9, "c"); DS.text(String(e.sp), x + 20, y + 1, "w");
    DS.sys("ミサイル", x + 34, y, 9, "c"); DS.sys(e.ms ? "○" : "−", x + 72, y, 9, e.ms ? "w" : "d");
    DS.sys(e.wp === 1 ? "レーザー" : e.wp === 2 ? "ダブル" : "ノーマル", x + 90, y, 9, e.wp ? "y" : "g");
    DS.sys("オプション", x + 136, y, 9, "c"); DS.text(String(e.op), x + 184, y + 1, "w");
    DS.sys("バリア", x + 198, y, 9, "c"); DS.text(String(e.sh), x + 228, y + 1, e.sh ? "w" : "d");
    DS.sys("ゲージ", x + 244, y, 9, "c"); DS.text(String(e.g), x + 274, y + 1, "w");
  }
  // 復活ナビ：直前の装備に戻すまでに足りないものと，次に取るべきもの
  function navi(V, e) {
    var lack = [], n = 0;
    if (V.speed < e.sp) { lack.push("速さ×" + (e.sp - V.speed)); n += (e.sp - V.speed) * 1; }
    if (e.ms && !V.missile) { lack.push("ミサイル"); n += 2; }
    if (e.op > V.option) { lack.push("オプション×" + (e.op - V.option)); n += (e.op - V.option) * 5; }
    if (e.wp && V.weapon !== e.wp) { lack.push(e.wp === 1 ? "レーザー" : "ダブル"); n += e.wp === 1 ? 4 : 3; }
    if (!lack.length) return "直前の装備まで戻りました！";
    return "復活ナビ：" + lack.join("・") + "（カプセル " + n + " 個ぶん）";
  }

  function drawStage(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var bx = 92, bw = 196, i, k, y, maxLen = 14 * 256;
    for (i = 0; i < 7; i++) {
      y = 29 + i * 24;
      var here = playing(V) && V.stage === i, len = stageLen(i), w = Math.round(bw * len / maxLen), d = save.deaths[i] || [];
      big(String(i + 1), 6, y + 2, here ? "y" : "w");
      DS.sys(STAGES[i], 26, y + 4, 9, here ? "y" : "g");
      DS.rect(bx, y + 3, w, 12, here ? "#fff" : "#7c7c7c"); DS.rect(bx + 1, y + 4, w - 2, 10, "#000");
      for (k = 0; k <= 8; k += 2) if (k * 256 < len) DS.rect(bx + Math.round(bw * k * 256 / maxLen), y + 14, 1, 4, "#3cbcfc");      // 復活地点
      DS.rect(bx + w, y + 3, 10, 12, i === 6 ? "#f878f8" : "#f83800"); DS.sys(i === 6 ? "核" : "ボ", bx + w + 1, y + 4, 8, "k");
      if (here) { var px = boss(V) ? w : Math.min(w, Math.round(bw * pos(V) / maxLen)); DS.rect(bx + 1, y + 4, Math.max(0, px - 1), 10, "#0058f8"); }
      for (k = 0; k < d.length; k++) DS.rect(bx + Math.min(w - 1, Math.round(bw * d[k] / maxLen)), y + 4, 1, 10, "#f83800");
      if (here && (DS.tick >> 2) & 1) { var px2 = boss(V) ? w + 3 : Math.min(w, Math.round(bw * pos(V) / maxLen)); DS.rect(bx + px2 - 1, y + 1, 3, 16, "#f8d878"); }
      DS.text(DS.pad(d.length, 2), 302, y + 5, d.length ? "r" : "d");
    }
    DS.sys("ミス", 300, 198, 8, "r");
    DS.rect(8, 201, 1, 8, "#f83800"); DS.sys("やられた場所", 12, 199, 9, "g");
    DS.rect(80, 205, 1, 4, "#3cbcfc"); DS.sys("復活地点", 84, 199, 9, "g");
    DS.rect(134, 200, 3, 10, "#f8d878"); DS.sys("いまの位置", 140, 199, 9, "g");
    if (playing(V)) DS.sys(Math.min(100, Math.round(pos(V) * 100 / stageLen(V.stage))) + "%", 200, 199, 9, "y");
  }

  function drawRecord(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 154, 66, "w");
    DS.sys("自己ベスト", 12, 33, 10, "c"); big(DS.pad(save.best, 7, "0"), 12, 47, "y");
    var b = save.bestStage;
    DS.sys(b ? "最高到達 " + (b > 7 ? Math.ceil(b / 7) + "周目 " : "") + "STAGE " + ((b - 1) % 7 + 1) : "最高到達 −", 12, 70, 10, "w");
    DS.sys("ミスの合計 " + save.total + "　ストック " + save.stocked + " 回", 12, 82, 9, "g");
    DS.frame(162, 28, 154, 66, "w");
    DS.sys("最近のゲーム", 170, 33, 10, "c");
    for (var i = 0; i < 4; i++) {
      var gm = save.games[i]; if (!gm) break;
      DS.text(DS.pad(gm.score, 7, "0"), 170, 47 + i * 11, "w"); DS.sys("ST" + (gm.stage + 1) + (gm.loop ? "(" + (gm.loop + 1) + "周)" : "") + " ミス" + gm.deaths, 232, 46 + i * 11, 9, "g");
    }
    if (!save.games.length) DS.sys("まだありません", 170, 48, 9, "d");
    DS.frame(4, 98, 312, 114, "w");
    DS.sys("やられる直前の装備（新しい順）", 12, 103, 10, "r");
    for (var k = 0; k < 6; k++) {
      var h = save.hist[k], y = 118 + k * 15; if (!h) break;
      DS.sys("ST" + (h.st + 1) + " " + Math.min(99, Math.round(h.pos * 100 / stageLen(h.st))) + "%", 12, y, 9, "y");
      var e = h.e;
      DS.sys("速さ" + e.sp + (e.ms ? "・ミサイル" : "") + (e.wp === 1 ? "・レーザー" : e.wp === 2 ? "・ダブル" : "") + (e.op ? "・オプション" + e.op : "") + (e.sh ? "・バリア" + e.sh : "") + (e.g ? "　ゲージ" + e.g : ""), 62, y, 9, "w");
    }
    if (!save.hist.length) DS.sys("まだありません", 12, 120, 9, "d");
    DS.hit("reset", 250, 100, 62, 14); DS.sys("記録を消す", 310, 103, 8, "d", "right");
  }

  var resetArm = 0;
  DS.start({
    assets: { font: "assets/font.png", labels: "assets/labels.png" },
    font: { rows: ["0123456789GAMEOV", DS.tag === "us" ? "RLYSCTDKNHIUF" : "RLYSCTDKNHIUWX"], daku: "none" },
    init: function (V) {
      var d = { mode: 0, pstate: 0, player: 0, lives: 0, stage: 0, loop: 0, phase: 0, posh: 0, posl: 0, gauge: 0, speed: 0, missile: 0, weapon: 0, option: 0, shield: 0,
                sc0: 0, sc1: 0, sc2: 0, hi0: 0, hi1: 0, hi2: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank();
      ["deaths", "games", "hist"].forEach(function (k) { if (!save[k]) save[k] = blank()[k]; });
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawPower, drawStage, drawRecord][tab](V);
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
