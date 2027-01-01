/* ロックマン6 史上最大の戦い!! 2画面目 ―― 持ち替え・E缶・パスワード・記録の仕組み（見た目は view.js，面の図は assets/map.js）
 *
 * 武器切り替えの仕組み（くわしくは NOTES.md）
 *  1) ゲームのポーズ画面が閉じるときと同じ内容を書く：チャージの取り消し（$9E，$A5，$22）・色（$371〜$373 と $46．$371 はチャージの点滅で動く）・色の組の番号（$AE）・
 *     チャージの上限（$6AB）・ポーズ画面のカーソル（$6A2〜$6A4）・合体の番号（$9B）・最後に武器番号（$699）
 *  2) 絵は CHR-RAM．ゲームは「絵の組の番号」を待ち行列（$7F0〜$7F7，書き込み位置 $7F9）に入れると，画面を出したまま少しずつ PPU へ読み込む．
 *     下画面も同じ行列に番号を入れるだけ（絵の中身は送らない）．ゲームも同じ行列を使う（画面が流れて敵が出るとき）ので，
 *       ・画面が止まっていて行列が空のときだけ入れる ・読み込みが終わったあと，最後に読まれた組が自分のものかを確かめ，違えば入れ直す
 *  3) 自分の弾が画面に残っているあいだは切り替えない（消えるまで少し待つ）．ビートとプラントバリアは出たままになるので片づける
 *  4) 合体（ロックマンの絵128枚が入れ替わる）は，画面が止まっているときだけ受け付ける
 * 自前アプリ（DS.ext）では，武器番号・合体・色・絵（PPU へ直接．合体は128枚，武器は最後の16枚）・残っている弾の片づけを
 *  1回の DS.writes にまとめ，同じコマで全部替える（extSwitch）．待ち行列は使わず，歩いていても絵がそろう
 */
