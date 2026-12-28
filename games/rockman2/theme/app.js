/* ロックマン2 Dr.ワイリーの謎 2画面目
 *  WEAPON … 武器をタッチで切り替え（ポーズ画面を開かない），全武器のエネルギー，ライフ・E缶・残機，ボスの体力と効く武器
 *  STAGE  … 倒したボスの一覧，ステージごとのやられた回数，効く武器の早見
 *  PASS   … いまの状態のパスワード（ゲームと同じ決まりで計算）と，ひとつ前の控え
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
    stages: ["HEAT MAN", "AIR MAN", "WOOD MAN", "BUBBLE MAN", "QUICK MAN", "FLASH MAN", "METAL MAN", "CLASH MAN",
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
  var TABS = ["WEAPON", "STAGE", "PASS"], tab = +(DS.q.get("tab") || 0);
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
      extSwitch(V, w); check = { w: w, from: V.weapon, n: 0, tries: 0 }; cur = w; V.weapon = w; pending = null; job = null; expect = null; flash = 8;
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

  // ---- 描画 ----
  function big(str, x, y, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(2, 2); DS.text(str, 0, 0, c); g.restore(); }
  function rock(w, x, y, alpha) { var g = DS.g; if (!DS.img.rock || !DS.img.rock.naturalWidth) return; g.globalAlpha = alpha || 1; g.drawImage(DS.img.rock, w * 24, 0, 24, 24, x, y, 24, 24); g.globalAlpha = 1; }
  function face(id, x, y, dim) {
    var g = DS.g;
    if (id < 8 && DS.img.faces && DS.img.faces.naturalWidth) g.drawImage(DS.img.faces, id * 32, 0, 32, 32, x, y, 32, 32);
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

  function header(V) {
    var w = Math.min(11, V.weapon);
    DS.rect(0, 0, W, 30, "#000");
    rock(w, 3, 3);
    DS.text("LIFE", 32, 4, "y"); gauge(32, 15, V.hp, GAME.lifeMax, V.hp <= 7 && (DS.tick >> 2) & 1 ? "r" : "y", 4);
    DS.text(DS.pad(V.hp, 2), 70, 4, "w");
    DS.sys("E缶", 156, 3, 10, "c"); DS.text(String(V.etank), 180, 5, "w");
    DS.sys("残機", 200, 3, 10, "c"); DS.text(DS.pad(Math.max(0, V.lives + GAME.livesOffset), 2), 224, 5, "w");
    DS.sys("ミス", 256, 3, 10, "c"); DS.text(DS.pad(save.total, 3), 288, 5, "w");
    DS.text(inPlay(V) ? (GAME.stages[V.stage] || "") : "", 156, 18, "g");
  }

  function drawWeapon(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = inPlay(V);
    for (var i = 0; i < 12; i++) {
      var x = 4 + (i % 4) * 78, y = 32 + ((i / 4) | 0) * 42, own = owned(V, i), on = V.weapon === i, wait = pending && pending.w === i;
      var blink = (DS.tick >> 1) & 1, e = energy(V, i);
      DS.frame(x, y, 78, 42, on ? (flash > 0 && blink ? "w" : "y") : wait && blink ? "o" : own ? "w" : "d", on ? "#182048" : "#000");
      big(GAME.weapons[i].k, x + 7, y + 6, own ? (on ? "y" : "w") : "d");
      if (own) {
        rock(i, x + 49, y + 3, play ? 1 : 0.45);
        if (GAME.weapons[i].en) { DS.text(DS.pad(e, 2), x + 27, y + 10, e === 0 ? "r" : "w"); gauge(x + 7, y + 29, e, GAME.lifeMax, wcol(i, 0)); }
        else DS.sys("∞", x + 28, y + 6, 12, "w");
        if (!GAME.weapons[i].en) gauge(x + 7, y + 29, GAME.lifeMax, GAME.lifeMax, wcol(i, 0));
      } else DS.text("--", x + 27, y + 10, "d");
      DS.hit("w:" + i, x, y, 78, 42);
    }
    if (flash > 0) flash--;
    var y0 = 160, hh = H - DS.TAB_H - y0;
    if (bossOn(V)) drawBoss(V, y0, hh);
    else {
      DS.frame(4, y0, 312, hh, "w");
      if (!play) { DS.sys("ステージで動けるあいだ，武器をタッチで切り替えられます", 12, y0 + 5, 11, "w"); DS.sys("パスワードは PASS，ボスの早見は STAGE のタブへ", 12, y0 + 21, 10, "g"); }
      else { DS.sys("武器をタッチ → ポーズせずにその場で切り替え", 12, y0 + 5, 11, "w"); DS.sys(DS.ext ? "弾の絵も色も同じ瞬間に替わります．残っている弾は消えます" : "弾が画面に残っているあいだは，消えるのを待って切り替えます", 12, y0 + 21, 10, "g"); }
    }
    status(V, y0, hh);
  }
  // 切り替えの進み具合・お知らせ（下の枠の最下段）
  function status(V, y0, hh) {
    var y = y0 + hh - 17;
    if (pending) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(GAME.weapons[pending.w].name + " に切り替え待ち（" + pending.why + "）", 12, y, 10, "o"); }
    else if (job && inPlay(V)) {
      var firstLeft = jobLeft(job, true);
      DS.rect(8, y - 1, 304, 13, "#000");
      DS.sys(firstLeft ? "弾の絵を送っています" : "残りの絵を送っています", 12, y, 10, firstLeft ? "y" : "g");
      for (var i = 0; i < NT; i++) DS.rect(150 + i * 10, y + 2, 8, 7, ppu[i] === job.set ? wcol(job.w, 0) : "#404040");
    } else if (msgT > 0) { DS.rect(8, y - 1, 304, 13, "#000"); DS.sys(msg, 12, y, 10, "y"); }
  }
  function chip(V, w, mark, x, y) {
    var own = owned(V, w), on = V.weapon === w;
    DS.frame(x, y, 34, 22, on ? "y" : own ? "w" : "d", on ? "#182048" : "#000");
    DS.sys(mark === 2 ? "◎" : "○", x + 5, y + 5, 11, own ? (mark === 2 ? "r" : "o") : "d");
    DS.text(GAME.weapons[w].k, x + 20, y + 7, own ? "w" : "d");
    DS.hit("w:" + w, x, y, 34, 22);
  }
  function drawBoss(V, y0, hh) {
    var id = V.bossid, b = GAME.bosses[id] || { name: "ボス", weak: [] }, hp = V.bosshp;
    DS.frame(4, y0, 312, hh, "r");
    face(id, 10, y0 + 5);
    DS.sys(b.name, 48, y0 + 4, 11, "w");
    gauge(48, y0 + 19, hp, GAME.lifeMax, "r", 4); DS.text(DS.pad(hp, 2), 164, y0 + 19, "w");
    var x = 316 - 6 - b.weak.length * 36;
    DS.sys("効く", x - 24, y0 + 9, 10, "c");
    for (var i = 0; i < b.weak.length; i++) chip(V, b.weak[i][0], b.weak[i][1], x + i * 36, y0 + 4);
    var note = (b.bad && b.bad.length ? "× " + b.bad.map(function (w) { return GAME.weapons[w].k; }).join("・") + " は回復させてしまう　" : "") + (b.note || "");
    if (note && !pending && !job && msgT <= 0) DS.sys(note, 12, y0 + hh - 17, 10, "g");
  }

  function drawStage(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var play = inPlay(V), left = 8 - count(V.got);
    for (var i = 0; i < 8; i++) {
      var x = 4 + (i % 4) * 78, y = 32 + ((i / 4) | 0) * 70, done = (V.got >> i & 1) === 1, here = play && V.stage === i, b = GAME.bosses[i];
      DS.frame(x, y, 78, 70, here ? "y" : done ? "g" : "w", here ? "#182048" : "#000");
      face(i, x + 6, y + 6, done);
      if (done) DS.sys("撃破", x + 22, y + 16, 12, "y", "center");
      DS.sys(b.name, x + 39, y + 41, 9, done ? "g" : "w", "center");
      DS.sys("効く", x + 42, y + 6, 9, "c"); DS.text(GAME.weapons[b.weak[0][0]].k, x + 64, y + 7, owned(V, b.weak[0][0]) ? "y" : "g");
      DS.sys("ミス", x + 42, y + 22, 9, "c"); DS.text(DS.pad(save.deaths[i] || 0, 2), x + 58, y + 23, "w");
      DS.sys(GAME.weapons[i + 1].k + (i === 0 ? "・1" : i === 1 ? "・2" : i === 5 ? "・3" : "") + " が手に入る", x + 39, y + 54, 9, done ? "d" : "g", "center");
    }
    var y0 = 174;
    DS.frame(4, y0, 312, H - DS.TAB_H - y0, "w");
    var wd = 0; for (var k = 8; k < 14; k++) wd += save.deaths[k] || 0;
    if (V.stage >= 8 && play) DS.sys("ワイリーステージ " + (V.stage - 7) + "　ここでのミス " + (save.deaths[V.stage] || 0), 12, y0 + 6, 10, "y");
    else DS.sys(left ? "ボスはあと " + left + " 体" : "8体すべて撃破！ ワイリーステージへ", 12, y0 + 6, 10, left ? "w" : "y");
    DS.sys("ミスの合計 " + save.total + "（うちワイリーステージ " + wd + "）　武器の切り替え " + save.switches + " 回", 12, y0 + 20, 9, "g");
  }

  function drawPass(V) {
    DS.rect(0, 30, W, H - 30 - DS.TAB_H, "#000");
    var c = pwCells(V), gx = 34, gy = 54, s = 26, g = DS.g, i;
    DS.frame(4, 32, 172, 180, "w");
    for (i = 0; i < 5; i++) { DS.text(String(i + 1), gx + i * s + 9, gy - 14, "w"); DS.text("ABCDE"[i], gx - 16, gy + i * s + 9, "w"); }
    for (i = 0; i <= 5; i++) { DS.rect(gx + i * s, gy, 1, 5 * s + 1, "c"); DS.rect(gx, gy + i * s, 5 * s + 1, 1, "c"); }
    if (c) for (i = 0; i < 25; i++) if (c[i]) {
      var x = gx + (i % 5) * s + 13, y = gy + ((i / 5) | 0) * s + 13;
      g.fillStyle = "#f83800"; g.beginPath(); g.arc(x + 0.5, y + 0.5, 8, 0, 6.3); g.fill();
      g.fillStyle = "#fca044"; g.fillRect(x - 4, y - 5, 3, 3);
    }
    DS.frame(180, 32, 136, 180, "w");
    DS.sys("いまのパスワード", 188, 38, 11, "y");
    if (c) {
      var t = pwText(c).split(" ");
      DS.text(t.slice(0, 5).join(" "), 188, 56, "w"); DS.text(t.slice(5).join(" "), 188, 68, "w");
    } else DS.sysWrap("E缶が5個以上のときはパスワードになりません", 188, 56, 122, 10, "r");
    DS.sys("倒したボス " + count(V.got) + " 体", 188, 86, 10, "w"); DS.sys("E缶 " + V.etank + " 個", 188, 100, 10, "w");
    DS.sysWrap("ボスを倒したり E缶を取ったりすると自動で変わります．ゲームの PASS WORD 画面と同じ並びです", 188, 118, 122, 9, "g", 12);
    if (save.pwPrev) { var p = save.pwPrev.split(" "); DS.sys("ひとつ前の控え", 188, 172, 10, "c"); DS.text(p.slice(0, 5).join(" "), 188, 186, "g"); DS.text(p.slice(5).join(" "), 188, 197, "g"); }
  }

  DS.start({
    assets: { font: "assets/font.png", rock: "assets/rock.png", faces: "assets/faces.png" },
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
