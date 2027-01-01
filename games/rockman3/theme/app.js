/* ロックマン3 Dr.ワイリーの最期!? 2画面目（作りと見た目は games/rockman2 にそろえた）
 *  WEAPON … 武器・ラッシュをタッチで切り替え（ポーズ画面を開かない），全武器のエネルギー，ライフ・E缶・残機，ボスの体力と効く武器
 *  STAGE  … 倒したボスの一覧，ステージごとのミスの回数，効く武器の早見，スライディングの回数
 *  PASS   … いまの状態のパスワード（ゲームと同じ決まりで計算）と，ひとつ前の控え
 *
 * 武器切り替えの仕組み（くわしくは NOTES.md）
 *  絵は CHR-ROM なので，ゲームのポーズ画面が閉じるときにすること（色3つ・スプライトの絵のバンク番号・武器番号）を
 *  そのまま RAM に書くだけで，絵まで1回で切り替わる（ロックマン2のような絵の転送は要らない）．
 *  ゲームのポーズ画面と同じ決まりで，自分の弾が画面に残っているあいだは切り替えない（消えるまで少し待つ）
 */
(function () {
  "use strict";

  // =====================================================================================
  //  ゲームごとの違い
  // =====================================================================================
  var GAME = {
    saveKey: "rockman3_ds",
    lifeMax: 28,                 // ライフ・武器エネルギーの満タン
    // 書き込み先の番地
    addr: { weapon: 0xA0, cursor: 0xA1, page: 0xB4, shots: 0xB5, gauge: 0xB1, pal: [0x612, 0x613], palCopy: [0x632, 0x633], palFlag: 0x18,
            sprBank: 0xEB, bankFlag: 0x1B, rush: 0x301 },
    okStates: [0, 1, 3, 5, 8],   // V.state（ロックマンの動作）がこの値のときだけゲームのポーズ画面が開く＝切り替えてよい
    slots: ["o1", "o2", "o3"],   // 自分の弾などが入る枠（どれかが使用中なら切り替えない．ゲームのポーズ画面と同じ判定）
    // 武器：k＝画面の字，en＝エネルギーの dataPoint（最上位ビットが「持っている」印），rush＝ラッシュ
    weapons: [
      { k: "P", name: "ロックバスター", en: null },
      { k: "GE", name: "ジェミニレーザー", en: "en1" },
      { k: "NE", name: "ニードルキャノン", en: "en2" },
      { k: "HA", name: "ハードナックル", en: "en3" },
      { k: "MA", name: "マグネットミサイル", en: "en4" },
      { k: "TO", name: "タップスピン", en: "en5" },
      { k: "SN", name: "サーチスネーク", en: "en6" },
      { k: "RC", name: "ラッシュコイル", en: "en7", rush: true },
      { k: "SP", name: "スパークショック", en: "en8" },
      { k: "RM", name: "ラッシュマリン", en: "en9", rush: true },
      { k: "SH", name: "シャドーブレード", en: "en10" },
      { k: "RJ", name: "ラッシュジェット", en: "en11", rush: true }
    ],
    // ステージ（V.stage の値の順）．0〜7 は撃破で V.beat の同じビットが立つ
    stages: ["NEEDLE MAN", "MAGNET MAN", "GEMINI MAN", "HARD MAN", "TOP MAN", "SNAKE MAN", "SPARK MAN", "SHADOW MAN",
             "DOC ROBOT 1", "DOC ROBOT 2", "DOC ROBOT 3", "DOC ROBOT 4", "WILY STAGE 1", "WILY STAGE 2", "WILY STAGE 3", "WILY STAGE 4",
             "WILY STAGE 5", "WILY STAGE 6"],
    // ボス8体（ステージ番号の順）．weak＝いちばん効く武器，get＝倒すと手に入る武器
    bosses: [
      { name: "ニードルマン", weak: 1, get: [2, 11] },
      { name: "マグネットマン", weak: 8, get: [4] },
      { name: "ジェミニマン", weak: 6, get: [1] },
      { name: "ハードマン", weak: 4, get: [3] },
      { name: "タップマン", weak: 3, get: [5] },
      { name: "スネークマン", weak: 2, get: [6] },
      { name: "スパークマン", weak: 10, get: [8] },
      { name: "シャドーマン", weak: 5, get: [10, 9] }
    ],
    docStages: [0, 2, 6, 7],     // ドクロボットが出る4ステージ（V.beat のビット番号）
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" }
  };
  // =====================================================================================

  var W = 320, H = 240, ROM = window.RM_ROM || null;
  var TABS = ["WEAPON", "STAGE", "PASS"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load(GAME.saveKey, { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0, slides: 0 });
  var A = GAME.addr, NW = GAME.weapons.length;
  var pending = null, expect = null, cur = -1, lastLives = -1, lastState = 0, lastBoss = 0;
  var msg = "", msgT = 0, flash = 0;

  function persist() { DS.save(GAME.saveKey, save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }

  // ---- 状態の読み取り ----
  function inPlay(V) { return (V.hp & 0x80) !== 0 && (V.pflag & 0x80) !== 0 && (V.lgauge & 0x80) !== 0 && (V.mode === 0 || V.mode === 2) && V.scrl === 0; }      // $F8：ふつうの面は 0，ジェミニマン面とドクロボット2 は 2
  function owned(V, i) { var e = GAME.weapons[i].en; return !e || (V[e] & 0x80) !== 0; }
  function energy(V, i) { var e = GAME.weapons[i].en; return e ? V[e] & 0x1F : GAME.lifeMax; }
  function life(V) { return V.hp & 0x80 ? V.hp & 0x1F : 0; }
  function bossOn(V) { return inPlay(V) && (V.bflag & 0x80) !== 0 && (V.bgauge & 0x80) !== 0; }
  function busySlot(V) { for (var i = 0; i < GAME.slots.length; i++) if (V[GAME.slots[i]] & 0x80) return true; return false; }
  function isRush(w) { return !!(GAME.weapons[w] && GAME.weapons[w].rush); }
  // いま切り替えてよいか．だめなら理由を返す
  function blocked(V) {
    if (!ROM) return "素材がありません（build）";
    if (!DS.connected) return "ゲームとつながっていません";
    if (!inPlay(V)) return "ステージの中だけ使えます";
    if (life(V) === 0) return "いまは切り替えられません";
    if (V.state === 9) return "ボスの登場中です";
    if (GAME.okStates.indexOf(V.state) < 0) return "いまは切り替えられません";
    // ラッシュを選んでいるときは，ゲームのポーズ画面と同じく，出ているラッシュを片づけてから替える（弾の有無は見ない）
    if (!isRush(V.weapon) && busySlot(V)) return "弾が画面に残っています";
    return "";
  }

  // ---- 武器の切り替え：ゲームのポーズ画面が閉じるときと同じ内容を書く．武器番号が最後 ----
  function switchWrites(V, w) {
    var p = ROM.pal[w], out = [];
    if (isRush(V.weapon) && (V.o1 & 0x80)) out.push([A.rush, 0]);
    out.push([A.pal[0], p[0]], [A.pal[1], p[1]], [A.palCopy[0], p[0]], [A.palCopy[1], p[1]], [A.palFlag, 1],
             [A.sprBank, ROM.bank[w]], [A.bankFlag, 0xFF],
             [A.page, w < 6 ? 0 : 6], [A.cursor, w < 6 ? w : w - 6], [A.shots, 0], [A.gauge, w ? 0x80 | w : 0], [A.weapon, w]);
    return out;
  }
  function doSwitch(V, w) {
    DS.writes(switchWrites(V, w));
    expect = { w: w, n: 0, tries: 0 }; cur = w; pending = null; flash = 8;
    save.switches++; persist(); say(GAME.weapons[w].name);
  }
  function request(V, w) {
    if (!owned(V, w)) { say("まだ持っていません"); return; }
    if (w === V.weapon && !expect) { say(GAME.weapons[w].name); return; }
    var why = blocked(V);
    if (!why) doSwitch(V, w);
    else if (why === "弾が画面に残っています" || why === "ボスの登場中です" || (why === "いまは切り替えられません" && inPlay(V) && life(V) > 0)) pending = { w: w, n: 0, why: why };
    else say(why);
  }

  // ---- パスワード（ゲームと同じ決まり．マスの表は build.py が ROM から取り出す） ----
  // 戻り値：36マス（A1〜F6）の配列．0 なし，1 赤，2 青
  function pwCells(V) {
    if (!ROM) return null;
    var c = [], i, T = ROM.pw, beat = V.phase ? 0xFF : V.beat;
    for (i = 0; i < 36; i++) c.push(0);
    function pair(lo, hi, y) { if (lo && hi) c[T.a[y]] = 2; else if (lo) c[T.a[y]] = 1; else if (hi) c[T.b[y]] = 1; }
    for (i = 0; i < 4; i++) pair(beat >> (2 * i) & 1, beat >> (2 * i + 1) & 1, i);
    if (V.phase) {
      var b = V.phase >= 0x12 ? 0xFF : V.beat;
      pair(b & 1, b >> 2 & 1, 4); pair(b >> 6 & 1, b >> 7 & 1, 5);
      if (V.phase & 0x80) c[T.w] = 1;
    }
    c[T.et[Math.min(9, V.etank)]] = 1;
    return c;
  }
  function pwText(c) {
    if (!c) return "";
    var r = [], b = [];
    for (var i = 0; i < 36; i++) if (c[i]) (c[i] === 1 ? r : b).push("ABCDEF"[(i / 6) | 0] + (i % 6 + 1));
    return r.join(" ") + (b.length ? "/" + b.join(" ") : "");
  }
  function count(bits) { var n = 0; for (var i = 0; i < 8; i++) n += bits >> i & 1; return n; }
  function stageDone(V, i) { return V.phase ? true : (V.beat >> i & 1) === 1; }

  function update(V, first) {
    var play = inPlay(V);
    if (first) { cur = V.weapon; lastLives = V.lives; lastState = V.state; }
    // 武器番号の確認
    if (expect) {
      if (V.weapon === expect.w) expect = null;
      else if (++expect.n > 6) {
        if (expect.tries++ < 1 && !blocked(V)) { DS.writes(switchWrites(V, expect.w)); expect.n = 0; }
        else { expect = null; cur = V.weapon; say("切り替えられませんでした"); }
      }
    } else if (V.weapon !== cur) { cur = V.weapon; pending = null; }   // ゲーム側（ポーズ画面・やられたとき）で変わった
    // 待っていた切り替え
    if (pending) {
      if (!owned(V, pending.w)) pending = null;
      else { var why = blocked(V); if (!why) doSwitch(V, pending.w); else if (++pending.n > 25) { say(why); pending = null; } }
    }
    // 記録
    if (lastLives >= 0 && bcd(V.lives) < bcd(lastLives) && (V.hp & 0x80)) { var k = String(V.stage); save.deaths[k] = (save.deaths[k] || 0) + 1; save.total++; persist(); }
    lastLives = V.lives;
    if (play && V.state === 2 && lastState !== 2) { save.slides = (save.slides || 0) + 1; persist(); }
    lastState = V.state;
    if (bossOn(V) && ROM && ROM.dmg[V.bossid]) lastBoss = V.bossid;
    var pw = pwText(pwCells(V));
    if (pw && pw !== save.pw && (V.beat || V.phase || bcd(V.etank) || save.pw) && (V.hp & 0x80)) { if (save.pw) save.pwPrev = save.pw; save.pw = pw; persist(); }
  }

  // ---- 描画 ----
  function big(str, x, y, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(2, 2); DS.text(str, 0, 0, c); g.restore(); }
  function rock(w, x, y, alpha) { var g = DS.g; if (!DS.img.rock || !DS.img.rock.naturalWidth) return; g.globalAlpha = alpha || 1; g.drawImage(DS.img.rock, w * 24, 0, 24, 24, x, y, 24, 24); g.globalAlpha = 1; }
  function face(id, x, y, dim) {
    var g = DS.g;
    if (id < 8 && DS.img.faces && DS.img.faces.naturalWidth) g.drawImage(DS.img.faces, id * 32, 0, 32, 32, x, y, 32, 32);
    else { DS.rect(x, y, 32, 32, "#102040"); big(id < 12 ? "D" : "W", x + 8, y + 8, "c"); }
    if (dim) { g.fillStyle = "rgba(0,0,0,.62)"; g.fillRect(x, y, 32, 32); }
    g.fillStyle = "#fff"; g.fillRect(x - 1, y - 1, 34, 1); g.fillRect(x - 1, y + 32, 34, 1); g.fillRect(x - 1, y, 1, 32); g.fillRect(x + 32, y, 1, 32);
  }
  function wcol(w, n) { return ROM ? ROM.rgb[w][n || 0] : "#3cbcfc"; }
  // 目盛りつきのゲージ（ゲームのゲージと同じく1目盛り＝1）
  function gauge(x, y, val, max, c, unit) {
    unit = unit || 2;
    DS.rect(x, y, max * unit + 2, 8, "#fff"); DS.rect(x + 1, y + 1, max * unit, 6, "#000");
    for (var i = 0; i < val && i < max; i++) DS.rect(x + 1 + i * unit, y + 1, unit - (unit > 1 ? 1 : 0), 6, c);
  }

  function header(V) {
    var w = Math.min(NW - 1, V.weapon), hp = life(V);
    DS.rect(0, 0, W, 30, "#000");
    rock(w, 3, 3);
    DS.text("LIFE", 32, 4, "y"); gauge(32, 15, hp, GAME.lifeMax, hp <= 7 && (DS.tick >> 2) & 1 ? "r" : "y", 4);
    DS.text(DS.pad(hp, 2), 70, 4, "w");
    DS.sys("E缶", 156, 3, 10, "c"); DS.text(String(bcd(V.etank)), 180, 5, "w");
    DS.sys("残機", 200, 3, 10, "c"); DS.text(DS.pad(bcd(V.lives), 2), 224, 5, "w");
    DS.sys("ミス", 256, 3, 10, "c"); DS.text(DS.pad(save.total, 3), 288, 5, "w");
    DS.text(V.hp & 0x80 ? (GAME.stages[V.stage] || "") : "", 156, 18, "g");
  }

  function drawWeapon(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = inPlay(V);
    for (var i = 0; i < NW; i++) {
      var x = 4 + (i % 4) * 78, y = 32 + ((i / 4) | 0) * 42, own = owned(V, i), on = V.weapon === i, wait = pending && pending.w === i;
      var blink = (DS.tick >> 1) & 1, e = energy(V, i), wp = GAME.weapons[i];
      DS.frame(x, y, 78, 42, on ? (flash > 0 && blink ? "w" : "y") : wait && blink ? "o" : own ? "w" : "d", on ? "#182048" : "#000");
      big(wp.k, x + 6, y + 6, own ? (on ? "y" : wp.rush ? "c" : "w") : "d");
      if (own) {
        rock(i, x + 49, y + 3, play ? 1 : 0.45);
        if (wp.en) { DS.text(DS.pad(e, 2), x + 59, y + 30, e === 0 ? "r" : "w"); gauge(x + 4, y + 30, e, 26, wcol(i, 0)); }
        else { DS.sys("∞", x + 60, y + 27, 12, "w"); gauge(x + 4, y + 30, 26, 26, wcol(i, 0)); }
      } else DS.text("--", x + 59, y + 30, "d");
      DS.hit("w:" + i, x, y, 78, 42);
    }
    if (flash > 0) flash--;
    var y0 = 160, hh = H - DS.TAB_H - y0;
    if (bossOn(V)) drawBoss(V, y0, hh);
    else {
      DS.frame(4, y0, 312, hh, "w");
      if (!play) { DS.sys("ステージで動けるあいだ，武器をタッチで切り替えられます", 12, y0 + 5, 11, "w"); DS.sys("パスワードは PASS，ボスの早見は STAGE のタブへ", 12, y0 + 21, 10, "g"); }
      else if (isRush(V.weapon)) { DS.sys(GAME.weapons[V.weapon].name + (V.o1 & 0x80 ? "：ラッシュが出ています" : "：B ボタンでラッシュを呼ぶ"), 12, y0 + 5, 11, "c"); DS.sys("ほかの武器をタッチすると，ラッシュは帰ります", 12, y0 + 21, 10, "g"); }
      else { DS.sys("武器をタッチ → ポーズせずにその場で切り替え", 12, y0 + 5, 11, "w"); DS.sys("弾が画面に残っているあいだは，消えるのを待って切り替えます", 12, y0 + 21, 10, "g"); }
    }
    status(V, y0, hh);
  }
  // お知らせ（下の枠の最下段）
  function status(V, y0, hh) {
    var y = y0 + hh - 17;
    if (pending) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(GAME.weapons[pending.w].name + " に切り替え待ち（" + pending.why + "）", 12, y, 10, "o"); }
    else if (msgT > 0) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(msg, 12, y, 10, "y"); }
  }
  // ボスに効く武器：ROM のダメージ表（その敵の番号の行）から，持っている武器を効く順に並べる
  function weakList(V, id) {
    var row = ROM && ROM.dmg[id], out = [];
    if (!row) return out;
    for (var w = 0; w < NW; w++) if (!GAME.weapons[w].rush && row[w]) out.push([w, row[w] === 0x58 ? 0 : row[w]]);
    out.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return out;
  }
  function chip(V, w, d, x, y, top) {
    var own = owned(V, w), on = V.weapon === w;
    DS.frame(x, y, 40, 22, on ? "y" : own ? "w" : "d", on ? "#182048" : "#000");
    DS.text(GAME.weapons[w].k, x + 4, y + 7, own ? (top ? "r" : "w") : "d");
    DS.text(d ? String(d) : "-", x + 28, y + 7, own ? "y" : "d");
    DS.hit("w:" + w, x, y, 40, 22);
  }
  function drawBoss(V, y0, hh) {
    var st = V.stage, b = GAME.bosses[st], hp = V.bgauge & 0x1F, list = weakList(V, ROM && ROM.dmg[V.bossid] ? V.bossid : lastBoss).slice(0, 4);
    var name = b ? b.name : st < 12 ? "ドクロボット" : "ボス";
    DS.frame(4, y0, 312, hh, "r");
    face(st, 10, y0 + 5);
    DS.sys(name, 48, y0 + 4, 11, "w");
    gauge(48, y0 + 19, hp, GAME.lifeMax, "r", 2); DS.text(DS.pad(hp, 2), 110, y0 + 19, "w");
    var x = 316 - 5 - list.length * 41;
    for (var i = 0; i < list.length; i++) chip(V, list[i][0], list[i][1], x + i * 41, y0 + 4, list[i][1] >= 4 && list[i][1] === list[0][1]);
    if (!pending && msgT <= 0) DS.sys(list.length ? "数字＝1発で減る体力（ROM の表から）．タッチで切り替え" : "このボスのダメージ表は読めません", 12, y0 + hh - 17, 10, "g");
  }

  function drawStage(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = V.hp & 0x80, left = 8 - count(V.beat), i;
    for (i = 0; i < 8; i++) {
      var x = 4 + (i % 4) * 78, y = 32 + ((i / 4) | 0) * 70, done = stageDone(V, i), here = play && V.stage === i, b = GAME.bosses[i];
      DS.frame(x, y, 78, 70, here ? "y" : done ? "g" : "w", here ? "#182048" : "#000");
      face(i, x + 6, y + 6, done);
      if (done) DS.sys("撃破", x + 22, y + 16, 12, "y", "center");
      DS.sys(b.name, x + 39, y + 41, 9, done ? "g" : "w", "center");
      DS.sys("効く", x + 42, y + 6, 9, "c"); DS.text(GAME.weapons[b.weak].k, x + 60, y + 7, owned(V, b.weak) ? "y" : "g");
      DS.sys("ミス", x + 42, y + 22, 9, "c"); DS.text(DS.pad(save.deaths[i] || 0, 2), x + 60, y + 23, "w");
      DS.sys(b.get.map(function (w) { return GAME.weapons[w].k; }).join("・") + " を入手", x + 39, y + 54, 9, done ? "d" : "g", "center");
    }
    var y0 = 174, t;
    DS.frame(4, y0, 312, H - DS.TAB_H - y0, "w");
    var wd = 0; for (var k = 8; k < GAME.stages.length; k++) wd += save.deaths[k] || 0;
    if (V.phase === 0) t = left ? "ボスはあと " + left + " 体" : "8体すべて撃破！";
    else if (V.phase < 0x12) { var n = 0; for (i = 0; i < 4; i++) n += V.beat >> GAME.docStages[i] & 1; t = "ドクロボットのステージ　4つのうち " + n + " つクリア"; }
    else if (V.phase < 0x80) t = "ドクロボットを全て撃破．ブレイクマンとの対決へ";
    else t = "ワイリーステージ";
    if (play && V.stage >= 8) t += "（いま " + (GAME.stages[V.stage] || "") + "，ここでのミス " + (save.deaths[V.stage] || 0) + "）";
    DS.sys(t, 12, y0 + 6, 10, V.phase || !left ? "y" : "w");
    DS.sys("ミス " + save.total + "（8ボス以外 " + wd + "）　切り替え " + save.switches + " 回　スライディング " + (save.slides || 0) + " 回", 12, y0 + 20, 9, "g");
  }

  function drawPass(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var c = pwCells(V), gx = 30, gy = 56, s = 23, g = DS.g, i;
    DS.frame(4, 32, 172, 180, "w");
    for (i = 0; i < 6; i++) { DS.text(String(i + 1), gx + i * s + 8, gy - 14, "w"); DS.text("ABCDEF"[i], gx - 14, gy + i * s + 8, "w"); }
    for (i = 0; i <= 6; i++) { DS.rect(gx + i * s, gy, 1, 6 * s + 1, "c"); DS.rect(gx, gy + i * s, 6 * s + 1, 1, "c"); }
    if (c) for (i = 0; i < 36; i++) if (c[i]) {
      var x = gx + (i % 6) * s + 12, y = gy + ((i / 6) | 0) * s + 12;
      g.fillStyle = c[i] === 1 ? "#f83800" : "#3cbcfc"; g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fill();
      g.fillStyle = c[i] === 1 ? "#fca044" : "#fcfcfc"; g.fillRect(x - 4, y - 5, 3, 3);
    }
    DS.frame(180, 32, 136, 180, "w");
    DS.sys("いまのパスワード", 188, 38, 11, "y");
    if (c) {
      var t = pwText(c).split("/");
      DS.sys("赤", 188, 55, 10, "r"); DS.sysWrap(t[0], 204, 55, 108, 10, "w", 12);
      if (t[1]) { DS.sys("青", 188, 81, 10, "c"); DS.sysWrap(t[1], 204, 81, 108, 10, "w", 12); }
    }
    DS.sys("E缶 " + Math.min(9, bcd(V.etank)) + " 個" + (bcd(V.etank) > 9 ? "（9個ぶんまで）" : ""), 188, 108, 10, "w");
    DS.sysWrap("ボスを倒したり E缶が増減したりすると自動で変わります．ゲームの PASS WORD 画面と同じ並びです", 188, 124, 122, 9, "g", 12);
    if (save.pwPrev) { var p = save.pwPrev.split("/"); DS.sys("ひとつ前の控え", 188, 168, 10, "c"); DS.sysWrap("赤 " + p[0] + (p[1] ? "　青 " + p[1] : ""), 188, 182, 124, 9, "g", 11); }
  }

  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png" },
    font: GAME.font,
    init: function (V) {
      var d = { stage: 0, state: 0, scrl: 0, bflag: 0, phase: 0, beat: 0, weapon: 0, hp: 0, lives: 2, etank: 0, bgauge: 0, lgauge: 0, sprbank: 1, mode: 0,
                pflag: 0, o1: 0, o2: 0, o3: 0, bossid: 0, pal1: 0x2C, pal2: 0x11 }, i;
      for (i = 1; i < NW; i++) d["en" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0, slides: 0 };
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawWeapon, drawStage, drawPass][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("w:") === 0) request(DS.V, +id.slice(2));
    }
  });
})();
