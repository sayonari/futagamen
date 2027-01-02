/* ロックマン2 Dr.ワイリーの謎 2画面目
 *  武器     … 武器をタッチで持ち替え（ポーズ画面を開かない）．画面全体がその武器の色になる．下はボスとの体力くらべと効く武器
 *  ボス     … ステージ選択と同じ並びの 8 体．倒したボス，効く武器，手に入る武器，ミスの回数
 *  パスワード … いまの状態のパスワード（ゲームと同じ決まりで計算）と，ひとつ前の控え
 *
 * 武器切り替えの仕組み（くわしくは NOTES.md）
 *  1) ロックマンの色2つ（$368/$369）と武器番号（$A9）を書く → その場で武器が変わる
 *  2) 弾の絵はカートリッジ内の絵をそのつど PPU へ送る作り（CHR-RAM）なので，絵16枚を「ゲーム自身の転送の口」
 *     （$3B6/$3B7＝送り先，$3B8〜＝中身，$47＝長さ）に少しずつ書いて送らせる．最初の弾に使う絵から先に送る
 *  3) ゲームのポーズ画面と同じ決まりで，自分の弾などが画面に残っているあいだは切り替えない（消えるまで少し待つ）
 * 自前アプリ（DS.ext）では 2)・3) は使わない．武器番号・色・絵16枚（PPU へ直接）・残っている弾の片づけを1回の DS.writes にまとめ，
 *  同じコマで全部替える（extSwitch）
 */
