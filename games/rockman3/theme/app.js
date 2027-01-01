/* ロックマン3 Dr.ワイリーの最期!? 2画面目 ―― 持ち替え・E缶・パスワード・記録の仕組み（見た目は view.js，面の図は assets/map.js）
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
      { k: "P", s: "バスター", name: "ロックバスター", en: null },
      { k: "GE", s: "ジェミニ", name: "ジェミニレーザー", en: "en1" },
      { k: "NE", s: "ニードル", name: "ニードルキャノン", en: "en2" },
      { k: "HA", s: "ハード", name: "ハードナックル", en: "en3" },
      { k: "MA", s: "マグネット", name: "マグネットミサイル", en: "en4" },
      { k: "TO", s: "タップ", name: "タップスピン", en: "en5" },
      { k: "SN", s: "スネーク", name: "サーチスネーク", en: "en6" },
      { k: "RC", s: "Rコイル", name: "ラッシュコイル", en: "en7", rush: true },
      { k: "SP", s: "スパーク", name: "スパークショック", en: "en8" },
      { k: "RM", s: "Rマリン", name: "ラッシュマリン", en: "en9", rush: true },
      { k: "SH", s: "シャドー", name: "シャドーブレード", en: "en10" },
      { k: "RJ", s: "Rジェット", name: "ラッシュジェット", en: "en11", rush: true }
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

  var ROM = window.RM_ROM || null;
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

  // ---- E缶（自前アプリだけ．2度さわると使う）：体力を満タンにし，E缶を1つ減らす．同じコマに書く ----
  function useTank(V, armed) {
    var n = bcd(V.etank);
    if (!DS.ext) { say("E缶は ポーズ画面で つかいます"); return false; } if (!inPlay(V)) { say("ステージの中だけ使えます"); return false; } if (!n) { say("E缶を 持っていません"); return false; }
    if (life(V) >= GAME.lifeMax) { say("体力は 満タンです"); return false; } if (life(V) === 0 || GAME.okStates.indexOf(V.state) < 0) { say("いまは 使えません"); return false; }
    if (!armed) { say("もう一度 さわると E缶を つかう"); return true; }
    DS.writes([[0xA2, 0x80 | GAME.lifeMax], [0xAF, ((n - 1) / 10 | 0) << 4 | (n - 1) % 10]]); V.hp = 0x80 | GAME.lifeMax; V.etank = ((n - 1) / 10 | 0) << 4 | (n - 1) % 10;
    if (DS.buzz) DS.buzz(60); say("体力が 満タンに なった！"); return false;
  }
  // ボスに効く武器：ROM のダメージ表（その敵の番号の行）から，持っている武器を効く順に並べる
  function weakList(V, id) {
    var row = ROM && ROM.dmg[id], out = [];
    if (!row) return out;
    for (var w = 0; w < NW; w++) if (!GAME.weapons[w].rush && row[w]) out.push([w, row[w] === 0x58 ? 0 : row[w]]);
    out.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return out;
  }

  // ---- 見た目は view.js ----
  RV.make({
    title: DS.tag === "us" ? "MEGA MAN 3" : "ROCKMAN 3", order: [0, 1, 2, 3, 4, 5, 6, 8, 10, 7, 9, 11], weapons: GAME.weapons, bosses: GAME.bosses, max: GAME.lifeMax, route: [4, 7, 6, 1, 3, 5, 2, 0],      // route＝おすすめの順（前の面の武器が，次のボスに効く並び）
    own: owned, energy: energy, cur: function (V) { return Math.min(NW - 1, V.weapon); }, inPlay: inPlay, onStage: function (V) { return (V.hp & 0x80) !== 0 && (V.lgauge & 0x80) !== 0; }, life: life, lives: function (V) { return bcd(V.lives); }, etank: function (V) { return bcd(V.etank); },
    stage: function (V) { return V.stage; }, stageName: function (V) { return GAME.stages[V.stage] || ""; }, stageShort: function (s) { return s < 12 ? "ドクロ" + (s - 7) : "W" + (s - 11); }, badge: function (i) { return i < 12 ? "D" : "W"; },
    pos: function (V) { return V.pscr === undefined ? [-1, 0, 0] : [V.pscr, V.px, V.py]; }, done: function (V, i) { return stageDone(V, i); }, boss: function (V) { return bossOn(V) ? { id: V.bossid, face: V.stage, hp: V.bgauge & 0x1F, name: GAME.bosses[V.stage] ? GAME.bosses[V.stage].name : V.stage < 12 ? "ドクロボット" : "ワイリーの ボス", weak: weakList(V, ROM && ROM.dmg[V.bossid] ? V.bossid : lastBoss) } : null; },
    msg: function () { return pending ? GAME.weapons[pending.w].s + "に 替えるのを 待っています" : msgT > 0 ? msg : ""; }, pending: function () { return pending ? pending.w : -1; }, request: request, useE: useTank, save: function () { return save; },
    pw: function (V) { var c = pwCells(V), t = (pwText(c) || "/").split("/"); return { cells: c, lines: t ? [["" + t[0], "#ff5030"]].concat(t[1] ? [[t[1], "#50b0ff"]] : []) : [], info: ["たおした ボス " + count(V.beat) + "体", "E缶 " + Math.min(9, bcd(V.etank)) + "個"], note: "ボスか E缶が 変わると 自動で 変わる", prev: save.pwPrev }; }
  });
  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png", tiles: "assets/tiles.png" },
    font: GAME.font,
    init: function (V) {
      var d = { stage: 0, state: 0, scrl: 0, bflag: 0, phase: 0, beat: 0, weapon: 0, hp: 0, lives: 2, etank: 0, bgauge: 0, lgauge: 0, sprbank: 1, mode: 0,
                pflag: 0, o1: 0, o2: 0, o3: 0, bossid: 0, pal1: 0x2C, pal2: 0x11 }, i;
      for (i = 1; i < NW; i++) d["en" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0, slides: 0 };
    },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (flash > 0) flash--; RV.draw(g, V); },
    tap: function (id, x, y) { RV.tap(id, x, y); }
  });
  DS.dbg = function () { return RV.dbg(DS.V); };
})();
