/* ロックマン（1作目） 2画面目（作りと見た目は games/rockman2 にそろえた）
 *  WEAPON … 武器をタッチで切り替え（武器選択の画面を開かない），全武器のエネルギー，ライフ・残機，得点，ボスの体力と効く武器
 *  STAGE  … 倒したボスの一覧，ステージごとのミスの回数，効く武器の早見，マグネットビームを持っているか
 *  RECORD … いまの得点，保存してある最高得点と上位5つ（1作目にパスワードは無い）
 *
 * 武器切り替えの仕組み（くわしくは NOTES.md）
 *  1) ロックマンの色2つ（色の控え $3E1/$3E2）を書き，色の控え32個（$3D0〜）を画面へ送らせる合図（$3A/$3B＝$03D0，$34＝$20，$37＝4）を書き，
 *     最後に武器番号（$5F）を書く → その場で武器が変わる
 *  2) 弾の絵はカートリッジ内の絵を PPU へ送る作り（CHR-RAM）なので，絵16枚（PPU $0E00〜）を「ゲーム自身の転送の口」
 *     （$380/$381＝送り先，$382〜＝中身16バイト，$5E＝長さ）に1枚ずつ書いて送らせる．
 *     この口は，画面が横に流れるあいだゲームが背景の書き換えに使う．そこで
 *       ・画面が流れていないあいだだけ書く ・書いた中身を読み戻して，全部そろっていたら合図（長さ）を書く
 *       ・合図のあと中身が変わっていたら（ゲームに使われたら）その1枚は送り直す
 *  3) ゲームの武器選択画面と同じ決まり（$60 が 0）で，自分の弾などが画面に残っているあいだは切り替えない（消えるまで少し待つ）
 * 自前アプリ（DS.ext）では，武器番号・色・絵16枚（PPU へ直接）・残っている弾の片づけを1回の DS.writes にまとめ，同じコマで全部替える（extSwitch）．
 *  2)・3) の待ちは無く，歩いていても絵がそろう
 */
