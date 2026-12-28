/* ツインビー 2画面目
 *  POWER  … 今の装備（スピード・ツイン砲・3 方向・バリア・分身），ベルのストック（タッチで使う），やられる直前の装備
 *  BELL   … ベルを撃った回数と「あと何発で何色」の案内（回数の番地 $07C6 と，ROM の色の表から）
 *  RECORD … 自己ベスト，最高ステージ，ステージごとのミス，最近のゲーム
 * 書き込み（ストックだけ）：スピード $81・$82／ツイン砲 $85（と 3 方向 $07C7）／バリア $90・$91・$92．NOTES.md
 */
(function () {
  "use strict";
  var W = 320, H = 240, KEY = "twinbee_ds";
  var TBL = (window.TB_ROM && TB_ROM.bell) || [];             // 0 黄，1 青，2 白，3 赤，4 点滅
  // ベルの種類（効果は実測：probe_pick.py．見た目の色は実測：probe_color.py）
  var BELLS = [["#f8d878", "黄", "得点", "続けて取ると 500→1000→…→10000"], ["#3cbcfc", "青", "スピード", "0.5 段ずつ上がる"],
               ["#ffffff", "白", "ツイン砲", "ショットが 2 列（3 方向とは入れ替え）"], ["#f83800", "赤", "バリア", "敵や弾を防ぐ"], ["#f878f8", "点滅", "分身", "白と赤に点滅するベル"]];
  var TABS = ["POWER", "BELL", "RECORD"], tab = +(DS.q.get("tab") || 0);
  var SP0 = 0x140, SPMAX = 0x700, STMAX = 3;
  function blank() { return { total: 0, best: 0, games: [], hist: [], maxSpeed: 0, bestStage: 0, sdeaths: {}, auto: false }; }
  var save = DS.load(KEY, blank()), prev = null, sess = null, eqPrev = null, eqPrev2 = null, msg = "", msgT = 0, hold = 0;
  var stock = { sp: 0, tw: 0, ba: 0 };
  function persist() { DS.save(KEY, save); }
  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V, p) { return (bcd(V[p + "2"]) * 10000 + bcd(V[p + "1"]) * 100 + bcd(V[p + "0"])) * 100; }      // BCD，下位から．画面の値の 1/100
  function playing(V) { return V.mode === 5; }
  function canWrite(V) { return V.mode === 5 && V.pstate === 2 && !V.dying && V.lives > 0; }       // 自機を動かせるときだけ
  function sp16(V) { return V.speed * 256 + V.spfrac; }
  function spN(v) { return Math.max(0, Math.round((v - SP0) / 0x80)); }                          // 青ベル何個ぶんか
  function eq(V) { return { sp: spN(sp16(V)), tw: V.twin ? 1 : 0, w3: V.way3 ? 1 : 0, ba: V.barrier ? 1 : 0, bu: V.bunshin ? 1 : 0 }; }
  function eqText(e) {
    var s = "スピード +" + e.sp + (e.tw ? "・ツイン砲" : "") + (e.w3 ? "・3 方向" : "") + (e.ba ? "・バリア" : "") + (e.bu ? "・分身" : "");
    return s + (!e.sp && !e.tw && !e.w3 && !e.ba && !e.bu ? "（初期状態）" : "");
  }
  function say(s) { msg = s; msgT = DS.tick; }
  function num(str, x, y, size, c, align) {
    var g = DS.g; g.font = "bold " + size + "px 'Menlo','Courier New',monospace"; g.textBaseline = "top"; g.textAlign = align || "left";
    g.fillStyle = DS.COLORS[c] || c; g.fillText(str, x, y); g.textAlign = "left";
  }
  function update(V) {
    var play = playing(V), sc = score(V, "sc");
    if (prev) {
      if (play && !prev.play) { sess = { score: 0, deaths: 0, stage: 1 }; stock = { sp: 0, tw: 0, ba: 0 }; }
      if (play && prev.play && V.lives === prev.lives - 1) {            // やられた：残機が 1 減った．装備は少し前の値
        var h = eqPrev2 || eqPrev || eq(V); h.st = prev.stage; save.total++; save.hist.unshift(h); save.hist.length = Math.min(save.hist.length, 8);
        save.sdeaths[prev.stage] = (save.sdeaths[prev.stage] || 0) + 1;
        if (sess) sess.deaths++; persist();
      }
      // 「取ったらためる」：ベルの効果が付いた瞬間に元へ戻して，下画面のストックにする（自分の書き込みの直後は見ない）
      if (hold > 0) hold--;
      else if (save.auto && canWrite(V) && prev.ok) {
        var d = sp16(V) - prev.sp;
        if (d === 0x80 && stock.sp < STMAX) { DS.writes([[0x81, prev.sp & 255], [0x82, prev.sp >> 8]]); stock.sp++; hold = 3; say("青ベルをストックに入れた"); }
        else if (V.twin && !prev.twin && stock.tw < STMAX) { DS.writes(prev.way3 ? [[0x85, 0], [0x7C7, 1]] : [[0x85, 0]]); stock.tw++; hold = 3; say("白ベルをストックに入れた"); }
        else if (V.barrier && !prev.barrier && stock.ba < STMAX) { DS.writes([[0x90, 0]]); stock.ba++; hold = 3; say("赤ベルをストックに入れた"); }
      }
      if (prev.play && !play && sess) { save.games.unshift(sess); save.games.length = Math.min(save.games.length, 6); sess = null; persist(); }
    }
    if (play) {
      if (!sess) sess = { score: 0, deaths: 0, stage: 1 };
      sess.score = sc; sess.stage = V.stage;
      var n = spN(sp16(V));
      if (sc > save.best || n > save.maxSpeed || V.stage > save.bestStage) { save.best = Math.max(save.best, sc); save.maxSpeed = Math.max(save.maxSpeed, n); save.bestStage = Math.max(save.bestStage, V.stage); persist(); }
      if (canWrite(V)) { eqPrev2 = eqPrev; eqPrev = eq(V); }
    }
    prev = { play: play, lives: V.lives, stage: V.stage, sp: sp16(V), twin: V.twin, way3: V.way3, barrier: V.barrier, ok: canWrite(V) };
  }
  DS.dbg = function () { return { total: save.total, hist: save.hist, games: save.games, best: save.best, stock: stock, msg: msg, auto: save.auto, sdeaths: save.sdeaths, bestStage: save.bestStage }; };

  // ストックを使う：ベルを取ったときにゲームが書く値と同じものを書く
  function use(kind, V) {
    if (!stock[kind]) return say("ストックがありません");
    if (!canWrite(V)) return say("いまは使えません");
    if (kind === "sp") {
      var cur = sp16(V); if (cur >= SPMAX) return say("スピードはもう最高です");
      var nv = Math.min(SPMAX, cur + 0x80); DS.writes([[0x81, nv & 255], [0x82, nv >> 8]]); say("スピードアップ！");
    } else if (kind === "tw") {
      if (V.twin) return say("ツイン砲はもう付いています");
      DS.writes([[0x7C7, 0], [0x85, 1]]); say("ツイン砲！");
    } else {
      if (V.barrier) return say("バリアはもう付いています");
      if (V.bunshin) return say("分身中はバリアを付けられません");
      DS.writes([[0x91, 0], [0x92, 0], [0x90, 1]]); say("バリア！");
    }
    stock[kind]--; hold = 3;
  }

  function header(V) {
    var play = playing(V);
    DS.rect(0, 0, W, 24, "#000");
    DS.sys("SCORE", 4, 1, 8, "c"); num(DS.pad(score(V, "sc"), 7, " "), 36, 0, 11, "w");
    DS.sys("HI", 4, 12, 8, "r"); num(DS.pad(score(V, "hi"), 7, " "), 36, 11, 11, "w");
    DS.sys("残機", 100, 2, 10, "c"); num(play ? String(V.lives) : "-", 124, 2, 18, "w");
    DS.sys("STAGE", 160, 2, 8, "c"); num(play ? String(V.stage) : "-", 194, 2, 18, "y");
    DS.sys("ミス", 250, 2, 10, "c"); num(String(save.total), 314, 2, 12, "w", "right");
    DS.rect(0, 24, W, 1, "#404040");
  }
  function bell(x, y, c) { var g = DS.g; g.fillStyle = c; g.beginPath(); g.arc(x + 6, y + 5, 5, 3.14, 0); g.fill(); g.fillRect(x, y + 5, 12, 4); g.fillRect(x + 4, y + 9, 4, 2); }
  function bellCol(k) { return k === 4 ? ((DS.tick >> 2) & 1 ? "#f83800" : "#ffffff") : BELLS[k][0]; }
  function drawPower(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var play = playing(V), i, n = play ? spN(sp16(V)) : 0;
    DS.frame(4, 27, 312, 34, "w");
    DS.sys("スピード", 12, 31, 10, "c"); num(play ? "+" + n : "-", 62, 29, 16, "w");
    for (i = 0; i < 12; i++) DS.rect(98 + i * 18, 33, 15, 9, play && i < n ? (i >= 8 ? "#f83800" : "#3cbcfc") : "#303030");
    DS.sys("青ベル 1 個で 1 目盛り（0.5 段）．やられると 0 に戻る．最高 +12", 12, 47, 8, "g");
    var cells = [["ツイン砲", play && V.twin, "y"], ["3 方向", play && V.way3, "o"], ["バリア", play && V.barrier, "r"], ["分身", play && V.bunshin, "p"]];
    for (i = 0; i < 4; i++) {
      var c = cells[i], x = 4 + i * 78;
      DS.frame(x, 63, 76, 26, c[1] ? c[2] : "w", c[1] ? "#202020" : "#000");
      DS.sys(c[0], x + 8, 66, 9, "c"); num(c[1] ? "ON" : "--", x + 68, 73, 12, c[1] ? c[2] : "d", "right");
    }
    // ストック
    DS.frame(4, 91, 312, 62, "y");
    DS.sys("ベルのストック", 12, 95, 10, "y"); DS.sys("やられても残る．タッチで使う（各 " + STMAX + " 個まで）", 96, 96, 8, "g");
    var ks = [["sp", 1, "スピード"], ["tw", 2, "ツイン砲"], ["ba", 3, "バリア"]];
    for (i = 0; i < 3; i++) {
      var k = ks[i], bx = 10 + i * 76, has = stock[k[0]] > 0;
      DS.frame(bx, 108, 72, 28, has ? "w" : "d", has ? "#102030" : "#000");
      bell(bx + 6, 115, has ? BELLS[k[1]][0] : "#404040"); DS.sys(k[2], bx + 22, 111, 9, has ? "w" : "d"); num("×" + stock[k[0]], bx + 64, 121, 12, has ? "y" : "d", "right");
      DS.hit("use:" + k[0], bx, 108, 72, 28);
    }
    DS.frame(240, 108, 72, 28, save.auto ? "n" : "w", save.auto ? "#083008" : "#000");
    DS.sys("取ったらためる", 276, 111, 8, "w", "center"); num(save.auto ? "ON" : "OFF", 276, 121, 12, save.auto ? "n" : "g", "center"); DS.hit("auto", 240, 108, 72, 28);
    if (msg && DS.tick - msgT < 40) DS.sys(msg, 160, 139, 10, "y", "center");
    else DS.sys(save.auto ? "青・白・赤のベルを取ると，付けずにストックへ入ります" : "「取ったらためる」を ON にすると，取ったベルをためられます", 160, 140, 8, "g", "center");
    DS.frame(4, 155, 312, 57, "w");
    DS.sys("やられる直前の装備", 12, 159, 10, "r");
    if (save.hist.length) {
      DS.sys(eqText(save.hist[0]), 12, 174, 10, "w");
      var h = save.hist[0], lack = [];
      if (play) { if (n < h.sp) lack.push("青ベル×" + (h.sp - n)); if (h.tw && !V.twin) lack.push("白ベル"); if (h.w3 && !V.way3) lack.push("3 方向"); if (h.ba && !V.barrier) lack.push("赤ベル"); if (h.bu && !V.bunshin) lack.push("点滅ベル"); }
      DS.sys(!play ? "" : lack.length ? "元に戻すには：" + lack.join("・") : "直前の装備まで戻りました！", 12, 190, 10, "y");
    } else DS.sys("やられたとき，直前の装備をここに記録します", 12, 176, 10, "g");
  }
  function drawBell(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    var play = playing(V), c = V.bellc & 31, i;
    DS.frame(4, 27, 312, 92, "w");
    DS.sys("ベルを撃った回数", 12, 31, 10, "c"); num(String(c), 104, 28, 18, "y"); DS.sys("回目まで済み（黄ベルを取る・ベルを落とすと 0 に戻る）", 132, 35, 7, "g");
    // 32 マスの帯：i 回目に撃ったベルが何色になるか
    for (i = 1; i <= 31; i++) {
      var k = i === 31 ? -1 : (TBL[i] || 0), x = 10 + (i - 1) * 9.7, on = i === c;
      DS.rect(Math.round(x), 51, 8, 12, k < 0 ? "#7c7c7c" : k ? bellCol(k) : (i <= c ? "#504018" : "#a08030"));
      if (i <= c) DS.rect(Math.round(x), 51, 8, 12, "rgba(0,0,0,.55)");
      if (on) DS.rect(Math.round(x) - 1, 65, 10, 2, "#fff");
      if (i % 5 === 0 || i === 31) num(String(i), Math.round(x) + 4, 68, 7, "g", "center");
    }
    // あと何発で何色
    var y = 79, shown = 0;
    for (i = c + 1; i <= 31 && shown < 3; i++) {
      var kk = i === 31 ? -1 : (TBL[i] || 0); if (!kk) continue;
      var x2 = 12 + shown * 102;
      num("あと" + (i - c) + "発", x2, y, 10, shown ? "w" : "y");
      if (kk < 0) DS.sys("ハチに変わる", x2, y + 14, 9, "g");
      else {
        bell(x2, y + 14, bellCol(kk)); DS.sys(BELLS[kk][1] + "＝" + BELLS[kk][2], x2 + 16, y + 14, 9, BELLS[kk][0]);
        var ng = !play ? "" : kk === 2 && (V.twin || V.way3) ? "いまは黄色になる" : kk === 3 && (V.barrier || V.bunshin) ? "いまは黄色になる" : kk === 4 && (V.barrier || V.bunshin) ? "いまは黄色になる" : "";
        if (ng) DS.sys(ng, x2 + 16, y + 26, 7, "o");
      }
      shown++;
    }
    DS.frame(4, 121, 312, 91, "w");
    DS.sys("色と効果（この ROM で実測）", 12, 124, 9, "c");
    for (i = 0; i < BELLS.length; i++) {
      var yy = 135 + i * 10; bell(12, yy - 2, bellCol(i));
      DS.sys(BELLS[i][1], 28, yy, 9, BELLS[i][0]); DS.sys(BELLS[i][2], 52, yy, 9, "w"); DS.sys(BELLS[i][3], 104, yy + 1, 8, "g");
    }
    DS.sys("回数は画面のベル全部で共通．色つきは，もう 1 発当てると黄色に戻る", 12, 198, 7, "g");
    DS.sys("白はツイン砲か 3 方向，赤と点滅はバリアか分身があると出ない（黄色になる）", 12, 189, 7, "o");
  }
  var resetArm = 0;
  function drawRecord(V) {
    DS.rect(0, 25, W, H - 25 - DS.TAB_H, "#000");
    DS.frame(4, 28, 154, 62, "w"); DS.sys("自己ベスト", 12, 32, 10, "c"); num(String(save.best), 12, 44, 18, "y");
    DS.sys("最高ステージ " + (save.bestStage || "−") + "　最高スピード +" + save.maxSpeed, 12, 66, 8, "w"); DS.sys("ミスの合計 " + save.total, 12, 77, 8, "g");
    DS.frame(162, 28, 154, 62, "w"); DS.sys("最近のゲーム", 170, 32, 10, "c");
    for (var i = 0; i < 4; i++) { var gm = save.games[i]; if (!gm) break; num(DS.pad(gm.score, 7), 170, 45 + i * 11, 10, "w"); DS.sys("ST" + (gm.stage || 1) + " ミス" + gm.deaths, 232, 45 + i * 11, 9, "g"); }
    if (!save.games.length) DS.sys("まだありません", 170, 48, 9, "d");
    DS.frame(4, 92, 312, 44, "w"); DS.sys("ステージごとのミス", 12, 95, 9, "r");
    var max = 1, a; for (a = 1; a <= 10; a++) max = Math.max(max, save.sdeaths[a] || 0);
    for (a = 1; a <= 10; a++) { var n = save.sdeaths[a] || 0, x = 110 + (a - 1) * 20; DS.rect(x, 124 - Math.round(18 * n / max), 14, Math.round(18 * n / max), "#f83800"); DS.rect(x, 124, 14, 1, "#7c7c7c"); num(String(a), x + 7, 126, 7, "g", "center"); if (n) num(String(n), x + 7, 96, 7, "w", "center"); }
    DS.frame(4, 138, 312, 74, "w"); DS.sys("やられる直前の装備（新しい順）", 12, 141, 9, "r");
    for (var k = 0; k < 4; k++) { if (!save.hist[k]) break; DS.sys((save.hist[k].st ? "ST" + save.hist[k].st + "  " : "") + eqText(save.hist[k]), 12, 155 + k * 13, 9, "w"); }
    if (!save.hist.length) DS.sys("まだありません", 12, 157, 9, "d");
    var arm = resetArm && DS.tick - resetArm < 45;
    DS.hit("reset", 250, 139, 62, 14); DS.sys(arm ? "もう一度で消す" : "記録を消す", 310, 142, 8, arm ? "r" : "d", "right");
  }
  DS.start({
    assets: {},
    init: function (V) {
      var d = { mode: 0, lives: 0, dying: 0, pstate: 0, spfrac: 0x40, speed: 1, twin: 0, barrier: 0, bwear: 0, bunshin: 0, way3: 0, bellc: 0, stage: 1, sc0: 0, sc1: 0, sc2: 0, hi0: 0, hi1: 0, hi2: 0 };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = blank();
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
      if (DS.q.get("auto")) save.auto = true;
      try { var st = JSON.parse(DS.q.get("stock") || "null"); if (st) stock = st; } catch (e) {}
    },
    update: update,
    draw: function (g, V) { [drawPower, drawBell, drawRecord][tab](V); header(V); DS.tabs(TABS, tab); },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("use:") === 0) use(id.slice(4), DS.V);
      else if (id === "auto") { save.auto = !save.auto; persist(); }
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { var a = save.auto; save = blank(); save.auto = a; persist(); resetArm = 0; } else resetArm = DS.tick; }
    }
  });
})();