(function () {
  "use strict";

  // =====================================================================================
  //  ゲームごとの違い（ほかのロックマンへ広げるときは，この表と profile.json と build.py を書き換える）
  // =====================================================================================
  var GAME = {
    saveKey: "rockman2_ds",
    stopper: 6,                  // タイムストッパーの武器番号
    lifeMax: 28,                 // ライフ・武器エネルギーの満タン
    livesOffset: -1,             // 画面に出す残機＝メモリの値＋これ（ゲームのポーズ画面の表示に合わせる）
    menuBank: 0x0D,              // ポーズ画面・ステージ選択など
    playBank: 0x0E,              // V.bank がこの値のあいだがステージ中（ポーズ画面・ステージ選択などは別の値）
    // 書き込み先の番地
    addr: { weapon: 0xA9, pal: [0x368, 0x369], chrHi: 0x3B6, chrLo: 0x3B7, chrBuf: 0x3B8, chrCount: 0x47 },
    // 武器の絵：PPU の $0900 から16枚（スプライト用タイル $90〜$9F）．1回の転送は2枚（32バイト）まで
    chr: { ppu: 0x0900, tiles: 16, perBatch: 2 },
    // 自前アプリで，切り替えと同じコマに片づけるもの：自分の弾の枠2〜6（使用中のものだけ 0），数え $AC，アイテムの足場の当たり $5A0〜$5A2
    clear: { slotBase: 0x420, own: ["o2", "o3", "o4", "o5", "o6"], fixed: [[0xAC, 0], [0x5A0, 0], [0x5A1, 0], [0x5A2, 0]], tstop: [[0xAA, 0], [0x50, 1]] },
    // 自分の弾などが入る枠（どれかが使用中なら切り替えない．ゲームのポーズ画面と同じ判定）
    slots: ["o2", "o3", "o4", "o5", "o6", "o7", "o8", "o9", "o10", "o11", "o12", "o13", "o14", "o15"],
    // 武器：k＝画面の字，own＝持っているかを見る場所 [dataPoint, ビット]（null＝最初から），en＝エネルギーの dataPoint，
    //       first＝最初の弾に使う絵（16枚のうちの番号．実測）．色と絵そのものは assets/romdata.js（build.py が ROM から作る）
    weapons: [
      { k: "P", name: "ロックバスター", own: null, en: null, first: [] },
      { k: "H", name: "アトミックファイヤー", own: ["got", 0], en: "en0", first: [10, 11] },
      { k: "A", name: "エアーシューター", own: ["got", 1], en: "en1", first: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
      { k: "W", name: "リーフシールド", own: ["got", 2], en: "en2", first: [0] },
      { k: "B", name: "バブルリード", own: ["got", 3], en: "en3", first: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
      { k: "Q", name: "クイックブーメラン", own: ["got", 4], en: "en4", first: [10, 11] },
      { k: "F", name: "タイムストッパー", own: ["got", 5], en: "en5", first: [12, 13, 14] },
      { k: "M", name: "メタルブレード", own: ["got", 6], en: "en6", first: [12, 13, 14, 15] },
      { k: "C", name: "クラッシュボム", own: ["got", 7], en: "en7", first: [0, 1, 2, 3] },
      { k: "1", name: "アイテム1号", own: ["items", 0], en: "en8", first: [5, 6, 7] },
      { k: "2", name: "アイテム2号", own: ["items", 1], en: "en9", first: [0, 1, 2, 3, 4] },
      { k: "3", name: "アイテム3号", own: ["items", 2], en: "en10", first: [8, 9, 10, 11, 12, 13] }
    ],
    // ステージ（V.stage の値の順）．0〜7 は撃破で V.got の同じビットが立つ
    stages: ["HEAT MAN", "AIR MAN", "WOOD MAN", "BUBBLE MAN", "QUICK MAN", "FLASH MAN", "METAL MAN", DS.tag === "us" ? "CRASH MAN" : "CLASH MAN",
             "WILY STAGE 1", "WILY STAGE 2", "WILY STAGE 3", "WILY STAGE 4", "WILY STAGE 5", "WILY STAGE 6"],
    // ボス（V.bossid の値の順）．weak＝[武器番号, 2:とても効く／1:効く]，bad＝当てると回復させてしまう武器
    bosses: [
      { name: "ヒートマン", weak: [[4, 2], [2, 1], [5, 1]], bad: [1, 8] },
      { name: "エアーマン", weak: [[3, 2], [1, 1]], note: "H はためて撃つ" },
      { name: "ウッドマン", weak: [[1, 2], [2, 1], [7, 1]], bad: [3], note: "H は最大までためると大きい" },
      { name: "バブルマン", weak: [[7, 2], [5, 1], [8, 1]], bad: [4] },
      { name: "クイックマン", weak: [[1, 2], [8, 1], [6, 1]], note: "H はためて撃つ．F は体力を大きくけずれる" },
      { name: "フラッシュマン", weak: [[7, 2], [1, 1], [8, 1]] },
      { name: "メタルマン", weak: [[7, 2], [5, 1], [1, 1]], note: "M なら少ない弾数で倒せる" },
      { name: "クラッシュマン", weak: [[2, 2], [1, 1]] },
      { name: "メカドラゴン", weak: [[5, 1], [1, 1]], note: "Q の連射か H のため撃ち．足場に注意" },
      { name: "ピコピコくん", weak: [[4, 1]], note: "B が当てやすい（目安）" },
      { name: "ガッツタンク", weak: [[5, 1], [1, 1]], note: "Q の連射か H のため撃ち" },
      { name: "ブービームトラップ", weak: [[8, 2]], note: "C しか効かない．C は壁にも使うので無駄撃ち禁物" },
      { name: "ワイリーマシン2号", weak: [[1, 2], [8, 1]], note: "前半は H のため撃ち，後半は C（目安）" },
      { name: "エイリアン", weak: [[4, 2]], note: "B しか効かない．ほかは回復させてしまう" }
    ],
    font: { rows: ["0123456789\u0000\u0000\u0000\u0000\u0000\u0000", "ABCDEFGHIJKLMNOP", "QRSTUVWXYZ\u0000.,'!"], daku: "none" }
  };
  // 書き込みの速さ：値が届くたび（約0.1秒ごと）に何バイトまで書くか．土台の目安「1秒あたり30回程度」に合わせて 3
  var WRITES_PER_UPDATE = 3;
  // =====================================================================================

  var W = 320, H = 240, ROM = window.RM_ROM || null;
  var TABS = ["武器", "ボス", "パスワード"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load(GAME.saveKey, { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 });
  var NT = GAME.chr.tiles, A = GAME.addr;
  var ppu = [], mirror = null;          // ppu[t]＝PPU のタイル t にいま入っている絵の組（分からなければ null），mirror＝転送の口に最後に書いた内容
  var job = null, pending = null, expect = null, quiet = 0, wasPlay = false, cur = -1, lastLives = -1;
  var msg = "", msgT = 0, flash = 0;

  function persist() { DS.save(GAME.saveKey, save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function forget(all) {                // ゲーム側が絵や転送の口を書き換えたかもしれないとき
    if (all) for (var i = 0; i < NT; i++) ppu[i] = null;
    mirror = { hi: -1, lo: -1, buf: [] };
    if (job) job.batch = null;
  }
  forget(true);

  // ---- 状態の読み取り ----
  // ボス戦などでは，処理落ちのコマに別のバンクが見えることがある．自前アプリでは $0D（ポーズ画面など）以外なら直前の状態のままとみなす
  function inPlay(V) { return V.bank === GAME.playBank || (DS.ext && wasPlay && V.bank !== GAME.menuBank); }
  function owned(V, i) { var o = GAME.weapons[i].own; return !o || (V[o[0]] >> o[1] & 1) === 1; }
  function energy(V, i) { var e = GAME.weapons[i].en; return e ? V[e] : GAME.lifeMax; }
  function bossOn(V) { return inPlay(V) && V.bstate >= 1 && V.bstate < 0x80; }
  function busySlot(V) { for (var i = 0; i < GAME.slots.length; i++) if (V[GAME.slots[i]] & 0x80) return true; return false; }
  // いま切り替えてよいか．だめなら理由を返す
  function blocked(V) {
    if (!ROM) return "素材がありません（build）";
    if (!DS.connected) return "ゲームとつながっていません";
    if (!inPlay(V)) return "ステージの中だけ使えます";
    if (!(V.pflag & 0x80) || V.hp === 0) return "いまは切り替えられません";
    if (V.trans) return "画面の切り替え中です";
    if (V.bstate === 1) return "ボスの登場中です";
    if (DS.ext) return V.bstate >= 0x80 ? "いまは切り替えられません" : "";      // 弾とタイムストッパーは同じコマで片づける
    if (V.tstop) return "タイムストッパーの最中です";
    if (busySlot(V)) return "弾が画面に残っています";
    return "";
  }

  // ---- 武器の切り替え（自前アプリ：1コマで全部） ----
  var check = null;                     // 書いたあとの確かめ {w, n, tries}
  function extSwitch(V, w) {
    var c = GAME.clear, l = [], i, d = ROM.tiles[ROM.sets[w]];
    // 値が届いてから書くまでに撃った弾もありうるので，自分の弾の枠は見えていなくても全部 0 にする
    for (i = 0; i < c.own.length; i++) l.push([c.slotBase + 2 + i, 0]);
    l = l.concat(c.fixed);
    if (V.weapon === GAME.stopper && V.tstop <= 1) l = l.concat(c.tstop);             // タイムストッパーを止める（ボスが時間を止めている 2 以上には触らない）
    for (i = 0; i < d.length; i++) l.push([DS.ppu(GAME.chr.ppu + i), d[i]]);
    // 色は控え（$368/$369）と PPU の色そのもの（処理落ちのコマは控えが送られないため）の両方
    l.push([A.pal[0], ROM.pal[w][0]], [A.pal[1], ROM.pal[w][1]], [DS.ppu(0x3F12), ROM.pal[w][0]], [DS.ppu(0x3F13), ROM.pal[w][1]], [A.weapon, w]);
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
    if (!inPlay(V) || !(V.pflag & 0x80) || V.hp === 0) { check = null; return; }
    if (V.weapon === check.w && sameChr(V, check.w)) { check = null; return; }
    if (V.weapon !== check.w && V.weapon !== check.from) { check = null; return; }      // ゲームのポーズ画面で選び直された
    if (blocked(V) || check.tries++ >= 3) return;
    extSwitch(V, check.w); check.n = 0;
  }

  // ---- 武器の切り替え（従来の環境：ゲームの転送の口に少しずつ） ----
  function makeJob(w) {
    var set = ROM.sets[w], order = GAME.weapons[w].first.slice();
    for (var t = 0; t < NT; t++) if (order.indexOf(t) < 0) order.push(t);
    return { w: w, set: set, order: order, firstN: GAME.weapons[w].first.length, batch: null };
  }
  function jobLeft(j, firstOnly) {
    var n = 0, lim = firstOnly ? j.firstN : j.order.length;
    for (var i = 0; i < lim; i++) if (ppu[j.order[i]] !== j.set) n++;
    return n;
  }
  function doSwitch(V, w) {
    if (DS.ext) {
      extSwitch(V, w); check = { w: w, from: V.weapon, n: 0, tries: 0 }; cur = w; V.weapon = w; DS.buzz(35); pending = null; job = null; expect = null; flash = 8;
      save.switches++; persist(); say(GAME.weapons[w].name);
      return;
    }
    // 色 → 武器番号の順（最後の1バイトで切り替わる）
    DS.writes([[A.pal[0], ROM.pal[w][0]], [A.pal[1], ROM.pal[w][1]], [A.weapon, w]]);
    expect = { w: w, n: 0, tries: 0 }; cur = w; pending = null; flash = 8;
    job = w === 0 ? null : makeJob(w);
    if (job && jobLeft(job) === 0) job = null;
    save.switches++; persist(); say(GAME.weapons[w].name);
  }
  function request(V, w) {
    if (!owned(V, w)) { say("まだ持っていません"); return; }
    if (w === V.weapon && !expect) {
      // いまの武器をもう一度タッチ：弾の絵がおかしいときの直し用に，絵を送り直す
      if (DS.ext) { if (!blocked(V)) { extSwitch(V, w); check = { w: w, from: w, n: 0, tries: 0 }; } say(GAME.weapons[w].name); }
      else if (w && !job && !blocked(V)) { forget(true); job = makeJob(w); say(GAME.weapons[w].name + " の絵を送り直します"); }
      else say(GAME.weapons[w].name);
      return;
    }
    var why = blocked(V);
    if (!why) doSwitch(V, w);
    else if (why === "弾が画面に残っています" || why === "画面の切り替え中です" || why === "ボスの登場中です") pending = { w: w, n: 0, why: why };
    else say(why);
  }
  // 絵の転送：1回に WRITES_PER_UPDATE バイトまで
  function pump(V) {
    var boss = bossOn(V), need = boss && V.stage >= 8 ? 10 : 3;       // ワイリーステージのボスは自分でも絵を送るので長めに様子を見る
    if (!inPlay(V) || !(V.pflag & 0x80) || V.trans || V.bstate === 1 || V.weapon !== job.w) return;
    var b = job.batch;
    if (b && b.sent) {                                               // 送らせたあと：ゲームが受け取る（$47 が 0 に戻る）のを待つ
      if (++b.wait >= 2 && V.xfer === 0) { for (var k = 0; k < b.n; k++) ppu[b.t + k] = job.set; job.batch = null; if (jobLeft(job) === 0) { job = null; } }
      return;
    }
    if (quiet < need) return;
    if (!b) {
      var t = -1;
      for (var i = 0; i < job.order.length; i++) if (ppu[job.order[i]] !== job.set) { t = job.order[i]; break; }
      if (t < 0) { job = null; return; }
      var n = 1;
      while (n < GAME.chr.perBatch && t + n < NT && ppu[t + n] !== job.set) n++;
      var at = GAME.chr.ppu + t * 16, list = [], data = ROM.tiles[job.set];
      if (mirror.hi !== (at >> 8)) list.push([A.chrHi, at >> 8]);
      if (mirror.lo !== (at & 255)) list.push([A.chrLo, at & 255]);
      for (var j = 0; j < n * 16; j++) if (mirror.buf[j] !== data[t * 16 + j]) list.push([A.chrBuf + j, data[t * 16 + j]]);
      b = job.batch = { t: t, n: n, list: list, i: 0, sent: false, wait: 0 };
    }
    var out = [];
    while (out.length < WRITES_PER_UPDATE && b.i < b.list.length) {
      var w = b.list[b.i++]; out.push(w);
      if (w[0] === A.chrHi) mirror.hi = w[1]; else if (w[0] === A.chrLo) mirror.lo = w[1]; else mirror.buf[w[0] - A.chrBuf] = w[1];
    }
    if (b.i >= b.list.length && out.length < WRITES_PER_UPDATE) { out.push([A.chrCount, b.n * 16]); b.sent = true; }   // 長さを書くと次の画面更新で送られる
    if (out.length) DS.writes(out);
  }

  // ---- パスワード（ゲームの表示と同じ決まり．表は capture.py が実機表示から作る） ----
  function pwCells(V) {
    var c = [], e = V.etank, i;
    for (i = 0; i < 25; i++) c.push(0);
    if (!ROM || e > 4) return null;
    c[e] = 1;
    for (i = 0; i < 8; i++) { var p = (V.got >> i & 1 ? ROM.pw.dead : ROM.pw.alive)[i]; c[5 + (p - 5 + e) % 20] = 1; }
    return c;
  }
  function pwText(c) {
    if (!c) return "";
    var s = [];
    for (var i = 0; i < 25; i++) if (c[i]) s.push("ABCDE"[(i / 5) | 0] + (i % 5 + 1));
    return s.join(" ");
  }
  function count(bits) { var n = 0; for (var i = 0; i < 8; i++) n += bits >> i & 1; return n; }

  function update(V, first) {
    var play = inPlay(V);
    if (first) { cur = V.weapon; lastLives = V.lives; }
    // ゲーム側で絵が入れ替わる出来事
    if (!play) forget(true);
    else if (!wasPlay && V.weapon !== 0) for (var i = 0; i < NT; i++) ppu[i] = ROM ? ROM.sets[V.weapon] : null;   // ポーズ画面で選んだ武器の絵はゲームが送り済み
    if (play && !(V.pflag & 0x80)) forget(true);                    // 登場中・やられ中（ステージの絵が読み直される）
    if (V.trans || (V.xfer && !(job && job.batch && job.batch.sent))) forget(false);   // ゲームが転送の口を使った
    quiet = V.xfer || V.trans ? 0 : quiet + 1;
    wasPlay = play;
    // 武器番号の確認
    if (expect) {
      if (V.weapon === expect.w) expect = null;
      else if (++expect.n > 6) {
        if (expect.tries++ < 1 && !blocked(V)) { DS.writes([[A.pal[0], ROM.pal[expect.w][0]], [A.pal[1], ROM.pal[expect.w][1]], [A.weapon, expect.w]]); expect.n = 0; }
        else { expect = null; job = null; cur = V.weapon; say("切り替えられませんでした"); }
      }
    } else if (!check && V.weapon !== cur) { cur = V.weapon; job = null; pending = null; }   // ゲーム側（ポーズ画面・やられたとき）で変わった
    // 待っていた切り替え
    if (pending) {
      if (!owned(V, pending.w)) pending = null;
      else { var why = blocked(V); if (!why) doSwitch(V, pending.w); else if (++pending.n > (DS.ext ? 80 : 25)) { say(why); pending = null; } }
    }
    if (job && !expect) pump(V);
    extCheck(V);
    // 記録
    if (lastLives >= 0 && V.lives < lastLives && play) { var k = String(V.stage); save.deaths[k] = (save.deaths[k] || 0) + 1; save.total++; persist(); }
    lastLives = V.lives;
    var pw = pwText(pwCells(V));
    if (pw && pw !== save.pw && (V.got || V.etank || save.pw)) { if (save.pw) save.pwPrev = save.pw; save.pw = pw; persist(); }
  }

  // ---- E缶（自前アプリだけ．2度タッチで使う）----  ライフ $6C0＝28 と E缶 $A7＝1つ減，を同じコマに書く
  var armE = 0;
  function useTank(V) {
    if (!DS.ext) { say("E缶は ポーズ画面で つかいます"); return; }
    if (!V.etank) { say("E缶を 持っていません"); return; }
    if (V.hp >= GAME.lifeMax) { say("体力は 満タンです"); return; }
    var why = blocked(V); if (why) { say(why); return; }
    if (armE <= 0) { armE = 45; say("もう一度 さわると E缶を つかう", 45); return; }
    armE = 0; DS.writes([[0x6C0, GAME.lifeMax], [0xA7, V.etank - 1]]); V.hp = GAME.lifeMax; V.etank--; DK.kick("tank"); DS.buzz(60); say("体力が 満タンに なった！");
  }

  // ---- 色 ----  武器の色から，画面の地・札・光の色を作る
  var INK = "#080c18", shown = -1, wipe = null, sel = -1, GOLD = "#ffe14a";
  function rgb(w, n) { var h = ROM ? ROM.rgb[w][n || 0] : "#2878e8"; return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(c, d, t) { return "rgb(" + c.map(function (v, i) { return Math.round(v + (d[i] - v) * t); }).join(",") + ")"; }
  function vivid(w) {                   // 2色のうち，あざやかな方
    if (w === 1) return rgb(w, 0);                       // ヒートの武器は赤紫（黄はメタルと見分けにくい）
    var a = rgb(w, 0), b = rgb(w, 1), s = function (c) { return Math.max.apply(0, c) - Math.min.apply(0, c); }; return s(a) >= s(b) ? a : b;
  }
  var DARK = [6, 8, 20], WHITE = [255, 255, 255];
  function tone(w, t) { var c = vivid(w); return t < 0 ? mix(c, DARK, -t) : mix(c, WHITE, t); }
  function paintBg(g, w) {
    var R = DK.rnd(21), i, x, y; g.fillStyle = DK.grad(g, 0, 0, 320, 240, [tone(w, 0.12), tone(w, -0.25), tone(w, -0.62)]); g.fillRect(0, 0, 320, 240);
    g.fillStyle = "#fff"; for (i = -3; i < 9; i++) { g.globalAlpha = i & 1 ? 0.07 : 0.13; x = i * 50; g.beginPath(); g.moveTo(x, 240); g.lineTo(x + 24, 240); g.lineTo(x + 164, 0); g.lineTo(x + 140, 0); g.fill(); }
    g.globalAlpha = 0.28; g.strokeStyle = tone(w, 0.6); g.fillStyle = tone(w, 0.6); g.lineWidth = 0.8;
    for (i = 0; i < 26; i++) { x = Math.round(R() * 40) * 8; y = Math.round(R() * 27) * 8; var a = 16 + Math.round(R() * 5) * 8, b = (R() < 0.5 ? -1 : 1) * 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + a, y); g.lineTo(x + a + 8, y + b); g.lineTo(x + a + 30, y + b); g.stroke(); g.beginPath(); g.arc(x, y, 1.6, 0, 6.3); g.fill(); }
    g.globalAlpha = 1;
  }
  function bg(w) { DK.put("bg" + w, 0, 0, 320, 240, function (g) { paintBg(g, w); }); }
  function center(w) { return [4 + (w % 4) * 78 + 39, 32 + ((w / 4) | 0) * 42 + 21]; }
  function ground(V) {                  // 画面の地．武器が替わると，さわった所から新しい色が広がる
    var w = Math.min(11, V.weapon), g = DS.g, t; if (shown < 0) shown = w; if (shown !== w) { wipe = { from: shown, t: 0, at: center(w) }; shown = w; }
    if (!wipe) { bg(w); return; }
    t = ++wipe.t / 9; bg(wipe.from); g.save(); g.beginPath(); g.arc(wipe.at[0], wipe.at[1], 12 + t * 340, 0, 6.3); g.clip(); bg(w); g.restore();
    if (t >= 1) wipe = null;
  }
  function wipeRing() {                 // 広がる光の輪（札の上に重ねる）
    if (!wipe) return; var g = DS.g, t = wipe.t / 9, w = shown, i;
    g.lineWidth = 9 * (1 - t) + 1; g.strokeStyle = "rgba(255,255,255," + (0.9 * (1 - t)) + ")"; g.beginPath(); g.arc(wipe.at[0], wipe.at[1], 14 + t * 300, 0, 6.3); g.stroke();
    for (i = 0; i < 12; i++) { var a = i * 0.5236, r = 22 + t * 90; DK.glint(wipe.at[0] + Math.cos(a) * r, wipe.at[1] + Math.sin(a) * r, 8 * (1 - t) + 1, i & 1 ? "#fff" : tone(w, 0.6)); }
  }

  // ---- 部品 ----
  function face(id, x, y, z, dim) { var g = DS.g, s = z / 32; DS.rect(x - 2, y - 2, z + 4, z + 4, INK); DS.rect(x - 1, y - 1, z + 2, z + 2, dim ? "#58606c" : "#fff"); DS.rect(x, y, z, z, "#101830"); if (id < 8) DK.art("b" + id, x, y, s); else { DK.num("W", x + z / 2, y + z / 2 - z * 0.3, z / 13, "#ff5040", { al: "center" }); } if (dim) { g.fillStyle = "rgba(6,8,20,.68)"; g.fillRect(x, y, z, z); } }
  function icon(w, cx, cy, z) {         // 武器の絵
    if (w === 0) { var g = DS.g, r = z * 0.2; g.fillStyle = INK; g.beginPath(); g.ellipse(cx, cy, r * 1.6 + 1.3, r + 1.3, 0, 0, 6.3); g.fill(); g.fillStyle = "#ffe89c"; g.beginPath(); g.ellipse(cx, cy, r * 1.6, r, 0, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(cx - r * 0.4, cy - r * 0.3, r * 0.7, r * 0.4, 0, 0, 6.3); g.fill(); return; }
    var s = Math.min(3, DK.fit("s" + w, z, z, 3)); DK.sticker("s" + w, cx, cy, s, { edge: 1, flat: true });
  }
  function bar(x, y, w, h, val, max, c, c2) {          // 1目盛りずつ区切ったゲージ
    var g = DS.g, i, q = (w - 3) / max; DS.rect(x, y, w, h, INK); DS.rect(x + 0.7, y + 0.7, w - 1.4, h - 1.4, "#fff"); DS.rect(x + 1.3, y + 1.3, w - 2.6, h - 2.6, "#0a0e1c");
    for (i = 0; i < val && i < max; i++) { g.fillStyle = c; g.fillRect(x + 1.7 + i * q, y + 1.7, q - 0.5, h - 3.4); g.fillStyle = c2 || "#fff9"; g.fillRect(x + 1.7 + i * q, y + 1.7, q - 0.5, (h - 3.4) * 0.35); }
  }
  function plate(x, y, w, h, on) { var g = DS.g; DK.rr(g, x, y, w, h, 5); g.fillStyle = "rgba(6,10,26,.80)"; g.fill(); g.strokeStyle = on || "rgba(255,255,255,.55)"; g.lineWidth = 1; g.stroke(); }
  function can(x, y, on) {              // E缶
    var g = DS.g; g.save(); g.translate(x, y); g.fillStyle = INK; DK.rr(g, -1, -1, 15, 20, 3.4); g.fill(); g.fillStyle = on ? "#d8e4f0" : "#4c5464"; DK.rr(g, 0, 0, 13, 18, 2.6); g.fill(); g.fillStyle = on ? DK.grad(g, 0, 0, 13, 0, ["#48a0ff", "#1860e0", "#0c3ca0"]) : "#30384a"; g.fillRect(0, 3.4, 13, 11.2);
    g.fillStyle = on ? "#fff" : "#6c7484"; g.fillRect(4, 5.2, 5.4, 7.6); g.fillStyle = on ? "#1860e0" : "#30384a"; g.fillRect(5.8, 6.9, 3.6, 1.3); g.fillRect(5.8, 9.8, 3.6, 1.3); g.restore();
  }
  function demo(V) { return !inPlay(V) && !V.got; }                         // まだ始まっていないとき（題名など）は，全部の武器を見本として見せる
  function foeId(V) { return bossOn(V) ? V.bossid : V.stage; }              // いま向き合うボス（部屋に入る前は，その面のボス）
  function weakOf(V, w) { if (!inPlay(V)) return 0; var b = GAME.bosses[foeId(V)]; if (!b || !bossOn(V) && V.stage > 7) return 0; if (b.bad && b.bad.indexOf(w) >= 0) return -1; var r = 0; b.weak.forEach(function (q) { if (q[0] === w) r = q[1]; }); return r; }

  function header(V) {
    var g = DS.g, w = Math.min(11, V.weapon), n = Math.max(0, V.lives + GAME.livesOffset), i, play = inPlay(V);
    DK.sticker("r" + w, 17, 16, 1, { edge: 1.2 });
    DK.txt(GAME.weapons[w].name, 33, 3, 15, "#fff", "left", INK, 3.4); DK.num(play ? GAME.stages[V.stage] || "" : demo(V) ? (DS.tag === "us" ? "MEGA MAN 2" : "ROCKMAN 2") : V.bossid === 13 && V.bstate >= 0x80 ? "ENDING" : "STAGE SELECT", 34, 21, 1, tone(w, 0.75), { edge: INK });
    // E缶（さわって使う）と残機
    var hot = DS.ext && V.etank && play && V.hp < 14 && V.hp > 0; plate(204, 3, 60, 26, armE > 0 ? GOLD : hot && DS.tick & 4 ? "#ff6040" : V.etank ? "#80c0ff" : 0); if (armE > 0) { g.fillStyle = "rgba(255,220,60,.35)"; DK.rr(g, 204, 3, 60, 26, 5); g.fill(); }
    if (V.etank < 4) for (i = 0; i < Math.max(1, V.etank); i++) can(209 + i * 16.5, 7, i < V.etank); else { can(209, 7, true); DK.num("x" + V.etank, 228, 12, 1.3333, "w", { edge: INK }); }
    if (V.etank < 2) DK.fitx(V.etank ? "E缶" : "E缶 なし", 227, 11, 9.5, V.etank ? "#fff" : "#a8b0c0", "left", 34, true);
    DS.hit("etank", 200, 0, 66, 31);
    plate(268, 3, 48, 26); DK.art("r0", 270, 4, 1); DK.num(String(n), 306, 10, 1.6667, n ? "w" : "#ff7050", { edge: INK, al: "center" });
  }

  function cellTex(w, on, own) {
    return DK.tex("cell" + w + on + own, 84, 48, function (g) {
      g.translate(4, 4); g.fillStyle = "rgba(0,0,0,.45)"; DK.rr(g, 1, 3, 75, 39, 6); g.fill(); g.fillStyle = INK; DK.rr(g, 0, 0, 75, 39, 6); g.fill();
      DK.rr(g, 1.4, 1.4, 72.2, 36.2, 4.8); g.fillStyle = own ? DK.grad(g, 0, 0, 0, 39, on ? [tone(w, 0.65), tone(w, 0.2), tone(w, -0.1)] : [tone(w, 0.3), tone(w, -0.12), tone(w, -0.5)]) : DK.grad(g, 0, 0, 0, 39, [tone(w, -0.58), tone(w, -0.82)]); g.fill();
      g.save(); g.clip(); g.fillStyle = "rgba(255,255,255," + (own ? 0.4 : 0.12) + ")"; g.fillRect(0, 1.4, 75, 1.6); g.fillStyle = "rgba(255,255,255,.13)"; g.beginPath(); g.moveTo(34, 0); g.lineTo(76, 0); g.lineTo(76, 39); g.lineTo(18, 39); g.fill();
      if (own) { g.fillStyle = DK.rad(g, 54, 16, 1, 25, ["rgba(8,10,28,.55)", "rgba(8,10,28,0)"]); g.fillRect(20, 0, 56, 39); } g.restore();
    });
  }
  function drawWeapon(V) {
    var g = DS.g, play = inPlay(V), boss = bossOn(V), dm = demo(V), i;
    for (i = 0; i < 12; i++) {
      var x = 5 + (i % 4) * 78, y = 32.6667 + ((i / 4) | 0) * 42, own = dm || owned(V, i), on = V.weapon === i && !dm, wait = pending && pending.w === i, e = dm ? 28 : energy(V, i), k = weakOf(V, i), c = [x + 37.5, y + 19.5], p = DK.pulse(10), z = 1;
      if (on) z = wipe ? 1.03 + 0.12 * Math.sin(wipe.t / 9 * 3.14) : 1.03;
      g.save(); g.translate(c[0], c[1]); g.scale(z, z); g.translate(-c[0], -c[1]);
      if (own && k > 0 && boss) { g.fillStyle = k === 2 ? "rgba(255,240,80," + (0.55 + 0.45 * p) + ")" : "rgba(255,255,255," + (0.25 + 0.35 * p) + ")"; DK.rr(g, x - 3.4, y - 3.4, 81.8, 45.8, 9); g.fill(); }
      g.drawImage(cellTex(i, on, own), x - 4, y - 4, 84, 48);
      if (on) { g.strokeStyle = "#fff"; g.lineWidth = 2.4; DK.rr(g, x, y, 75, 39, 6); g.stroke(); }
      if (own && k > 0 && boss) { g.strokeStyle = k === 2 ? (DS.tick & 2 ? "#fff" : GOLD) : GOLD; g.lineWidth = k === 2 ? 2.8 : 1.6; DK.rr(g, x, y, 75, 39, 6); g.stroke(); }
      if (wait && DS.tick & 2) { g.strokeStyle = "#ff9030"; g.lineWidth = 2.6; DK.rr(g, x, y, 75, 39, 6); g.stroke(); }
      if (own) {
        DK.num(GAME.weapons[i].k, x + 5, y + 5, 2, "w", { edge: INK });
        icon(i, x + 51, y + 14.6 + (on ? Math.sin(DS.tick / 4) * 1 : 0), 25);
        if (GAME.weapons[i].en) { DK.num(DS.pad(e, 2), x + 5, y + 21.4, 0.8333, e ? "#fff" : "#ff8070", { edge: INK }); bar(x + 4, y + 30, 67, 6.6, e, GAME.lifeMax, e > 7 ? tone(i, 0.55) : "#ff6040"); }
        else { DK.txt("∞", x + 5, y + 18.4, 11, "#fff", "left", INK, 2); bar(x + 4, y + 30, 67, 6.6, 28, 28, tone(0, 0.55)); }
        if (boss && k < 0) { g.fillStyle = "rgba(6,8,20,.6)"; DK.rr(g, x, y, 75, 39, 6); g.fill(); DK.txt("×", x + 37, y + 5, 26, "#ff5040", "center", INK, 3); }
      } else {                               // まだ持っていない武器：影と錠前
        var lc = tone(i, 0.1); g.globalAlpha = 0.5; DK.num(GAME.weapons[i].k, x + 5, y + 5, 2, lc); if (i) DK.artc("s" + i, x + 47, y + 17, Math.min(3, DK.fit("s" + i, 25, 25, 3)), { sil: tone(i, -0.35), a: 0.8 }); g.globalAlpha = 1;
        g.strokeStyle = "#c8d0e0"; g.lineWidth = 1.6; g.beginPath(); g.arc(x + 65, y + 27, 3, 3.14, 6.29); g.stroke(); DK.rr(g, x + 60.5, y + 27, 9, 7, 1.4); g.fillStyle = "#c8d0e0"; g.fill();
      }
      if (own && k > 0 && play) { if (boss) { var by = y - 4 - p * 1.6; DK.rr(g, x + 27, by, 45, 12.6, 6); g.fillStyle = INK; g.fill(); DK.rr(g, x + 28, by + 1, 43, 10.6, 5); g.fillStyle = k === 2 ? "#ff2c18" : "#ff9018"; g.fill(); DK.fitx(k === 2 ? "◎ 効く！" : "○ 効く", x + 49.5, by + 1.2, 9, "#fff", "center", 40, true); } else DK.star(x + 68, y + 7, 5.4, GOLD, Math.sin(DS.tick / 9) * 0.3); }
      g.restore(); DS.hit("w:" + i, x - 1.5, y - 1, 78, 42);
    }
    if (flash > 0) flash--;
    drawVs(V, play, boss, dm);
  }
  // 下の段：ロックマン 対 ボスの体力くらべと，効く武器の札
  function chip(V, w, k, x, y, wd) {
    var g = DS.g, own = owned(V, w), on = V.weapon === w, p = DK.pulse(10); DK.rr(g, x, y, wd, 17, 5); g.fillStyle = INK; g.fill(); DK.rr(g, x + 1, y + 1, wd - 2, 15, 4); g.fillStyle = own ? DK.grad(g, 0, y, 0, y + 17, [tone(w, 0.4), tone(w, -0.25)]) : "#2c3344"; g.fill();
    if (own && !on && bossOn(V)) { g.strokeStyle = "rgba(255,240,80," + (0.4 + 0.6 * p) + ")"; g.lineWidth = 1.8; DK.rr(g, x + 0.5, y + 0.5, wd - 1, 16, 5); g.stroke(); } else if (on) { g.strokeStyle = "#fff"; g.lineWidth = 1.6; DK.rr(g, x + 0.5, y + 0.5, wd - 1, 16, 5); g.stroke(); }
    DS.sys(k === 2 ? "◎" : "○", x + 4, y + 3.4, 9.5, own ? "#fff" : "#8c94a8"); DK.num(GAME.weapons[w].k, x + 16, y + 4.4, 1, own ? "w" : "#8c94a8", own ? { edge: INK } : {}); if (own) icon(w, x + wd - 12, y + 8.5, 14); DS.hit("v:" + w, x, y - 1, wd, 20);
  }
  function drawVs(V, play, boss, dm) {
    var g = DS.g, y = 160.6667, w = Math.min(11, V.weapon), id = foeId(V), b = GAME.bosses[id], hp = V.hp, bh = V.bosshp, low = hp <= 7, i, t; plate(3, y - 1, 314, 53, boss ? (DS.tick & 8 ? "#ff5030" : "#ffb040") : 0);
    if (!play) {
      DK.sticker("r" + w, 30, y + 26, 1.6667, { edge: 1.4 }); DK.fitx("さわった しゅんかんに 持ちかえ！", 60, y + 7, 15, GOLD, "left", 248, true); DK.fitx(msgT > 0 ? msg : "ステージが はじまると，ポーズせずに 武器をえらべます", 60, y + 30, 10, "#fff", "left", 248); return;
    }
    DS.rect(6, y + 2, 46, 46, INK); DS.rect(7, y + 3, 44, 44, "#fff"); g.fillStyle = DK.grad(g, 0, y, 0, y + 46, [tone(w, 0.35), tone(w, -0.45)]); g.fillRect(8, y + 4, 42, 42); DK.artc("r" + w, 29, y + 25, 1.6667);
    t = DK.t("tank", 16); if (t >= 0) { g.fillStyle = "rgba(160,255,255," + 0.8 * (1 - t) + ")"; g.fillRect(8, y + 4, 42, 42); }
    face(id, 269, y + 4, 42, false); if (boss && bh === 0) DK.stamp("撃破", 290, y + 25, 17, "#ff3020", -0.25);
    DK.fitx("ロックマン", 57, y + 1.6, 9, "#a8dcff", "left", 90, true); DK.num(hp, 262, y + 2.4, 1, low ? "#ff7050" : "w", { al: "right" }); bar(56, y + 11.4, 207, 8.6, hp, GAME.lifeMax, low && DS.tick & 4 ? "#ff4020" : "#ffd84c");
    var nm = b ? b.name : "ボス"; DK.fitx(boss ? nm : V.stage < 8 ? "この面のボス　" + nm : "ワイリーステージ", 57, y + 20.4, 9, "#ffb8a0", "left", 160, true); if (boss) { DK.num(bh, 262, y + 21.2, 1, "w", { al: "right" }); bar(56, y + 30.2 - 0.4, 207, 8.6 - 2, bh, GAME.lifeMax, "#ff4828"); }
    else bar(56, y + 29.8, 207, 6.6, 0, GAME.lifeMax, "#ff4828");
    status(V, y + 37, b, boss);
  }
  // 最下段：お知らせ・切り替え待ち・絵を送る進み・効く武器の札・ひとこと
  function status(V, y, b, boss) {
    var i, x = 56;
    if (pending) DK.fitx(GAME.weapons[pending.w].name + " に切り替え待ち（" + pending.why + "）", x, y + 1, 9.5, "#ffb060", "left", 206, true);
    else if (job && inPlay(V)) { var first = jobLeft(job, true); DK.fitx(first ? "弾の絵を送っています" : "残りの絵を送っています", x, y + 1, 9, first ? GOLD : "#a8b0c0", "left", 90); for (i = 0; i < NT; i++) DS.rect(152 + i * 7, y + 3, 5.4, 7, ppu[i] === job.set ? tone(job.w, 0.3) : "#404858"); }
    else if (msgT > 0 && (msg.length > 8 || !b || !b.weak.length)) DK.fitx(msg, x, y + 1, 11, GOLD, "left", 206, true);
    else if (b && (boss || V.stage < 8)) {
      DK.fitx(boss ? "効く！" : "効く", x, y + 0.6, 10.5, boss ? GOLD : "#fff", "left", 30, true); for (i = 0; i < b.weak.length; i++) chip(V, b.weak[i][0], b.weak[i][1], 88 + i * 47, y - 2.4, 45);
      var note = b.bad && b.bad.length ? "× " + b.bad.map(function (w) { return GAME.weapons[w].k; }).join("・") : "", nx = 90 + b.weak.length * 47; if (note && nx < 230) DK.fitx(note + " は回復", nx, y + 1.4, 8.5, "#ff9c88", "left", 264 - nx);
      else if (b.note && nx < 200) DK.fitx(b.note, nx, y + 1.6, 8.5, "#d8e0f0", "left", 264 - nx);
    } else if (b) DK.fitx(b.note || "", x, y + 1, 9.5, "#fff", "left", 206);
  }

  // ---- ボスの一覧（ステージ選択と同じ並び） ----
  var POS = [3, 1, 4, 0, -1, 2, 6, 5, 7];
  function drawStage(V) {
    var g = DS.g, play = inPlay(V), left = 8 - count(V.got), i, w = Math.min(11, V.weapon); g.fillStyle = "rgba(4,8,24,.45)"; g.fillRect(0, 0, 320, 214);
    if (sel < 0) { sel = play && V.stage < 8 ? V.stage : 0; for (i = 0; !play && i < 8; i++) if (!(V.got >> i & 1)) { sel = i; break; } }
    POS.forEach(function (id, n) {
      var x = 5 + (n % 3) * 69, y = 4 + ((n / 3) | 0) * 69.6667, z = 48;
      if (id < 0) { DK.sticker("r" + w, x + 33, y + 27, 2, { edge: 1.6 }); DK.fitx(left ? "のこり " + left + " 体" : "全部 撃破！", x + 33, y + 53, 11, left ? "#fff" : GOLD, "center", 64, true); return; }
      var done = (V.got >> id & 1) === 1, here = play && V.stage === id, on = sel === id, fx = x + 9, fy = y + 4;
      DK.rr(g, x, y, 66, 67, 5); g.fillStyle = INK; g.fill(); DK.rr(g, x + 1.2, y + 1.2, 63.6, 64.6, 4); g.fillStyle = on ? DK.grad(g, 0, y, 0, y + 66, ["#ffe860", "#f09018"]) : done ? "#343c4c" : DK.grad(g, 0, y, 0, y + 66, [tone(id + 1, 0.25), tone(id + 1, -0.5)]); g.fill();
      face(id, fx, fy, z, done); if (done) DK.stamp("撃破", fx + 24, fy + 24, 20, "#ff4030", -0.25, 14); if (here && DS.tick & 4) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(fx - 1, fy - 1, z + 2, z + 2); }
      DK.fitx(GAME.bosses[id].name, x + 33, y + 55, 9.5, on ? "#401800" : done ? "#98a0b0" : "#fff", "center", 61, true); DS.hit("b:" + id, x, y, 68, 69);
    });
    var b = GAME.bosses[sel], X = 213, W1 = 103, done2 = V.got >> sel & 1; plate(X, 4, W1, 206, tone(sel + 1, 0.4)); DK.fitx(b.name, X + W1 / 2, 8, 14, GOLD, "center", 96, true);
    DK.fitx("効く武器", X + 7, 28, 10, "#a8dcff", "left", 60, true);
    b.weak.forEach(function (q, i) { var y = 41 + i * 24, own = owned(V, q[0]); DK.rr(g, X + 5, y, 93, 22, 5); g.fillStyle = own ? DK.grad(g, 0, y, 0, y + 22, [tone(q[0], 0.3), tone(q[0], -0.4)]) : "#2c3344"; g.fill(); DS.sys(q[1] === 2 ? "◎" : "○", X + 8, y + 5.6, 10.5, own ? "#fff" : "#98a0b0"); DK.num(GAME.weapons[q[0]].k, X + 22, y + 5, 1.3333, own ? "w" : "#98a0b0"); icon(q[0], X + 48, y + 11, 18); DK.fitx(own ? "持ってる" : "まだ", X + 95, y + 6, 8.5, own ? "#fff" : "#98a0b0", "right", 34); });
    DK.fitx("たおすと もらえる", X + 7, 116, 9.5, "#a8dcff", "left", 90, true); var it = { 0: 9, 1: 10, 5: 11 }[sel]; icon(sel + 1, X + (it ? 27 : 50), 142, 28); DK.num(GAME.weapons[sel + 1].k, X + (it ? 8 : 24), 130, 1.3333, "w", { edge: INK }); if (it) { icon(it, X + 76, 142, 26); DK.num(GAME.weapons[it].k, X + 88, 130, 1.3333, "w", { edge: INK }); }
    DS.rect(X + 6, 161, W1 - 12, 0.7, "#fff6"); DS.sys("ここでのミス", X + 7, 166, 9.5, "#fff"); DK.num(save.deaths[sel] || 0, X + W1 - 7, 166, 1.3333, "w", { al: "right" });
    DK.fitx("ミスの合計", X + 7, 181, 9.5, "#c0c8d8", "left", 66); DK.num(save.total, X + W1 - 7, 182, 1, "#c0c8d8", { al: "right" }); DK.fitx("持ちかえた回数", X + 7, 195, 9.5, "#c0c8d8", "left", 66); DK.num(save.switches, X + W1 - 7, 196, 1, "#c0c8d8", { al: "right" }); if (done2) DK.star(X + W1 - 8, 12, 5, GOLD);
  }

  // ---- パスワード ----
  function drawPass(V) {
    var c = pwCells(V), gx = 32, gy = 28, s = 34, g = DS.g, i; g.fillStyle = "rgba(4,8,24,.35)"; g.fillRect(0, 0, 320, 214);
    DK.card(4, 4, 204, 206, { kind: "steel", c: "#7c8a9c", c2: "#3c4858", line: INK, r: 5, rivet: "#c8d4e0", key: "pw" }); DS.rect(gx - 2, gy - 2, 5 * s + 4, 5 * s + 4, INK);
    for (i = 0; i < 5; i++) { DK.num(i + 1, gx + i * s + s / 2, gy - 15, 1.3333, "w", { edge: INK, al: "center" }); DK.num("ABCDE"[i], gx - 11, gy + i * s + 11, 1.3333, "w", { edge: INK, al: "center" }); }
    for (i = 0; i < 25; i++) {
      var x = gx + (i % 5) * s, y = gy + ((i / 5) | 0) * s; DS.rect(x + 1, y + 1, s - 2, s - 2, (i + ((i / 5) | 0)) & 1 ? "#1c4c90" : "#245ca8"); DS.rect(x + 1, y + 1, s - 2, 1, "#fff4");
      if (c && c[i]) { var cx = x + s / 2, cy = y + s / 2; g.fillStyle = INK; g.beginPath(); g.arc(cx + 0.8, cy + 1.6, 12.4, 0, 6.3); g.fill(); g.fillStyle = DK.rad(g, cx - 3, cy - 4, 1, 14, ["#ffc0a0", "#ff3c18", "#a01000"]); g.beginPath(); g.arc(cx, cy, 11.6, 0, 6.3); g.fill(); g.fillStyle = "#fffc"; g.beginPath(); g.ellipse(cx - 4, cy - 5, 3, 1.8, -0.6, 0, 6.3); g.fill(); }
    }
    plate(212, 4, 104, 206); DK.fitx("いまのパスワード", 264, 9, 11, GOLD, "center", 98, true);
    if (c) pwText(c).split(" ").forEach(function (t, j) { DK.num(t, 220 + (j % 3) * 32, 28 + ((j / 3) | 0) * 17, 1.3333, "w"); });
    else DS.sysWrap("E缶が5個以上のときはパスワードになりません", 219, 28, 92, 10, "#ff9c88");
    for (i = 0; i < 8; i++) { var id = i, dn = V.got >> id & 1; DK.art("b" + id, 220 + (i % 4) * 23, 84 + (i >> 2) * 23, 0.6667, { a: dn ? 1 : 0.25 }); } DK.fitx("倒したボス " + count(V.got) + " 体", 264, 131, 10, "#fff", "center", 96, true); DK.fitx("E缶 " + V.etank + " 個", 264, 145, 10, "#fff", "center", 96, true);
    if (save.pwPrev) { var p = save.pwPrev.split(" "); DS.sys("ひとつ前の控え", 218, 166, 9.5, "#a8dcff"); DS.text(p.slice(0, 4).join(" "), 218, 180, "#c0c8d8"); DS.text(p.slice(4, 8).join(" "), 218, 190, "#c0c8d8"); DS.text(p.slice(8).join(" "), 218, 200, "#c0c8d8"); }
    else DS.sysWrap("ボスを倒すか E缶を取ると 自動で変わります", 218, 166, 94, 9, "#c0c8d8", 12);
  }

  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" },
    font: GAME.font,
    init: function (V) {
      var d = { bank: 0, stage: 0, trans: 0, xfer: 0, got: 0, items: 0, etank: 0, lives: 3, weapon: 0, tstop: 0, bstate: 0, bossid: 0,
                pal1: 0x2C, pal2: 0x11, pflag: 0, hp: 0, bosshp: 0 }, i;
      for (i = 0; i < 11; i++) d["en" + i] = GAME.lifeMax;
      for (i = 0; i < GAME.slots.length; i++) d[GAME.slots[i]] = 0;
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) save = { deaths: {}, total: 0, pw: "", pwPrev: "", switches: 0 };
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--; if (armE > 0) armE--;
      ground(V);
      [drawWeapon, drawStage, drawPass][tab](V);
      if (tab === 0) { header(V); wipeRing(); }
      var w = Math.min(11, V.weapon); DK.tabs(TABS, tab, { bg: INK, on: "#fff", on2: tone(w, 0.6), off: tone(w, -0.35), off2: tone(w, -0.65), inkOn: "#101830", inkOff: "#fff", line: INK, icons: ["r" + w, "b1"], z: 13 });
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); sel = -1; }
      else if (id.indexOf("w:") === 0 || id.indexOf("v:") === 0) request(DS.V, +id.slice(2));
      else if (id.indexOf("b:") === 0) sel = +id.slice(2);
      else if (id === "etank") useTank(DS.V);
    }
  });
})();
