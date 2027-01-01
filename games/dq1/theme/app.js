/* ドラゴンクエスト 2画面目：冒険の書
 *  ちず     … 古地図のアレフガルドと現在地，町・城・洞窟の名前（タッチで本物の絵の拡大）．町や洞窟の中ではその場所の全体図
 *  つよさ   … レベル・HP・MP・ゴールド・経験値・次のレベルまで・能力・装備
 *  もちもの … 道具（やくそう・かぎの数も）と，覚えた呪文（消費 MP つき）
 *  ふっかつ … 王様が言った「ふっかつのじゅもん」を自動で控える（日時つきの履歴）．CONTINUE の画面では，控えを見せて書きまちがいを知らせ，DS.ext なら代わりに書きこむ
 *  ずかん   … 出会った敵・倒した数
 *  宴       … 配信むけ：冒険の日誌・きょうの冒険・冒険ビンゴ・お題ルーレット・ネタバレ防止と じゅもんを伏せる切り替え（utage.js，utage_data.js）
 *  戦闘中は自動で「たたかい」画面（敵の絵・HP・あと何回で倒せるか・ダメージのめやす）に切り替わる
 * 名前や数値の表（敵・道具・呪文・経験値・出入口）は build.py が ROM から作る assets/data.js（window.DQ1）を使う．
 * この中に書いてあるのは，場所の呼び名（マップ番号ごと）と画面の文だけ．
 */
