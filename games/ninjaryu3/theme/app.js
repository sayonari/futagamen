/* 忍者龍剣伝III 黄泉の方船 2画面目
 *  ニンジュツ … 体力・ボスの体力・忍力（いま／最大）・剣の強化，忍術のストック（手に入れたことのある忍術をためておき，タッチでその忍術にする）
 *  ステージ   … 章と場面の一覧，章ごとのやられた回数
 *  きろく     … 記録
 * 忍術の持ち替え：このゲームは忍術の番号（$9F）を書くだけでは画面上部の絵も術の弾も変わらない．
 * そこで，その忍術のアイテムを自機の位置に出現させ，ゲーム自身に「取った」処理をさせる（スーパーマリオのストックと同じやり方）．
 *   アイテムの枠 X（0〜3）について  $03E2+X＝種類，$051A+X＝X 座標，$0592+X＝Y 座標，最後に $04EA+X＝$81（出現）
 * 「ここから下は共通」より下は 1作目と同じ．
 */
(function () {
  "use strict";
  // エリア番号（$5F）→ 画面上部のステージ表示（0〜47 を書いて全部読んだ実測）
  var AREA = ["1-1A", "1-1B", "1-1C", "1-2A", "2-1A", "2-2A", "2-2B", "2-2C", "2-2D", "2-3A", "3-1A", "3-2A", "3-2B", "3-2C", "3-2D", "3-3A", "4-1A", "4-2A", "4-2B", "4-2C", "4-3A", "5-1A", "5-1B", "5-1C", "5-2A", "5-2B", "5-2C", "5-2D", "5-2E", "5-3A", "6-1A", "6-1B", "6-1C", "6-2A", "6-2B", "6-3A", "7-1A", "7-2A", "7-2B", "7-2C", "7-2D", "7-3A", "7-3B", "7-3C", "7-3D", "7-4A", "7-5A", "7-6A"];
  var chase = null;
  var CFG = {
    key: "ninjaryu3_ds",
    // 忍術：$9F の値（＝アイテムの種類），名前，1回に使う忍力（実測），絵の番号
    arts: [
      { id: 0, name: "風車手裏剣", cost: 10, icon: 0, note: "敵をつらぬいて戻ってくる" },
      { id: 1, name: "火炎の術", cost: 8, icon: 1, note: "ななめ上へ火の玉" },
      { id: 2, name: "火竜の術", cost: 8, icon: 2, note: "ななめ下へ火の玉" },
      { id: 3, name: "真空斬り", cost: 10, icon: 3, note: "上と下へ刃を飛ばす" },
      { id: 4, name: "火炎車の術", cost: 20, icon: 4, note: "しばらく体のまわりを火が回る" }
    ],
    special: null,
    levels: ["1-1", "1-2", "2-1", "2-2", "2-3", "3-1", "3-2", "3-3", "4-1", "4-2", "4-3", "5-1", "5-2", "5-3", "6-1", "6-2", "6-3", "7-1", "7-2", "7-3", "7-4", "7-5", "7-6"],
    actNames: ["", "", "", "", "", "", ""],
    fontRows: ["0123456789-", "ABCDEGIJMNOPRSTY"],
    hpMax: 16, ninpoMax: "ninpomax", stageW: 25,
    warn: function (V) { return ""; },
    playing: function (V) { return V.mode === 0x80; },
    isTitle: function (V) { return V.mode === 0; },
    levelName: function (V) { return AREA[V.area] || "?-?"; },
    busy: function (V) { return false; },                  // 取る処理はゲーム自身がするので，術の最中でも待たない
    newGame: function (V) { return V.area === 0 && V.sc0 === 0 && V.sc1 === 0 && V.sc2 === 0; },
    // アイテムの枠：使っていない（ビット7 が 0）か，取り終わって残っているだけ（ビット1 が 1）の枠を後ろから探す
    writes: function (i, V) {
      var f = [V.it0, V.it1, V.it2, V.it3];
      for (var x = 3; x >= 0; x--) if (!(f[x] & 0x80) || (f[x] & 2)) {
        chase = { x: x, t: 12, id: this.arts[i].id };
        return [[0x3E2 + x, this.arts[i].id], [0x51A + x, V.px], [0x592 + x, V.py], [0x4EA + x, 0x81]];
      }
      return null;
    },
    // 出したアイテムを取りそこねたら（動いていて離れた），自機の位置へ置き直す．1.2 秒たっても取れなければ消す
    after: function (V) {
      if (!chase) return;
      var f = [V.it0, V.it1, V.it2, V.it3][chase.x];
      if (V.art === chase.id || (f & 2) || !(f & 0x80)) { chase = null; return; }
      if (--chase.t <= 0) { DS.write(0x4EA + chase.x, 0); chase = null; return; }
      DS.writes([[0x51A + chase.x, V.px], [0x592 + chase.x, V.py]]);
    },
    extra: function (V) { DS.sys(V.sword ? "剣 強化中" : "剣 ふつう", 314, 47, 10, V.sword ? "o" : "g", "right"); },
    defaults: { mode: 0, pause: 0, area: 0, time: 250, ninpo: 10, ninpomax: 40, hp: 16, bosshp: 16, lives: 2, art: 0, sword: 0, px: 0, py: 0, it0: 0, it1: 0, it2: 0, it3: 0, sc0: 0, sc1: 0, sc2: 0 }
  };
  // ==== ここから下は 忍者龍剣伝 1〜3 で共通（直すときは3つとも同じにする） ====
  var W = 320, H = 240, TAB_H = 26, VIEW_B = H - TAB_H;
  var TABS = ["ニンジュツ", "ステージ", "きろく"], tab = +(DS.q.get("tab") || 0);
  var NACT = CFG.actNames.length;
  function fresh() { var d = []; for (var i = 0; i < NACT; i++) d.push(0); return { stock: [], deaths: d, swaps: 0, reached: 0, clears: 0 }; }
  var save = DS.load(CFG.key, null) || fresh();
  var queue = [], msg = "", msgT = 0, last = null, pending = null, confirmReset = 0, flash = -1, flashT = 0, sawTitle = false;

  function persist() { DS.save(CFG.key, save); }
  function say(s) { msg = s; msgT = 45; }
  function aidx(id) { for (var i = 0; i < CFG.arts.length; i++) if (CFG.arts[i].id === id) return i; return -1; }
  function playing(V) { return CFG.playing(V); }
  function lvName(V) { return CFG.levelName(V); }
  function act(V) { var n = +lvName(V)[0]; return n >= 1 && n <= NACT ? n - 1 : 0; }
  function owned(i) { return save.stock.indexOf(CFG.arts[i].id) >= 0; }

  // ---- 忍術の持ち替え ----
  function canWrite(V) {
    if (!playing(V)) return "いまは 持ち替えられません";
    if (queue.length) return "持ち替えの途中です";
    if (CFG.special && V.art === CFG.special.id) return CFG.special.name + "の最中は 持ち替えられません";
    if (CFG.busy(V)) return "wait";                       // 忍術の弾が残っている → 消えるまで待つ
    return "";
  }
  function doSwap(V, i) {
    var w = CFG.writes(i, V);
    if (!w) { say("いまは 持ち替えられません"); return; }
    queue = w.slice();
    flush();
    save.swaps++; persist(); say(CFG.arts[i].name + " に 持ち替えた！"); flash = i; flashT = 10;
  }
  // 書き込みは値が届くたびに5バイト（物体の枠1つぶん）まで．最後の1バイトで忍術が切り替わる順に並んでいる．
  // 途中で術を使われたら，弾が消えるまで続きを待つ
  function flush(V) { if (queue.length && !(V && CFG.busy(V))) DS.writes(queue.splice(0, 5)); }
  function swap(V, i) {
    var a = CFG.arts[i];
    if (!owned(i)) { say("まだ 手に入れていません"); return; }
    if (V.art === a.id) { say("もう " + a.name + " です"); return; }
    var why = canWrite(V);
    if (why === "wait") { pending = { i: i, t: 25 }; say("術が消えたら 持ち替えます…"); return; }
    if (why) { say(why); return; }
    doSwap(V, i);
  }

  function update(V, first) {
    var on = playing(V);
    // あたらしいゲーム（タイトルなど mode＝0 の画面を通ってから，1-1・得点 0・忍術なしで始まった）ならストックを空にする．
    // やられたあとの再開は mode が 0 を通らない（18 から 1 へ数えおろす）ので，ここには来ない
    if (CFG.isTitle(V)) sawTitle = true;
    if (!on) queue = []; else flush(V);
    if (on && CFG.after) CFG.after(V);
    if (on) {
      if (sawTitle && CFG.newGame(V) && save.stock.length) { save.stock = []; persist(); }
      sawTitle = false;
    }
    // 手に入れた忍術をストックへ
    var k = aidx(V.art);
    if (on && k >= 0 && !owned(k)) { save.stock.push(V.art); persist(); if (!first) { say(CFG.arts[k].name + " を ストックした！"); flash = k; flashT = 14; } }
    // 待っていた持ち替え
    if (pending) {
      var why = canWrite(V);
      if (!why) { doSwap(V, pending.i); pending = null; }
      else if (why !== "wait" || --pending.t <= 0) { pending = null; say("持ち替えを とりやめました"); }
    }
    // やられた回数：残機が 1 減った／残機 0 でやられてコンティニューした（プレイ画面をいったん離れてから残機が増えた）
    if (on) {
      var a = act(V);
      if (last && (V.lives === last.lives - 1 || (last.lives === 0 && V.lives > 0 && last.off))) { save.deaths[last.act]++; persist(); }
      if (a > save.reached) { save.reached = a; persist(); }
      last = { lives: V.lives, act: a, off: false };
    } else if (last) last.off = true;
  }

  // ---- 描画の部品 ----
  function tabs() {
    var n = TABS.length, w = W / n, y = VIEW_B;
    for (var i = 0; i < n; i++) {
      var x = Math.round(i * w), x2 = Math.round((i + 1) * w), on = i === tab;
      DS.rect(x, y, x2 - x, TAB_H, on ? "#fff" : "#000"); DS.rect(x, y, x2 - x, 1, "#fff"); DS.rect(x, y, 1, TAB_H, "#fff"); DS.rect(x2 - 1, y, 1, TAB_H, "#fff");
      DS.sys(TABS[i], (x + x2) / 2, y + 7, 12, on ? "k" : "w", "center");
      DS.hit("tab:" + i, x, y, x2 - x, TAB_H);
    }
  }
  function header(V) {
    DS.rect(0, 0, W, 22, "#000"); DS.rect(0, 21, W, 1, "g");
    DS.text("STAGE-" + lvName(V), 6, 7, "w");
    var low = playing(V) && V.time <= 30;
    DS.text("TIMER-" + DS.pad(V.time, 3, "0"), 106, 7, low ? ((DS.tick >> 2) & 1 ? "r" : "y") : "w");
    DS.text("P-" + DS.pad(V.lives, 2, "0"), 206, 7, "w");
    if (V.pause) DS.sys("ポーズ中", 314, 5, 10, "y", "right");
  }
  function icon(i, x, y, s) { DS.g.drawImage(DS.img.items, i * 16, 0, 16, 16, x, y, 16 * s, 16 * s); }
  function cells(x, y, val, max, c) {
    for (var i = 0; i < max; i++) { DS.rect(x + i * 7, y, 5, 10, i < val ? c : "#402030"); }
  }

  function drawNinpo(V) {
    DS.rect(0, 22, W, VIEW_B - 22, "#000");
    // 体力
    DS.frame(2, 24, 316, 42, "w");
    DS.text("NINJA", 10, 31, "w"); cells(58, 30, V.hp, CFG.hpMax, V.hp <= 4 ? ((DS.tick >> 2) & 1 ? "r" : "y") : "#f878b8"); DS.text(DS.pad(V.hp, 2), 176, 31, V.hp <= 4 ? "r" : "w");
    DS.text("ENEMY", 10, 49, "w"); cells(58, 48, V.bosshp, CFG.hpMax, "#f878b8"); DS.text(DS.pad(V.bosshp, 2), 176, 49, "w");
    // 忍力
    var cur = aidx(V.art), sp = CFG.special && V.art === CFG.special.id;
    DS.sys("忍力", 206, 28, 10, "c"); DS.text(DS.pad(V.ninpo, 3, "0") + (CFG.ninpoMax ? "-" + DS.pad(V[CFG.ninpoMax], 3, "0") : ""), CFG.ninpoMax ? 230 : 236, 30, "y");
    if (cur >= 0) { var n = Math.floor(V.ninpo / CFG.arts[cur].cost); DS.sys("あと " + n + " 回", 206, 46, 11, n === 0 ? "r" : "w"); icon(CFG.arts[cur].icon, CFG.ninpoMax ? 298 : 290, CFG.ninpoMax ? 25 : 30, CFG.ninpoMax ? 1 : 1.5); }
    else if (sp) { DS.sys(CFG.special.name + "（むてき）", 206, 46, 10, "o"); icon(CFG.special.icon, 290, 28, 1); }
    else DS.sys("忍術なし", 206, 46, 10, "g");
    if (CFG.extra) CFG.extra(V);
    // ストック
    var by = 70, na = CFG.arts.length, bw = Math.floor(318 / na) - 2;
    for (var i = 0; i < na; i++) {
      var a = CFG.arts[i], x = 2 + Math.round(i * 318 / na), has = owned(i), on = i === cur, fl = flash === i && flashT > 0 && (flashT & 2);
      DS.frame(x, by, bw, 74, fl ? "c" : on ? "y" : has ? "w" : "d", on ? "#3a2800" : "#000");
      if (has) { icon(a.icon, x + (bw - 32 >> 1), by + 7, 2); DS.sys(a.name, x + bw / 2, by + 43, na > 4 ? 10 : 11, on ? "y" : "w", "center"); DS.sys("忍力 " + a.cost, x + bw / 2, by + 58, 9, V.ninpo >= a.cost ? "c" : "r", "center"); }
      else { DS.g.globalAlpha = 0.25; icon(a.icon, x + (bw - 32 >> 1), by + 7, 2); DS.g.globalAlpha = 1; DS.sys("まだ", x + bw / 2, by + 45, 10, "g", "center"); DS.sys("もっていない", x + bw / 2, by + 58, 8, "g", "center"); }
      DS.hit("a:" + i, x, by, bw, 74);
    }
    if (flashT > 0) flashT--;
    // 説明
    var my = by + 76;
    DS.frame(2, my, 316, VIEW_B - my - 2, "w");
    var wn = CFG.warn(V);
    if (msgT > 0) DS.sys(msg, 10, my + 8, 12, "y");
    else if (wn && playing(V)) { DS.sys("注意", 10, my + 6, 11, (DS.tick >> 3) & 1 ? "r" : "y"); DS.sys(wn, 44, my + 7, 10, "w"); }
    else if (cur >= 0) { DS.sys(CFG.arts[cur].name + "：" + CFG.arts[cur].note, 10, my + 6, 11, "w"); }
    else DS.sys("手に入れた忍術は ここにたまります．タッチでその忍術に持ち替え", 10, my + 7, 10, "g");
    if (msgT <= 0) DS.sys(save.stock.length ? "タッチで持ち替え（忍力は使ったぶんだけ減ります）" : "ランプなどを斬って忍術を取ると ストックされます", 10, my + 23, 9, "g");
  }

  function drawStage(V) {
    DS.rect(0, 22, W, VIEW_B - 22, "#000");
    var a0 = act(V), rh = Math.floor((VIEW_B - 30) / NACT);
    for (var a = 0; a < NACT; a++) {
      var y = 26 + a * rh, cur = a === a0 && playing(V), d = save.deaths[a];
      DS.frame(2, y, 316, rh - 1, cur ? "y" : a <= save.reached ? "w" : "d", cur ? "#2a1c00" : "#000");
      DS.sys("第" + "一二三四五六七八"[a] + "章", 10, y + (rh - 14 >> 1), 11, cur ? "y" : a <= save.reached ? "w" : "g");
      DS.sys(CFG.actNames[a], 52, y + (rh - 12 >> 1), 10, a <= save.reached ? "c" : "g");
      var k = 0;
      for (var i = 0; i < CFG.levels.length; i++) if (+CFG.levels[i][0] - 1 === a) {
        var here = CFG.levels[i] === lvName(V).slice(0, 3) && playing(V), bx = 150 + k * (CFG.stageW || 30), past = playing(V) && CFG.levels.indexOf(lvName(V).slice(0, 3)) > i;
        DS.rect(bx, y + 5, (CFG.stageW || 30) - 3, rh - 11, here ? ((DS.tick >> 2) & 1 ? "y" : "o") : past ? "#285828" : "#303030");
        var sw = CFG.stageW || 30;
        DS.text(sw < 30 ? CFG.levels[i].slice(2) : CFG.levels[i], bx + (sw < 30 ? (sw - 11 >> 1) : 2), y + (rh - 9 >> 1), here ? "k" : "w"); k++;
      }
      DS.sys(d ? "×" + d : "", 310, y + (rh - 12 >> 1), 10, "r", "right");
    }
  }

  function drawRecord(V) {
    DS.rect(0, 22, W, VIEW_B - 22, "#000");
    DS.frame(4, 25, 312, 122, "w");
    DS.sys("章ごとの やられた回数", 12, 30, 11, "y");
    var total = 0;
    for (var i = 0; i < NACT; i++) {
      var y = 48 + i * (NACT > 6 ? 13 : 15), d = save.deaths[i]; total += d;
      DS.sys("第" + "一二三四五六七八"[i] + "章  " + CFG.actNames[i], 14, y, 10, i === act(V) ? "y" : i <= save.reached ? "w" : "g");
      DS.rect(150, y + 3, Math.min(110, d * 6), 6, "r");
      DS.sys(d + " 回", 306, y, 10, d ? "w" : "g", "right");
    }
    DS.frame(4, 149, 312, 62, "w");
    DS.sys("やられた回数の合計  " + total, 12, 155, 10, "w");
    DS.sys("忍術を持ち替えた回数  " + save.swaps, 12, 169, 10, "w");
    DS.sys("ストックした忍術  " + save.stock.length + " / " + CFG.arts.length, 12, 183, 10, "w");
    DS.sys("いちばん進んだ章  第" + "一二三四五六七八"[save.reached] + "章", 12, 197, 10, "w");
    DS.frame(226, 180, 86, 26, confirmReset ? "r" : "g");
    DS.sys(confirmReset ? "もう一度で消去" : "記録を消す", 269, 187, 10, confirmReset ? "r" : "g", "center");
    DS.hit("reset", 226, 180, 86, 26);
  }

  DS.dbg = function () { return { stock: save.stock, deaths: save.deaths, pending: pending }; };
  DS.start({
    assets: { font: "assets/font.png", items: "assets/items.png" },
    font: { rows: CFG.fontRows, daku: "none" },
    init: function (V) {
      var d = CFG.defaults;
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawNinpo, drawStage, drawRecord][tab](V);
      header(V); tabs();
    },
    tap: function (id) {
      if (id !== "reset") confirmReset = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("a:") === 0) swap(DS.V, +id.slice(2));
      else if (id === "reset") {
        if (confirmReset) { save = fresh(); persist(); confirmReset = 0; }
        else confirmReset = 1;
      }
    }
  });
})();
