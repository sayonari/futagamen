/* ロックマン4 新たなる野望!! 2画面目（作りと見た目は games/rockman2 にそろえた）
 *  WEAPON … 武器・ラッシュ・ワイヤー・バルーンをタッチで切り替え（ポーズ画面を開かない），全武器のエネルギー，ライフ・E缶・残機，
 *            チャージの目盛り，ボスの体力と効く武器
 *  STAGE  … 倒したボスの一覧，ステージごとのミスの回数，効く武器の早見
 *  PASS   … いまの状態のパスワード（ゲームの表示から作った決まりで計算）と，ひとつ前の控え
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
      { k: "P", name: "ロックバスター", cur: 0 },
      { k: "RC", name: "ラッシュコイル", cur: 10, rush: true },
      { k: "RJ", name: "ラッシュジェット", cur: 12, rush: true },
      { k: "RM", name: "ラッシュマリン", cur: 11, rush: true },
      { k: "TO", name: "レインフラッシュ", cur: 2 },
      { k: "WI", name: "ワイヤー", cur: 13, item: true },
      { k: "BA", name: "バルーン", cur: 14, item: true },
      { k: "DI", name: "ダイブミサイル", cur: 8 },
      { k: "RI", name: "リングブーメラン", cur: 5 },
      { k: "DR", name: "ドリルボム", cur: 3 },
      { k: "DU", name: "ダストクラッシャー", cur: 6 },
      { k: "PH", name: "ファラオショット", cur: 4 },
      { k: "BR", name: "フラッシュストッパー", cur: 1 },
      { k: "SK", name: "スカルバリアー", cur: 9 }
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

  var W = 320, H = 240, ROM = window.RM_ROM || null;
  var TABS = ["WEAPON", "STAGE", "PASS"], tab = +(DS.q.get("tab") || 0);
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

  // ---- 描画 ----
  function big(str, x, y, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(2, 2); DS.text(str, 0, 0, c); g.restore(); }
  function rock(w, x, y, alpha) { var g = DS.g; if (!DS.img.rock || !DS.img.rock.naturalWidth) return; g.globalAlpha = alpha || 1; g.drawImage(DS.img.rock, w * 24, 0, 24, 24, x, y, 24, 24); g.globalAlpha = 1; }
  function face(id, x, y, dim) {
    var g = DS.g;
    if (id < 8 && DS.img.faces && DS.img.faces.naturalWidth) g.drawImage(DS.img.faces, id * 32, 0, 32, 32, x, y, 32, 32);
    else { DS.rect(x, y, 32, 32, "#102040"); big(id < 12 ? "C" : "W", x + 8, y + 8, "c"); }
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
    var w = Math.min(NW - 1, V.weapon), hp = life(V), st = V.stage & 15;
    DS.rect(0, 0, W, 30, "#000");
    rock(w, 3, 3);
    DS.text("LIFE", 32, 4, "y"); gauge(32, 15, hp, GAME.lifeMax, hp <= 7 && (DS.tick >> 2) & 1 ? "r" : "y", 4);
    DS.text(DS.pad(hp, 2), 70, 4, "w");
    DS.sys("E缶", 156, 3, 10, "c"); DS.text(String(bcd(V.etank)), 180, 5, "w");
    DS.sys("残機", 200, 3, 10, "c"); DS.text(DS.pad(bcd(V.lives), 2), 224, 5, "w");
    DS.sys("ミス", 256, 3, 10, "c"); DS.text(DS.pad(save.total, 3), 288, 5, "w");
    // ステージ名．P を選んでいるステージ中は，右にチャージの目盛り
    DS.text(V.hp & 0x80 && V.lgauge & 0x80 ? (GAME.stages[st] || "") : "", 156, 18, "g");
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
      big(wp.k, x + 4, y + 6, own ? (on ? "y" : wp.rush ? "c" : wp.item ? "n" : "w") : "d");
      if (own) {
        rock(i, x + 36, y + 3, play ? 1 : 0.45);
        if (i) { DS.text(DS.pad(e, 2), x + 41, y + 30, e === 0 ? "r" : "w"); gauge(x + 4, y + 30, e, GAME.lifeMax, wcol(i, 0), 1); }
        else { DS.sys("∞", x + 43, y + 27, 12, "w"); gauge(x + 4, y + 30, GAME.lifeMax, GAME.lifeMax, wcol(i, 0), 1); }
      } else DS.text("--", x + 41, y + 30, "d");
      DS.hit("w:" + i, x, y, 62, 42);
    }
    if (flash > 0) flash--;
    var y0 = 160, hh = H - DS.TAB_H - y0;
    if (bossOn(V)) drawBoss(V, y0, hh);
    else {
      DS.frame(4, y0, 312, hh, "w");
      if (!play) { DS.sys("ステージで動けるあいだ，武器をタッチで切り替えられます", 12, y0 + 5, 11, "w"); DS.sys("パスワードは PASS，ボスの早見は STAGE のタブへ", 12, y0 + 21, 10, "g"); }
      else if (isRush(V.weapon)) { DS.sys(GAME.weapons[V.weapon].name + (V.o4 ? "：ラッシュが出ています" : "：B ボタンでラッシュを呼ぶ"), 12, y0 + 5, 11, "c"); DS.sys("ほかの武器をタッチすると，ラッシュは帰ります", 12, y0 + 21, 10, "g"); }
      else if (V.weapon === 0) { DS.sys("武器をタッチ → ポーズせずにその場で切り替え", 12, y0 + 5, 11, "w"); DS.sys("右上の目盛り＝チャージ（B を押し続けるとたまる）", 12, y0 + 21, 10, "g"); }
      else { DS.sys("武器をタッチ → ポーズせずにその場で切り替え", 12, y0 + 5, 11, "w"); DS.sys(DS.ext ? "弾の絵も色も同じ瞬間に替わります．残っている弾は消えます" : "弾の絵は，画面が流れていないあいだに少しずつ送ります", 12, y0 + 21, 10, "g"); }
    }
    status(V, y0, hh);
  }
  function status(V, y0, hh) {
    var y = y0 + hh - 17;
    if (pending) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(GAME.weapons[pending.w].name + " に切り替え待ち（" + pending.why + "）", 12, y, 10, "o"); }
    else if (job && inPlay(V)) {
      DS.rect(8, y - 1, 304, 13, "#000");
      DS.sys(quiet >= 2 || (job.batch && job.batch.sent) ? "弾の絵を送っています" : "弾の絵は止まると送ります", 12, y, 10, "y");
      for (var i = 0; i < NT; i++) DS.rect(150 + i * 10, y + 2, 8, 7, ppu[i] === job.set ? wcol(job.w, 0) : "#404040");
    } else if (msgT > 0) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(msg, 12, y, 10, "y"); }
  }
  // ボスに効く武器：ROM のダメージ表（その敵の番号の行）から，効く順に並べる
  function weakList(V) {
    var row = ROM && ROM.dmg[V.bossid], out = [];
    if (!row) return out;
    for (var w = 0; w < NW; w++) if (!GAME.weapons[w].rush && !GAME.weapons[w].item && row[w] && row[w] < 0x80) out.push([w, row[w]]);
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
    var st = V.stage & 15, b = GAME.bosses[st], hp = Math.min(28, V.bosshp), list = weakList(V).slice(0, 4);
    DS.frame(4, y0, 312, hh, "r");
    face(st, 10, y0 + 5);
    DS.sys(b ? b.name : "ボス", 48, y0 + 4, 11, "w");
    gauge(48, y0 + 19, hp, GAME.lifeMax, "r", 2); DS.text(DS.pad(hp, 2), 110, y0 + 19, "w");
    var x = 316 - 5 - list.length * 41;
    for (var i = 0; i < list.length; i++) chip(V, list[i][0], list[i][1], x + i * 41, y0 + 4, list[i][1] >= 4 && list[i][1] === list[0][1]);
    if (!pending && !job && msgT <= 0) DS.sys(list.length ? "数字＝1発で減る体力（ROM の表から）．タッチで切り替え" : "このボスのダメージ表は読めません", 12, y0 + hh - 17, 10, "g");
  }

  function drawStage(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = (V.hp & 0x80) && (V.lgauge & 0x80), st = V.stage & 15, left = 8 - count(V.beat);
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
    if (play && st >= 8) t = GAME.stages[st] + "　ここでのミス " + (save.deaths[st] || 0);
    DS.sys(t, 12, y0 + 6, 10, left ? "w" : "y");
    DS.sys(owned(V, 5) ? "ワイヤー○" : "ワイヤー×（ダイブマン面）", 190, y0 + 7, 9, owned(V, 5) ? "n" : "g");
    DS.sys(owned(V, 6) ? "バルーン○" : "バルーン×（ファラオマン面）", 190, y0 + 20, 9, owned(V, 6) ? "n" : "g");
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
      g.fillStyle = "#f83800"; g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fill();
      g.fillStyle = "#fca044"; g.fillRect(x - 4, y - 5, 3, 3);
    }
    DS.frame(180, 32, 136, 180, "w");
    DS.sys("いまのパスワード", 188, 38, 11, "y");
    if (c) { var t = pwText(c).split(" "); DS.text(t.slice(0, 3).join(" "), 188, 56, "w"); DS.text(t.slice(3).join(" "), 188, 68, "w"); }
    else DS.sysWrap("パスワードの表がありません（capture.py）", 188, 56, 122, 10, "r");
    DS.sys("倒したボス " + count(V.beat) + " 体", 188, 86, 10, "w");
    DS.sys((owned(V, 5) ? "ワイヤー○" : "ワイヤー×") + "　" + (owned(V, 6) ? "バルーン○" : "バルーン×"), 188, 100, 10, "w");
    DS.sysWrap("持っている武器と道具で決まります（E缶は入りません）．ゲームの PASS WORD 画面と同じ並びです", 188, 118, 122, 9, "g", 12);
    if (save.pwPrev) { var p = save.pwPrev.split(" "); DS.sys("ひとつ前の控え", 188, 172, 10, "c"); DS.text(p.slice(0, 3).join(" "), 188, 186, "g"); DS.text(p.slice(3).join(" "), 188, 197, "g"); }
  }

  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png" },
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