(function () {
  "use strict";
  var W = 320, H = 240, HEAD = 18, K = window.DK, VIEW_Y = HEAD, VIEW_H = H - DS.TAB_H - HEAD;   // 表示域 y=20〜214（高さ 194）
  var D = window.DQ1 || { exp: [0], mons: [], spells: [], mp: [], weapons: [""], armors: [""], shields: [""], items: [""], herb: "やくそう", key: "かぎ", places: [], maps: {}, world: [120, 120] };
  var TABS = ["ちず", "つよさ", "もちもの", "ふっかつ", "ずかん", "宴"];
  var tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 2), page_ = +(DS.q.get("page") || 0), sel = +(DS.q.get("sel") || 0), pwSel = +(DS.q.get("pw") || 0);
  var showWorld = DS.q.get("world") === "1", peek = false;
  var WON = String.fromCharCode(0x19, 0x0E, 0x15, 0x19);      // 「たおした」（字の番号）
  var HOME = { x: 43, y: 43 };      // ラダトームの城（世界地図上．出入口の表で確認）

  // 場所の呼び名（マップ番号 → 名前）．地名は build.py が ROM の文から読む．番号と場所の対応は ROM の出入口の表で確かめた（NOTES.md）
  var MAPN = D.mapn || { 1: "せかいちず" };
  function placeName(m) { return String(MAPN[m] || "？").split(" ")[0]; }

  // ---- 保存するもの ----
  var save = DS.load("dq1_ds", { seen: {}, kills: {}, pw: [], lastWorld: { x: 43, y: 43 } });
  function persist() { DS.save("dq1_ds", save); }
  function mapSize(m) { return m === 1 ? D.world : D.maps[m]; }
  // 前の版が残した「歩いた所」の記録は消す
  delete save.visited; try { for (var old = localStorage.length - 1; old >= 0; old--) { var ok0 = localStorage.key(old); if (ok0 && ok0.indexOf("dq1_trail_") === 0) localStorage.removeItem(ok0); } } catch (e) {}

  // ---- 小物 ----
  var msg = "", msgT = 0;
  function say(s) { msg = s; msgT = 75; }
  function T(s, x, y, c) { return DS.text(s, x, y, c || "w"); }
  function R(s, rx, y, c) { return DS.rtext(String(s), rx, y, c || "w"); }
  function hpColor(v, m) { var r = m > 0 ? v / m : 0; return r > 0.5 ? "n" : r > 0.25 ? "y" : "r"; }
  function bits(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
  function nameGlyphs(V, x, y, c) { [V.n0, V.n1, V.n2, V.n3].forEach(function (b, i) { if (b < 0x70) DS.glyph(b, x + i * 8, y, c || "w"); }); }
  // じゅもんを入れる画面（CONTINUE）では，窓の文字の控えの場所（$0400〜）にゲームの手順が置かれる．その決まった並びで見分ける
  function atInput(V) { return V.w0_0 === 0x04C9 && V.w0_1 === 0x05D0 && V.w0_2 === 0x90C6; }
  // りゅうおうの正体（39 番）だけは，敵の絵が背景で描かれて窓が無い（$060A は $FF のまま）．最下層で，敵の番号と HP がそろい，下の文の枠（$0646＝$59）が出ていれば戦い．倒した文が出ている間もつづける
  var last39 = false;
  function boss39(V) { return (last39 = V.map === 6 && V.foe === 39 && V.mwin === 0x59 && (last39 || V.foe_hp > 0 && V.foe_hp <= 130)); }
  function inBattle(V) { return (boss39(V) || V.bwin !== 0xFF) && V.bwin !== undefined && !atInput(V) && V.lv >= 1 && V.lv <= 30 && V.mhp > 0; }      // 題名の画面では，強さがまだ入っていない
  // 敵の HP．残りより大きなダメージで倒すと，0 で止まらず 255 の側へ回りこむので，表の最大より大きいとき・「たおした」と出たときは 0 とみなす
  function foeHp(V) { var m = D.mons[V.foe], i, s = ""; for (i = 0; i < 56; i++) { var v = V["w" + (i / 7 | 0) + "_" + i % 7]; s += (i % 7 ? "" : "\uffff") + String.fromCharCode(v & 255, v >> 8); } return m && V.foe_hp > m.hp || s.indexOf(WON) >= 0 ? 0 : V.foe_hp; }
  function level(V) { return Math.max(1, Math.min(30, V.lv || 1)); }
  function nextExp(V) { var l = level(V); return l >= 30 ? 0 : Math.max(0, D.exp[l] - V.exp); }
  function spellBits(V) { return (V.spells | ((V.flags & 3) << 8)); }
  function inventory(V) {
    var out = [];
    [V.inv0, V.inv1, V.inv2, V.inv3].forEach(function (b) { [b & 15, b >> 4].forEach(function (n) { if (n) out.push(n); }); });
    return out;
  }

  // ---- ふっかつのじゅもん：会話の枠の中身（ゲームが RAM に持っている，画面の文字の控え）から読む ----
  // w<行>_<k> は枠の中の 8 行×14 列（$0669 から．2 バイトずつ）．文字の行と，その上の濁点の行が交互に並ぶ
  var KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ";   // タイル $0A〜$35
  var DAKU_OK = "かきくけこさしすせそたちつてとはひふへほ", DAKU_TO = "がぎぐげござじずぜぞだぢづでどばびぶべぼ";
  var BLANK = 0x5F, MARK = 0x51;
  function winRows(V) {
    var rows = [];
    for (var r = 0; r < 8; r++) {
      var row = [];
      for (var k = 0; k < 7; k++) { var v = V["w" + r + "_" + k]; if (v === undefined) return null; row.push(v & 255, v >> 8); }
      rows.push(row);
    }
    return rows;
  }
  function kanaAt(rows, r, c) {
    var b = rows[r][c]; if (b < 0x0A || b > 0x35) return null;
    var ch = KANA[b - 0x0A], d = rows[r - 1][c];
    if (d === MARK) { var i = DAKU_OK.indexOf(ch); if (i < 0) return null; return DAKU_TO[i]; }
    return d === BLANK ? ch : null;
  }
  function group(rows, r, c0, n) {
    var s = "";
    for (var i = 0; i < n; i++) { var ch = kanaAt(rows, r, c0 + i); if (!ch) return null; s += ch; }
    return s;
  }
  function blank(rows, r, c0, c1) { for (var c = c0; c <= c1; c++) if (rows[r][c] !== BLANK || rows[r - 1][c] !== BLANK) return false; return true; }
  // 5 文字・7 文字／5 文字・3 文字 の形で並んでいる所を探す
  function readPassword(V) {
    var rows = winRows(V); if (!rows) return null;
    for (var r = 1; r <= 5; r++) {
      var a = group(rows, r, 0, 5), b = group(rows, r, 6, 7), c = group(rows, r + 2, 0, 5), d = group(rows, r + 2, 6, 3);
      if (a && b && c && d && blank(rows, r, 5, 5) && blank(rows, r, 13, 13) && blank(rows, r + 2, 5, 5) && blank(rows, r + 2, 9, 13)) return a + b + c + d;
    }
    return null;
  }
  // 王様が「おしえよう！」と言ったあと，出てきた字から順に読む（書きとめている間の表示だけに使う．控えるのは readPassword で全部読めてから）
  var TELL = [0x0E, 0x15, 0x0D, 0x2F, 0x0C];
  function readTelling(V) {
    var rows = winRows(V); if (!rows) return null;
    for (var r = 1; r < 8; r++) for (var c = 0; c < 10; c++) {
      var ok = true; for (var i = 0; i < 5; i++) if (rows[r][c + i] !== TELL[i]) { ok = false; break; } if (!ok) continue;
      var s = "", part = [[r + 2, 0, 5], [r + 2, 6, 7], [r + 4, 0, 5], [r + 4, 6, 3]];
      for (var p = 0; p < 4; p++) for (i = 0; i < part[p][2]; i++) { var ch = part[p][0] < 8 ? kanaAt(rows, part[p][0], part[p][1] + i) : null; if (!ch) return s; s += ch; }
      return s;
    }
    return null;
  }
  // 入れる画面の中での，字の番号（0〜63）と，カーソルの位置（横 7+2×列，縦 13+2×行）
  function code(ch) { var i = KANA.indexOf(ch); return i >= 0 ? i : 44 + DAKU_TO.indexOf(ch); }
  function keyPos(n) { return n >= 59 ? [5 + n - 59, 5] : n >= 44 ? [5 + (n - 44) % 5, 1 + ((n - 44) / 5 | 0)] : n < 20 ? [n % 5, n / 5 | 0] : n < 25 ? [n - 20, 4] : n < 30 ? [n - 25, 5] : n < 35 ? [5 + n - 30, 0] : n < 38 ? [n - 35, 6] : n < 43 ? [5 + n - 38, 4] : [3, 6]; }
  function wrongAt(V, s) { var n = Math.min(20, V.lv), t = V.pin; if (!t || t.length < 20) return -1; for (var i = 0; i < n; i++) if (t[i] !== code(s[i])) return i; return -1; }
  // 代わりに書きこむ：1字ごとに，カーソルを消える番にして（$4F），位置を書き（$8E・$8F），A を1回押す．ゲームが字を受け取った（$C7 が進んだ）のを見てから次へ
  var typer = null;
  function typeStep(V) {
    if (!typer) return;
    if (!atInput(V)) { if (typer.last) say("書きこみました"); typer = null; return; }
    if (V.lv !== typer.at) { typer.at = V.lv; typer.ph = 0; typer.miss = 0; }
    if (typer.ph === 0) { DS.write(0x4F, 0x10); typer.ph = 1; }
    else if (typer.ph === 1) { var bad = wrongAt(V, typer.s), q = bad >= 0 ? [4, 6] : keyPos(code(typer.s[V.lv])); typer.last = bad < 0 && V.lv === 19; DS.writes([[0x8E, 7 + 2 * q[0]], [0x8F, 13 + 2 * q[1]]]); DS.press("a", 3); typer.ph = 2; typer.t = 0; DS.buzz(8); }
    else if (++typer.t > (typer.last ? 40 : 5)) { if (++typer.miss > 3) { typer = null; say("書きこめませんでした"); } else typer.ph = 0; }
  }
  function pwLines(s) { return [s.slice(0, 5) + " " + s.slice(5, 12), s.slice(12, 17) + " " + s.slice(17, 20)]; }
  function stamp(t) {
    var d = new Date(t), p = function (n) { return DS.pad(n, 2, "0"); };
    return d.getFullYear() + "." + p(d.getMonth() + 1) + "." + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  // ---- 宴（utage.js）に渡す，いまの様子 ----
  var ROWS = ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ", "らりるれろわをんっゃゅょ\u0000\u0000\u0000メ", "ラロドルレコンタシホイマカムー。", "、\u0000\u0000゛゜＊▶▼：\u0000\u0000\u0000\u0000\u0000\u0000 ", "？！「HMPGEミスキト‥"];
  function letter(b) { var c = (ROWS[b >> 4] || "").charAt(b & 15); return c === "\u0000" ? "" : c; }
  function heroName(V) { return [V.n0, V.n1, V.n2, V.n3].map(letter).join("").replace(/゛/g, "\u3099").replace(/゜/g, "\u309a").normalize("NFC").trim(); }
  // 戦いの文（窓の文字の控え $0640〜 の 9 行．濁点は別の行なので落とす）．自前アプリだけで読める
  function message(V) { if (!V.bm) return undefined; var o = [], r, i, s; for (r = 0; r < 9; r++) { for (s = "", i = 0; i < 32; i++) s += letter(V.bm[r * 32 + i]); s = s.replace(/[゛゜ ]/g, ""); if (s) o.push(s); } return o.join("\n"); }
  function itemsNow(V) { var o = {}, q = V.equip; if (V.herbs) o[90] = V.herbs; if (V.keys) o[91] = V.keys; inventory(V).forEach(function (n) { o[n] = (o[n] || 0) + 1; }); if (q >> 5) o[100 + (q >> 5)] = 1; if ((q >> 2) & 7) o[110 + ((q >> 2) & 7)] = 1; if (q & 3) o[120 + (q & 3)] = 1; return o; }
  function itemName(n) { return kn(n === 90 ? D.herb : n === 91 ? D.key : n > 120 ? D.shields[n - 120] : n > 110 ? D.armors[n - 110] : n > 100 ? D.weapons[n - 100] : D.items[n]) || "？"; }
  function scan(V) {
    var m = V.map, bt = inBattle(V), nm = placeName(m); if (atInput(V) || !(V.lv >= 1 && V.lv <= 30) || !V.mhp || !mapSize(m)) return { ok: false };
    var sb = spellBits(V), sp = D.spells.filter(function (_, i) { return sb >> i & 1; });
    return { ok: true, gold: V.gold, g: [{ id: 0, nm: heroName(V), lv: V.lv, ex: V.exp, hp: V.hp, mhp: V.mhp, mp: V.mp, mmp: V.mmp, on: V.hp > 0, ps: false, cls: 0, sp: sp }], x: V.px, y: V.py, items: itemsNow(V), eq: String(V.equip), msg: message(V),
      pl: { key: m, name: nm, v: nm, kind: m === 1 ? "world" : m === 13 || m === 14 ? "hokora" : m === 5 || m === 6 || m === 12 ? "castle" : kindOf(m) }, bt: !bt ? null : V.foe < D.mons.length ? [{ k: 0, id: V.foe, hp: foeHp(V) }] : [] };
  }
  var BOSS = { 24: 1, 30: 1, 35: 1, 36: 1, 37: 1, 38: 1, 39: 1 }, SLIME = { 0: 1, 1: 1, 16: 1 };
  function short(l) { return l.map(function (q) { return [q[0], kn((D.mons[q[0]] || { n: "？" }).n), q[1]]; }); }

  // ---- 値が届くたび ----
  var telling = null, wasInput = false, savedT = 0, lastMap = 0, pwCand = null, pwCount = 0, battle = null, wasBattle = false;
  function update(V, first) {
    var m = V.map, sz = mapSize(m), bt = inBattle(V);
    // いまの場所（町や洞窟に入っている間は，地上の最後の場所を使う）
    if (sz && !bt && V.px < sz[0] && V.py < sz[1]) {
      if (m === 1 && (save.lastWorld.x !== V.px || save.lastWorld.y !== V.py)) save.lastWorld = { x: V.px, y: V.py };
      else if (m !== 1 && lastMap === 1) persist();
      lastMap = m;
    }
    // 戦闘：敵の窓が出ている間．HP が入ったら「出会った」，窓が消えたとき HP が 0 なら「倒した」
    if (bt) {
      if (!battle) battle = { id: -1, max: 0, hp: 0 };
      if (battle.id < 0 && foeHp(V) > 0 && V.foe < D.mons.length) {
        battle.id = V.foe; battle.max = V.foe_hp;
        save.seen[V.foe] = (save.seen[V.foe] || 0) + 1; persist();
      }
      if (battle.id >= 0) battle.hp = foeHp(V);
    } else if (battle) {
      if (battle.id >= 0 && battle.hp === 0) { save.kills[battle.id] = (save.kills[battle.id] || 0) + 1; persist(); }
      battle = null; peek = false;
    }
    wasBattle = bt;
    // 王様が教えはじめた → 書きとめる紙を出す．CONTINUE の画面 → 控えを出す
    var tl = readTelling(V), at = atInput(V);
    if (tl !== null) { if (telling === null) { if (save.pw.length && save.pw[0].s === tl) tl = null; else { tab = 3; pwSel = 0; } } } telling = tl;
    if (at && !wasInput) { tab = 3; pwSel = 0; } wasInput = at; typeStep(V); UT.update(V, first);
    // ふっかつのじゅもん：同じ読みが 3 回つづいたら控える（表示の途中を拾わないため）
    var pw = readPassword(V);
    if (pw && pw === pwCand) pwCount++; else { pwCand = pw; pwCount = pw ? 1 : 0; }
    if (pw && pwCount === 3 && !(save.pw.length && save.pw[0].s === pw)) {
      save.pw.unshift({ s: pw, t: Date.now(), lv: V.lv, g: V.gold, e: V.exp });
      if (save.pw.length > 50) save.pw.length = 50;
      persist(); pwSel = 0; tab = 3; savedT = 90; DS.buzz(60);
    }
  }

  // ---- 見た目の部品：革の表紙と羊皮紙 ----
  var C = { ink: "#3a2210", sub: "#86602f", red: "#b02a14", blue: "#1c5c9c", green: "#2f7a22", gold: "#ffd860", line: "rgba(110,70,30,.38)" };
  // ゲームの字は「り・へ」がひらがなとカタカナで同じ形なので，本体フォントで書くときは，カタカナの名前なら直す
  function kn(s) { s = String(s || ""); return DS.lang === "ja" && /[ァ-ヶ]/.test(s) ? s.replace(/り/g, "リ").replace(/へ/g, "ヘ").replace(/べ/g, "ベ").replace(/ぺ/g, "ペ") : s; }
  function hpInk(v, m) { var r = m > 0 ? v / m : 0; return r > 0.5 ? C.green : r > 0.25 ? "#c07800" : C.red; }
  function serif(s, x, y, z, c, al, mx, edge, ew) {
    var g = DS.g, t = DS.tr(s); g.font = "900 " + z + "px 'Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP','Hiragino Kaku Gothic ProN','Noto Sans CJK JP',serif"; g.textBaseline = "top"; g.textAlign = al || "left"; mx = mx || 300;
    if (edge) { g.lineJoin = "round"; g.lineWidth = ew || z / 4; g.strokeStyle = edge; g.strokeText(t, x, y, mx); } g.fillStyle = c; g.fillText(t, x, y, mx); g.textAlign = "left";
  }
  function cover() { K.bg("wood", { n: 1, c: ["#5c1c14"], line: "#3c0e0a", more: function (g, w, h) { g.fillStyle = K.rad(g, 160, 100, 40, 240, ["rgba(150,50,30,.5)", "rgba(20,2,0,.75)"]); g.fillRect(0, 0, w, h); g.strokeStyle = "#d8a048"; g.lineWidth = 1; K.rr(g, 2, 2, w - 4, 209, 5); g.stroke(); } }); }
  function page(x, y, w, h, key, seed) { K.card(x, y, w, h, { kind: "paper", key: key, seed: seed || 7, r: 3 }); }
  function rule(x, y, w) { DS.g.fillStyle = C.line; DS.g.fillRect(x, y, w, 0.7); }
  function gauge(x, y, w, h, v, m, c, c2) {
    var g = DS.g, r = m > 0 ? Math.max(0, Math.min(1, v / m)) : 0; K.rr(g, x, y, w, h, h / 2); g.fillStyle = "#2a160a"; g.fill(); K.rr(g, x + 1.3, y + 1.3, w - 2.6, h - 2.6, h / 2); g.fillStyle = "#6a4a2c"; g.fill();
    if (r > 0) { K.rr(g, x + 1.3, y + 1.3, Math.max(h - 2.6, (w - 2.6) * r), h - 2.6, h / 2); g.fillStyle = K.grad(g, 0, y, 0, y + h, [c2, c]); g.fill(); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x + h / 2, y + 2.3, Math.max(0, (w - 2.6) * r - h), h * 0.16); }
  }
  function hpGauge(x, y, w, h, v, m) { var r = m > 0 ? v / m : 0; gauge(x, y, w, h, v, m, r > 0.5 ? "#2f8f1c" : r > 0.25 ? "#c88400" : "#b01c0c", r > 0.5 ? "#90e050" : r > 0.25 ? "#ffd84a" : "#ff6a4a"); }
  function name2(V, x, y, k, c, edge) { var g = DS.g; function one(dx, dy, q) { g.save(); g.translate(x + dx, y + dy); g.scale(k, k); nameGlyphs(V, 0, 0, q); g.restore(); } if (edge) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { one(d[0], d[1], edge); }); one(0, 0, c); }
  function plate(id, x, y, w, h, s, on) { K.btn(id, x, y, w, h, s, on, { c: "#a03820", c2: "#6c1c10", on: "#ffe08a", on2: "#d89a28", line: "#3c0c06", ink: "#fff0c8", z: 11 }); }

  // ---- 上の帯：地図の拡大・つよさ などで，いつでも見える ----
  function header(V) {
    var g = DS.g; g.fillStyle = K.grad(g, 0, 0, 0, HEAD, ["#4a140c", "#2c0a06"]); g.fillRect(0, 0, W, HEAD); g.fillStyle = "#d8a048"; g.fillRect(0, HEAD - 1, W, 0.8);
    name2(V, 6, 5.6, 1, "#ffe8b0"); function one(l, x, v, rx, c) { K.fitx(l, x, 4.6, 9, "#e8b468", "left", 20, true); var k = Math.min(1, (rx - x - 14) / DS.textW(String(v))); K.num(v, rx, 5.6 + (1 - k) * 4, k, c || "#fff4d8", { al: "right" }); }      // 3 けたの HP・MP は，名札に重ならないように縮める
    one("Lv", 46, level(V), 74); one("HP", 84, V.hp + "/" + V.mhp, 148, V.hp <= V.mhp / 4 ? "#ff8068" : "#c8f0a0"); one("MP", 156, V.mp, 190); one("G", 200, V.gold, 252); one("E", 262, V.exp, 314);
  }

  // ---- ちず ----
  function compass(px, py) {
    var dx = px - HOME.x, dy = py - HOME.y, s = "ラダトームから";
    if (!dx && !dy) return "ラダトームのしろ";
    if (dy) s += (dy < 0 ? " きた" : " みなみ") + Math.abs(dy);
    if (dx) s += (dx < 0 ? " にし" : " ひがし") + Math.abs(dx);
    return s;
  }
  // 立っている主人公と光の輪
  function hero(x, y, s) {
    var g = DS.g, t = (DS.tick % 24) / 24; g.strokeStyle = "rgba(255,255,255," + (1 - t) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5 + t * 16, 0, 7); g.stroke();
    g.fillStyle = K.rad(g, x, y, 1, 16, ["rgba(255,250,180,.95)", "rgba(255,225,90,0)"]); g.fillRect(x - 16, y - 16, 32, 32); g.fillStyle = "rgba(40,16,0,.5)"; g.beginPath(); g.ellipse(x, y + 1.2, 5 * s, 1.8 * s, 0, 0, 7); g.fill();
    K.sticker("hero", x, y - 7 * s - Math.abs(Math.sin(DS.tick * 0.28)) * 1.8, s, { edge: 1.4, color: "#fffbe0", flat: true });
  }
  function kindOf(m) { return m === 2 || m === 4 ? "castle" : m === 3 || m >= 7 && m <= 11 ? "town" : "cave"; }
  function overlap(a, b) { return a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]; }
  // 古地図：1 マス 5 画素（論理 1.667）
  var BX = 6, BY = 6, BU = 200 / 120;
  function drawBook(V, px, py) {
    var g = DS.g, im = DS.img.book, used = [], hx = BX + (px + 0.5) * BU, hy = BY + (py + 0.5) * BU, labels = [];
    g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 8; g.shadowOffsetY = 3; g.fillStyle = "#f0dca8"; g.fillRect(3, 3, 206, 206); g.restore(); if (im && im.width) g.drawImage(im, BX, BY, 200, 200);
    g.strokeStyle = "#7a4a1c"; g.lineWidth = 1; g.strokeRect(BX - 0.5, BY - 0.5, 201, 201);
    used.push([hx - 8, hy - 17, 16, 20]); var pts = [];
    D.places.forEach(function (p) { var x = BX + (p.x + 0.5) * BU, y = BY + (p.y + 0.5) * BU, n = kindOf(p.m); pts.push([p, x, y]); K.sticker(n, x, y, 0.667, { edge: 1.2, color: "#4a1c08", flat: true }); used.push([x - 5, y - 5, 10, 10]); });
    pts.forEach(function (q) {                          // 名前を書く．ほかの名前と重ならない所を選ぶ
      var s = placeName(q[0].m); if (labels.indexOf(s) >= 0 || UT.hides(s)) return; labels.push(s); var z = 9, w = Math.min(84, DS.lang === "ja" ? DS.sysW(s, z) : K.fitw(s, z)) + 3, best = null;
      var pr = { 4: [-w * 0.62, -28], 8: [7, -5.5], 2: [7, -5.5], 21: [-w / 2, 15] }[q[0].m];      // 込み合う所は先に決めておく
      if (pr) best = [Math.max(BX + 1, Math.min(BX + 199 - w, q[1] + pr[0])), q[2] + pr[1], w, 11, 0]; else [[-w / 2, 6], [-w / 2, -17], [7, -5.5], [-w - 7, -5.5], [-w * 0.2, 6], [-w * 0.8, 6], [-w * 0.2, -17], [-w * 0.8, -17], [7, 4], [-w - 7, 4]].forEach(function (d) { var r = [Math.max(BX + 1, Math.min(BX + 199 - w, q[1] + d[0])), q[2] + d[1], w, 11], n = 0; if (r[1] < BY || r[1] + 11 > BY + 200) return; used.forEach(function (u) { if (overlap(r, u)) n++; }); if (!best || n < best[4]) best = [r[0], r[1], w, 11, n]; });
      if (best) { used.push(best.slice(0, 4)); serif(s, best[0] + w / 2, best[1], z, "#4a1408", "center", w - 2, "rgba(255,244,206,.95)", 2.6); }
    });
    hero(hx, hy, 1); DS.hit("zoom", BX, BY, 200, 200);
  }
  function side(V, title) {      // 右のページ
    var g = DS.g, x = 214, w = 102, l = level(V), nx = nextExp(V);
    page(x, 3, w, 206, "side", 11); K.artc("hero", x + 17, 19, 1.333); name2(V, x + 33, 11, 1.333, C.ink); K.fitx("レベル", x + 33, 24, 9, C.sub, "left", 32); K.num(l, x + 95, 22, 1.667, C.red, { al: "right" });
    [["HP", V.hp, V.mhp, 0], ["MP", V.mp, V.mmp, 1]].forEach(function (r) { var y = 41 + r[3] * 19; K.fitx(r[0], x + 7, y, 9, C.ink, "left", 16, true); K.num(r[1] + "/" + r[2], x + 96, y, 1, r[3] ? C.blue : hpInk(r[1], r[2]), { al: "right" }); if (r[3]) gauge(x + 7, y + 10, 89, 6, r[1], r[2], "#1c5cb0", "#70c0ff"); else hpGauge(x + 7, y + 10, 89, 6, r[1], r[2]); });
    rule(x + 7, 80, 89); K.fitx("つぎのレベルまで", x + 7, 83, 9, C.sub, "left", 88); K.num(l >= 30 ? "‥" : nx, x + 95, 94, 1.667, C.red, { al: "right" }); K.fitx("けいけん", x + 7, 97, 9, C.sub, "left", 34);
    rule(x + 7, 111, 89); K.fitx("ゴールド", x + 7, 114.5, 9, C.sub, "left", 34); K.num(V.gold, x + 95, 114.6, 1.333, "#9a6a00", { al: "right" }); K.fitx(D.key, x + 7, 127, 9, C.sub, "left", 34); K.num(V.keys, x + 95, 127, 1.333, C.ink, { al: "right" });
    rule(x + 7, 140, 89); title(x, w);
  }
  // 町・城・洞窟の全体図と，本物の絵の世界地図（拡大）．area＝[x, y, w, h]
  function drawMapImage(img, m, px, py, A, near) {
    var g = DS.g, sz = mapSize(m), mw = sz[0] * 16, mhh = sz[1] * 16, fit = Math.min(A[2] / mw, A[3] / mhh), scale = near === 0 ? 1 : near === 1 ? Math.max(0.5, fit) : fit; if (fit >= 1) scale = Math.min(near === 2 ? 1.667 : 1, fit); scale = Math.max(1 / 6, Math.floor(scale * 48) / 48);
    var vw = Math.min(mw, A[2] / scale), vh = Math.min(mhh, A[3] / scale), sx = Math.max(0, Math.min(mw - vw, px * 16 + 8 - vw / 2)), sy = Math.max(0, Math.min(mhh - vh, py * 16 + 8 - vh / 2)), r3 = function (v) { return Math.round(v * 3) / 3; };
    var ox = r3(A[0] + (A[2] - vw * scale) / 2), oy = r3(A[1] + (A[3] - vh * scale) / 2); g.fillStyle = "#1a0a04"; g.fillRect(ox - 1.4, oy - 1.4, vw * scale + 2.8, vh * scale + 2.8);
    if (img && img.naturalWidth !== 0 && img.width) { g.imageSmoothingEnabled = scale < 1; if (g.imageSmoothingQuality) g.imageSmoothingQuality = "high"; g.drawImage(img, sx, sy, vw, vh, ox, oy, vw * scale, vh * scale); g.imageSmoothingEnabled = false; }
    var f = function (tx, ty) { return [ox + (tx * 16 - sx) * scale, oy + (ty * 16 - sy) * scale]; };
    f.scale = scale; f.x0 = Math.floor(sx / 16); f.y0 = Math.floor(sy / 16); f.x1 = Math.min(sz[0] - 1, Math.ceil((sx + vw) / 16)); f.y1 = Math.min(sz[1] - 1, Math.ceil((sy + vh) / 16));
    return f;
  }
  var mapImgs = {};
  function mapImg(m) {
    if (m === 1) return DS.img.world;
    var e = mapImgs[m];
    if (!e) { e = mapImgs[m] = new Image(); e.src = "assets/maps/" + m + ".png"; }
    return e;
  }
  function sign(s, cx, y) { var g = DS.g, w = Math.min(100, DS.lang === "ja" ? DS.sysW(s, 9) : K.fitw(s, 9)) + 10, x = Math.max(2, Math.min(W - w - 2, cx - w / 2)); K.card(x, y, w, 14, { c: "#fff0c4", c2: "#ecca88", line: "#5a3010", r: 3, key: "sign" }); serif(s, x + w / 2, y + 2, 9, C.ink, "center", w - 6); }
  function drawMap(V) {
    var g = DS.g, m = V.map, known = !!mapSize(m), world = m === 1 || showWorld || !known, px = m === 1 ? V.px : save.lastWorld.x, py = m === 1 ? V.py : save.lastWorld.y;
    if (world && zoom === 2) {
      cover(); drawBook(V, px, py);
      side(V, function (x, w) {
        var dx = px - HOME.x, dy = py - HOME.y, at = !dx && !dy; K.fitx("げんざいち", x + 7, 143, 9, C.sub, "left", 88);
        if (at) serif("ラダトームのしろ", x + w / 2, 157, 11, C.ink, "center", 92);
        else { K.fitx("ラダトームの城から", x + w / 2, 154, 9, C.ink, "center", 90); var a = [], xx; if (dy) a.push([dy < 0 ? "きた" : "みなみ", Math.abs(dy)]); if (dx) a.push([dx < 0 ? "にし" : "ひがし", Math.abs(dx)]); a.forEach(function (q, i) { xx = a.length > 1 ? x + 28 + i * 46 : x + w / 2; serif(q[0], xx - 1, 167, 10, C.sub, "right", 26); K.num(q[1], xx + 1, 167.5, 1.333, C.red); }); }
        if (m !== 1 && known) plate("here", x + 7, 186, w - 14, 19, "もどる"); else plate("zoom", x + 7, 186, w - 14, 19, "ちかくを見る");
      });
      return;
    }
    if (world) {
      var f = drawMapImage(mapImg(1), 1, px, py, [0, HEAD, W, 178], zoom), cs = 16 * f.scale;
      D.places.forEach(function (p) { if (UT.hides(placeName(p.m)) || p.x < f.x0 || p.x > f.x1 || p.y < f.y0 || p.y > f.y1) return; var q = f(p.x, p.y); if (q[1] + cs + 15 < 194) sign(placeName(p.m), q[0] + cs / 2, q[1] + cs + 1); });
      var q0 = f(px, py); hero(q0[0] + cs / 2, q0[1] + cs * 0.85, Math.max(1, f.scale)); g.fillStyle = "#2c0a06"; g.fillRect(0, 195, W, 19); g.fillStyle = "#d8a048"; g.fillRect(0, 195, W, 0.8);
      K.fitx(compass(px, py), 8, 199, 11, "#fff0c8", "left", 190, true); DS.hit("zoom", 0, HEAD, W, 177); plate("zoom", 226, 196, 90, 17, zoom === 0 ? "ひろく見る" : "ぜんたいを見る"); return;
    }
    cover(); page(3, 3, 206, 206, "town", 21); var ph = [10, 24, 192, 178], f2 = drawMapImage(mapImg(m), m, V.px, V.py, ph, zoom === 0 ? 0 : 2), cs2 = 16 * f2.scale, q2 = f2(V.px, V.py);
    serif(MAPN[m] || "？", 106, 8, 12, C.ink, "center", 190); if (UT.spoil() && kindOf(m) === "cave") UT.lid(10, 24, 192, 178, "洞窟の 地図は ふせてあります"); else hero(q2[0] + cs2 / 2, q2[1] + cs2 * 0.85, Math.max(1, f2.scale)); DS.hit("zoom", 3, 22, 206, 187);
    side(V, function (x, w) { plate("zoom", x + 7, 150, w - 14, 24, zoom === 0 ? "ぜんたいを見る" : "ちかくを見る"); plate("world", x + 7, 180, w - 14, 24, "せかいちず"); });
  }

  // ---- つよさ ----
  function drawStatus(V) {
    var g = DS.g, l = level(V), nx = nextExp(V), lo = D.exp[l - 1] || 0, hi = D.exp[l] || lo, eq = V.equip, i;
    cover(); page(4, 22, 154, 188, "stL", 5); page(162, 22, 154, 188, "stR", 9);
    K.artc("hero", 28, 47, 2); name2(V, 54, 30, 1.667, C.ink); K.fitx("レベル", 54, 48, 10, C.sub, "left", 40); K.num(l, 148, 46, 2, C.red, { al: "right" });
    K.fitx("つぎのレベルまで", 12, 68, 10, C.sub, "left", 84); K.num(l >= 30 ? "‥" : nx, 149, 67, 1.333, C.red, { al: "right" }); gauge(12, 80, 137, 8, V.exp - lo, Math.max(1, hi - lo), "#c88400", "#ffe070");
    K.fitx("HP", 12, 95, 11, C.ink, "left", 20, true); K.num(V.hp + "/" + V.mhp, 149, 95, 1.333, hpInk(V.hp, V.mhp), { al: "right" }); hpGauge(12, 108, 137, 9, V.hp, V.mhp);
    K.fitx("MP", 12, 122, 11, C.ink, "left", 20, true); K.num(V.mp + "/" + V.mmp, 149, 122, 1.333, C.blue, { al: "right" }); gauge(12, 135, 137, 9, V.mp, V.mmp, "#1c5cb0", "#70c0ff");
    [["ゴールド", V.gold], ["けいけん", V.exp], [D.key, V.keys]].forEach(function (r, i) { var y = 152 + i * 18; K.fitx(r[0], 12, y, 11, C.ink, "left", 60); K.num(r[1], 149, y, 1.333, "#9a6a00", { al: "right" }); rule(12, y + 14, 137); });
    [["ちから", V.str], ["すばやさ", V.agi], ["こうげき力", V.atk], ["しゅび力", V.def]].forEach(function (r, i) { var y = 30 + i * 18; K.fitx(r[0], 171, y, 11, C.ink, "left", 66); K.num(r[1], 307, y, 1.333, C.red, { al: "right" }); rule(171, y + 14, 136); });
    [["ぶき", D.weapons[eq >> 5]], ["よろい", D.armors[(eq >> 2) & 7]], ["たて", D.shields[eq & 3]]].forEach(function (r, i) { var y = 106 + i * 24; K.tag(r[0], 171, y, { w: 38, z: 9, bg: "#7a4a1c" }); K.fitx(kn(r[1]) || "なし", 214, y + 1.5, 11, r[1] ? C.ink : C.sub, "left", 94, !!r[1]); });
    rule(171, 178, 136); K.fitx(D.herb, 171, 183, 11, C.ink, "left", 46); K.num(V.herbs, 232, 183, 1.333, C.green, { al: "right" }); K.fitx("じゅもん", 241, 183, 11, C.ink, "left", 46); K.num(bits(spellBits(V)), 307, 183, 1.333, C.blue, { al: "right" });
  }

  // ---- もちもの（道具と呪文） ----
  function drawItems(V) {
    cover(); page(4, 22, 154, 188, "itL", 6); page(162, 22, 154, 188, "itR", 12); serif("どうぐ", 13, 27, 13, C.red, "left", 60); serif("じゅもん", 171, 27, 13, C.red, "left", 80); K.fitx("MP", 307, 31, 9, C.sub, "right", 20);
    var list = []; if (V.herbs) list.push([D.herb, V.herbs]); if (V.keys) list.push([D.key, V.keys]); inventory(V).forEach(function (n) { list.push([D.items[n] || "？", ""]); });
    if (!list.length) K.fitx("なにも もっていない", 13, 50, 11, C.sub, "left", 130);
    list.slice(0, 10).forEach(function (r, i) { var y = 46 + i * 16; K.fitx(kn(r[0]), 14, y, 11, C.ink, "left", 104); if (r[1] !== "") K.num("×" + r[1], 149, y, 1.333, C.red, { al: "right" }); rule(13, y + 13.4, 136); });
    var sb = spellBits(V); D.spells.forEach(function (s, i) { var on = (sb >> i) & 1, y = 46 + i * 16; if (on) { K.fitx(kn(s), 172, y, 11, V.mp >= D.mp[i] ? C.ink : C.sub, "left", 104, V.mp >= D.mp[i]); K.num(D.mp[i], 307, y, 1.333, V.mp >= D.mp[i] ? C.blue : C.sub, { al: "right" }); } else K.fitx("‥‥", 172, y, 10, "#b8986a", "left", 40); rule(171, y + 13.4, 136); });
  }

  // ---- ふっかつのじゅもん ----
  // 20 文字を，ゲームと同じ 5・7／5・3 の並びで大きく書く．st(i) → "ok" 書きこみずみ，"next" つぎの字，"bad" まちがい，"" ふつう
  function sheet(s, y0, st) {
    var g = DS.g, i, w = 22, pen = null;
    for (i = 0; i < 20; i++) {
      var r = i < 12 ? 0 : 1, k = r ? i - 12 : i, x = 16 + (k + (k >= 5 ? 1 : 0)) * w, y = y0 + r * 35, q = st ? st(i) : "", c = C.ink;
      if (q === "next" || q === "bad") { K.rr(g, x - 0.5, y - 2, w - 1, 31, 3); g.fillStyle = q === "bad" ? "#ffb0a0" : "#ffe070"; g.fill(); g.strokeStyle = q === "bad" ? C.red : "#c88400"; g.lineWidth = 1.2; g.stroke(); } if (q === "ok") c = C.green; if (q === "bad") c = C.red;
      g.fillStyle = "rgba(110,70,30,.45)"; g.fillRect(x + 1.5, y + 26, w - 4, 0.9);
      if (s[i]) { serif(s[i], x + w / 2 - 0.5, y, 21.5, c, "center", w); if (q === "ok") { g.fillStyle = "rgba(47,122,34,.75)"; g.fillRect(x + 1.5, y + 25.4, w - 4, 2); } } else if (!pen) pen = [x + 6, y + 21];
    }
    return pen;
  }
  function quill(x, y) {
    var g = DS.g; g.save(); g.translate(x + Math.sin(DS.tick * 1.3) * 1.6, y + Math.cos(DS.tick * 1.7) * 1.2); g.rotate(-0.12); g.shadowColor = "rgba(40,16,0,.45)"; g.shadowBlur = 4; g.shadowOffsetX = 3; g.shadowOffsetY = 3;
    g.fillStyle = "#f8f4e8"; g.beginPath(); g.moveTo(5, -7); g.quadraticCurveTo(10, -34, 40, -50); g.quadraticCurveTo(39, -22, 13, -7); g.closePath(); g.fill(); g.shadowColor = "transparent"; g.strokeStyle = "#8a9ab8"; g.lineWidth = 0.8; g.stroke(); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, -22, 36, -46); g.stroke(); for (var i = 0; i < 5; i++) { g.beginPath(); g.moveTo(11 + i * 5, -17 - i * 6); g.lineTo(18 + i * 5, -17 - i * 5); g.stroke(); }
    g.fillStyle = "#3a2210"; g.beginPath(); g.moveTo(0, 0); g.lineTo(3, -8); g.lineTo(6.5, -6); g.closePath(); g.fill(); g.restore();
  }
  function drawPassword(V) {
    var g = DS.g, n = save.pw.length, at = atInput(V), live = telling !== null && savedT <= 0 && !(n && save.pw[0].s === telling), shut = UT.pwShut(); cover(); page(4, 5, 312, 131, "pw", 15); g.strokeStyle = "#a8742c"; g.lineWidth = 0.8; g.strokeRect(8.5, 9.5, 303, 122); if (savedT > 0) savedT--;
    pwSel = Math.max(0, Math.min(n - 1, pwSel)); var e = save.pw[pwSel], bad = at && e ? wrongAt(V, e.s) : -1, i, head = live ? "王様の じゅもんを 書きとめ中…" : at && e ? (bad >= 0 ? (bad + 1) + " 文字目が ちがいます！" : "この じゅもんを 入れよう") : "ふっかつのじゅもん";
    serif(head, 17, 14, 15, bad >= 0 ? C.red : "#8a1c0c", "left", 208);
    if (live && shut) UT.lid(14, 34, 292, 78, telling.length + " 文字目まで 書きとめました"); else if (live) { var pen = sheet(telling, 39); if (pen) quill(pen[0], pen[1]); }
    else if (!e) { K.artc("castle", 282, 34, 2); K.wrap("まだ控えがありません．\n王様に話しかけて「ふっかつのじゅもん」を聞くと，画面に出た呪文をここに自動で控えます．", 18, 58, 284, 12, C.ink, 17); }
    else {
      DS.sys(stamp(e.t), 306, 14, 9, C.sub, "right"); K.fitx(pwSel === 0 ? "いちばん新しい控え" : pwSel + " つ前", 306, 25, 8.5, C.sub, "right", 76);
      if (shut) UT.lid(14, 36, 292, 78, "ふれている 間だけ 見えます", true); else sheet(e.s, 39, at ? function (i) { return i === bad ? "bad" : i < V.lv && (bad < 0 || i < bad) ? "ok" : i === V.lv && bad < 0 ? "next" : ""; } : null);
      K.fitx("このときの つよさ", 17, 118, 9, C.sub, "left", 84); K.fitx("レベル", 116, 118, 9, C.sub, "left", 34); K.num(e.lv, 168, 118, 1, C.ink, { al: "right" }); K.fitx("G", 186, 118, 9, C.sub, "left", 10); K.num(e.g, 236, 118, 1, C.ink, { al: "right" }); K.fitx("E", 252, 118, 9, C.sub, "left", 10); K.num(e.e, 304, 118, 1, C.ink, { al: "right" });
      if (savedT > 0) { var a = Math.min(1, (90 - savedT) / 7), z = 1 + (1 - a) * 1.6; g.save(); g.globalAlpha = Math.min(1, savedT / 8) * a; g.translate(276, 92); g.scale(z, z); K.stamp("控えた", 0, 0, 25, "#c01c0c", -0.22, 15); g.restore(); if (savedT > 60) for (i = 0; i < 6; i++) { var an = i * 1.047 + 0.4, d = 28 + (90 - savedT) * 0.7; K.glint(276 + Math.cos(an) * d, 92 + Math.sin(an) * d * 0.7, 5 * (savedT - 60) / 30, "#ffb818"); } }
    }
    if (at && e) {
      if (typer) { page(4, 140, 312, 70, "typ", 17); serif("書きこんでいます", 160, 149, 15, C.ink, "center", 200); gauge(30, 171, 260, 12, Math.min(20, V.lv), 20, "#c88400", "#ffe070"); K.fitx("さわると 止まります", 160, 191, 10, C.sub, "center", 200); DS.hit("typestop", 0, 138, W, 74); }
      else {
        if (DS.ext) { var pl = K.pulse(16); K.btn("type", 8, 143, 200, 62, bad >= 0 ? "直して 書きこむ" : "かわりに 書きこむ", true, { on: pl > 0.5 ? "#fff0b0" : "#ffe08a", on2: "#e09a20", line: "#7a3a08", z: 19 }); }
        else { page(4, 140, 206, 70, "typ2", 17); K.wrap("上の じゅもんを 見ながら 入れてください", 14, 152, 186, 12, C.ink, 17); }
        plate("pwprev", 216, 143, 100, 29, "あたらしい控え", false); plate("pwnext", 216, 176, 100, 29, "ふるい控え", false);
      }
      return;
    }
    var top = Math.max(0, Math.min(Math.max(0, n - 3), pwSel - 1)), sl = savedT > 0 ? Math.max(0, 1 - (90 - savedT) / 9) : 0; page(4, 140, 246, 70, "pwl", 17); if (!n) K.fitx("控えた じゅもんが ここに ならびます", 127, 168, 11, C.sub, "center", 220);
    g.save(); g.beginPath(); g.rect(4, 140, 246, 70); g.clip();
    for (i = 0; i < 3 && top + i < n; i++) { var k = top + i, p = save.pw[k], y = 143.5 + i * 21.6 - (top === 0 ? sl * 21.6 : 0), on = k === pwSel; if (on) { K.rr(g, 8, y, 238, 20, 3); g.fillStyle = "rgba(255,210,80,.85)"; g.fill(); } DS.sys(stamp(p.t).slice(5), 13, y + 5, 10, on ? C.red : C.sub); serif(shut ? "＊＊＊＊＊ ＊＊＊＊＊＊＊" : p.s.slice(0, 5) + " " + p.s.slice(5, 12) + "…", 84, y + 3.4, 12.5, on ? C.ink : C.sub, "left", 158); DS.hit("pw:" + k, 8, y, 238, 21); }
    g.restore();
    if (n) { K.fitx("控え", 285, 143, 10, "#ffe0a0", "center", 50, true); K.num(n, 285, 155, 2, "#fff", { al: "center", sh: "#1c0604" }); }
    plate("pwprev", 254, 174, 30, 35, "▲", false); plate("pwnext", 286, 174, 30, 35, "▼", false);
  }

  // ---- ずかん ----
  function drawMons(V) {
    var g = DS.g, per = 10, pages = Math.ceil(D.mons.length / per) || 1, i; page_ = Math.max(0, Math.min(pages - 1, page_)); cover(); page(4, 22, 312, 188, "bk", 19);
    var seen = 0, kills = 0; D.mons.forEach(function (_, i) { if (save.seen[i]) seen++; kills += save.kills[i] || 0; });
    serif("まもの図鑑", 13, 27, 13, C.red, "left", 90); K.fitx("であった", 112, 30, 10, C.sub, "left", 42); K.num(seen + "/" + D.mons.length, 196, 30, 1.333, C.ink, { al: "right" }); K.fitx("たおした", 204, 30, 10, C.sub, "left", 40); K.num(kills, 266, 30, 1.333, C.red, { al: "right" });
    plate("page", 271, 26, 40, 17, (page_ + 1) + "/" + pages + " ▶");
    for (i = 0; i < per; i++) {
      var id = page_ * per + i; if (id >= D.mons.length) break; var x = 10 + (i % 5) * 60.6, y = 46 + (i / 5 | 0) * 55, s = save.seen[id], on = id === sel; K.well(x, y, 58, 52, on ? "#ffe9a0" : s ? "#d2e4c0" : "#c4aa7a", 4); if (on) { g.strokeStyle = C.red; g.lineWidth = 1.5; K.rr(g, x, y, 58, 52, 4); g.stroke(); }
      var q = K.fit("m" + id, 46, 34, 1.667); if (!s && UT.spoil()) serif("？", x + 29, y + 9, 22, C.sub, "center", 40); else K.artb("m" + id, x + 29, y + 38, q, s ? null : { sil: "#8a6c44" }); K.fitx(s ? kn(D.mons[id].n) : "？？？", x + 29, y + 40, 9, s ? C.ink : C.sub, "center", 54, on); if (save.kills[id]) K.num(save.kills[id], x + 55, y + 3, 1, C.red, { al: "right" }); DS.hit("mon:" + id, x, y, 60, 54);
    }
    var mn = D.mons[sel], y1 = 159; rule(10, y1 - 1, 300);
    if (mn && save.seen[sel]) {
      serif(kn(mn.n), 14, y1 + 5, 15, C.ink, "left", 128); K.fitx("であった", 150, y1 + 7, 10, C.sub, "left", 40); K.num(save.seen[sel], 218, y1 + 7, 1.333, C.ink, { al: "right" }); K.fitx("たおした", 230, y1 + 7, 10, C.sub, "left", 40); K.num(save.kills[sel] || 0, 306, y1 + 7, 1.333, C.red, { al: "right" });
      [["HP", mn.hp], ["こうげき", mn.atk], ["しゅび", mn.def], ["E", mn.exp], ["G", mn.g]].forEach(function (r, i) { var x = 12 + i * 60; K.fitx(r[0], x + 28, y1 + 25, 9, C.sub, "center", 54); K.num(r[1], x + 28, y1 + 36, 1.333, C.ink, { al: "center" }); });
    } else K.fitx("出会った敵をタッチすると強さを表示します", 160, y1 + 18, 11, C.sub, "center", 290);
  }

  // ---- たたかい ----
  // ダメージのめやす：攻撃側の攻撃力 −（守備側の守備力÷2）の 1/4〜1/2（北米版の解析資料の式．与える側は実測で確かめた：verify_damage.py）
  function range(a, d) { var b = a - d / 2; if (b < 2) return [0, 1]; return [Math.floor(b / 4), Math.floor(b / 2)]; }
  function scene(kind) {      // 戦いの背景（自作の絵）
    K.put("scene:" + kind, 0, 0, 320, 140, function (g, w, h) {
      var R = K.rnd(12), i, x, y;
      if (kind === "field") {
        g.fillStyle = K.grad(g, 0, 0, 0, 90, ["#2c7cd8", "#74bcf4", "#d8f0fc"]); g.fillRect(0, 0, w, h);
        [[46, 22, 1], [150, 14, 0.7], [226, 30, 1.2], [300, 12, 0.8]].forEach(function (c) { g.fillStyle = "rgba(255,255,255,.92)"; [[0, 0, 12], [12, -5, 13], [25, 0, 11], [12, 3, 15]].forEach(function (q) { g.beginPath(); g.ellipse(c[0] + (q[0] - 12) * c[2], c[1] + q[1] * c[2], q[2] * c[2], q[2] * 0.55 * c[2], 0, 0, 7); g.fill(); }); });
        function ridge(base, amp, col, snow, seed) { var r = K.rnd(seed); for (var x = -20; x < w + 20; x += 26 + r() * 22) { var ph = amp * (0.6 + r() * 0.6), pw = ph * 1.15; g.fillStyle = col[0]; g.beginPath(); g.moveTo(x - pw, base); g.lineTo(x, base - ph); g.lineTo(x + pw, base); g.fill(); g.fillStyle = col[1]; g.beginPath(); g.moveTo(x, base - ph); g.lineTo(x + pw, base); g.lineTo(x + pw * 0.1, base); g.lineTo(x - ph * 0.08, base - ph * 0.5); g.fill(); if (snow) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, base - ph); g.lineTo(x + pw * 0.26, base - ph * 0.74); g.lineTo(x + pw * 0.08, base - ph * 0.8); g.lineTo(x - pw * 0.08, base - ph * 0.7); g.lineTo(x - pw * 0.24, base - ph * 0.76); g.fill(); } } }
        ridge(88, 44, ["#8aa4c8", "#6c88b0"], true, 5); ridge(92, 26, ["#5c9a5a", "#48824a"], false, 9);
        g.fillStyle = K.grad(g, 0, 84, 0, h, ["#a4dc54", "#6cb830", "#3c8420"]); g.beginPath(); g.moveTo(0, 90); g.quadraticCurveTo(80, 80, 170, 88); g.quadraticCurveTo(260, 95, 320, 85); g.lineTo(320, h); g.lineTo(0, h); g.fill();
        for (i = 0; i < 230; i++) { x = R() * w; y = 92 + Math.pow(R(), 0.8) * (h - 92); var z = (y - 80) / 30; g.strokeStyle = R() < 0.5 ? "rgba(30,90,20,.5)" : "rgba(220,255,140,.55)"; g.lineWidth = 0.5 + z * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y - 2 - z * 2); g.stroke(); }
        for (i = 0; i < 9; i++) { x = i < 5 ? R() * 44 : 268 + R() * 52; y = 86 + R() * 14; g.fillStyle = "#2c6a24"; g.beginPath(); g.arc(x, y - 6, 9, 0, 7); g.fill(); g.fillStyle = "#4c9a34"; g.beginPath(); g.arc(x - 2, y - 8, 6, 0, 7); g.fill(); }
      } else {
        var cas = kind === "castle"; K.paint.stone(g, w, h, { c: cas ? "#5a3450" : "#4c4a58", gap: "#120e18", bh: 20, bw: 40, seed: 6 }); g.fillStyle = K.grad(g, 0, 90, 0, h, cas ? ["#3a1c34", "#7a4060"] : ["#2a2832", "#6a6674"]); g.beginPath(); g.moveTo(0, 104); g.lineTo(320, 104); g.lineTo(320, h); g.lineTo(0, h); g.fill();
        g.strokeStyle = "rgba(0,0,0,.4)"; g.lineWidth = 1; for (i = -8; i < 9; i++) { g.beginPath(); g.moveTo(110 + i * 26, 104); g.lineTo(110 + i * 56, h); g.stroke(); } for (y = 110; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(320, y); g.stroke(); }
        [34, 192].forEach(function (x) { g.fillStyle = K.rad(g, x, 46, 2, 62, ["rgba(255,190,80,.75)", "rgba(255,120,20,0)"]); g.fillRect(x - 62, 0, 124, 120); g.fillStyle = "#4a2a14"; g.fillRect(x - 2, 52, 4, 22); g.fillStyle = "#ff9020"; g.beginPath(); g.moveTo(x - 6, 52); g.quadraticCurveTo(x - 7, 40, x, 32); g.quadraticCurveTo(x + 7, 40, x + 6, 52); g.fill(); g.fillStyle = "#ffe880"; g.beginPath(); g.moveTo(x - 3, 52); g.quadraticCurveTo(x - 3, 44, x, 40); g.quadraticCurveTo(x + 3, 44, x + 3, 52); g.fill(); });
      }
    });
  }
  var hitT = 0, lastHp = -1;
  function drawBattle(V) {
    var g = DS.g, ehp = foeHp(V), id = battle && battle.id >= 0 ? battle.id : -1, mn = id >= 0 ? D.mons[id] : null, max = battle ? Math.max(battle.max, ehp) : 0, m = V.map, dead = mn && ehp === 0;
    scene(m === 2 || m === 6 || m >= 15 && m <= 20 ? "castle" : m === 12 || m >= 21 ? "cave" : "field");
    if (lastHp >= 0 && ehp < lastHp) hitT = 10; lastHp = mn ? ehp : -1; if (hitT > 0) hitT--;
    if (mn) {
      var n = "m" + id, z = K.size(n), s = K.fit(n, 132, 88, 5), cx = 108 + (hitT ? Math.sin(hitT * 2.4) * 4 : 0), by = 130; g.fillStyle = "rgba(20,40,10,.35)"; g.beginPath(); g.ellipse(108, by - 2, z[0] * s * 0.55, 7, 0, 0, 7); g.fill();
      if (!dead) K.artb(n, cx, by + Math.sin(DS.tick * 0.16) * 0.8, s, hitT > 4 && hitT & 1 ? { sil: "#fff" } : null); else K.artb(n, 108, by, s, { sil: "#ffffff", a: 0.3 });
      serif(kn(mn.n), 10, 7, 22, "#fff", "left", 194, "#1c0c04", 5);
    } else serif("‥‥", 10, 7, 22, "#fff", "left", 90, "#1c0c04", 5);
    // あと何回で倒せるか
    page(216, 6, 98, 124, "cnt", 23); if (mn) {
      var a = range(V.atk, mn.def), b = V.def >= mn.atk ? [0, Math.floor((mn.atk + 4) / 6)] : range(mn.atk, V.def), lo = Math.ceil(ehp / a[1]), av = Math.ceil(ehp * 2 / (a[0] + a[1])), hi = a[0] > 0 ? Math.ceil(ehp / a[0]) : 0;
      if (dead) { serif("たおした！", 265, 46, 16, C.red, "center", 88); K.star(265, 88, 16, "#f0a818", DS.tick * 0.05); }
      else {
        K.fitx("あと", 238, 13, 13, C.ink, "center", 34, true); serif(String(av), av > 9 ? 268 : 265, av > 9 ? 28 : 17, av > 9 ? 54 : 72, C.red, "center", 92, "#fff2c8", 5);
        K.fitx("回くらい", 283, 85, 12, C.ink, "center", 50, true); rule(224, 101, 82); K.fitx(hi ? (lo === hi ? "うまくいけば " + lo + " 回" : lo + "〜" + hi + " 回で たおせる") : "うまくいけば " + lo + " 回", 265, 104.5, 10, C.ink, "center", 86); K.fitx("（めやす）", 265, 117, 8, C.sub, "center", 80);
      }
    }
    // 敵の HP
    g.fillStyle = K.grad(g, 0, 138, 0, 164, ["#4a140c", "#2c0a06"]); g.fillRect(0, 138, W, 26); g.fillStyle = "#d8a048"; g.fillRect(0, 137, W, 1.2);
    if (mn) { K.num("HP", 10, 145, 1.667, "#ffe0a0"); hpGauge(44, 143, max > 99 ? 168 : 196, 16, ehp, max); K.num(ehp + "/" + max, 312, 144, 1.667, "#fff", { al: "right", sh: "#000" }); }
    // 自分
    cover2(); page(4, 167, 312, 44, "me", 25); K.artc("hero", 21, 186, 1.333); name2(V, 38, 173, 1.333, C.ink); K.fitx("レベル", 38, 190, 9, C.sub, "left", 30); K.num(level(V), 80, 189, 1.333, C.ink, { al: "right" });
    K.fitx("HP", 90, 173, 10, C.ink, "left", 16, true); hpGauge(108, 173, V.mhp > 99 ? 52 : 62, 10, V.hp, V.mhp); K.num(V.hp, 194, 173, 1.333, hpInk(V.hp, V.mhp), { al: "right" }); K.fitx("MP", 90, 191, 10, C.ink, "left", 16, true); gauge(108, 191, V.mhp > 99 ? 52 : 62, 10, V.mp, V.mmp, "#1c5cb0", "#70c0ff"); K.num(V.mp, 194, 191, 1.333, C.blue, { al: "right" });
    if (mn) {
      g.fillStyle = C.line; g.fillRect(200, 171, 0.7, 36); [["あたえる", a, 172.5, C.green], ["うける", b, 184.5, b[1] >= V.hp ? C.red : C.ink]].forEach(function (r) { var s = r[1][0] + "〜" + r[1][1], w = DS.textW(s), k = Math.min(1, 38 / w); K.fitx(r[0], 206, r[2], 9.5, C.sub, "left", Math.min(36, 60 - w * k)); K.num(s, 268, r[2] + 0.5 + (1 - k) * 4, k, r[3], { al: "right" }); }); K.fitx("たおした かず", 206, 197, 8.5, C.sub, "left", 48); K.num(save.kills[id] || 0, 268, 197, 1, C.ink, { al: "right" });
      g.fillStyle = C.line; g.fillRect(272, 171, 0.7, 36); K.fitx("もらえる", 294, 172.5, 8.5, C.sub, "center", 36); K.num("E " + mn.exp, 294, 184, 1, "#9a6a00", { al: "center" }); K.num("G " + mn.g, 294, 197, 1, "#9a6a00", { al: "center" });
    }
  }
  function cover2() { var g = DS.g; g.fillStyle = "#3c100a"; g.fillRect(0, 164, W, 50); }

  function toast() {
    if (msgT <= 0) return; msgT--; var w = Math.min(280, K.fitw(msg, 12) + 28); K.card(160 - w / 2, 186, w, 24, { c: "#fff4cc", c2: "#f0d488", line: "#8a5a1c", r: 12 }); K.fitx(msg, 160, 191.5, 12, C.ink, "center", w - 12, true);
  }

  UT.start({ key: "dq1_utage", pw: true, read: scan, boss: BOSS, slime: SLIME, heal: 90, item: itemName, gear: function (n) { return n > 100; }, keyItem: function (n) { return [5, 7, 8, 10, 12, 13, 14].indexOf(n) >= 0; }, foe: function (i) { return { n: kn((D.mons[i] || { n: "？" }).n), spr: "m" + i }; },
    parts: { cover: cover, page: page, serif: serif, rule: rule, C: C, kn: kn, plate: function (id, x, y, w, h, s, on, z) { K.btn(id, x, y, w, h, s, on, { c: "#a03820", c2: "#6c1c10", on: "#ffe08a", on2: "#d89a28", line: "#3c0c06", ink: "#fff0c8", z: z || 11 }); } },
    cells: UTD.cells({ boss: BOSS, heal: true, metal: [16], foes: short([[2, 0], [3, 0], [6, 0], [7, 1], [11, 1], [14, 1], [21, 1], [25, 2], [30, 2]]) }), odai: UTD.odai({ slime: SLIME }) });

  DS.start({
    assets: { font: "assets/font.png", world: "assets/world.png", book: "assets/book.png", art: "assets/art.png" },
    font: { rows: ROWS,
            daku: "above", dakuIdx: 0x51, handakuIdx: 0x52,
            alias: { "リ": "り", "ヘ": "へ", "?": "？", "!": "！", ":": "：", "　": " ", "…": "‥" } },
    init: function (V) {
      var d = { map: 1, px: 43, py: 43, n0: 0x5F, n1: 0x5F, n2: 0x5F, n3: 0x5F, exp: 0, gold: 0, equip: 0, keys: 0, herbs: 0, inv0: 0, inv1: 0, inv2: 0, inv3: 0,
                hp: 0, mp: 0, lv: 1, str: 0, agi: 0, mhp: 0, mmp: 0, atk: 0, def: 0, spells: 0, flags: 0, light: 0, foe: 0, foe_hp: 0, bwin: 0xFF };
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("demo")) {       // 画面確認用の仮の記録（?demo=1）
        save = { seen: { 0: 5, 1: 3, 2: 2, 4: 1, 9: 1 }, kills: { 0: 4, 1: 3, 2: 1 }, lastWorld: { x: 43, y: 43 },
                 pw: [{ s: "あいうえおかきくけこさしすせそたちつてと", t: 1798300800000, lv: 1, g: 0, e: 0 }, { s: "なにぬねのはひふへほまみむめもやゆよらり", t: 1798214400000, lv: 3, g: 120, e: 47 }] };
        persist = function () {};
      }
    },
    update: update,
    draw: function (g, V) {
      var bt = inBattle(V) && !peek;
      if (bt) drawBattle(V); else { [drawMap, drawStatus, drawItems, drawPassword, drawMons, UT.draw][tab](V); if (tab && tab !== 3 && tab !== 5 || !tab && zoom < 2 && (V.map === 1 || showWorld)) header(V); }
      K.tabs(TABS, bt ? -1 : tab, { on: "#ffeebc", on2: "#e8c884", off: "#8c2c1c", off2: "#5c140c", inkOn: "#7a1408", inkOff: "#ffe6b8", bg: "#1c0604", line: "#2c0a06", z: 12 });
      UT.over(bt); toast();
    },
    tap: function (id) {
      var V = DS.V, bt = inBattle(V); if (UT.tap(id)) return;
      if (id && id.indexOf("tab:") === 0) { var t = +id.slice(4); if (bt && peek && t === tab) peek = false; else { tab = t; if (bt) peek = true; } return; }
      if (bt && !peek) return;
      if (bt && peek && !id) { peek = false; return; }
      if (id === "zoom") zoom = V.map === 1 || showWorld || !mapSize(V.map) ? (zoom + 1) % 3 : zoom === 0 ? 2 : 0;
      else if (id === "world") { showWorld = true; zoom = 2; }
      else if (id === "here") { showWorld = false; zoom = 2; }
      else if (id === "page") page_ = (page_ + 1) % Math.max(1, Math.ceil(D.mons.length / 10));
      else if (id === "type") { if (atInput(V) && DS.ext && save.pw[pwSel] && !typer) typer = { s: save.pw[pwSel].s, ph: 0, at: V.lv, miss: 0, t: 0 }; }
      else if (id === "typestop") typer = null;
      else if (id === "pwprev") pwSel = Math.max(0, pwSel - 1);
      else if (id === "pwnext") pwSel = Math.min(save.pw.length - 1, pwSel + 1);
      else if (id && id.indexOf("pw:") === 0) pwSel = +id.slice(3);
      else if (id && id.indexOf("mon:") === 0) sel = +id.slice(4);
    },
    closed: function () { persist(); UT.flush(); }
  });
})();
