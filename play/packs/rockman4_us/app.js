/* ロックマン4 新たなる野望!! 2画面目 ―― 持ち替え・E缶・パスワード・記録の仕組み（見た目は view.js，面の図は assets/map.js）
 *
 * 武器切り替えの仕組み（くわしくは NOTES.md）
 *  1) 色2つ（$612/$613 と控えの $632/$633）・ポーズ画面のカーソル（$138）・武器ゲージ（$131）・武器番号（$A0）を書く → その場で武器が変わる
 *  2) 弾の絵はカートリッジ内の絵を PPU へ送る作り（CHR-RAM）なので，絵16枚を「ゲーム自身の転送の口」
 *     （$780〜＝送り先・長さ・中身・終わりの印，$19＝送れの合図）に2枚ずつ書いて送らせる．
 *     この口は，画面が横に流れるあいだゲームが背景の書き換えに使う．そこで
 *       ・画面が流れていないあいだだけ書く ・書いた中身を読み戻して，全部そろっていたら合図を書く
 *       ・合図のあと中身が変わっていたら（ゲームに使われたら）その2枚は送り直す
 *  3) 自分の弾などが画面に残っているあいだは切り替えない（消えるまで少し待つ）
 * 自前アプリ（DS.ext）では，武器番号・色・絵16枚（PPU へ直接）・残っている弾の片づけを1回の DS.writes にまとめ，同じコマで全部替える（extSwitch）．
 *  弾を待つ・止まるのを待つ必要は無い
 */
