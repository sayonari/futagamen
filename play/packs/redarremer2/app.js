/* レッドアリーマーII 2画面目 ―― 魔界の戦士の魔導書
 *  まりょく … 魔法 5 種の札．さわると，その魔法に持ち替える．翼の残りと，さっきの飛行
 *  つよさ   … ライフ・ジャンプ・ウイング，たましい，ボスの体力
 *  どうぐ   … 道具と装備
 *  旅の記憶 … あくまのすうじの控え，通った場所，手に入れた魔法の順
 * 魔法の持ち替えは $37（いまの魔法の番号 0〜4）に1バイト書くだけ．ゲームのメニュー「まりょく」で選んだときと同じ（バンク7 $94A7〜$94B7）．持っている魔法は $64 のビット0〜4． */
(function () {
  "use strict";
  var W = 320, VIEW_B = 214, RED = "#ff5040", GOLD = "#ffc850", INK = "#f4e0cc", SUB = "#b08878", landT = 0, tab = +(DS.q.get("tab") || 0);
  var MAGIC = [
    { name: "ファイアー", note: "はじまりの炎" },
    { name: "バスター", note: "岩の壁を くだく" },
    { name: "トルネイド", note: "たつまきに 乗って 高く" },
    { name: "クロー", note: "トゲの壁にも つかまれる" },
    { name: "ダークファイアー", note: "最強の 黒い炎" }
  ];
  var ROOM = ["フィールド", "町", "建物"];
  // 道具・装備の番号（ゲームのメニュー「どうぐ」「つよさ」に出る名前．$0583〜$058D に番号を書いて画面で読んだ）
  var ITEM = ["", "アルゴブのつぼ", "よるのしずく", "のろいのつえ", "アケロンのみず", "ダゴンのうろこ", "たましい", "やみのちから", "くらやみのローソク",
              "せんけつのローソク", "レーテのローソク", "まかいのローソク", "あくまのエキス", "まかいのエキス", "しにがみのつめ", "マンモンのひづめ",
              "だてんしのつばさ", "ヒポグリフのはね", "ベリアルのつばさ", "なげきのよろい", "アトラスのよろい"];
  var FLY_MAX = 0x5F, FLY_RATE = [0x180, 0xC0, 0x80, 0x60, 0];      // 飛行ゲージは $3B:$3A（最大 $5F00）．1コマに減る量はウイングのレベルごと（バンク12 $878D／$8792）
  var BOSS_MIN = 12;                                                // 体力がこれ以上の敵をボスとみなす（ふつうの敵は 8 以下，ボスは 16 以上だった）
  function fresh() { return { deaths: 0, swaps: 0, got: [], pw: [] }; }
  var save = DS.load("redarremer2_ds", null) || fresh();
  if (!save.pw) save.pw = [];
  var bossMax = 0, bossRoom = -1;
  var msg = "", msgT = 0, lastLives = -1, lastHpmax = 0, confirmReset = 0, flash = -1, flashT = 0;

  function persist() { DS.save("redarremer2_ds", save); }
  function say(s) { msg = s; msgT = 45; }
  function running(V) { return V.hpmax >= 3 && V.hpmax <= 16 && V.magic < 5; }      // ゲームが始まっている（タイトルではライフの最大が 0）
  function has(V, i) { return (V.owned >> i & 1) === 1; }

  function swap(V, i) {
    if (!running(V)) { say("まだ 眠っている…"); return; }
    if (!has(V, i)) { say(MAGIC[i].name + " は まだ 手にしていない"); return; }
    if (V.magic === i) { say("いまの力だ"); return; }
    DS.write(0x37, i);
    save.swaps++; persist(); say(MAGIC[i].name + " に 持ち替えた！"); flash = i; flashT = 10;
  }

  function inAction(V) { return running(V) && V.room >= 3; }
  function itemName(n) { return n > 0 && n < ITEM.length ? ITEM[n] : n === 0 || n >= 0x80 ? "" : "なぞの品"; }
  function items(V) { var a = []; for (var i = 0; i < 8; i++) { var n = itemName(V["i" + i]); if (n) a.push(n); } return a; }
  function flySec(V) { var r = FLY_RATE[Math.min(V.wing, 4)]; return r ? V.fly * 256 / r / 60 : Infinity; }
  function boss(V) { var m = 0; for (var i = 4; i < 12; i++) { var h = V["b" + i]; if (h >= BOSS_MIN && h <= 250 && h > m) m = h; } return m; }
  function password(V) { if (DS.tag) return "";      // 海外版の合言葉は形が違う（調べていない）ので控えない
                        // 発行されたとき：15 けたが $0590〜$059E に入り，$059F が $FF になる
    if (V.p15 !== 0xFF) return "";
    var s = "";
    for (var i = 0; i < 15; i++) { var d = V["p" + i]; if (d > 9) return ""; s += d; if (i === 7) s += "-"; }
    return s;
  }
  function typed(V) {                         // 入力中（タイトルの「あくまのすうじ」）の数字
    var s = "", any = false;
    for (var i = 0; i < 15; i++) { var d = V["p" + i]; if (d > 9) return ""; if (d) any = true; s += d; if (i === 7) s += "-"; }
    return any ? s : "";
  }

  function update(V, first) {
    if (EXT.update(V, first) === "land") landT = DS.tick;
    var pw = password(V);
    if (pw && save.pw[0] !== pw) { save.pw.unshift(pw); save.pw = save.pw.slice(0, 4); persist(); if (!first) say("あくまのすうじを 控えました"); }
    if (!running(V)) { lastLives = -1; bossMax = 0; return; }
    if (V.room !== bossRoom) { bossRoom = V.room; bossMax = 0; }
    var bh = boss(V); if (bh > bossMax) bossMax = bh; if (!bh && bossMax && V.hp === 0) bossMax = 0;
    // あたらしいゲーム（ファイアーしか持っていない・ライフ最大 3）で始まったら，手に入れた順の記録をやり直す
    if (lastHpmax === 0 && V.hpmax === 3 && V.owned === 1 && save.got.length > 1) { save.got = []; persist(); }
    lastHpmax = V.hpmax;
    for (var i = 0; i < 5; i++) if (has(V, i) && save.got.indexOf(i) < 0) { save.got.push(i); persist(); if (!first && i > 0) { say(MAGIC[i].name + " を 手に入れた！"); flash = i; flashT = 16; } }
    if (lastLives >= 0 && V.lives === lastLives - 1) { save.deaths++; persist(); DK.kick("dead"); DS.buzz(60); }
    lastLives = V.lives;
  }

  // ---- 魔導書の見た目 ----
  var FIRE = [["#fff0a0", "#ff8020", "#d02010"], ["#fff8c0", "#f0c030", "#907010"], ["#f0ffff", "#50d0f0", "#1860a8"], ["#f0ffc0", "#70d050", "#207028"], ["#ffc0ff", "#a040f0", "#401090"]];
  function dungeon() { DK.put("dg", 0, 0, 320, 240, function (g, w, h) { DK.paint.stone(g, w, h, { c: "#40303c", gap: "#120a10", bh: 22, bw: 44, seed: 21 }); g.fillStyle = DK.rad(g, 160, 230, 10, 200, ["rgba(255,90,20,.35)", "rgba(255,60,0,0)"]); g.fillRect(0, 0, w, h); }); }
  function slab(x, y, w, h, o) { DK.card(x, y, w, h, Object.assign({ c: "#2c161c", c2: "#160a10", line: "#9c5a34", lw: 1.4, r: 3, key: "sl", more: function (g) { g.strokeStyle = "#5c3020"; g.lineWidth = 0.7; g.strokeRect(3.5, 3.5, w - 7, h - 7); [[3, 3], [w - 3, 3], [3, h - 3], [w - 3, h - 3]].forEach(function (p) { g.fillStyle = "#c87840"; g.beginPath(); g.moveTo(p[0], p[1] - 3); g.lineTo(p[0] + 3, p[1]); g.lineTo(p[0], p[1] + 3); g.lineTo(p[0] - 3, p[1]); g.fill(); }); } }, o || {})); }
  function heart(g, x, y, s, c) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-8, -1, -5, -7, 0, -3); g.bezierCurveTo(5, -7, 8, -1, 0, 5); g.fill(); g.restore(); }
  function flame(g, x, y, s, i, on) { var t = DS.tick / 4 + i * 2, c = on ? FIRE[i] : ["#6a5a5c", "#4a3a40", "#302228"]; [1, 0.68, 0.36].forEach(function (k, n) { var q = on ? Math.sin(t + n * 1.7) * 2.2 : 0; g.fillStyle = c[2 - n]; g.beginPath(); g.moveTo(x - 9 * k * s, y); g.bezierCurveTo(x - 13 * k * s, y - 12 * k * s, x - 3 * s + q, y - 12 * k * s, x + q * s, y - 27 * k * s); g.bezierCurveTo(x + 3 * s + q, y - 14 * k * s, x + 13 * k * s, y - 11 * k * s, x + 9 * k * s, y); g.quadraticCurveTo(x, y + 6 * k * s, x - 9 * k * s, y); g.fill(); }); }
  function wingArt(g, x, y, s, f, col) { [-1, 1].forEach(function (d) { g.save(); g.translate(x, y); g.scale(d * s, s); var sp = 0.35 + 0.65 * f; g.fillStyle = col; g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(16 * sp, -26, 40 * sp, -22); g.quadraticCurveTo(38 * sp, -10, 40 * sp, 4); g.quadraticCurveTo(32 * sp, -4, 27 * sp, 6); g.quadraticCurveTo(21 * sp, -3, 15 * sp, 7); g.quadraticCurveTo(11 * sp, 2, 4, 9); g.closePath(); g.fill(); g.strokeStyle = "#ffffff50"; g.lineWidth = 0.8; [[40, -22], [27, 6], [15, 7]].forEach(function (p) { g.beginPath(); g.moveTo(5, 0); g.quadraticCurveTo(14 * sp, -14, p[0] * sp, p[1]); g.stroke(); }); g.restore(); }); }
  function head(V) {
    var g = DS.g, on = running(V), i; slab(5, 4, 310, 26); if (!on) { DK.bold("赤き悪魔よ 目ざめよ", 160, 11, 13, RED, "center"); return; } var n = V.hpmax, sp = Math.min(15, 128 / n); for (i = 0; i < n; i++) heart(g, 19 + i * sp, 17, sp > 11 ? 1 : 0.7, i < V.hp ? (V.hp <= 1 && DS.tick & 4 ? "#fff" : RED) : "#54323a");
    DS.sys("やみのちから", 164, 12, 9, SUB); for (i = 0; i < Math.min(V.lives, 3); i++) DK.artc("mini", 228 + i * 14, 17, 0.75); if (V.lives > 3) DK.bold("× " + V.lives, 268, 11, 11, INK); DS.sys(ROOM[V.room] || (DS.ext ? EXT.label(V) : "魔境"), 308, 12, 9.5, GOLD, "right");
  }
  // ---- まりょく ----
  function drawMagic(V) {
    var g = DS.g, on = running(V), i; dungeon(); head(V);
    for (i = 0; i < 5; i++) {
      var own = on && has(V, i), cur = on && V.magic === i, x = 5 + i * 62.4, fl = flash === i && flashT > 0, y = 36 - (cur ? 3 : 0); DK.card(x, y, 60, 104, { c: cur ? "#5c2418" : own ? "#38202a" : "#241a20", c2: cur ? "#2c0c0c" : "#160c12", line: cur ? GOLD : own ? "#a06040" : "#443038", lw: cur ? 2 : 1.2, r: 4, key: "mg" + cur + own });
      if (cur) { g.fillStyle = DK.rad(g, x + 30, y + 50, 4, 44, [FIRE[i][1] + "a0", "rgba(0,0,0,0)"]); g.fillRect(x + 2, y + 2, 56, 100); } if (own) flame(g, x + 30, y + 62, 1.35, i, true); else { flame(g, x + 30, y + 62, 1.2, i, false); DK.bold("？", x + 30, y + 34, 18, "#8c7074", "center"); }
      if (fl) { g.fillStyle = "rgba(255,255,220," + flashT / 14 + ")"; g.fillRect(x + 2, y + 2, 56, 100); } DK.fitx(own ? MAGIC[i].name : "？？？", x + 30, y + 74, 10.5, cur ? GOLD : own ? INK : "#6c5458", "center", 55, true); DS.sys(cur ? "いま これ" : own ? "持ち替える" : "", x + 30, y + 89, 8, cur ? "#fff" : SUB, "center"); DS.hit("m:" + i, x, 34, 60, 108);
    }
    if (flashT > 0) flashT--; slab(5, 146, 310, 64);
    var f = Math.min(1, V.fly / FLY_MAX), act = inAction(V), sec = flySec(V), low = act && f < 0.25; wingArt(g, 58, 180, 1.05, act ? f : on ? 1 : 0.2, low && DS.tick & 4 ? "#ff8070" : "#5868d8"); DK.artb(act && f < 1 ? "red2" : "red", 58, 206, 1.33);
    if (msgT > 0) DK.bold(msg, 206, 168, 13, GOLD, "center"); else if (!on) { DS.sys("炎を あやつり 空を かける", 206, 168, 11, SUB, "center"); }
    else { DK.bold(on ? MAGIC[V.magic].note : "", 112, 152, 11, INK); DS.sys("つばさ", 112, 172, 10, SUB); DK.well(148, 171, 156, 13, "#100608", 6); g.fillStyle = DK.grad(g, 148, 0, 304, 0, low ? ["#ff4030", "#ff9060"] : ["#4858d0", "#90d0ff"]); DK.rr(g, 150, 173, Math.max(4, 152 * (act ? f : 1)), 9, 4); g.fill(); var L = DS.ext ? EXT.s.landings[0] : null, fresh2 = DS.tick - landT < 60 && landT; DS.sys(act ? (sec === Infinity ? "どこまでも 飛べる" : "あと " + sec.toFixed(1) + " 秒 飛べる") : "ひと休み中", 112, 192, 10, low ? RED : INK); if (L) DS.sys((fresh2 ? "ナイス着地！ " : "") + "さっきは 残り " + Math.round(L.left * 100 / 95) + "%", 304, 192, 9.5, fresh2 ? GOLD : SUB, "right"); }
  }
  // ---- つよさ ----
  function drawStatus(V) {
    var g = DS.g, on = running(V), i; dungeon(); head(V); slab(5, 35, 310, 106); DK.artb("red3", 52, 130, 2.6);
    [["ライフ", on ? V.hpmax - 2 : 0, RED], ["ジャンプ", on ? V.jump + 1 : 0, "#70d050"], ["ウイング", on ? V.wing + 1 : 0, "#6888ff"]].forEach(function (r, j) { var y = 44 + j * 21; DS.sys(r[0], 108, y, 12, INK); for (var k = 0; k < 5; k++) { g.fillStyle = k < r[1] ? r[2] : "#3c242c"; g.beginPath(); g.moveTo(178 + k * 22, y + 13); g.lineTo(184 + k * 22, y - 1); g.lineTo(196 + k * 22, y - 1); g.lineTo(190 + k * 22, y + 13); g.fill(); } DK.bold("LV " + (r[1] || "-"), 306, y, 11, GOLD, "right"); });
    DS.sys("たましい", 108, 112, 12, INK); g.fillStyle = "#c0e8ff"; g.globalAlpha = 0.6 + 0.4 * DK.pulse(24); g.beginPath(); g.arc(184, 118, 6, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(178, 118); g.quadraticCurveTo(180, 130, 190, 130); g.quadraticCurveTo(186, 124, 190, 118); g.fill(); g.globalAlpha = 1; DK.bold(on ? (V.souls >> 4) * 10 + (V.souls & 15) : "-", 306, 110, 15, "#c0e8ff", "right");
    var h = on ? boss(V) : 0, b = on && bossMax; slab(5, 146, 310, 64, b ? { line: RED, key: "bs" } : {}); if (b) { DK.artb("reaper", 34, 204, 1.33); DK.bold(h ? "ボス 出現！" : "たおした！", 66, 153, 13, h ? RED : GOLD); DK.bold(h, 306, 153, 13, "#fff", "right"); DK.well(66, 174, 240, 18, "#100608", 4); g.fillStyle = DK.grad(g, 0, 174, 0, 192, ["#ff8060", "#c01020"]); g.fillRect(68, 176, 236 * h / bossMax, 14); DS.sys("魔法によって 効きめが ちがうぞ", 66, 196, 9, SUB); } else { g.globalAlpha = 0.35; DK.artb("reaper", 34, 204, 1.33, { sil: "#000" }); g.globalAlpha = 1; DS.sys("強敵が 現れると ここに 体力が 見える", 184, 172, 11, SUB, "center"); }
  }
  // ---- どうぐ ----
  function drawItems(V) {
    var g = DS.g, on = running(V), it = on ? items(V) : [], i; dungeon(); head(V); slab(5, 35, 202, 175); DK.bold("持ちもの", 15, 41, 11, GOLD); for (i = 0; i < 8; i++) { var y = 58 + i * 18.5; g.fillStyle = i & 1 ? "#ffffff08" : "#00000030"; g.fillRect(11, y - 2, 190, 18); g.fillStyle = it[i] ? "#c87840" : "#4a3038"; g.beginPath(); g.arc(20, y + 7, 3, 0, 6.3); g.fill(); DS.sys(it[i] || "―", 32, y + 1, 11.5, it[i] ? INK : "#5c444c"); }
    slab(211, 35, 104, 175); DK.bold("身につけた物", 221, 41, 11, GOLD); [["つめ", "e0"], ["つばさ", "e1"], ["よろい", "e2"]].forEach(function (r, j) { var n = on ? itemName(V[r[1]]) : "", y = 60 + j * 34; DS.sys(r[0], 221, y, 9, SUB); DK.fitx(n || "なし", 221, y + 12, 11, n ? INK : "#5c444c", "left", 86, !!n); }); DK.artb("red", 263, 206, 1.33);
  }
  // ---- 旅の記憶 ----
  function drawRecord(V) {
    var g = DS.g, i, L = DS.ext && EXT.s.pw.length ? EXT.s.pw : save.pw; dungeon(); slab(5, 5, 310, 78); DK.bold("あくまのすうじ", 15, 11, 11, GOLD); var ty = !running(V) ? typed(V) : ""; if (L.length) { DK.num(L[0], 160, 30, 2.2, RED, { al: "center", sh: "#300408" }); for (i = 1; i < 3 && L[i]; i++) DK.num(L[i], i === 1 ? 86 : 234, 60, 1, SUB, { al: "center" }); } else DS.sys("教えてもらうと ここに 刻まれる", 160, 38, 12, SUB, "center"); if (ty) DS.sys("いま " + ty, 306, 12, 10, INK, "right");
    slab(5, 87, 152, 123); DK.bold("手にした魔法", 15, 93, 11, GOLD); for (i = 0; i < 5; i++) { var m = save.got[i], y = 124 + i * 19; if (m !== undefined) { flame(g, 24, y + 2, 0.55, m, true); DS.sys(MAGIC[m].name, 40, y - 12, 11.5, INK); } else DS.sys("―", 40, y - 12, 11, "#5c444c"); }
    slab(161, 87, 154, 72); DK.bold("通ってきた道", 171, 93, 11, GOLD); var R = DS.ext ? EXT.s.route.slice(0, 4) : []; R.forEach(function (r, i) { var x = 298 - i * 38, k = r.room; g.globalAlpha = 1 - i * 0.18; if (i) { g.fillStyle = SUB; g.beginPath(); g.moveTo(x + 21, 124); g.lineTo(x + 16, 121); g.lineTo(x + 16, 127); g.fill(); } g.fillStyle = k === 0 ? "#5a9c30" : k === 1 ? "#c070d8" : k === 2 ? "#e0d8d0" : "#8890b0"; if (k === 0) { g.beginPath(); g.arc(x - 4, 124, 6, 3.14, 6.3); g.arc(x + 5, 124, 8, 3.14, 6.3); g.fill(); } else if (k < 3) { g.fillRect(x - 7, 118, 14, 9); g.beginPath(); g.moveTo(x - 10, 118); g.lineTo(x, 110); g.lineTo(x + 10, 118); g.fill(); } else { g.fillRect(x - 5, 112, 10, 16); g.fillRect(x - 7, 109, 3, 4); g.fillRect(x - 1.5, 109, 3, 4); g.fillRect(x + 4, 109, 3, 4); } DK.fitx(r.name, x, 132, 8, INK, "center", 36); g.globalAlpha = 1; }); if (!R.length) DS.sys("まだ 見ぬ 魔界", 238, 120, 11, SUB, "center");
    slab(161, 163, 154, 47); DS.sys("やられた " + save.deaths, 171, 169, 10.5, INK); DS.sys("持ち替え " + save.swaps, 306, 169, 10.5, INK, "right"); DK.btn("reset", 232, 185, 76, 20, confirmReset ? "本当に 消す？" : "記憶を 消す", !!confirmReset, { c: "#7c2a1c", c2: "#4c140c", z: 10, on: "#ff8a70", on2: "#e05040" });
  }

  DS.dbg = function () { return { got: save.got, deaths: save.deaths, pw: save.pw }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" },
    init: function (V) {
      var d = { room: 0, hpmax: 0, hp: 0, magic: 0, owned: 0, lives: 0, wing: 0, fly: 0, jump: 0, souls: 0 }, i;
      for (i = 0; i < 8; i++) d["i" + i] = 0;
      for (i = 0; i < 3; i++) d["e" + i] = 0;
      for (i = 0; i < 16; i++) d["p" + i] = 0;
      for (i = 4; i < 12; i++) d["b" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      if (!(tab >= 0 && tab < 4)) tab = 0; [drawMagic, drawStatus, drawItems, drawRecord][tab](V);
      var t = DK.t("dead", 24); if (t >= 0) { g.fillStyle = "rgba(200,10,10," + 0.5 * (1 - t) + ")"; g.fillRect(0, 0, 320, 214); }
      DK.tabs(["まりょく", "つよさ", "どうぐ", "旅の記憶"], tab, { bg: "#0c0508", on: "#c83020", on2: "#7c1410", off: "#3c222c", off2: "#22121a", inkOn: "#ffe8c0", inkOff: "#c09888", line: "#7c4428", icons: ["mini", "red", null, "reaper"], z: 12.5 });
    },
    tap: function (id) {
      if (id !== "reset") confirmReset = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("m:") === 0) swap(DS.V, +id.slice(2));
      else if (id === "reset") {
        if (confirmReset) { save = fresh(); persist(); confirmReset = 0; }
        else confirmReset = 1;
      }
    }
  });
})();
