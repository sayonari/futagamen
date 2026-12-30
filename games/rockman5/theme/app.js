/* ロックマン5 ブルースの罠!? 2画面目（作りと見た目は games/rockman2 にそろえた）
 *  WEAPON … 武器・ラッシュ・ビートをタッチで切り替え（ポーズ画面を開かない），全武器のエネルギー，ライフ・E缶・M缶・残機，
 *            チャージの目盛り，ボスの体力と効く武器
 *  STAGE  … 倒したボスの一覧，ステージごとのミスの回数，効く武器の早見，文字板（ROCKMANV）の数とビート
 *  PASS   … いまの状態のパスワード（ゲームと同じ決まりで計算）と，ひとつ前の控え
 *
 * 武器切り替えの仕組み（くわしくは NOTES.md）
 *  絵は CHR-ROM なので，ゲームのポーズ画面が閉じるときにすること（色2つとその控え2組・スプライトの絵のバンク番号・カーソル・武器ゲージ・武器番号）を
 *  RAM に書くだけで，絵まで1回で切り替わる．自分の弾が画面に残っているあいだは切り替えない（消えるまで少し待つ）
 */
(function () {
  "use strict";

  // =====================================================================================
  //  ゲームごとの違い
  // =====================================================================================
  var BLUES = DS.tag === "us" ? "PROTO" : "BLUES";      // 米国版での名前（PROTO MAN．幅に入るよう PROTO だけ）
  var GAME = {
    saveKey: "rockman5_ds",
    lifeMax: 28,
    addr: { weapon: 0x32, cursor: 0x50, gauge: 0x2E, pal: [0x612, 0x613], palCopy: [0x632, 0x633], palCopy2: [0x7C2, 0x7C3], palFlag: 0x18, charge: 0x38, sprBank: 0xED },
    maxState: 3,                 // V.state（ロックマンの動作）がこの値以下のときだけゲームのポーズ画面が開く
    slots: ["o1", "o2", "o3", "o4", "o5"],
    chargeMax: 0x51,
    // 武器（番号＝$32 の値）：k＝画面の字，mate＝連れ（ラッシュ・ビート）が入る枠の dataPoint と番地
    weapons: [
      { k: "P", name: "ロックバスター" },
      { k: "WW", name: "ウォーターウェーブ" },
      { k: "GA", name: "ジャイロアタック" },
      { k: "CE", name: "クリスタルアイ" },
      { k: "NB", name: "ナパームボム" },
      { k: "SA", name: "スーパーアロー" },
      { k: "PS", name: "パワーストーン" },
      { k: "GH", name: "グラビティーホールド" },
      { k: "CK", name: "チャージキック" },
      { k: "SC", name: "スタークラッシュ" },
      { k: "RC", name: "ラッシュコイル", rush: true, mate: ["o4", 0x304], mateName: "ラッシュ" },
      { k: "RJ", name: "ラッシュジェット", rush: true, mate: ["o4", 0x304], mateName: "ラッシュ" },
      { k: "BT", name: "ビート", beat: true, mate: ["o1", 0x301], mateName: "ビート" }
    ],
    order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    stages: ["GRAVITY MAN", "WAVE MAN", "STONE MAN", "GYRO MAN", "STAR MAN", "CHARGE MAN", "NAPALM MAN", "CRYSTAL MAN",
             BLUES + " STAGE 1", BLUES + " STAGE 2", BLUES + " STAGE 3", BLUES + " STAGE 4", "WILY STAGE 1", "WILY STAGE 2", "WILY STAGE 3", "WILY STAGE 4"],
    // ボス8体（ステージ番号の順）．weak＝いちばん効く武器，get＝倒すと手に入る武器
    bosses: [
      { name: "グラビティーマン", weak: 9, get: [7] },
      { name: "ウェーブマン", weak: 8, get: [1] },
      { name: "ストーンマン", weak: 4, get: [6] },
      { name: "ジャイロマン", weak: 7, get: [2, 11] },
      { name: "スターマン", weak: 1, get: [9, 5] },
      { name: "チャージマン", weak: 6, get: [8] },
      { name: "ナパームマン", weak: 3, get: [4] },
      { name: "クリスタルマン", weak: 2, get: [3] }
    ],
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" }
  };
  // =====================================================================================

  var W = 320, H = 240, ROM = window.RM_ROM || null;
  var TABS = ["WEAPON", "STAGE", "PASS"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load(GAME.saveKey, { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 });
  var A = GAME.addr, NW = GAME.weapons.length;
  var pending = null, expect = null, cur = -1, lastLives = -1;
  var msg = "", msgT = 0, flash = 0;

  function persist() { DS.save(GAME.saveKey, save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }

  // ---- 状態の読み取り ----
  function inPlay(V) { return (V.hp & 0x80) !== 0 && V.pflag === 1 && (V.lgauge & 0x80) !== 0 && V.mode < 0x10; }
  function owned(V, i) { return i === 0 || (V["en" + i] & 0x80) !== 0; }
  function energy(V, i) { return i === 0 ? GAME.lifeMax : V["en" + i] & 0x1F; }
  function life(V) { return V.hp & 0x80 ? V.hp & 0x1F : 0; }
  function bossOn(V) { return inPlay(V) && (V.bgauge & 0x80) !== 0; }
  function mateOut(V, w) { var m = GAME.weapons[w] && GAME.weapons[w].mate; return m && V[m[0]] ? m : null; }
  // 自分の弾が残っているか．いまの武器の連れ（ラッシュ・ビート）の枠は数えない（切り替えるときに片づける）
  function busySlot(V) {
    var m = GAME.weapons[V.weapon] && GAME.weapons[V.weapon].mate;
    for (var i = 0; i < GAME.slots.length; i++) if (V[GAME.slots[i]] && !(m && m[0] === GAME.slots[i])) return true;
    return false;
  }
  function blocked(V) {
    if (!ROM) return "素材がありません（build）";
    if (!DS.connected) return "ゲームとつながっていません";
    if (!inPlay(V)) return "ステージの中だけ使えます";
    if (life(V) === 0) return "いまは切り替えられません";
    if (V.state > GAME.maxState || V.f54) return "いまは切り替えられません";
    if (busySlot(V)) return "弾が画面に残っています";
    return "";
  }
  function waitable(why, V) { return why === "弾が画面に残っています" || (why === "いまは切り替えられません" && inPlay(V) && life(V) > 0); }

  // ---- 武器の切り替え：ゲームのポーズ画面が閉じるときと同じ内容を書く．武器番号が最後 ----
  function switchWrites(V, w) {
    var p = ROM.pal[w], out = [], m = mateOut(V, V.weapon);
    if (m) out.push([m[1], 0]);                                   // 出ているラッシュ・ビートを片づける
    out.push([A.pal[0], p[0]], [A.pal[1], p[1]], [A.palCopy[0], p[0]], [A.palCopy[1], p[1]], [A.palCopy2[0], p[0]], [A.palCopy2[1], p[1]], [A.palFlag, 1],
             [A.sprBank, ROM.bank[w]], [A.cursor, ROM.cur[w]], [A.charge, 0], [A.gauge, w ? 0x80 | w : 0], [A.weapon, w]);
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
    else if (waitable(why, V)) pending = { w: w, n: 0, why: why };
    else say(why);
  }

  // ---- パスワード（ゲームと同じ決まり．表は build.py が ROM から取り出す）．戻り値：36マスの 0 なし／1 赤／2 青 ----
  function pwCells(V) {
    if (!ROM || !ROM.pw) return null;
    var c = [], i, T = ROM.pw;
    for (i = 0; i < 36; i++) c.push(0);
    for (i = 0; i < 3; i++) {
      var sh = [6, 3, 0][i], r = V.beat >> sh & 7, b = V.letters >> sh & 7;
      c[T.cell[T.base[i] + r]] = 1;
      c[(r === b ? T.same : T.cell)[T.base[i] + b]] = 2;
    }
    return c;
  }
  function pwText(c) {
    if (!c) return "";
    var r = [], b = [];
    for (var i = 0; i < 36; i++) if (c[i]) (c[i] === 1 ? r : b).push("ABCDEF"[(i / 6) | 0] + (i % 6 + 1));
    return r.join(" ") + "/" + b.join(" ");
  }
  function count(bits) { var n = 0; for (var i = 0; i < 8; i++) n += bits >> i & 1; return n; }

  function update(V, first) {
    if (first) { cur = V.weapon; lastLives = V.lives; }
    if (expect) {
      if (V.weapon === expect.w) expect = null;
      else if (++expect.n > 6) {
        if (expect.tries++ < 1 && !blocked(V)) { DS.writes(switchWrites(V, expect.w)); expect.n = 0; }
        else { expect = null; cur = V.weapon; say("切り替えられませんでした"); }
      }
    } else if (V.weapon !== cur) { cur = V.weapon; pending = null; }   // ゲーム側（ポーズ画面・やられたとき）で変わった
    if (pending) {
      if (!owned(V, pending.w)) pending = null;
      else { var why = blocked(V); if (!why) doSwitch(V, pending.w); else if (++pending.n > 25) { say(why); pending = null; } }
    }
    // 記録
    if (lastLives >= 0 && bcd(V.lives) < bcd(lastLives) && (V.hp & 0x80)) { var k = String(V.stage); save.deaths[k] = (save.deaths[k] || 0) + 1; save.total++; persist(); }
    lastLives = V.lives;
    var pw = pwText(pwCells(V));
    if (pw && pw !== save.pw && (V.hp & 0x80) && (V.beat || V.letters || save.pw)) { if (save.pw) save.pwPrev = save.pw; save.pw = pw; persist(); }
  }

  // ---- 描画 ----
  function big(str, x, y, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(2, 2); DS.text(str, 0, 0, c); g.restore(); }
  function rock(w, x, y, alpha) { var g = DS.g; if (!DS.img.rock || !DS.img.rock.naturalWidth) return; g.globalAlpha = alpha || 1; g.drawImage(DS.img.rock, w * 24, 0, 24, 24, x, y, 24, 24); g.globalAlpha = 1; }
  function face(id, x, y, dim) {
    var g = DS.g;
    if (id < 8 && DS.img.faces && DS.img.faces.naturalWidth) g.drawImage(DS.img.faces, id * 32, 0, 32, 32, x, y, 32, 32);
    else { DS.rect(x, y, 32, 32, "#102040"); big(id < 12 ? "B" : "W", x + 8, y + 8, "c"); }
    if (dim) { g.fillStyle = "rgba(0,0,0,.62)"; g.fillRect(x, y, 32, 32); }
    g.fillStyle = "#fff"; g.fillRect(x - 1, y - 1, 34, 1); g.fillRect(x - 1, y + 32, 34, 1); g.fillRect(x - 1, y, 1, 32); g.fillRect(x + 32, y, 1, 32);
  }
  function wcol(w, n) { return ROM ? ROM.rgb[w][n || 0] : "#3cbcfc"; }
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
    DS.sys("E缶", 152, 3, 10, "c"); DS.text(String(V.etank & 15), 174, 5, "w");
    DS.sys("M缶", 188, 3, 10, "c"); DS.text(String(V.mtank & 15), 211, 5, "w");
    DS.sys("残機", 226, 3, 10, "c"); DS.text(DS.pad(bcd(V.lives), 2), 248, 5, "w");
    DS.sys("ミス", 270, 3, 10, "c"); DS.text(DS.pad(save.total, 3), 292, 5, "w");
    // ステージ名．P を選んでいるステージ中は，右にチャージの目盛り
    DS.text(V.hp & 0x80 && V.lgauge & 0x80 ? (GAME.stages[V.stage] || "") : "", 152, 18, "g");
    if (inPlay(V) && V.weapon === 0) {
      var c = Math.min(GAME.chargeMax, V.charge), full = c >= GAME.chargeMax;
      DS.rect(262, 18, 54, 8, "#fff"); DS.rect(263, 19, 52, 6, "#000");
      DS.rect(263, 19, Math.round(52 * c / GAME.chargeMax), 6, full ? ((DS.tick >> 1) & 1 ? "y" : "o") : "c");
    }
  }

  function drawWeapon(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = inPlay(V);
    for (var n = 0; n < NW; n++) {
      var i = GAME.order[n], x = 4 + (n % 5) * 62.5 | 0, y = 32 + ((n / 5) | 0) * 42, own = owned(V, i), on = V.weapon === i, wait = pending && pending.w === i;
      var blink = (DS.tick >> 1) & 1, e = energy(V, i), wp = GAME.weapons[i];
      DS.frame(x, y, 62, 42, on ? (flash > 0 && blink ? "w" : "y") : wait && blink ? "o" : own ? "w" : "d", on ? "#182048" : "#000");
      big(wp.k, x + 4, y + 6, own ? (on ? "y" : wp.rush ? "c" : wp.beat ? "n" : "w") : "d");
      if (own) {
        rock(i, x + 36, y + 3, play ? 1 : 0.45);
        if (i) { DS.text(DS.pad(e, 2), x + 41, y + 30, e === 0 ? "r" : "w"); gauge(x + 4, y + 30, e, GAME.lifeMax, wcol(i, 0), 1); }
        else { DS.sys("∞", x + 43, y + 27, 12, "w"); gauge(x + 4, y + 30, GAME.lifeMax, GAME.lifeMax, wcol(i, 0), 1); }
      } else DS.text("--", x + 41, y + 30, "d");
      DS.hit("w:" + i, x, y, 62, 42);
    }
    // 空いている2マスに文字板の数
    var lx = 4 + 3 * 62.5 | 0, ly = 32 + 2 * 42, nl = count(V.letters);
    DS.frame(lx, ly, 124, 42, owned(V, 12) ? "n" : "d");
    DS.sys("文字板", lx + 6, ly + 5, 10, "c"); DS.text(nl + "/8", lx + 44, ly + 7, nl === 8 ? "y" : "w");
    for (var k = 0; k < 8; k++) DS.rect(lx + 6 + k * 14, ly + 22, 12, 6, k < nl ? "n" : "#404040");
    DS.sys(owned(V, 12) ? "ビートを呼べます" : "8枚でビート", lx + 6, ly + 29, 9, owned(V, 12) ? "n" : "g");
    if (flash > 0) flash--;
    var y0 = 160, hh = H - DS.TAB_H - y0;
    if (bossOn(V)) drawBoss(V, y0, hh);
    else {
      DS.frame(4, y0, 312, hh, "w");
      var wp2 = GAME.weapons[V.weapon];
      if (!play) { DS.sys("ステージで動けるあいだ，武器をタッチで切り替えられます", 12, y0 + 5, 11, "w"); DS.sys("パスワードは PASS，ボスの早見は STAGE のタブへ", 12, y0 + 21, 10, "g"); }
      else if (wp2 && wp2.mate) { DS.sys(wp2.name + (mateOut(V, V.weapon) ? "：" + wp2.mateName + "が出ています" : "：B ボタンで呼ぶ"), 12, y0 + 5, 11, wp2.rush ? "c" : "n"); DS.sys("ほかの武器をタッチすると，" + wp2.mateName + "は帰ります", 12, y0 + 21, 10, "g"); }
      else if (V.weapon === 0) { DS.sys("武器をタッチ → ポーズせずにその場で切り替え", 12, y0 + 5, 11, "w"); DS.sys("右上の目盛り＝チャージ（B を押し続けるとたまる）", 12, y0 + 21, 10, "g"); }
      else { DS.sys("武器をタッチ → ポーズせずにその場で切り替え", 12, y0 + 5, 11, "w"); DS.sys("弾が画面に残っているあいだは，消えるのを待って切り替えます", 12, y0 + 21, 10, "g"); }
    }
    status(V, y0, hh);
  }
  function status(V, y0, hh) {
    var y = y0 + hh - 17;
    if (pending) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(GAME.weapons[pending.w].name + " に切り替え待ち（" + pending.why + "）", 12, y, 10, "o"); }
    else if (msgT > 0) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(msg, 12, y, 10, "y"); }
  }
  // ボスに効く武器：ROM のダメージ表（その敵の番号の行．ビット7 は別の印なので外す）から，効く順に並べる
  function weakList(V) {
    var row = ROM && ROM.dmg[V.bossid], out = [];
    if (!row) return out;
    for (var w = 0; w < NW; w++) if (!GAME.weapons[w].rush && (row[w] & 0x7F)) out.push([w, row[w] & 0x7F]);
    out.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return out;
  }
  function chip(V, w, d, x, y, top) {
    var own = owned(V, w), on = V.weapon === w;
    DS.frame(x, y, 40, 22, on ? "y" : own ? "w" : "d", on ? "#182048" : "#000");
    DS.text(GAME.weapons[w].k, x + 4, y + 7, own ? (top ? "r" : "w") : "d");
    DS.text(String(d), x + 28, y + 7, own ? "y" : "d");
    DS.hit("w:" + w, x, y, 40, 22);
  }
  function drawBoss(V, y0, hh) {
    var st = V.stage, b = GAME.bosses[st], hp = Math.min(28, V.bosshp), list = weakList(V).slice(0, 4);
    DS.frame(4, y0, 312, hh, "r");
    face(st, 10, y0 + 5);
    DS.sys(b ? b.name : "ボス", 48, y0 + 4, 11, "w");
    gauge(48, y0 + 19, hp, GAME.lifeMax, "r", 2); DS.text(DS.pad(hp, 2), 110, y0 + 19, "w");
    var x = 316 - 5 - list.length * 41;
    for (var i = 0; i < list.length; i++) chip(V, list[i][0], list[i][1], x + i * 41, y0 + 4, list[i][1] >= 3 && list[i][1] === list[0][1]);
    if (!pending && msgT <= 0) DS.sys(list.length ? "数字＝1発で減る体力（ROM の表から）．タッチで切り替え" : "このボスのダメージ表は読めません", 12, y0 + hh - 17, 10, "g");
  }

  function drawStage(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = (V.hp & 0x80) && (V.lgauge & 0x80), st = V.stage, left = 8 - count(V.beat), nl = count(V.letters);
    for (var i = 0; i < 8; i++) {
      var x = 4 + (i % 4) * 78, y = 32 + ((i / 4) | 0) * 70, done = (V.beat >> i & 1) === 1, here = play && st === i, b = GAME.bosses[i];
      DS.frame(x, y, 78, 70, here ? "y" : done ? "g" : "w", here ? "#182048" : "#000");
      face(i, x + 6, y + 6, done);
      if (done) DS.sys("撃破", x + 22, y + 16, 12, "y", "center");
      DS.sys(b.name, x + 39, y + 41, 9, done ? "g" : "w", "center");
      DS.sys("効く", x + 42, y + 6, 9, "c"); DS.text(GAME.weapons[b.weak].k, x + 60, y + 7, owned(V, b.weak) ? "y" : "g");
      DS.sys("ミス", x + 42, y + 22, 9, "c"); DS.text(DS.pad(save.deaths[i] || 0, 2), x + 60, y + 23, "w");
      DS.sys(b.get.map(function (w) { return GAME.weapons[w].k; }).join("・") + " を入手", x + 39, y + 54, 9, done ? "d" : "g", "center");
    }
    var y0 = 174, wd = 0;
    DS.frame(4, y0, 312, H - DS.TAB_H - y0, "w");
    for (var k = 8; k < 16; k++) wd += save.deaths[k] || 0;
    var t = left ? "ボスはあと " + left + " 体" : "8体すべて撃破！";
    if (play && st >= 8) t = (GAME.stages[st] || "") + "　ここでのミス " + (save.deaths[st] || 0);
    DS.sys(t, 12, y0 + 6, 10, left ? "w" : "y");
    DS.sys("文字板 " + nl + "/8" + (owned(V, 12) ? "　ビート○" : "　各面に1枚"), 196, y0 + 7, 9, owned(V, 12) ? "n" : "g");
    DS.sys("ミス " + save.total + "（8ボス以外 " + wd + "）　切り替え " + save.switches + " 回", 12, y0 + 20, 9, "g");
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
      DS.sys("赤", 188, 56, 10, "r"); DS.text(t[0], 206, 58, "w");
      DS.sys("青", 188, 72, 10, "c"); DS.text(t[1], 206, 74, "w");
    }
    DS.sys("倒したボス " + count(V.beat) + " 体", 188, 92, 10, "w");
    DS.sys("文字板 " + count(V.letters) + " 枚", 188, 106, 10, "w");
    DS.sysWrap("倒したボスと文字板で決まります（E缶・M缶は入りません）．ゲームの PASS WORD 画面と同じ並びです", 188, 122, 122, 9, "g", 12);
    if (save.pwPrev) { var p = save.pwPrev.split("/"); DS.sys("ひとつ前の控え", 188, 172, 10, "c"); DS.sys("赤", 188, 185, 9, "r"); DS.text(p[0], 204, 186, "g"); DS.sys("青", 188, 197, 9, "c"); DS.text(p[1] || "", 204, 198, "g"); }
  }

  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png" },
    font: GAME.font,
    init: function (V) {
      var d = { mode: 0x10, lgauge: 0, bgauge: 0, state: 0, weapon: 0, charge: 0, f54: 0, stage: 0, letters: 0, beat: 0, hp: 0, etank: 0x80, mtank: 0x80, lives: 2,
                sprbank: 6, pflag: 0, o1: 0, o2: 0, o3: 0, o4: 0, o5: 0, bossid: 0, bosshp: 0, pal1: 0x2C, pal2: 0x11 }, i;
      for (i = 1; i < NW; i++) d["en" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 };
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