(function () {
  "use strict";

  // =====================================================================================
  //  ゲームごとの違い
  // =====================================================================================
  var GAME = {
    saveKey: "rockman6_ds",
    lifeMax: 27,
    addr: { weapon: 0x699, form: 0x9B, palLead: 0x371, pal: [0x372, 0x373], palFlag: 0x46, palId: 0xAE, charge: 0x9E, chargeLv: 0xA5, chargeThread: 0x22, chargeMax: 0x6AB,
            menu: [0x6A2, 0x6A3, 0x6A4], slot: 0x3A0, queue: 0x7F0, qwr: 0x7F9 },
    slots: ["o1", "o2", "o3", "o4", "o5", "o6", "o7"],
    // 選択肢（0〜9＝武器番号 $699，10・11＝合体 $9B の 1・2）：k＝画面の字，keep＝撃ったものが出たままになる（替えるときに片づける）
    choices: [
      { k: "P", s: "バスター", name: "ロックバスター" },
      { k: "YS", s: "ヤマト", name: "ヤマトスピア" },
      { k: "WS", s: "ウインド", name: "ウインドストーム" },
      { k: "BA", s: "ブリザード", name: "ブリザードアタック" },
      { k: "FB", s: "フレイム", name: "フレイムブラスト" },
      { k: "PB", s: "プラント", name: "プラントバリア", keep: true },
      { k: "KC", s: "ナイト", name: "ナイトクラッシャー" },
      { k: "ST", s: "シルバー", name: "シルバートマホーク" },
      { k: "CF", s: "ケンタウロス", name: "ケンタウロスフラッシュ" },
      { k: "BT", s: "ビート", name: "ビート", keep: true, item: true },
      { k: "JET", s: "ジェット", name: "ジェットロックマン", form: 1 },
      { k: "POW", s: "パワー", name: "パワーロックマン", form: 2 }
    ],
    stages: ["BLIZZARD MAN", "WIND MAN", "PLANT MAN", "FLAME MAN", "YAMATO MAN", "TOMAHAWK MAN", "KNIGHT MAN", "CENTAUR MAN",
             "MR.X STAGE 1", "MR.X STAGE 2", "MR.X STAGE 3", "MR.X STAGE 4", "WILY STAGE 1", "WILY STAGE 2", "WILY STAGE 3", "WILY STAGE 4"],
    // ボス8体（ステージ番号 $51 の順）．get＝倒すと手に入るもの，f＝倒した印（$692 から何バイト目，ビット），plate＝その面にある文字板（B E A T の何番目）
    bosses: [
      { name: "ブリザードマン", weak: 4, get: [3], f: [0, 1] },
      { name: "ウインドマン", weak: 8, get: [2], f: [1, 1] },
      { name: "プラントマン", weak: 3, get: [5, 10], f: [3, 1] },
      { name: "フレイムマン", weak: 2, get: [4, 11], f: [2, 1] },
      { name: "ヤマトマン", weak: 7, get: [1], f: [1, 2], plate: 1 },
      { name: "トマホークマン", weak: 5, get: [7], f: [0, 2], plate: 0 },
      { name: "ナイトマン", weak: 1, get: [6], f: [3, 2], plate: 2 },
      { name: "ケンタウロスマン", weak: 6, get: [8], f: [2, 2], plate: 3 }
    ],
    plates: [0, 1, 3, 2],        // 文字板 B・E・A・T の印（ビット2）が $692 から何バイト目にあるか
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" }
  };
  // =====================================================================================

  var ROM = window.RM_ROM || null;
  var save = DS.load(GAME.saveKey, { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 });
  var A = GAME.addr, NC = GAME.choices.length;
  var tiles = null;                     // PPU のロックマンと武器の絵（$1000〜$17FF）が，いまどの選択肢のものになっているはずか（分からなければ null）
  var job = null, pending = null, expect = null, wasPlay = false, curK = -1, lastLives = -1, lastCam = -1, stillN = 0;
  var msg = "", msgT = 0, flash = 0;

  function persist() { DS.save(GAME.saveKey, save); }
  function say(s, t) { msg = s; msgT = t || 45; }

  // ---- 状態の読み取り ----
  function pc(V) { return V.pchi << 8 | V.pclo; }
  // ステージの中でロックマンがいる（ポーズ画面の最中，やられた後，ボスを倒した後のデモは除く）
  function inPlay(V) { return V.p0 === 4 && !(V.t2 & 0x80) && !(V.hp & 0x80) && !(V.boss && V.bosshp >= 0x80); }
  // ロックマンの処理が「ポーズ画面を開ける場所」で止まっている（ゲームが START を受け付けるのと同じ条件）
  function canPause(V) { return !!ROM && ROM.pcs.indexOf(pc(V)) >= 0; }
  function cur(V) { return V.form ? Math.min(NC - 1, 9 + V.form) : Math.min(9, V.weapon); }
  function owned(V, k) { return k === 0 || (k < 10 ? V["en" + k] !== 0x80 : k === 10 ? (V.f3 & 1) !== 0 : (V.f2 & 1) !== 0); }
  function energy(V, k) { return k === 0 || k >= 10 ? GAME.lifeMax : V["en" + k] & 0x80 ? 0 : Math.min(GAME.lifeMax, V["en" + k]); }
  function life(V) { return V.hp & 0x80 ? 0 : Math.min(GAME.lifeMax, V.hp); }
  function bossOn(V) { return inPlay(V) && V.boss !== 0; }
  function beaten(V, i) { var f = GAME.bosses[i].f; return (V["f" + f[0]] & f[1]) !== 0; }
  function plate(V, n) { return (V["f" + GAME.plates[n]] & 4) !== 0; }
  function busySlot(V) { for (var i = 0; i < GAME.slots.length; i++) if (V[GAME.slots[i]]) return true; return false; }
  function keeps(V) { return !!GAME.choices[cur(V)].keep; }
  function idle(V) { return (V.qrd & 7) === (V.qwr & 7) && !V.ldbusy; }
  function formChange(V, k) { return ROM.ch[k].form !== V.form; }
  // ケンタウロスフラッシュの光が出ている間は，ポーズ画面と同じ「物を止める印」（$23 のビット7）が立つ．終わるのを待つ（自前アプリのときだけ）
  function flashing(V) { return DS.ext && V.p0 === 4 && (V.t2 & 0x80) !== 0 && V.weapon === 8 && canPause(V); }
  var WAIT = { flash: "フラッシュの最中です", shot: "弾が画面に残っています", act: "いまは切り替えられません", still: "画面が止まると合体します", load: "絵の読み込み中です" };
  function blocked(V, k) {
    if (!ROM) return "素材がありません（build）";
    if (!DS.connected) return "ゲームとつながっていません";
    if (flashing(V)) return WAIT.flash;
    if (!inPlay(V)) return "ステージの中だけ使えます";
    if (!canPause(V)) return WAIT.act;
    if (DS.ext) return "";                                           // 弾は同じコマで片づける．絵の行列も画面の動きも待たなくてよい
    if (!keeps(V) && busySlot(V)) return WAIT.shot;
    if (formChange(V, k)) { if (stillN < 2) return WAIT.still; if (!idle(V)) return WAIT.load; }
    return "";
  }
  function waitable(why, V) { return why === WAIT.flash || (why === WAIT.shot || why === WAIT.act || why === WAIT.still || why === WAIT.load) && inPlay(V); }

  // ---- 武器の切り替え：ゲームのポーズ画面が閉じるときと同じ内容を書く．武器番号が最後 ----
  function switchWrites(V, k) {
    var c = ROM.ch[k], w = c.weapon, out = [], i;
    if (DS.ext) for (i = 1; i <= 7; i++) out.push([A.slot + i, 0]);                       // 自前アプリ：ゲームがポーズ画面を開くときと同じく枠1〜7 を全部消す
    else if (keeps(V)) for (i = 1; i <= 7; i++) if (V["o" + i]) out.push([A.slot + i, 0]);     // 出たままのビート・プラントバリアを片づける
    out.push([A.charge, 0], [A.chargeLv, 0xFF], [A.chargeThread, 0], [A.palLead, 0x0F], [A.pal[0], c.pal[0]], [A.pal[1], c.pal[1]], [A.palFlag, 1]);
    if (DS.ext) out.push([DS.ppu(0x3F11), 0x0F], [DS.ppu(0x3F12), c.pal[0]], [DS.ppu(0x3F13), c.pal[1]]);
    if (V.palid !== c.palId) out.push([A.palId, c.palId]);
    if (V.chmax !== c.charge) out.push([A.chargeMax, c.charge]);
    var m = w ? [(w / 5) | 0, w % 5, 1] : [0, 0, 0], have = [V.mcol, V.mrow, V.mpage];
    for (i = 0; i < 3; i++) if (have[i] !== m[i]) out.push([A.menu[i], m[i]]);
    out.push([A.form, c.form], [A.weapon, w]);
    return out;
  }
  // 自前アプリ：1コマで全部．full＝ロックマンの絵128枚を全部書く（合体が変わるとき・直し）．そうでなければ武器で変わる最後の16枚
  var check = null;                     // 書いたあとの確かめ {k, n, tries}
  function extSwitch(V, k, full) {
    var c = ROM.ch[k], l = [], i, d = ROM.top[k];
    if (full) for (i = 0; i < 0x700; i++) l.push([DS.ppu(0x1000 + i), ROM.body[c.form][i]]);
    for (i = 0; i < 256; i++) l.push([DS.ppu(0x1700 + i), d[i]]);
    DS.writes(l.concat(switchWrites(V, k)));
  }
  // 書いた 2 回あとの値で確かめ，違っていれば（ゲームの処理とちょうど重なったとき）書き直す
  function extCheck(V) {
    if (!check || ++check.n < 2) return;
    if (!inPlay(V)) { check = null; return; }
    if (!idle(V)) { if (check.n > 100) check = null; return; }       // ゲームが絵を読み込んでいる最中は，終わってから見る
    var same = true, d = ROM.top[check.k], i;
    if (V.wchr && V.wchr.length === 256) for (i = 0; i < 256; i++) if (V.wchr[i] !== d[i]) { same = false; break; }
    if (cur(V) === check.k && same) { check = null; return; }
    if (cur(V) !== check.k && cur(V) !== check.from) { check = null; return; }      // ゲームのポーズ画面で選び直された
    if (blocked(V, check.k) || check.tries++ >= 3) return;
    extSwitch(V, check.k, true); check.n = 0;
  }

  // 従来の環境：絵の読み込み．どの組を読ませるか．いまの絵が「同じ合体の素の絵」なら武器の組だけでよい（ゲームは毎回 素の絵＋武器の組 を読む）
  function makeJob(k) {
    var s = ROM.ch[k].sets, t = tiles === null ? null : ROM.ch[tiles].sets;
    if (t && t.length === 1 && t[0] === s[0]) s = s.slice(1);
    return s.length ? { k: k, sets: s, sent: false, n: 0, tries: 0 } : null;
  }
  function sendJob(V) {
    var wr = V.qwr & 7, out = [], n = job.sets.length;
    for (var i = 0; i < n; i++) out.push([A.queue + ((wr + i) & 7), job.sets[i]]);
    out.push([A.qwr, (wr + n) & 7]);                                 // 書き込み位置は最後
    DS.writes(out);
    job.sent = true; job.want = (wr + n) & 7; job.n = 0; job.landed = false;
  }
  function retryJob() {
    job.sent = false;
    if (++job.tries > 3) { job = null; tiles = null; say("弾の絵を読み込めませんでした（もう一度タッチ）", 60); }
  }
  function pump(V) {
    if (!inPlay(V) || cur(V) !== job.k) return;
    if (!job.sent) { if (stillN >= 2 && idle(V)) sendJob(V); return; }
    job.n++;
    if (!job.landed) {                                               // 書き込み位置が入るのを待つ
      if ((V.qwr & 7) === job.want) job.landed = true;
      else { if (job.n > 8) retryJob(); return; }
    }
    if (!idle(V)) { if (job.n > 100) retryJob(); return; }           // ゲームが読み込んでいる最中
    // 読み込みが終わった．最後に読まれた組（送り先の終わりとバンク）が自分のものでなければ，ゲームの要求とぶつかったとみて入れ直す
    var s = ROM.sets[job.sets[job.sets.length - 1]];
    if ((V.qwr & 7) === job.want && (V.lddhi << 8 | V.lddlo) === s.end && V.ldbank === s.bank) { tiles = job.k; job = null; }
    else retryJob();
  }
  function doSwitch(V, k) {
    if (DS.ext) {
      extSwitch(V, k, formChange(V, k)); check = { k: k, from: cur(V), n: 0, tries: 0 }; curK = k; pending = null; job = null; expect = null; flash = 8;
      V.weapon = ROM.ch[k].weapon; V.form = ROM.ch[k].form;
      save.switches++; persist(); say(GAME.choices[k].name);
      return;
    }
    var fc = formChange(V, k), w = switchWrites(V, k);
    job = makeJob(k);
    if (!job) tiles = k;
    else if (fc) sendJob(V);                                         // 合体はすぐ読ませる（止まっていて行列が空なのは確かめてある．確かめてから書くまでを短くするため先に書く）
    DS.writes(w);
    expect = { k: k, n: 0, tries: 0 }; curK = k; pending = null; flash = 8;
    save.switches++; persist(); say(GAME.choices[k].name);
  }
  function request(V, k) {
    if (!owned(V, k)) { say("まだ持っていません"); return; }
    if (k === cur(V) && !expect) {
      // いまの武器をもう一度タッチ：弾の絵がおかしいときの直し用に，絵を読み込ませ直す
      if (DS.ext) { if (!blocked(V, k)) { extSwitch(V, k, true); check = { k: k, from: k, n: 0, tries: 0 }; } say(GAME.choices[k].name); }
      else if (!job && !blocked(V, k)) { tiles = null; job = makeJob(k); say(GAME.choices[k].name + " の絵を読み込ませ直します"); }
      else say(GAME.choices[k].name);
      return;
    }
    var why = blocked(V, k);
    if (!why) doSwitch(V, k);
    else if (waitable(why, V)) pending = { k: k, n: 0, why: why };
    else say(why);
  }

  // ---- パスワード（ゲームの作成処理と同じ決まり．表は build.py が ROM から取り出す）．戻り値：36マス（A1〜F6）の 0/1 ----
  // 点は5つ：$692〜$695 の4バイトそれぞれに1つ（マスがバイトと値を表す）＋形の目印1つ．
  // 形は4通り（ビット0＝エネルギーバランサー，ビット1＝ゲームがその場で選ぶ．どちらを選んだ形でも入力できる）
  function pwCells(V, rnd) {
    if (!ROM || !ROM.pw) return null;
    var T = ROM.pw[(rnd ? 2 : 0) | (V.bal & 1)], c = [], i, x, y;
    for (i = 0; i < 36; i++) c.push(0);
    c[T.mark] = 1;
    for (x = 0; x < 4; x++) for (y = 35; y >= 0; y--) if (T.idx[y] === x && T.val[y] === V["f" + x]) { c[y] = 1; break; }
    return c;
  }
  function pwText(c) {
    if (!c) return "";
    var s = [];
    for (var i = 0; i < 36; i++) if (c[i]) s.push("ABCDEF"[(i / 6) | 0] + (i % 6 + 1));
    return s.join(" ");
  }
  function nBeaten(V) { var n = 0; for (var i = 0; i < 8; i++) if (beaten(V, i)) n++; return n; }
  function nPlates(V) { var n = 0; for (var i = 0; i < 4; i++) if (plate(V, i)) n++; return n; }

  function update(V, first) {
    var play = inPlay(V), cam = V.camx | V.screen << 8 | V.camy << 16;
    stillN = cam === lastCam ? stillN + 1 : 0; lastCam = cam;
    if (first) { curK = cur(V); lastLives = V.lives; }
    // ゲーム側で絵が入れ替わる出来事：ステージの外（ポーズ画面など）から戻ったら，ゲームがいまの武器の絵を読み込み済み
    if (!play) { tiles = null; if (job) { job.sent = false; job.tries = 0; } }
    else if (!wasPlay) { tiles = ROM ? cur(V) : null; if (job && job.k === tiles) job = null; }
    wasPlay = play;
    if (expect) {
      if (cur(V) === expect.k) expect = null;
      else if (++expect.n > 6) {
        if (expect.tries++ < 1 && !blocked(V, expect.k)) { DS.writes(switchWrites(V, expect.k)); expect.n = 0; }
        else { expect = null; job = null; tiles = null; curK = cur(V); say("切り替えられませんでした"); }
      }
    } else if (!check && cur(V) !== curK) { curK = cur(V); job = null; pending = null; }   // ゲーム側（ポーズ画面・やられたとき）で変わった
    if (pending) {
      if (!owned(V, pending.k)) pending = null;
      else { var why = blocked(V, pending.k); if (!why) doSwitch(V, pending.k); else if (++pending.n > (DS.ext ? 80 : why === WAIT.still ? 50 : 25)) { say(why === WAIT.still ? "合体は画面が止まっているときにできます" : why); pending = null; } else pending.why = why; }
    }
    if (job && !expect) pump(V);
    extCheck(V);
    // 記録．残機が1減った＝やられた（0 からは $FF になる）
    if (lastLives >= 0 && lastLives <= 9 && V.lives === ((lastLives - 1) & 255)) { var k = String(V.stage & 15); save.deaths[k] = (save.deaths[k] || 0) + 1; save.total++; persist(); }
    lastLives = V.lives;
    var pw = pwText(pwCells(V, 0));
    if (pw && pw !== save.pw && V.p0 === 4 && (V.f0 | V.f1 | V.f2 | V.f3 | V.bal || save.pw)) { if (save.pw) save.pwPrev = save.pw; save.pw = pw; persist(); }
  }

  // ---- E缶（自前アプリだけ．2度さわると使う）：体力 $3E5 を満タンにし，E缶 $6A1 を1つ減らす．同じコマに書く ----
  function useTank(V, armed) {
    var n = V.etank;
    if (!DS.ext) { say("E缶は ポーズ画面で つかいます"); return false; } if (!inPlay(V)) { say("ステージの中だけ使えます"); return false; } if (!n) { say("E缶を 持っていません"); return false; }
    if (life(V) >= GAME.lifeMax) { say("体力は 満タンです"); return false; } if (!canPause(V)) { say("いまは 使えません"); return false; }
    if (!armed) { say("もう一度 さわると E缶を つかう"); return true; }
    DS.writes([[0x3E5, GAME.lifeMax], [0x6A1, n - 1]]); V.hp = GAME.lifeMax; V.etank = n - 1; if (DS.buzz) DS.buzz(60); say("体力が 満タンに なった！"); return false;
  }
  // ボスに効く武器：ROM のダメージ表（ステージ番号の行）から，効く順に並べる
  function weakList(st) {
    var row = ROM && ROM.dmg[st], out = [];
    if (!row) return out;
    for (var w = 1; w < row.length; w++) if (row[w]) out.push([w, row[w]]);
    out.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return out;
  }
  // ---- 見た目は view.js ----
  RV.make({
    title: DS.tag === "us" ? "MEGA MAN 6" : "ROCKMAN 6", order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], weapons: GAME.choices.map(function (c) { return { name: c.name, s: c.s, gauge: !c.form }; }), bosses: GAME.bosses, max: GAME.lifeMax, route: [3, 0, 2, 5, 4, 6, 7, 1],
    own: owned, energy: energy, cur: cur, inPlay: inPlay, onStage: function (V) { return V.p0 === 4; }, life: life, lives: function (V) { return V.lives > 99 ? 0 : V.lives; }, etank: function (V) { return Math.min(9, V.etank); }, charge: function (V) { return Math.min(1, V.charge / (V.chmax || 0x5A)); },
    stage: function (V) { return V.stage & 15; }, stageName: function (V) { return GAME.stages[V.stage & 15] || ""; }, stageShort: function (s) { return s < 12 ? "Mr.X " + (s - 7) : "W" + (s - 11); }, badge: function (i) { return i < 12 ? "X" : "W"; },
    pos: function (V) { return V.pscr === undefined ? [-1, 0, 0] : [V.pscr, V.px, V.py]; }, done: beaten,
    boss: function (V) { if (!bossOn(V)) return null; var s = V.stage & 15; return { id: s, face: s, hp: V.bosshp & 0x80 ? 0 : Math.min(GAME.lifeMax, V.bosshp), name: GAME.bosses[s] ? GAME.bosses[s].name : s < 12 ? "Mr.Xの ボス" : "ワイリーの ボス", weak: weakList(s) }; },
    msg: function () { return pending ? GAME.choices[pending.k].s + "に 替えるのを 待っています" : msgT > 0 ? msg : ""; }, pending: function () { return pending ? pending.k : -1; }, request: request, useE: useTank, save: function () { return save; },
    badgeOf: function (V, i, x, y) { var n = GAME.bosses[i].plate; if (n === undefined) return; var on = plate(V, n); K.box(x, y, 15, 15, 4, on ? "#ffe14a" : "rgba(40,50,80,.9)", "#fff", 1); K.t("BEAT"[n], x + 7.5, y + 2, 11, on ? "#7a3a00" : "#8a92b0", { a: "c" }); },
    extra: function (V, x, y) { "BEAT".split("").forEach(function (c, i) { var on = plate(V, i); K.t(c, x - 34 + i * 11, y, 13, on ? "#ffe14a" : "#5a6488"); }); K.t(V.bal ? "バランサー ○" : "バランサー ×", x - 34, y + 18, 10, V.bal ? "#ffe14a" : "#8a92b0", { w: 60 }); },
    pw: function (V) { var c = pwCells(V, 0), d = pwCells(V, 1), t = pwText(c); return { cells: c, lines: c ? [[t.split(" ").slice(0, 3).join(" "), 0], [t.split(" ").slice(3).join(" "), 0]] : [], info: ["たおした ボス " + nBeaten(V) + "体", "文字板 " + nPlates(V) + "/4", V.bal ? "バランサー ○" : "バランサー ×"], note: d ? "別の形 " + pwText(d) : "", prev: save.pwPrev }; }
  });
  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png", tiles: "assets/tiles.png" },
    font: GAME.font,
    init: function (V) {
      var d = { pchi: 0, pclo: 0, p0: 0, t2: 0, stage: 0, camx: 0, screen: 0, camy: 0, ldbusy: 0, lddlo: 0, lddhi: 0, ldbank: 0, form: 0, charge: 0, lives: 2, palid: 9,
                pal1: 0x2C, pal2: 0x11, hp: 0, bosshp: 0, boss: 0, f0: 0, f1: 0, f2: 0, f3: 0, bal: 0, weapon: 0, etank: 0, mcol: 0, mrow: 0, mpage: 0, chmax: 0x5A, qrd: 0, qwr: 0 }, i;
      for (i = 1; i <= 9; i++) d["en" + i] = 0x80;
      for (i = 1; i <= 7; i++) d["o" + i] = 0;
      for (i = 0; i < 8; i++) d["q" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 };
    },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (flash > 0) flash--; RV.draw(g, V); },
    tap: function (id, x, y) { RV.tap(id, x, y); }
  });
  DS.dbg = function () { return RV.dbg(DS.V); };
})();