(function () {
  "use strict";

  // =====================================================================================
  //  ゲームごとの違い
  // =====================================================================================
  var GAME = {
    saveKey: "rockman4_ds",
    lifeMax: 28,
    addr: { weapon: 0xA0, cursor: 0x138, gauge: 0x131, pal: [0x612, 0x613], palCopy: [0x632, 0x633], palFlag: 0x18, charge: 0x35, rush: 0x304,
            buf: 0x780, sendFlag: 0x19 },
    chr: { ppu: 0x1900, tiles: 16, perBatch: 2 },   // 武器の絵：PPU の $1900 から16枚（スプライト用タイル $90〜$9F）
    // 自前アプリで，切り替えと同じコマに片づけるもの：自分の弾とラッシュの枠 $301〜$304，チャージのあとの点滅 $36，
    // ロックマンの色の1つ目（ふだん $0F．チャージの点滅中だけ変わる）とその控え
    clear: { slots: [0x301, 0x302, 0x303, 0x304], fixed: [[0x36, 0], [0x611, 0x0F], [0x631, 0x0F]] },
    okStates: [0, 1, 3, 4],      // V.state がこの値のときだけゲームのポーズ画面が開く
    slots: ["o1", "o2", "o3", "o4"],
    chargeMax: 0x5C,
    // 武器（番号＝$A0 の値）：k＝画面の字，cur＝ポーズ画面のカーソル番号（$138）
    weapons: [
      { k: "P", s: "バスター", name: "ロックバスター", cur: 0 },
      { k: "RC", s: "Rコイル", name: "ラッシュコイル", cur: 10, rush: true },
      { k: "RJ", s: "Rジェット", name: "ラッシュジェット", cur: 12, rush: true },
      { k: "RM", s: "Rマリン", name: "ラッシュマリン", cur: 11, rush: true },
      { k: "TO", s: "レイン", name: "レインフラッシュ", cur: 2 },
      { k: "WI", s: "ワイヤー", name: "ワイヤー", cur: 13, item: true },
      { k: "BA", s: "バルーン", name: "バルーン", cur: 14, item: true },
      { k: "DI", s: "ダイブ", name: "ダイブミサイル", cur: 8 },
      { k: "RI", s: "リング", name: "リングブーメラン", cur: 5 },
      { k: "DR", s: "ドリル", name: "ドリルボム", cur: 3 },
      { k: "DU", s: "ダスト", name: "ダストクラッシャー", cur: 6 },
      { k: "PH", s: "ファラオ", name: "ファラオショット", cur: 4 },
      { k: "BR", s: "フラッシュ", name: "フラッシュストッパー", cur: 1 },
      { k: "SK", s: "スカル", name: "スカルバリアー", cur: 9 }
    ],
    order: [0, 12, 4, 9, 11, 8, 10, 7, 13, 1, 3, 2, 5, 6],     // 画面に並べる順（ゲームのポーズ画面と同じ）
    stages: ["BRIGHT MAN", "TOAD MAN", "DRILL MAN", "PHARAOH MAN", "RING MAN", "DUST MAN", "DIVE MAN", "SKULL MAN",
             "COSSACK 1", "COSSACK 2", "COSSACK 3", "COSSACK 4", "WILY STAGE 1", "WILY STAGE 2", "WILY STAGE 3", "WILY STAGE 4"],
    // ボス8体（ステージ番号の順）．weak＝いちばん効く武器，get＝倒すと手に入る武器
    bosses: [
      { name: "ブライトマン", weak: 4, get: [12] },
      { name: "トードマン", weak: 9, get: [4, 3] },
      { name: "ドリルマン", weak: 7, get: [9, 2] },
      { name: "ファラオマン", weak: 12, get: [11] },
      { name: "リングマン", weak: 11, get: [8] },
      { name: "ダストマン", weak: 8, get: [10] },
      { name: "ダイブマン", weak: 13, get: [7] },
      { name: "スカルマン", weak: 10, get: [13] }
    ],
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" }
  };
  // 書き込みの速さ：値が届くたび（約0.1秒ごと）に何バイトまで書くか．土台の目安「1秒あたり30回程度」に合わせて 3
  var WRITES_PER_UPDATE = 3;
  // =====================================================================================

  var ROM = window.RM_ROM || null;
  var save = DS.load(GAME.saveKey, { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 });
  var A = GAME.addr, NW = GAME.weapons.length, NT = GAME.chr.tiles, BL = 3 + GAME.chr.perBatch * 16 + 1;
  var ppu = [];                         // ppu[t]＝PPU のタイル t にいま入っている絵の組（分からなければ null）
  var job = null, pending = null, expect = null, quiet = 0, wasPlay = false, cur = -1, lastLives = -1, lastScroll = -1, lastScreen = -1;
  var msg = "", msgT = 0, flash = 0;

  function persist() { DS.save(GAME.saveKey, save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function bcd(v) { return (v >> 4) * 10 + (v & 15); }
  function setAll(v) { for (var i = 0; i < NT; i++) ppu[i] = v; }
  setAll(null);

  // ---- 状態の読み取り ----
  function inPlay(V) { return (V.hp & 0x80) !== 0 && V.pflag === 1 && (V.lgauge & 0x80) !== 0 && V.stage < 0x10; }
  function owned(V, i) { return i === 0 || (V["en" + i] & 0x80) !== 0; }
  function energy(V, i) { return i === 0 ? GAME.lifeMax : V["en" + i] & 0x1F; }
  function life(V) { return V.hp & 0x80 ? V.hp & 0x1F : 0; }
  function bossOn(V) { return inPlay(V) && (V.bgauge & 0x80) !== 0; }
  function busySlot(V) { for (var i = 0; i < GAME.slots.length; i++) if (V[GAME.slots[i]]) return true; return false; }
  function isRush(w) { return !!(GAME.weapons[w] && GAME.weapons[w].rush); }
  function blocked(V) {
    if (!ROM) return "素材がありません（build）";
    if (!DS.connected) return "ゲームとつながっていません";
    if (!inPlay(V)) return "ステージの中だけ使えます";
    if (life(V) === 0) return "いまは切り替えられません";
    if (V.state === 9) return "ボスの登場中です";
    if (GAME.okStates.indexOf(V.state) < 0) return "いまは切り替えられません";
    if (DS.ext) return V.f135 !== 0 && V.f135 !== 0x40 ? "いまは切り替えられません" : "";      // 弾・ラッシュ・雨・時間停止は同じコマで片づける
    if (V.rain) return "レインフラッシュの最中です";
    if (V.flash1 || V.flash2) return "フラッシュストッパーの最中です";
    if (V.f135 !== 0 && V.f135 !== 0x40) return "いまは切り替えられません";
    if (isRush(V.weapon) ? (V.o1 || V.o2 || V.o3) : busySlot(V)) return "弾が画面に残っています";
    return "";
  }
  function waitable(why, V) { return why === "弾が画面に残っています" || why === "ボスの登場中です" || why === "レインフラッシュの最中です" || (why === "いまは切り替えられません" && inPlay(V) && life(V) > 0); }

  // ---- 武器の切り替え ----
  function switchWrites(V, w) {
    var p = ROM.pal[w], out = [];
    if (isRush(V.weapon) && V.o4) out.push([A.rush, 0]);            // 出ているラッシュを片づける
    out.push([A.pal[0], p[0]], [A.pal[1], p[1]], [A.palCopy[0], p[0]], [A.palCopy[1], p[1]], [A.palFlag, 0xFF], [A.charge, 0],
             [A.cursor, GAME.weapons[w].cur], [A.gauge, w ? 0x80 | w : 0], [A.weapon, w]);
    return out;
  }
  // 自前アプリ：1コマで全部
  var check = null;                     // 書いたあとの確かめ {w, n, tries}
  function extSwitch(V, w) {
    var l = [], i, d = ROM.tiles[ROM.sets[w]], p = ROM.pal[w];
    for (i = 0; i < GAME.clear.slots.length; i++) l.push([GAME.clear.slots[i], 0]);
    for (i = 0; i < d.length; i++) l.push([DS.ppu(GAME.chr.ppu + i), d[i]]);
    // 自分の雨（残り時間 $13A）を止める．出した物の枠 $145 が $10 以上なら敵（トードマン）の雨なので触らない
    if (V.weapon === 4 && !(V.rain && V.rainsrc >= 0x10)) l.push([0x13A, 0]);
    // 自分の時間停止（残り時間 $13C/$13D）と始まりの光 $4E0 を止め，背景の色 $610 を控え $630 に戻す
    if (V.weapon === 12) { l.push([0x13C, 0], [0x13D, 0], [0x4E0, 0]); if (V.bg0 !== undefined) l.push([0x610, V.bg0], [DS.ppu(0x3F00), V.bg0]); }
    l = l.concat(GAME.clear.fixed, [[DS.ppu(0x3F11), 0x0F], [DS.ppu(0x3F12), p[0]], [DS.ppu(0x3F13), p[1]]], switchWrites(V, w));
    DS.writes(l);
  }
  function sameChr(V, w) {
    var a = V.wchr, d = ROM.tiles[ROM.sets[w]];
    if (!a || a.length !== d.length) return true;
    for (var i = 0; i < d.length; i++) if (a[i] !== d[i]) return false;
    return true;
  }
  // 書いた 2 回あとの値で確かめ，違っていれば（ゲームの処理とちょうど重なったとき）書き直す
  function extCheck(V) {
    if (!check || ++check.n < 2) return;
    if (!inPlay(V) || life(V) === 0) { check = null; return; }
    if (V.weapon === check.w && sameChr(V, check.w)) { check = null; return; }
    if (V.weapon !== check.w && V.weapon !== check.from) { check = null; return; }      // ゲームのポーズ画面で選び直された
    if (blocked(V) || check.tries++ >= 3) return;
    extSwitch(V, check.w); check.n = 0;
  }

  // 従来の環境：絵はゲームの転送の口に少しずつ
  function makeJob(w) { return { w: w, set: ROM.sets[w], batch: null }; }
  function jobLeft(j) { var n = 0; for (var i = 0; i < NT; i++) if (ppu[i] !== j.set) n++; return n; }
  function doSwitch(V, w) {
    if (DS.ext) {
      extSwitch(V, w); check = { w: w, from: V.weapon, n: 0, tries: 0 }; cur = w; V.weapon = w; pending = null; job = null; expect = null; flash = 8;
      save.switches++; persist(); say(GAME.weapons[w].name);
      return;
    }
    DS.writes(switchWrites(V, w));
    expect = { w: w, n: 0, tries: 0 }; cur = w; pending = null; flash = 8;
    job = makeJob(w); if (jobLeft(job) === 0) job = null;
    save.switches++; persist(); say(GAME.weapons[w].name);
  }
  function request(V, w) {
    if (!owned(V, w)) { say("まだ持っていません"); return; }
    if (w === V.weapon && !expect) {
      // いまの武器をもう一度タッチ：弾の絵がおかしいときの直し用に，絵を送り直す
      if (DS.ext) { if (!blocked(V) && !isRush(w)) { extSwitch(V, w); check = { w: w, from: w, n: 0, tries: 0 }; } say(GAME.weapons[w].name); }
      else if (!job && !blocked(V)) { setAll(null); job = makeJob(w); say(GAME.weapons[w].name + " の絵を送り直します"); }
      else say(GAME.weapons[w].name);
      return;
    }
    var why = blocked(V);
    if (!why) doSwitch(V, w);
    else if (waitable(why, V)) pending = { w: w, n: 0, why: why };
    else say(why);
  }
  // 絵の転送：2枚ぶんの中身を書く → 読み戻して全部そろっていたら合図 → 受け取られたあとも中身が同じなら送れたとみなす
  function pump(V, still) {
    if (!inPlay(V) || GAME.okStates.indexOf(V.state) < 0 || V.weapon !== job.w) { quiet = 0; return; }
    var b = job.batch, i;
    if (b && b.sent) {
      if (V.xf19 !== 0) { if (++b.wait > 20) job.batch = null; return; }      // まだ受け取られていない
      var same = true;
      for (i = 0; i < BL; i++) if (V["buf" + i] !== b.T[i]) same = false;
      if (same) for (i = 0; i < b.n; i++) ppu[b.t + i] = job.set;             // 送れた
      job.batch = null; if (jobLeft(job) === 0) job = null;
      return;
    }
    if (!still || V.xf19 || V.xf1a) { quiet = 0; return; }                    // 画面が流れている・ゲームが口を使っている
    if (++quiet < 2) return;
    if (!b) {
      var t = -1;
      for (i = 0; i < NT; i++) if (ppu[i] !== job.set) { t = i; break; }
      if (t < 0) { job = null; return; }
      if (t + GAME.chr.perBatch > NT) t = NT - GAME.chr.perBatch;
      var at = GAME.chr.ppu + t * 16, n = GAME.chr.perBatch, T = [at >> 8, at & 255, n * 16 - 1], data = ROM.tiles[job.set];
      for (i = 0; i < n * 16; i++) T.push(data[t * 16 + i]);
      T.push(0xFF);
      b = job.batch = { t: t, n: n, T: T, sent: false, wait: 0 };
    }
    var out = [];
    for (i = 3; i < BL && out.length < WRITES_PER_UPDATE; i++) if (V["buf" + i] !== b.T[i]) out.push([A.buf + i, b.T[i]]);   // 中身と終わりの印
    for (i = 0; i < 3 && out.length < WRITES_PER_UPDATE; i++) if (V["buf" + i] !== b.T[i]) out.push([A.buf + i, b.T[i]]);    // 送り先と長さは最後
    if (!out.length) { out.push([A.sendFlag, 1]); b.sent = true; }                                                       // 全部そろっていた → 合図
    DS.writes(out);
  }

  // ---- パスワード（表は capture.py がゲームの表示から作る）．戻り値：36マス（A1〜F6）の 0/1 ----
  function pwCells(V) {
    if (!ROM || !ROM.pw) return null;
    var c = [], i, n = 0, T = ROM.pw;
    for (i = 0; i < 36; i++) c.push(0);
    for (i = 0; i < T.pairs.length; i++) {
      var p = T.pairs[i], a = owned(V, p.a) ? 1 : 0, b = owned(V, p.b) ? 1 : 0;
      c[p.cells[a + 2 * b]] = 1; n += a + b;
    }
    c[T.count[n]] = 1;
    return c;
  }
  function pwText(c) {
    if (!c) return "";
    var s = [];
    for (var i = 0; i < 36; i++) if (c[i]) s.push("ABCDEF"[(i / 6) | 0] + (i % 6 + 1));
    return s.join(" ");
  }
  function count(bits) { var n = 0; for (var i = 0; i < 8; i++) n += bits >> i & 1; return n; }

  function update(V, first) {
    var play = inPlay(V), still = V.scrollx === lastScroll && V.screen === lastScreen;
    lastScroll = V.scrollx; lastScreen = V.screen;
    if (first) { cur = V.weapon; lastLives = V.lives; }
    // ゲーム側で絵が入れ替わる出来事：ステージの外（ポーズ画面など）から戻ったら，ゲームがいまの武器の絵を送り済み
    if (!play) { setAll(null); if (job) job.batch = null; }
    else if (!wasPlay) { setAll(ROM ? ROM.sets[V.weapon] : null); if (job && jobLeft(job) === 0) job = null; }
    wasPlay = play;
    if (expect) {
      if (V.weapon === expect.w) expect = null;
      else if (++expect.n > 6) {
        if (expect.tries++ < 1 && !blocked(V)) { DS.writes(switchWrites(V, expect.w)); expect.n = 0; }
        else { expect = null; job = null; cur = V.weapon; say("切り替えられませんでした"); }
      }
    } else if (!check && V.weapon !== cur) { cur = V.weapon; job = null; pending = null; }   // ゲーム側（ポーズ画面・やられたとき）で変わった
    if (pending) {
      if (!owned(V, pending.w)) pending = null;
      else { var why = blocked(V); if (!why) doSwitch(V, pending.w); else if (++pending.n > (DS.ext ? 80 : 25)) { say(why); pending = null; } }
    }
    if (job && !expect) pump(V, still);
    extCheck(V);
    // 記録
    if (lastLives >= 0 && bcd(V.lives) < bcd(lastLives) && (V.hp & 0x80)) { var k = String(V.stage & 15); save.deaths[k] = (save.deaths[k] || 0) + 1; save.total++; persist(); }
    lastLives = V.lives;
    var pw = pwText(pwCells(V));
    if (pw && pw !== save.pw && (V.hp & 0x80) && (V.beat || save.pw)) { if (save.pw) save.pwPrev = save.pw; save.pw = pw; persist(); }
  }

  // ---- E缶（自前アプリだけ．2度さわると使う）：体力を満タンにし，E缶を1つ減らす．同じコマに書く ----
  function useTank(V, armed) {
    var n = V.etank & 15;
    if (!DS.ext) { say("E缶は ポーズ画面で つかいます"); return false; } if (!inPlay(V)) { say("ステージの中だけ使えます"); return false; } if (!n) { say("E缶を 持っていません"); return false; }
    if (life(V) >= GAME.lifeMax) { say("体力は 満タンです"); return false; } if (life(V) === 0 || GAME.okStates.indexOf(V.state) < 0) { say("いまは 使えません"); return false; }
    if (!armed) { say("もう一度 さわると E缶を つかう"); return true; }
    DS.writes([[0xB0, 0x80 | GAME.lifeMax], [0xA2, n - 1]]); V.hp = 0x80 | GAME.lifeMax; V.etank = n - 1;
    if (DS.buzz) DS.buzz(60); say("体力が 満タンに なった！"); return false;
  }
  // ボスに効く武器：ROM のダメージ表（その敵の番号の行）から，効く順に並べる
  function weakList(V) {
    var row = ROM && ROM.dmg[V.bossid], out = [];
    if (!row) return out;
    for (var w = 0; w < NW; w++) if (!GAME.weapons[w].rush && !GAME.weapons[w].item && row[w] && (row[w] < 0x80 || row[w] === 0xFF)) out.push([w, row[w] === 0xFF ? 99 : row[w]]);     // $FF＝動きが止まる（ファラオマンにフラッシュストッパー）
    out.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return out;
  }

  // ---- 見た目は view.js ----
  RV.make({
    title: DS.tag === "us" ? "MEGA MAN 4" : "ROCKMAN 4", order: GAME.order, weapons: GAME.weapons, bosses: GAME.bosses, max: GAME.lifeMax, route: [1, 0, 3, 4, 5, 7, 6, 2],      // route＝おすすめの順（前の面の武器が，次のボスに効く並び）
    own: owned, energy: energy, cur: function (V) { return Math.min(NW - 1, V.weapon); }, inPlay: inPlay, onStage: function (V) { return (V.hp & 0x80) !== 0 && (V.lgauge & 0x80) !== 0; }, life: life, lives: function (V) { return bcd(V.lives); }, etank: function (V) { return V.etank & 15; },
    stage: function (V) { return V.stage & 15; }, stageName: function (V) { return GAME.stages[V.stage & 15] || ""; }, stageShort: function (s) { return s < 12 ? "コサック" + (s - 7) : "W" + (s - 11); }, badge: function (i) { return i < 12 ? "C" : "W"; },
    pos: function (V) { return V.pscr === undefined ? [-1, 0, 0] : [V.pscr, V.px, V.py]; }, done: function (V, i) { return (V.beat >> i & 1) === 1; }, boss: function (V) { return bossOn(V) ? { id: V.bossid, face: V.stage & 15, hp: Math.min(28, V.bosshp & 0x1F), name: GAME.bosses[V.stage & 15] ? GAME.bosses[V.stage & 15].name : (V.stage & 15) < 12 ? "コサックの ボス" : "ワイリーの ボス", weak: weakList(V) } : null; }, charge: function (V) { return Math.min(1, V.charge / GAME.chargeMax); },
    msg: function () { return pending ? GAME.weapons[pending.w].s + "に 替えるのを 待っています" : msgT > 0 ? msg : ""; }, pending: function () { return pending ? pending.w : -1; }, request: request, useE: useTank, save: function () { return save; },
    pw: function (V) { var c = pwCells(V), t = pwText(c); return { cells: c, lines: c ? [[t.split(" ").slice(0, 3).join(" "), 0], [t.split(" ").slice(3).join(" "), 0]] : [], info: ["たおした ボス " + count(V.beat) + "体", owned(V, 5) ? "ワイヤー ○" : "ワイヤー ×", owned(V, 6) ? "バルーン ○" : "バルーン ×"], note: "武器と 道具で 決まる．E缶は 入らない", prev: save.pwPrev }; }
  });
  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png", tiles: "assets/tiles.png" },
    font: GAME.font,
    init: function (V) {
      var d = { xf19: 0, xf1a: 0, stage: 0, state: 0, charge: 0, weapon: 0, lives: 2, etank: 0, beat: 0, hp: 0, bosshp: 0, screen: 0, scrollx: 0,
                lgauge: 0, bgauge: 0, f135: 0, rain: 0, flash1: 0, flash2: 0, pflag: 0, o1: 0, o2: 0, o3: 0, o4: 0, bossid: 0, pal1: 0x2C, pal2: 0x11 }, i;
      for (i = 1; i < NW; i++) d["en" + i] = 0;
      for (i = 0; i < BL; i++) d["buf" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 };
    },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (flash > 0) flash--; RV.draw(g, V); },
    tap: function (id, x, y) { RV.tap(id, x, y); }
  });
  DS.dbg = function () { return RV.dbg(DS.V); };
})();