(function () {
  "use strict";

  // =====================================================================================
  //  ゲームごとの違い
  // =====================================================================================
  var GAME = {
    saveKey: "rockman1_ds",
    lifeMax: 28,                 // ライフ・武器エネルギーの満タン
    playBank: 5,                 // V.busy が 0 のとき V.bank がこの値ならステージ中（武器選択・ステージ選択は 6，タイトルは 4）
    objsOn: 0x20,                // V.objs がこの値のあいだだけ物が動いている（登場中・扉・クリア表示のあいだは 0）
    gone: 0xF8,                  // V.py がこの値ならロックマンは画面にいない（やられた後）
    // 書き込み先の番地
    // 色を画面へ送らせる合図：送り元 $3A/$3B＝$03D0（色の控え32個），長さ $34＝$20，数え $37＝4（4回目の画面更新で送られる）
    addr: { weapon: 0x5F, pal: [0x3E1, 0x3E2], palPtr: [[0x3A, 0xD0], [0x3B, 0x03]], palLen: [0x34, 0x20], palGo: [0x37, 0x04],
            buf: 0x380, send: 0x5E },
    chr: { ppu: 0x0E00, tiles: 16 },   // 武器の絵：PPU の $0E00 から16枚（スプライト用タイル $E0〜$EF）．1回の転送は1枚（16バイト）
    // 自前アプリで，切り替えと同じコマに片づけるもの：自分の弾の枠2〜15（縦位置 $600＋枠 を「空き」の $F8 に），弾の印 $60・数え $61，
    // マグネットビームの足場（$5B0＋枠 の残り時間と $5A0），スーパーアームの「持ち上げられるブロック」$52（武器選択画面と同じく $FF）
    clear: { y: 0x600, from: 2, to: 15, free: 0xF8, fixed: [[0x60, 0], [0x61, 0], [0x52, 0xFF], [0x5A0, 0]], beam: [0x5B5, 0x5BF] },
    lift: 6,                           // スーパーアームの武器番号（持ち上げている最中は切り替えない）
    // 武器（番号＝$5F の値）：k＝画面の字，bit＝持っているかを見る V.got のビット，first＝最初の弾に使う絵（16枚のうちの番号．実測）
    weapons: [
      { k: "P", name: "ロックバスター", bit: -1, first: [] },
      { k: "C", name: "ローリングカッター", bit: 5, first: [12, 13, 14, 15] },
      { k: "I", name: "アイススラッシャー", bit: 4, first: [0, 1, 2, 3, 4, 5, 6, 7] },
      { k: "B", name: "ハイパーボム", bit: 1, first: [10, 11, 12] },
      { k: "F", name: "ファイヤーストーム", bit: 6, first: [0, 1, 4, 5, 12, 13, 14, 8, 9] },
      { k: "E", name: "サンダービーム", bit: 2, first: [] },
      { k: "G", name: "スーパーアーム", bit: 3, first: [] },
      { k: "M", name: "マグネットビーム", bit: 7, first: [8] }
    ],
    // ステージ（V.stage の値の順）．0〜5 は撃破で「そのボスの武器」（武器番号＝ステージ番号＋1）が手に入る
    stages: ["CUT MAN", "ICE MAN", "BOMB MAN", "FIRE MAN", "ELEC MAN", "GUTS MAN", "WILY STAGE 1", "WILY STAGE 2", "WILY STAGE 3", "WILY STAGE 4"],
    // ボス（V.bossid＝$AC の値の順）．0 はボス戦で確認，6 はワイリーステージ1のボス部屋で値を確認．1〜5 はステージ番号と同じ並びと見ている（ボス戦では未確認）．
    // 7 以降は未検証なので名前を出さない（体力と，ダメージ表から読んだ効く武器は出る）
    bosses: ["カットマン", "アイスマン", "ボンバーマン", "ファイヤーマン", "エレキマン", "ガッツマン", "イエローデビル"],
    font: { rows: ["0123456789\u0000\u0000\u0000\u0000\u0000\u0000", "ABCDEFGHIJKLMNOP", "QRSTUVWXYZ\u0000.,'!"], daku: "none" }
  };
  // 書き込みの速さ：値が届くたび（約0.1秒ごと）に何バイトまで書くか．土台の目安「1秒あたり30回程度」に合わせて 3
  var WRITES_PER_UPDATE = 3;
  // =====================================================================================

  var W = 320, H = 240, ROM = window.RM_ROM || null;
  var TABS = ["WEAPON", "STAGE", "RECORD"], tab = +(DS.q.get("tab") || 0);
  var BLANK = { deaths: {}, total: 0, switches: 0, best: 0, last: 0, top: [] };
  var save = DS.load(GAME.saveKey, JSON.parse(JSON.stringify(BLANK)));
  var A = GAME.addr, NW = GAME.weapons.length, NT = GAME.chr.tiles, BL = 2 + 16;
  var ppu = [];                         // ppu[t]＝PPU のタイル t にいま入っている絵の組（分からなければ null）
  var job = null, pending = null, expect = null, quiet = 0, play = false, wasPlay = false, cur = 0, lastLives = -1, lastScroll = -1, lastScreen = -1;
  var lastScore = -1, runStage = 0, msg = "", msgT = 0, flash = 0;
  var palAct = 0, sinceKick = 99, rekick = 0, rekickN = 0;   // ゲーム自身が色を送っているのを最近見たか／自分が合図を書いてからの回数／念のための送り直しまでの回数
  var WAIT = { shot: "弾が画面に残っています", lift: "ブロックを持っています（投げてから）", trans: "画面の切り替え中です", boss: "ボスの登場中です", now: "いまは切り替えられません" };

  function persist() { DS.save(GAME.saveKey, save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function setAll(v) { for (var i = 0; i < NT; i++) ppu[i] = v; }
  setAll(null);

  // ---- 状態の読み取り ----
  function owned(V, i) { var b = GAME.weapons[i].bit; return b < 0 || (V.got >> b & 1) === 1; }
  function energy(V, i) { return i ? V["en" + i] : GAME.lifeMax; }
  function wnow(V) { return play ? Math.min(NW - 1, V.weapon) : cur; }     // 武器選択の画面のあいだ $5F はカーソル位置になるので，その間は直前の値を出す
  function present(V) { return play && V.objs === GAME.objsOn && V.py !== GAME.gone && V.hp > 0; }
  function bossOn(V) { return play && V.bstate >= 1; }
  function score(V) {
    var s = 0;
    for (var i = 6; i >= 0; i--) { var d = V["sc" + i]; if (d > 9) return -1; s = s * 10 + d; }
    return s;
  }
  function cleared(V, st) { return owned(V, st + 1); }
  function nCleared(V) { var n = 0; for (var i = 0; i < 6; i++) n += cleared(V, i) ? 1 : 0; return n; }
  // 絵の組：G（スーパーアーム）だけはステージごとに違う（持ち上げるブロックの絵）
  function setOf(V, w) { if (!ROM) return null; var s = ROM.sets[w]; return s < 0 ? ROM.gsets[Math.min(V.stage, ROM.gsets.length - 1)] : s; }
  function sameTile(a, b, t) {
    if (a === b) return true;
    if (a === null || b === null) return false;
    var x = ROM.tiles[a], y = ROM.tiles[b];
    for (var i = t * 16; i < t * 16 + 16; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  // いま切り替えてよいか．だめなら理由を返す
  function blocked(V) {
    if (!ROM) return "素材がありません（build）";
    if (!DS.connected) return "ゲームとつながっていません";
    if (DS.ext) {                                                 // 弾・色の送り・処理落ちは待たなくてよい（同じコマで片づける）
      if (!play) return "ステージの中だけ使えます";
      if (V.trans) return WAIT.trans;
      if (V.bstate >= 1 && V.bstate <= 4) return WAIT.boss;
      if (!present(V)) return WAIT.now;
      if (V.weapon === GAME.lift && V.shot & 0x80 && !(V.shot & 0x40)) return WAIT.lift;     // 投げるとビット6 も立つ
      return "";
    }
    if (V.busy) return WAIT.now;                                  // 処理落ちのコマ（値の組み合わせがあてにならない）
    if (!play) return "ステージの中だけ使えます";
    if (V.trans) return WAIT.trans;
    if (V.bstate >= 1 && V.bstate <= 4) return WAIT.boss;
    if (!present(V)) return WAIT.now;
    if (V.palgo) return WAIT.now;                                 // ゲームが色を送っている最中
    if (V.shot) return WAIT.shot;                                 // ゲームの武器選択画面が開かない条件と同じ
    return "";
  }
  function waitable(why) { return why === WAIT.shot || why === WAIT.lift || why === WAIT.trans || why === WAIT.boss || (why === WAIT.now && play); }

  // ---- 武器の切り替え（自前アプリ：1コマで全部） ----
  var check = null;                     // 書いたあとの確かめ {w, n, tries}
  function extSwitch(V, w) {
    var c = GAME.clear, l = c.fixed.slice(), i, d = ROM.tiles[setOf(V, w)], p = ROM.pal[w];
    for (i = c.from; i <= c.to; i++) l.push([c.y + i, c.free]);
    for (i = c.beam[0]; i <= c.beam[1]; i++) l.push([i, 0]);
    for (i = 0; i < d.length; i++) l.push([DS.ppu(GAME.chr.ppu + i), d[i]]);
    // 色は控え（$3E1/$3E2．ゲームが色を送り直しても同じになる）と，PPU の色そのもの（$3F11/$3F12）の両方
    l.push([A.pal[0], p[0]], [A.pal[1], p[1]], [DS.ppu(0x3F11), p[0]], [DS.ppu(0x3F12), p[1]], [A.weapon, w]);
    DS.writes(l);
  }
  function sameChr(V, w) {
    var a = V.wchr, d = ROM.tiles[setOf(V, w)];
    if (!a || a.length !== d.length) return true;
    for (var i = 0; i < d.length; i++) if (a[i] !== d[i]) return false;
    return true;
  }
  // 書いた 2 回あとの値で確かめ，違っていれば（ゲームの処理とちょうど重なったとき）書き直す
  function extCheck(V) {
    if (!check || V.busy || ++check.n < 2) return;
    if (!present(V)) { check = null; return; }
    if (V.weapon === check.w && sameChr(V, check.w)) { check = null; return; }
    if (V.weapon !== check.w && V.weapon !== check.from) { check = null; return; }      // ゲームの武器選択画面で選び直された
    if (blocked(V) || check.tries++ >= 3) return;
    extSwitch(V, check.w); check.n = 0;
  }

  // ---- 武器の切り替え（従来の環境：ゲームの転送の口に少しずつ） ----
  function palWrites(w) {
    var p = ROM.pal[w];
    // 色 → 送り元 → 長さ → 合図（数え）→ 長さをもう2回．ゲームは長さ $34 が 0 のまま合図を受けると 256 個送ってしまう（色が壊れる）作りで，
    // ゲーム自身の色替え（ファイヤーマン面の背景など）が間に入ると長さが 0 に戻る．合図を「数回あとに送る」形にして，その間に長さを書き直す
    return [[A.pal[0], p[0]], [A.pal[1], p[1]], A.palPtr[0], A.palPtr[1], A.palLen, A.palGo, A.palLen, A.palLen];
  }
  function makeJob(V, w) {
    var order = GAME.weapons[w].first.slice();
    for (var t = 0; t < NT; t++) if (order.indexOf(t) < 0) order.push(t);
    return { w: w, set: setOf(V, w), order: order, firstN: GAME.weapons[w].first.length, batch: null };
  }
  function jobLeft(j, firstOnly) {
    var n = 0, lim = firstOnly ? j.firstN : j.order.length;
    for (var i = 0; i < lim; i++) if (!sameTile(ppu[j.order[i]], j.set, j.order[i])) n++;
    return n;
  }
  function doSwitch(V, w) {
    if (DS.ext) {
      extSwitch(V, w); check = { w: w, from: V.weapon, n: 0, tries: 0 }; cur = w; V.weapon = w; pending = null; job = null; expect = null; flash = 8;
      save.switches++; persist(); say(GAME.weapons[w].name);
      return;
    }
    DS.writes(palWrites(w).concat([[A.weapon, w]]));              // 最後の1バイトで武器が替わる
    expect = { w: w, n: 0, tries: 0 }; cur = w; pending = null; flash = 8; quiet = 0; sinceKick = 0; rekick = 6; rekickN = 2;
    job = w === 0 ? null : makeJob(V, w);                         // P は武器用の絵を使わない
    if (job && jobLeft(job) === 0) job = null;
    save.switches++; persist(); say(GAME.weapons[w].name);
  }
  function request(V, w) {
    if (!owned(V, w)) { say("まだ持っていません"); return; }
    if (play && w === V.weapon && !expect) {
      // いまの武器をもう一度タッチ：色や弾の絵がおかしいときの直し用に，色と絵を送り直す
      if (DS.ext) { if (!blocked(V)) { extSwitch(V, w); check = { w: w, from: w, n: 0, tries: 0 }; } say(GAME.weapons[w].name); }
      else if (!job && !blocked(V)) { DS.writes(palWrites(w)); sinceKick = 0; if (w) { setAll(null); job = makeJob(V, w); } say(GAME.weapons[w].name + " の色と絵を送り直します"); }
      else say(GAME.weapons[w].name);
      return;
    }
    var why = blocked(V);
    if (!why) doSwitch(V, w);
    else if (waitable(why)) pending = { w: w, n: 0, why: why };
    else say(why);
  }
  // 絵の転送：1枚ぶんの中身を書く → 読み戻して全部そろっていたら合図 → 受け取られたあとも中身が同じなら送れたとみなす
  function pump(V, still) {
    if (V.busy) return;
    if (!present(V) || V.trans || (V.bstate >= 1 && V.bstate <= 4) || V.weapon !== job.w) { quiet = 0; return; }
    var b = job.batch, i;
    if (b && b.sent) {
      if (V.xfer !== 0) { if (++b.wait > 20) job.batch = null; return; }      // まだ受け取られていない
      var same = true;
      for (i = 0; i < BL; i++) if (V["buf" + i] !== b.T[i]) same = false;
      if (same) ppu[b.t] = job.set;                                           // 送れた
      job.batch = null; if (jobLeft(job) === 0) job = null;
      return;
    }
    if (!still || V.xfer) { quiet = 0; return; }                              // 画面が流れている・ゲームが口を使っている
    if (++quiet < 2) return;
    if (!b) {
      var t = -1;
      for (i = 0; i < job.order.length; i++) if (!sameTile(ppu[job.order[i]], job.set, job.order[i])) { t = job.order[i]; break; }
      if (t < 0) { job = null; return; }
      var at = GAME.chr.ppu + t * 16, T = [at >> 8, at & 255], data = ROM.tiles[job.set];
      for (i = 0; i < 16; i++) T.push(data[t * 16 + i]);
      b = job.batch = { t: t, T: T, sent: false, wait: 0 };
    }
    if (b.pend) {                                                             // 前回書いたぶんが届いたかを読み戻しで見る．届くまでは書き足さない
      var landed = true;                                                      // （書き込みの遅い実機で，届いていない書き込みがたまっていくのを防ぐ）
      for (i = 0; i < b.pend.length; i++) if (V["buf" + (b.pend[i][0] - A.buf)] !== b.pend[i][1]) landed = false;
      if (!landed && ++b.pwait < 8) return;
      b.pend = null;
    }
    var out = [];
    for (i = 2; i < BL && out.length < WRITES_PER_UPDATE; i++) if (V["buf" + i] !== b.T[i]) out.push([A.buf + i, b.T[i]]);   // 中身
    for (i = 0; i < 2 && out.length < WRITES_PER_UPDATE; i++) if (V["buf" + i] !== b.T[i]) out.push([A.buf + i, b.T[i]]);    // 送り先は最後
    if (!out.length) { out.push([A.send, 16]); b.sent = true; }                                                           // 全部そろっていた → 合図（長さ）
    else { b.pend = out; b.pwait = 0; }
    DS.writes(out);
  }

  // ---- 得点の記録 ----
  function closeRun(s) {                // 得点が 0 に戻った（ゲームオーバーからのやり直し・リセット）→ それまでの得点を記録に入れる
    if (s <= 0) return;
    save.last = s;
    save.top.push({ s: s, st: runStage }); save.top.sort(function (a, b) { return b.s - a.s; }); save.top = save.top.slice(0, 5);
    persist();
  }

  function update(V, first) {
    if (!V.busy) play = V.bank === GAME.playBank;                   // 処理落ちのコマは判定を持ち越す
    var still = V.scrollx === lastScroll && V.screen === lastScreen, w;
    lastScroll = V.scrollx; lastScreen = V.screen;
    if (first) { cur = play ? V.weapon : 0; lastLives = V.lives; }
    // ゲーム側で絵が入れ替わる出来事
    if (!play) { setAll(null); if (job) job.batch = null; }                              // 武器選択・ステージ選択など
    else if (!wasPlay && V.weapon !== 0 && V.weapon < NW) setAll(setOf(V, V.weapon));    // 武器選択から戻った：選んだ武器の絵はゲームが送り済み
    if (play && V.py === GAME.gone) { setAll(null); if (job) job.batch = null; }         // やられた（再開のときステージの絵が読み直される）
    wasPlay = play;
    if (play && !V.busy) {
      if (expect) {
        if (V.weapon === expect.w) expect = null;
        else if (++expect.n > 6) {
          if (expect.tries++ < 1 && !blocked(V)) { DS.writes(palWrites(expect.w).concat([[A.weapon, expect.w]])); expect.n = 0; }
          else { expect = null; job = null; cur = V.weapon; say("切り替えられませんでした"); }
        }
      } else if (!check && V.weapon !== cur && V.weapon < NW) {                                    // ゲーム側（武器選択・やられたとき・ステージ開始）で変わった
        if (V.weapon === 0) setAll(null);
        cur = V.weapon; job = null; pending = null;
      }
    }
    if (pending) {
      if (!owned(V, pending.w)) pending = null;
      else { var why = blocked(V); if (!why) doSwitch(V, pending.w); else if (!waitable(why) || ++pending.n > (DS.ext ? 80 : 25)) { say(why); pending = null; } }
    }
    // ゲーム自身が色を送り続ける場面（ファイヤーマン面の背景など）では，こちらの合図がゲームの色替えと重なって
    // ロックマンの色だけ届かないことがありうるので，少しあとに2回まで色を送り直す
    if (V.palgo && sinceKick > 2) palAct = 40; else if (palAct) palAct--;
    sinceKick++;
    if (rekick > 0 && --rekick === 0 && palAct && play && V.weapon === cur) {
      if (!expect && !blocked(V)) { DS.writes(palWrites(cur)); sinceKick = 0; if (--rekickN > 0) rekick = 6; } else rekick = 2;
    }
    if (job && !expect && play) pump(V, still);
    extCheck(V);
    // 記録：ミス（残機が減った．0 からのゲームオーバーは $FF になる）
    if (lastLives >= 0 && lastLives < 0x80 && ((play && V.lives < lastLives) || (lastLives === 0 && V.lives >= 0x80))) {
      var k = String(V.stage); save.deaths[k] = (save.deaths[k] || 0) + 1; save.total++; persist();
    }
    lastLives = V.lives;
    // 記録：得点
    var s = score(V);
    if (s >= 0) {
      if (lastScore > 0 && s === 0) closeRun(lastScore);
      if (s > 0) runStage = V.stage;
      if (s > save.best) { save.best = s; if (s % 1000 === 0 || s - lastScore > 5000 || lastScore < 0) persist(); else save.dirty = 1; }
      lastScore = s;
    }
    if (save.dirty && DS.tick % 40 === 0) { delete save.dirty; persist(); }
  }

  // ---- 描画 ----
  function big(str, x, y, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(2, 2); DS.text(str, 0, 0, c); g.restore(); }
  function rock(w, x, y, alpha) { var g = DS.g; if (!DS.img.rock || !DS.img.rock.naturalWidth) return; g.globalAlpha = alpha || 1; g.drawImage(DS.img.rock, w * 24, 0, 24, 24, x, y, 24, 24); g.globalAlpha = 1; }
  function face(id, x, y, dim) {
    var g = DS.g;
    if (id < 6 && DS.img.faces && DS.img.faces.naturalWidth) g.drawImage(DS.img.faces, id * 32, 0, 32, 32, x, y, 32, 32);
    else { DS.rect(x, y, 32, 32, "#102040"); big("W", x + 8, y + 8, "c"); }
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
  function lives(V) { return V.lives < 0x80 ? V.lives : 0; }
  // その相手に効く武器（ROM のダメージ表から．[武器番号, 1発で減る体力] を効く順に）
  function weakList(id) {
    var row = ROM && ROM.dmg[id], out = [];
    if (!row) return out;
    for (var w = 0; w < NW; w++) if (row[w] > 0) out.push([w, row[w]]);
    out.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    return out;
  }

  function header(V) {
    var w = wnow(V);
    DS.rect(0, 0, W, 30, "#000");
    rock(w, 3, 3);
    DS.text("LIFE", 32, 4, "y"); gauge(32, 15, V.hp, GAME.lifeMax, V.hp <= 7 && (DS.tick >> 2) & 1 ? "r" : "y", 4);
    DS.text(DS.pad(V.hp, 2), 70, 4, "w");
    DS.sys("残機", 156, 3, 10, "c"); DS.text(DS.pad(lives(V), 2), 180, 5, "w");
    DS.sys("ミス", 204, 3, 10, "c"); DS.text(DS.pad(save.total, 3), 228, 5, "w");
    DS.text("M", 264, 5, owned(V, 7) ? "y" : "d"); DS.sys(owned(V, 7) ? "あり" : "なし", 276, 3, 10, owned(V, 7) ? "y" : "g");
    DS.text(play ? (GAME.stages[V.stage] || "") : "", 156, 18, "g");
  }

  function scoreStrip(V, y) {
    var s = Math.max(0, score(V));
    DS.frame(4, y, 312, 22, "w");
    DS.text("SCORE", 12, y + 7, "c"); DS.text(DS.pad(s, 7), 56, y + 7, "w");
    DS.text("HI", 130, y + 7, "c"); DS.text(DS.pad(Math.max(save.best, s), 7), 150, y + 7, s > 0 && s >= save.best ? "y" : "w");
    DS.sys("ボス", 226, y + 5, 10, "c"); DS.text(nCleared(V) + "/6", 250, y + 7, "w");
  }

  function drawWeapon(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var wn = wnow(V);
    for (var i = 0; i < NW; i++) {
      var x = 4 + (i % 4) * 78, y = 32 + ((i / 4) | 0) * 42, own = owned(V, i), on = wn === i, wait = pending && pending.w === i;
      var blink = (DS.tick >> 1) & 1, e = energy(V, i);
      DS.frame(x, y, 78, 42, on ? (flash > 0 && blink ? "w" : "y") : wait && blink ? "o" : own ? "w" : "d", on ? "#182048" : "#000");
      big(GAME.weapons[i].k, x + 7, y + 6, own ? (on ? "y" : "w") : "d");
      if (own) {
        rock(i, x + 49, y + 3, play ? 1 : 0.45);
        if (i) { DS.text(DS.pad(e, 2), x + 27, y + 10, e === 0 ? "r" : "w"); gauge(x + 7, y + 29, e, GAME.lifeMax, wcol(i, 0)); }
        else { DS.sys("∞", x + 28, y + 6, 12, "w"); gauge(x + 7, y + 29, GAME.lifeMax, GAME.lifeMax, wcol(i, 0)); }
      } else DS.text("--", x + 27, y + 10, "d");
      DS.hit("w:" + i, x, y, 78, 42);
    }
    if (flash > 0) flash--;
    scoreStrip(V, 118);
    var y0 = 142, hh = H - DS.TAB_H - y0;
    if (bossOn(V)) drawBoss(V, y0, hh);
    else {
      DS.frame(4, y0, 312, hh, "w");
      if (!play) { DS.sys("ステージで動けるあいだ，武器をタッチで切り替えられます", 12, y0 + 6, 11, "w"); DS.sys("ボスの早見は STAGE，得点の記録は RECORD のタブへ", 12, y0 + 24, 10, "g"); }
      else { DS.sys("武器をタッチ → 武器選択を開かずにその場で切り替え", 12, y0 + 6, 11, "w"); DS.sys(DS.ext ? "弾の絵も色も同じ瞬間に替わります．残っている弾は消えます" : "弾が画面に残っているあいだは，消えるのを待って切り替えます", 12, y0 + 24, 10, "g"); if (!DS.ext) DS.sys("弾の絵は，立ち止まっているあいだに送ります", 12, y0 + 38, 10, "g"); }
    }
    status(V, y0, hh);
  }
  // 切り替えの進み具合・お知らせ（下の枠の最下段）
  function status(V, y0, hh) {
    var y = y0 + hh - 17;
    if (pending) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(GAME.weapons[pending.w].name + " に切り替え待ち（" + pending.why + "）", 12, y, 10, "o"); }
    else if (job && play) {
      var firstLeft = jobLeft(job, true);
      DS.rect(8, y - 1, 304, 13, "#000");
      DS.sys(firstLeft ? "弾の絵を送っています" : "残りの絵を送っています", 12, y, 10, firstLeft ? "y" : "g");
      for (var i = 0; i < NT; i++) DS.rect(150 + i * 10, y + 2, 8, 7, sameTile(ppu[i], job.set, i) ? wcol(job.w, 0) : "#404040");
    } else if (msgT > 0) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(msg, 12, y, 10, "y"); }
  }
  function chip(V, w, dmg, x, y) {
    var own = owned(V, w), on = wnow(V) === w;
    DS.frame(x, y, 34, 22, on ? "y" : own ? "w" : "d", on ? "#182048" : "#000");
    DS.text(GAME.weapons[w].k, x + 5, y + 7, own ? (dmg >= 4 ? "r" : dmg >= 2 ? "o" : "w") : "d");
    DS.text(DS.pad(dmg, 2), x + 15, y + 7, own ? "w" : "d");
    DS.hit("w:" + w, x, y, 34, 22);
  }
  function drawBoss(V, y0, hh) {
    var id = V.bossid, name = GAME.bosses[id] || "ワイリーステージのボス", hp = V.bosshp, wk = weakList(id).slice(0, 5), i;
    DS.frame(4, y0, 312, hh, "r");
    face(id, 10, y0 + 5);
    DS.sys(name, 48, y0 + 4, 11, "w");
    gauge(48, y0 + 19, hp, GAME.lifeMax, "r", 4); DS.text(DS.pad(hp, 2), 164, y0 + 19, "w");
    DS.sys("効く武器（数字＝1発で減る体力）", 48, y0 + 30, 9, "c");
    for (i = 0; i < wk.length; i++) chip(V, wk[i][0], wk[i][1], 190 + (i % 3) * 40 + (wk.length <= 3 ? 0 : 0), y0 + 4 + ((i / 3) | 0) * 24);
    var note = "";
    for (i = 0; i < wk.length; i++) if (wk[i][0] === 6) note = "G は部屋のブロックを持ち上げて投げる";
    if (!wk.length) note = "ダメージ表では，どの武器の弾も効かない相手";
    if (note && !pending && !job && msgT <= 0) DS.sys(note, 12, y0 + hh - 17, 10, "g");
  }

  function drawStage(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var left = 6 - nCleared(V), i;
    for (i = 0; i < 6; i++) {
      var x = 4 + (i % 3) * 104, y = 32 + ((i / 3) | 0) * 60, done = cleared(V, i), here = play && V.stage === i, wk = weakList(i)[0];
      DS.frame(x, y, 104, 60, here ? "y" : done ? "g" : "w", here ? "#182048" : "#000");
      face(i, x + 6, y + 6, done);
      if (done) DS.sys("撃破", x + 22, y + 16, 12, "y", "center");
      DS.sys(GAME.bosses[i], x + 43, y + 6, GAME.bosses[i].length > 6 ? 8 : 9, done ? "g" : "w");
      DS.sys("効く", x + 44, y + 19, 9, "c");
      if (wk) { DS.text(GAME.weapons[wk[0]].k, x + 66, y + 20, owned(V, wk[0]) ? "y" : "g"); DS.text(String(wk[1]), x + 78, y + 20, "g"); }
      DS.sys("ミス", x + 44, y + 31, 9, "c"); DS.text(DS.pad(save.deaths[i] || 0, 2), x + 66, y + 32, "w");
      DS.sys(GAME.weapons[i + 1].k + " が手に入る" + (i === 4 ? "・面に M" : ""), x + 6, y + 44, 9, done ? "d" : "g");
    }
    var y0 = 154;
    DS.frame(4, y0, 312, H - DS.TAB_H - y0, "w");
    var wd = 0; for (var k = 6; k < 10; k++) wd += save.deaths[k] || 0;
    if (V.stage >= 6 && play) DS.sys("ワイリーステージ " + (V.stage - 5) + "　ここでのミス " + (save.deaths[V.stage] || 0), 12, y0 + 5, 10, "y");
    else DS.sys(left ? "ボスはあと " + left + " 体" : "6体すべて撃破！ ワイリーステージへ", 12, y0 + 5, 10, left ? "w" : "y");
    DS.text("M", 12, y0 + 22, owned(V, 7) ? "y" : "d");
    DS.sys(owned(V, 7) ? "マグネットビーム：持っています" : "マグネットビーム：まだ（エレキマン面．G か E が要る）", 24, y0 + 20, 10, owned(V, 7) ? "y" : "w");
    DS.sys("ミスの合計 " + save.total + "（うちワイリーステージ " + wd + "）　武器の切り替え " + save.switches + " 回", 12, y0 + 36, 9, "g");
  }

  function drawRecord(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var s = Math.max(0, score(V)), best = Math.max(save.best, s), i;
    DS.frame(4, 32, 172, 86, "w");
    DS.sys("いまの得点", 12, 37, 10, "c"); big(DS.pad(s, 7), 12, 51, "w");
    DS.sys("最高得点（保存）", 12, 75, 10, "c"); big(DS.pad(best, 7), 12, 89, s > 0 && s >= save.best ? "y" : "w");
    if (s > 0 && s >= save.best) DS.sys("更新中！", 130, 75, 10, "y");
    DS.frame(180, 32, 136, 86, "w");
    DS.sys("これまでの上位", 188, 37, 10, "y");
    for (i = 0; i < 5; i++) {
      var t = save.top[i];
      DS.text((i + 1) + ".", 188, 53 + i * 12, "c");
      if (t) { DS.text(DS.pad(t.s, 7), 208, 53 + i * 12, "w"); DS.text(t.st >= 6 ? "W" + (t.st - 5) : GAME.weapons[t.st + 1].k, 276, 53 + i * 12, "g"); }
      else DS.text("-------", 208, 53 + i * 12, "d");
    }
    DS.frame(4, 122, 312, H - DS.TAB_H - 122, "w");
    DS.sys("前回の得点", 12, 127, 10, "c"); DS.text(save.last ? DS.pad(save.last, 7) : "-------", 76, 129, save.last ? "w" : "d");
    DS.sys("倒したボス", 160, 127, 10, "c"); DS.text(nCleared(V) + "/6", 224, 129, "w");
    DS.text("M", 264, 129, owned(V, 7) ? "y" : "d"); DS.sys(owned(V, 7) ? "あり" : "なし", 276, 127, 10, owned(V, 7) ? "y" : "g");
    DS.sys("ミスの合計", 12, 143, 10, "c"); DS.text(DS.pad(save.total, 3), 76, 145, "w");
    DS.sys("武器の切り替え", 160, 143, 10, "c"); DS.text(DS.pad(save.switches, 4), 244, 145, "w");
    DS.sysWrap("得点は電源を切ると消えるので，ここに控えます．ゲームオーバーからやり直して得点が 0 に戻ると，それまでの得点が「上位」に入ります（右の字は到達したステージ）．", 12, 161, 296, 9, "g", 12);
  }

  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png" },
    font: GAME.font,
    init: function (V) {
      var d = { busy: 0, scrollx: 0, screen: 0, trans: 0, objs: 0, stage: 0, palgo: 0, bstate: 0, bank: 0, got: 0, xfer: 0, weapon: 0, shot: 0, hp: 0,
                lives: 2, bossid: 0, pal1: 0x2C, pal2: 0x11, py: GAME.gone, bosshp: 0 }, i;
      for (i = 1; i < NW; i++) d["en" + i] = GAME.lifeMax;
      for (i = 0; i < 7; i++) d["sc" + i] = 0;
      for (i = 0; i < BL; i++) d["buf" + i] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = JSON.parse(JSON.stringify(BLANK));
      if (!save.top) save.top = [];
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawWeapon, drawStage, drawRecord][tab](V);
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
