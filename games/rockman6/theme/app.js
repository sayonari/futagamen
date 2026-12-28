/* ロックマン6 史上最大の戦い!! 2画面目（作りと見た目は games/rockman2・rockman4・rockman5 にそろえた）
 *  WEAPON … 武器・ビート・ラッシュ合体（ジェット／パワー）をタッチで切り替え（ポーズ画面を開かない），全武器のエネルギー，ライフ・E缶・残機，
 *            チャージの目盛り，BEAT の文字板とエネルギーバランサー，ボスの体力と効く武器
 *  STAGE  … 倒したボスの一覧，ステージごとのミスの回数，効く武器の早見，BEAT の文字板
 *  PASS   … いまの状態のパスワード（ゲームと同じ決まりで計算）と，ひとつ前の控え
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
      { k: "P", name: "ロックバスター" },
      { k: "YS", name: "ヤマトスピア" },
      { k: "WS", name: "ウインドストーム" },
      { k: "BA", name: "ブリザードアタック" },
      { k: "FB", name: "フレイムブラスト" },
      { k: "PB", name: "プラントバリア", keep: true },
      { k: "KC", name: "ナイトクラッシャー" },
      { k: "ST", name: "シルバートマホーク" },
      { k: "CF", name: "ケンタウロスフラッシュ" },
      { k: "BT", name: "ビート", keep: true, item: true },
      { k: "JET", name: "ジェットロックマン", form: 1 },
      { k: "POW", name: "パワーロックマン", form: 2 }
    ],
    stages: ["BLIZZARD MAN", "WIND MAN", "PLANT MAN", "FLAME MAN", "YAMATO MAN", "TOMAHAWK MAN", "KNIGHT MAN", "CENTAUR MAN",
             "MR.X STAGE 1", "MR.X STAGE 2", "MR.X STAGE 3", "MR.X STAGE 4", "WILY STAGE 1", "WILY STAGE 2", "WILY STAGE 3", "WILY STAGE 4"],
    // ボス8体（ステージ番号 $51 の順）．get＝倒すと手に入るもの，f＝倒した印（$692 から何バイト目，ビット），plate＝その面にある文字板（B E A T の何番目）
    bosses: [
      { name: "ブリザードマン", get: [3], f: [0, 1] },
      { name: "ウインドマン", get: [2], f: [1, 1] },
      { name: "プラントマン", get: [5, 10], f: [3, 1] },
      { name: "フレイムマン", get: [4, 11], f: [2, 1] },
      { name: "ヤマトマン", get: [1], f: [1, 2], plate: 1 },
      { name: "トマホークマン", get: [7], f: [0, 2], plate: 0 },
      { name: "ナイトマン", get: [6], f: [3, 2], plate: 2 },
      { name: "ケンタウロスマン", get: [8], f: [2, 2], plate: 3 }
    ],
    plates: [0, 1, 3, 2],        // 文字板 B・E・A・T の印（ビット2）が $692 から何バイト目にあるか
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" }
  };
  // =====================================================================================

  var W = 320, H = 240, ROM = window.RM_ROM || null;
  var TABS = ["WEAPON", "STAGE", "PASS"], tab = +(DS.q.get("tab") || 0);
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

  // ---- 描画 ----
  function big(str, x, y, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(2, 2); DS.text(str, 0, 0, c); g.restore(); }
  function rock(k, x, y, alpha) { var g = DS.g; if (!DS.img.rock || !DS.img.rock.naturalWidth) return; g.globalAlpha = alpha || 1; g.drawImage(DS.img.rock, k * 24, 0, 24, 24, x, y, 24, 24); g.globalAlpha = 1; }
  function face(id, x, y, dim) {
    var g = DS.g;
    if (id < 8 && DS.img.faces && DS.img.faces.naturalWidth) g.drawImage(DS.img.faces, id * 32, 0, 32, 32, x, y, 32, 32);
    else { DS.rect(x, y, 32, 32, "#102040"); big(id < 12 ? "X" : "W", x + 8, y + 8, "c"); }
    if (dim) { g.fillStyle = "rgba(0,0,0,.62)"; g.fillRect(x, y, 32, 32); }
    g.fillStyle = "#fff"; g.fillRect(x - 1, y - 1, 34, 1); g.fillRect(x - 1, y + 32, 34, 1); g.fillRect(x - 1, y, 1, 32); g.fillRect(x + 32, y, 1, 32);
  }
  function wcol(k) { return ROM && ROM.rgb[k] ? ROM.rgb[k][0] : "#3cbcfc"; }
  function gauge(x, y, val, max, c, unit) {
    unit = unit || 2;
    DS.rect(x, y, max * unit + 2, 8, "#fff"); DS.rect(x + 1, y + 1, max * unit, 6, "#000");
    for (var i = 0; i < val && i < max; i++) DS.rect(x + 1 + i * unit, y + 1, unit - (unit > 1 ? 1 : 0), 6, c);
  }
  function plates(V, x, y, step) { for (var i = 0; i < 4; i++) DS.text("BEAT"[i], x + i * step, y, plate(V, i) ? "n" : "d"); }

  function header(V) {
    var k = cur(V), hp = life(V), st = V.stage & 15;
    DS.rect(0, 0, W, 30, "#000");
    rock(k, 3, 3);
    DS.text("LIFE", 32, 4, "y"); gauge(32, 15, hp, GAME.lifeMax, hp <= 7 && (DS.tick >> 2) & 1 ? "r" : "y", 4);
    DS.text(DS.pad(hp, 2), 70, 4, "w");
    DS.sys("E缶", 156, 3, 10, "c"); DS.text(String(Math.min(9, V.etank)), 180, 5, "w");
    DS.sys("残機", 200, 3, 10, "c"); DS.text(DS.pad(V.lives > 99 ? 0 : V.lives, 2), 224, 5, "w");
    DS.sys("ミス", 256, 3, 10, "c"); DS.text(DS.pad(save.total, 3), 288, 5, "w");
    // ステージ名．バスター（P・合体）を選んでいるステージ中は，右にチャージの目盛り
    DS.text(V.p0 === 4 ? (GAME.stages[st] || "") : "", 156, 18, "g");
    if (inPlay(V) && V.weapon === 0) {
      var mx = V.chmax || 0x5A, c = Math.min(mx, V.charge), full = c >= mx;
      DS.rect(262, 18, 54, 8, "#fff"); DS.rect(263, 19, 52, 6, "#000");
      DS.rect(263, 19, Math.round(52 * c / mx), 6, full ? ((DS.tick >> 1) & 1 ? "y" : "o") : "c");
    }
  }

  function drawWeapon(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = inPlay(V), now = cur(V);
    for (var n = 0; n < NC; n++) {
      var x = 4 + (n % 5) * 62.5 | 0, y = 32 + ((n / 5) | 0) * 42, own = owned(V, n), on = now === n, wait = pending && pending.k === n;
      var blink = (DS.tick >> 1) & 1, e = energy(V, n), wp = GAME.choices[n], kc = own ? (on ? "y" : wp.form ? "c" : wp.item ? "n" : "w") : "d";
      DS.frame(x, y, 62, 42, on ? (flash > 0 && blink ? "w" : "y") : wait && blink ? "o" : own ? "w" : "d", on ? "#182048" : "#000");
      if (wp.form) { DS.text(wp.k, x + 5, y + 6, kc); DS.sys("合体", x + 6, y + 16, 9, own ? "c" : "d"); }
      else big(wp.k, x + 4, y + 6, kc);
      if (own) {
        rock(n, x + 36, y + 3, play ? 1 : 0.45);
        if (n && !wp.form) { DS.text(DS.pad(e, 2), x + 41, y + 30, e === 0 ? "r" : "w"); gauge(x + 4, y + 30, e, GAME.lifeMax, wcol(n), 1); }
        else if (!wp.form) { DS.sys("∞", x + 43, y + 27, 12, "w"); gauge(x + 4, y + 30, GAME.lifeMax, GAME.lifeMax, wcol(n), 1); }
        else DS.sys("∞", x + 43, y + 27, 12, "w");
      } else DS.text("--", x + 41, y + 30, "d");
      DS.hit("w:" + n, x, y, 62, 42);
    }
    // 作品の特色：BEAT の文字板とエネルギーバランサー（3段目の右）
    DS.frame(129, 116, 187, 42, nPlates(V) === 4 ? "n" : "w");
    DS.sys("文字板", 136, 120, 10, "c");
    for (var i = 0; i < 4; i++) big("BEAT"[i], 178 + i * 20, 119, plate(V, i) ? "n" : "d");
    DS.text(nPlates(V) + "/4", 268, 123, nPlates(V) === 4 ? "n" : "w");
    DS.sys(V.bal ? "エネルギーバランサー ○" : "エネルギーバランサー ×", 136, 140, 10, V.bal ? "n" : "g");
    if (flash > 0) flash--;
    var y0 = 160, hh = H - DS.TAB_H - y0;
    if (bossOn(V)) drawBoss(V, y0, hh);
    else {
      DS.frame(4, y0, 312, hh, "w");
      if (!play) { DS.sys("ステージで動けるあいだ，武器をタッチで切り替えられます", 12, y0 + 5, 11, "w"); DS.sys("パスワードは PASS，ボスの早見は STAGE のタブへ", 12, y0 + 21, 10, "g"); }
      else if (V.form) { DS.sys(GAME.choices[now].name + "：ラッシュと合体中", 12, y0 + 5, 11, "c"); DS.sys(DS.ext ? "ほかの武器をタッチ → 合体をとく" : "ほかの武器をタッチ → 合体をとく（画面が止まっているとき）", 12, y0 + 21, 10, "g"); }
      else if (now === 9) { DS.sys("ビート：B ボタンで呼ぶ", 12, y0 + 5, 11, "n"); DS.sys("ほかの武器をタッチすると，ビートは帰ります", 12, y0 + 21, 10, "g"); }
      else if (now === 0) { DS.sys("武器をタッチ → ポーズせずにその場で切り替え", 12, y0 + 5, 11, "w"); DS.sys("右上の目盛り＝チャージ（B を押し続けるとたまる）", 12, y0 + 21, 10, "g"); }
      else { DS.sys("武器をタッチ → ポーズせずにその場で切り替え", 12, y0 + 5, 11, "w"); DS.sys(DS.ext ? "弾の絵も色も同じ瞬間に替わります．残っている弾は消えます" : "弾の絵は，画面が止まっているあいだにゲームへ読み込ませます", 12, y0 + 21, 10, "g"); }
    }
    status(V, y0, hh);
  }
  function status(V, y0, hh) {
    var y = y0 + hh - 17;
    if (pending) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(GAME.choices[pending.k].name + " に切り替え待ち（" + pending.why + "）", 12, y, 10, "o"); }
    else if (job && inPlay(V)) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(job.sent ? "弾の絵を読み込ませています" : "弾の絵は画面が止まると読み込ませます", 12, y, 10, "y"); }
    else if (msgT > 0) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(msg, 12, y, 10, "y"); }
  }
  // ボスに効く武器：ROM のダメージ表（ステージ番号の行）から，効く順に並べる
  function weakList(st) {
    var row = ROM && ROM.dmg[st], out = [];
    if (!row) return out;
    for (var w = 1; w < row.length; w++) if (row[w]) out.push([w, row[w]]);
    out.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return out;
  }
  function chip(V, w, d, x, y, top) {
    var own = owned(V, w), on = cur(V) === w;
    DS.frame(x, y, 40, 22, on ? "y" : own ? "w" : "d", on ? "#182048" : "#000");
    DS.text(GAME.choices[w].k, x + 4, y + 7, own ? (top ? "r" : "w") : "d");
    DS.text(String(d), x + 28, y + 7, own ? "y" : "d");
    DS.hit("w:" + w, x, y, 40, 22);
  }
  function drawBoss(V, y0, hh) {
    var st = V.stage & 15, b = GAME.bosses[st], hp = V.bosshp & 0x80 ? 0 : Math.min(GAME.lifeMax, V.bosshp), list = weakList(st).slice(0, 4);
    DS.frame(4, y0, 312, hh, "r");
    face(st, 10, y0 + 5);
    DS.sys(b ? b.name : "ボス", 48, y0 + 4, 11, "w");
    gauge(48, y0 + 19, hp, GAME.lifeMax, "r", 2); DS.text(DS.pad(hp, 2), 108, y0 + 19, "w");
    var x = 316 - 5 - list.length * 41;
    for (var i = 0; i < list.length; i++) chip(V, list[i][0], list[i][1], x + i * 41, y0 + 4, list[i][1] >= 3 && list[i][1] === list[0][1]);
    if (!pending && !job && msgT <= 0) DS.sys(list.length ? "数字＝1発で減る体力（ROM の表から）．タッチで切り替え" : "このボスのダメージ表は読めません", 48, y0 + hh - 15, 10, "g");
  }

  function drawStage(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = V.p0 === 4, st = V.stage & 15, left = 8 - nBeaten(V);
    for (var i = 0; i < 8; i++) {
      var x = 4 + (i % 4) * 78, y = 32 + ((i / 4) | 0) * 70, done = beaten(V, i), here = play && st === i, b = GAME.bosses[i], wk = weakList(i)[0];
      DS.frame(x, y, 78, 70, here ? "y" : done ? "g" : "w", here ? "#182048" : "#000");
      face(i, x + 6, y + 6, done);
      if (done) DS.sys("撃破", x + 22, y + 16, 12, "y", "center");
      DS.sys(b.name, x + 39, y + 41, 9, done ? "g" : "w", "center");
      DS.sys("効く", x + 42, y + 6, 9, "c"); if (wk) DS.text(GAME.choices[wk[0]].k, x + 60, y + 7, owned(V, wk[0]) ? "y" : "g");
      DS.sys("ミス", x + 42, y + 22, 9, "c"); DS.text(DS.pad(save.deaths[i] || 0, 2), x + 60, y + 23, "w");
      var get = b.get.map(function (w) { return GAME.choices[w].k; }).join("・") + " 入手";
      DS.sys(get, x + (b.plate === undefined ? 39 : 33), y + 54, 9, done ? "d" : "g", "center");
      if (b.plate !== undefined) DS.text("BEAT"[b.plate], x + 66, y + 55, plate(V, b.plate) ? "n" : "d");
    }
    var y0 = 174, wd = 0;
    DS.frame(4, y0, 312, H - DS.TAB_H - y0, "w");
    for (var k = 8; k < 16; k++) wd += save.deaths[k] || 0;
    var t = left ? "ボスはあと " + left + " 体" : "8体すべて撃破！";
    if (play && st >= 8) t = GAME.stages[st] + "　ここでのミス " + (save.deaths[st] || 0);
    DS.sys(t, 12, y0 + 6, 10, left ? "w" : "y");
    DS.sys("文字板", 196, y0 + 7, 9, "c"); plates(V, 228, y0 + 8, 10); DS.text(nPlates(V) + "/4", 274, y0 + 8, nPlates(V) === 4 ? "n" : "w");
    DS.sys(V.bal ? "エネルギーバランサー ○" : "エネルギーバランサー ×", 196, y0 + 20, 9, V.bal ? "n" : "g");
    DS.sys("ミス " + save.total + "（8ボス以外 " + wd + "）　切り替え " + save.switches + " 回", 12, y0 + 20, 9, "g");
  }

  function drawPass(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var c = pwCells(V, 0), c2 = pwCells(V, 1), gx = 30, gy = 56, s = 23, g = DS.g, i;
    DS.frame(4, 32, 172, 180, "w");
    for (i = 0; i < 6; i++) { DS.text(String(i + 1), gx + i * s + 8, gy - 14, "w"); DS.text("ABCDEF"[i], gx - 14, gy + i * s + 8, "w"); }
    for (i = 0; i <= 6; i++) { DS.rect(gx + i * s, gy, 1, 6 * s + 1, "c"); DS.rect(gx, gy + i * s, 6 * s + 1, 1, "c"); }
    if (c) for (i = 0; i < 36; i++) if (c[i]) {
      var x = gx + (i % 6) * s + 12, y = gy + ((i / 6) | 0) * s + 12;
      g.fillStyle = "#f83800"; g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fill();
      g.fillStyle = "#fca044"; g.fillRect(x - 4, y - 5, 3, 3);
    }
    DS.frame(180, 32, 136, 180, "w");
    DS.sys("いまのパスワード", 188, 38, 11, "y");
    if (c) DS.text(pwText(c), 188, 55, "w");
    else DS.sysWrap("パスワードの表がありません（build）", 188, 54, 122, 10, "r");
    DS.sys("倒したボス " + nBeaten(V) + " 体", 188, 70, 10, "w");
    DS.sys("文字板", 188, 84, 10, "w"); plates(V, 226, 86, 10); DS.text(nPlates(V) + "/4", 274, 86, "g");
    DS.sys(V.bal ? "エネルギーバランサー ○" : "エネルギーバランサー ×", 188, 98, 10, "w");
    DS.sysWrap("この3つで決まります（E缶・残機は入りません）", 188, 114, 122, 9, "g", 12);
    if (c2) { DS.sys("別の形（どちらも使えます）", 188, 144, 9, "c"); DS.text(pwText(c2), 188, 157, "g"); }
    if (save.pwPrev) { DS.sys("ひとつ前の控え", 188, 176, 9, "c"); DS.text(save.pwPrev, 188, 189, "g"); }
  }

  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png" },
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
