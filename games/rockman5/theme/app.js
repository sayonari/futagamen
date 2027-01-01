/* ロックマン5 ブルースの罠!? 2画面目 ―― 持ち替え・E缶・パスワード・記録の仕組み（見た目は view.js，面の図は assets/map.js）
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
      { k: "P", s: "バスター", name: "ロックバスター" },
      { k: "WW", s: "ウォーター", name: "ウォーターウェーブ" },
      { k: "GA", s: "ジャイロ", name: "ジャイロアタック" },
      { k: "CE", s: "クリスタル", name: "クリスタルアイ" },
      { k: "NB", s: "ナパーム", name: "ナパームボム" },
      { k: "SA", s: "アロー", name: "スーパーアロー" },
      { k: "PS", s: "ストーン", name: "パワーストーン" },
      { k: "GH", s: "グラビティ", name: "グラビティーホールド" },
      { k: "CK", s: "チャージ", name: "チャージキック" },
      { k: "SC", s: "スター", name: "スタークラッシュ" },
      { k: "RC", s: "Rコイル", name: "ラッシュコイル", rush: true, mate: ["o4", 0x304], mateName: "ラッシュ" },
      { k: "RJ", s: "Rジェット", name: "ラッシュジェット", rush: true, mate: ["o4", 0x304], mateName: "ラッシュ" },
      { k: "BT", s: "ビート", name: "ビート", beat: true, mate: ["o1", 0x301], mateName: "ビート" }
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

  var ROM = window.RM_ROM || null;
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

  // ---- E缶（自前アプリだけ．2度さわると使う）：体力を満タンにし，E缶を1つ減らす．同じコマに書く ----
  function useTank(V, armed) {
    var n = V.etank & 15;
    if (!DS.ext) { say("E缶は ポーズ画面で つかいます"); return false; } if (!inPlay(V)) { say("ステージの中だけ使えます"); return false; } if (!n) { say("E缶を 持っていません"); return false; }
    if (life(V) >= GAME.lifeMax) { say("体力は 満タンです"); return false; } if (life(V) === 0 || GAME.maxState < V.state) { say("いまは 使えません"); return false; }
    if (!armed) { say("もう一度 さわると E缶を つかう"); return true; }
    DS.writes([[0xB0, 0x80 | GAME.lifeMax], [0xBD, V.etank & 0xF0 | n - 1]]); V.hp = 0x80 | GAME.lifeMax; V.etank = V.etank & 0xF0 | n - 1;
    if (DS.buzz) DS.buzz(60); say("体力が 満タンに なった！"); return false;
  }
  // ボスに効く武器：ROM のダメージ表（その敵の番号の行．ビット7 は別の印なので外す）から，効く順に並べる
  function weakList(V) {
    var row = ROM && ROM.dmg[V.bossid], out = [];
    if (!row) return out;
    for (var w = 0; w < NW; w++) if (!GAME.weapons[w].rush && (row[w] & 0x7F)) out.push([w, row[w] & 0x7F]);
    out.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return out;
  }

  // M缶：体力と，持っている武器の全部を満タンにする
  function useM(V, armed) {
    var n = V.mtank & 15, l = [], i;
    if (!DS.ext) { say("M缶は ポーズ画面で つかいます"); return false; } if (!inPlay(V)) { say("ステージの中だけ使えます"); return false; } if (!n) { say("M缶を 持っていません"); return false; } if (life(V) === 0 || V.state > GAME.maxState) { say("いまは 使えません"); return false; }
    if (!armed) { say("もう一度 さわると M缶を つかう"); return true; }
    l.push([0xB0, 0x80 | GAME.lifeMax], [0xBE, V.mtank & 0xF0 | n - 1]); for (i = 1; i < NW; i++) if (owned(V, i)) l.push([0xB0 + i, 0x80 | GAME.lifeMax]); DS.writes(l); V.mtank = V.mtank & 0xF0 | n - 1; if (DS.buzz) DS.buzz(60); say("ぜんぶ 満タンに なった！"); return false;
  }
  // ---- 見た目は view.js ----
  RV.make({
    title: DS.tag === "us" ? "MEGA MAN 5" : "ROCKMAN 5", order: GAME.order, weapons: GAME.weapons, bosses: GAME.bosses, max: GAME.lifeMax, route: [4, 0, 3, 7, 6, 2, 5, 1],      // route＝おすすめの順（前の面の武器が，次のボスに効く並び）
    own: owned, energy: energy, cur: function (V) { return Math.min(NW - 1, V.weapon); }, inPlay: inPlay, onStage: function (V) { return (V.hp & 0x80) !== 0 && (V.lgauge & 0x80) !== 0; }, life: life, lives: function (V) { return bcd(V.lives); }, etank: function (V) { return V.etank & 15; }, mtank: function (V) { return V.mtank & 15; }, useM: useM,
    stage: function (V) { return V.stage; }, stageName: function (V) { return GAME.stages[V.stage] || ""; }, stageShort: function (s) { return s < 12 ? "ブルース" + (s - 7) : "W" + (s - 11); }, badge: function (i) { return i < 12 ? "B" : "W"; },
    pos: function (V) { return V.pscr === undefined ? [-1, 0, 0] : [V.pscr, V.px, V.py]; }, done: function (V, i) { return (V.beat >> i & 1) === 1; }, boss: function (V) { return bossOn(V) ? { id: V.bossid, face: V.stage, hp: Math.min(28, V.bosshp), name: GAME.bosses[V.stage] ? GAME.bosses[V.stage].name : V.stage < 12 ? BLUES + "の ボス" : "ワイリーの ボス", weak: weakList(V) } : null; }, charge: function (V) { return Math.min(1, V.charge / GAME.chargeMax); },
    msg: function () { return pending ? GAME.weapons[pending.w].s + "に 替えるのを 待っています" : msgT > 0 ? msg : ""; }, pending: function () { return pending ? pending.w : -1; }, request: request, useE: useTank,
    badgeOf: function (V, i, x, y) { var on = ROM && V.letters & ROM.plate[i]; DS.g.globalAlpha = on ? 1 : 0.35; RV.item("V", x + 7, y + 8, 16); DS.g.globalAlpha = 1; },      // その面の文字板を取ったか
    fill: function (V, x, y, w, h) { var n = count(V.letters), i; RV.plate(x, y, w, h, n === 8 ? "#ffe14a" : 0); K.t(n === 8 ? "ビートを 呼べる" : "文字板 " + n + "/8", x + 6, y + 4, 11, n === 8 ? "#ffe14a" : "#fff", { w: w - 12 }); for (i = 0; i < 8; i++) { DS.g.globalAlpha = i < n ? 1 : 0.3; RV.item("V", x + 10 + i * (w - 20) / 7, y + h - 10, 13); } DS.g.globalAlpha = 1; }, save: function () { return save; },
    pw: function (V) { var c = pwCells(V), t = (pwText(c) || "/").split("/"); return { cells: c, lines: t ? [[t[0], "#ff5030"], [t[1], "#50b0ff"]] : [], info: ["たおした ボス " + count(V.beat) + "体", "文字板 " + count(V.letters) + "/8"], note: "ボスと 文字板で 決まる．E缶は 入らない", prev: save.pwPrev }; }
  });
  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png", tiles: "assets/tiles.png" },
    font: GAME.font,
    init: function (V) {
      var d = { mode: 0x10, lgauge: 0, bgauge: 0, state: 0, weapon: 0, charge: 0, f54: 0, stage: 0, letters: 0, beat: 0, hp: 0, etank: 0x80, mtank: 0x80, lives: 2,
                sprbank: 6, pflag: 0, o1: 0, o2: 0, o3: 0, o4: 0, o5: 0, bossid: 0, bosshp: 0, pal1: 0x2C, pal2: 0x11 }, i;
      for (i = 1; i < NW; i++) d["en" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 };
    },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (flash > 0) flash--; RV.draw(g, V); },
    tap: function (id, x, y) { RV.tap(id, x, y); }
  });
  DS.dbg = function () { return RV.dbg(DS.V); };
})();
