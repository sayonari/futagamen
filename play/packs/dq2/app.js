/* ドラゴンクエストII 悪霊の神々 2画面目：ロトの盾の青い冒険の書（絵の部品は deco.js と book.js）
 *  ちず     … 世界地図（256×256 マス）と現在地・船の位置・町や洞窟の名前（足あとや，行った・まだの区別は出さない）．町や洞窟の中ではその場所の全体図
 *  つよさ   … 3 人ぶんのレベル・HP・MP・経験値・次のレベルまで・能力，ゴールド・紋章・船・カギ．「てびき」で紋章の集まり具合
 *  どうぐ   … 3 人ぶんの持ち物（E＝装備中）
 *  じゅもん … サマルトリアの王子とムーンブルクの王女が覚えた呪文（戦闘用／移動中用）
 *  ふっかつ … 王様などが言った「ふっかつのじゅもん」を自動で控える（日時つきの履歴）．入れる画面では，まちがいを知らせ，DS.ext なら代わりに書きこむ
 *  ずかん   … 出会った敵・倒した数・強さ
 *  宴       … 配信むけ：冒険の日誌・きょうの冒険・冒険ビンゴ・お題ルーレット・ネタバレ防止と じゅもんを伏せる切り替え（utage.js，utage_data.js）
 *  戦闘中は自動で「たたかい」画面（敵の絵・1 体ごとの HP・あと何回くらい，味方の HP・MP・状態）に切り替わる
 * 名前や数値の表（道具・敵・呪文・経験値・出入口）は build.py が ROM から作る assets/data.js（window.DQ2）を使う．
 * この中に書いてあるのは，場所の呼び名（マップ番号ごと），紋章のてびき，画面の文だけ．
 */
(function () {
  "use strict";
  var W = 320, K = window.DK, B = window.BK, C = B.C;
  var D = window.DQ2 || { exp: [[0], [0], [0]], items: [""], mons: [null], spells: [""], sp: { sb: [], pb: [], sf: [], pf: [] }, places: [], maps: {}, world: [256, 256] };
  var TABS = ["ちず", "つよさ", "どうぐ", "じゅもん", "ふっかつ", "ずかん", "宴"];
  var q = function (k, d) { return +(DS.q.get(k) || d || 0); };
  var tab = q("tab"), zoom = +(DS.q.get("zoom") || 2), page = q("page"), sel = q("sel", 1), pwSel = q("pw"), guide = DS.q.get("guide") === "1";
  var showWorld = DS.q.get("world") === "1", peek = false;
  var HOME = { x: 214, y: 59 };      // ローレシアの城（世界地図上．出入口の表で確認）

  // 場所の呼び名（マップ番号 → 「名前 階」）．地名は build.py が ROM の文から読む．番号と場所の対応の確かめ方は NOTES.md
  var MAPN = D.mapn || { 1: "せかいちず" };
  function placeKey(m) { var s = placeName(m); return s === "ほこら" ? s + m : s; }      // 名前を伏せるかどうかの鍵（同じ名前のほこらは番号で分ける）
  function mapName(m) { return MAPN[m] || "？"; }
  function placeName(m) { return mapName(m).split(" ")[0]; }
  // 世界地図の入口（同じ場所に入口が 2 つある所はまとめる）
  var PLACES = [];
  D.places.forEach(function (p) {
    for (var i = 0; i < PLACES.length; i++) if (PLACES[i].x === p.x && PLACES[i].y === p.y) { PLACES[i].ms.push(p.m); return; }
    PLACES.push({ x: p.x, y: p.y, ms: [p.m] });
  });

  // ---- 保存するもの ----
  var save = DS.load("dq2_ds", { seen: {}, kills: {}, pw: [], lastWorld: { x: HOME.x, y: HOME.y } });
  delete save.visited;      // 前の版の「行った所」と足あとは捨てる
  try { Object.keys(localStorage).forEach(function (k) { if (/^dq2_trail_/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
  function persist() { DS.save("dq2_ds", save); }
  function mapSize(m) { return m === 1 ? D.world : D.maps[m]; }

  // ---- 見た目：ロトの盾の青い革に，金のふち ----
  B.skin({ key: "roto", cover: "#143c94", cover2: "#081a4c", grain: "#0c2868", glow: "rgba(70,140,250,.5)", gold: "#f0c050", ink: "#1c2444", sub: "#64708c", red: "#b8281c", blue: "#1850b0", green: "#1c7434", line: "rgba(50,70,120,.34)", paper: "#f2ecd8", paper2: "#dcd8c4", stain: "#8c94b0", btn: "#2860cc", btn2: "#103480", btnInk: "#fff6d8", btnLine: "#061640",
    tabOn: "#fff4d0", tabOn2: "#f0cc78", tabOff: "#2450ac", tabOff2: "#102c70", tabInk: "#143c94", tabInk2: "#e4ecff", bar: "#050e30", well: "#ccdcf4", label: "#142050", halo: "rgba(255,250,226,.95)" });
  // 盾の形（自作）．紋章の印と，表紙の飾りに使う
  function shield(g, x, y, w, h) { g.beginPath(); g.moveTo(x, y + h * 0.1); g.quadraticCurveTo(x + w * 0.3, y + h * 0.1, x + w / 2, y); g.quadraticCurveTo(x + w * 0.7, y + h * 0.1, x + w, y + h * 0.1); g.lineTo(x + w * 0.96, y + h * 0.56); g.quadraticCurveTo(x + w * 0.86, y + h * 0.86, x + w / 2, y + h); g.quadraticCurveTo(x + w * 0.14, y + h * 0.86, x + w * 0.04, y + h * 0.56); g.closePath(); }
  function cover() { B.cover(function (g) { [[0, 0], [268, 0], [0, 162], [268, 162]].forEach(function (p) { g.save(); g.globalAlpha = 0.2; shield(g, p[0] + 6, p[1] + 5, 40, 44); g.strokeStyle = C.gold; g.lineWidth = 2; g.stroke(); shield(g, p[0] + 11, p[1] + 11, 30, 32); g.stroke(); g.restore(); }); }); }
  function crest(c, x, y, s, on) {      // 紋章：盾の中に，ゲームの字の印（$5A〜$5E）
    var g = DS.g, col = ["#f0a020", "#e8d040", "#a0b8f0", "#40a8e8", "#e85878"][c]; shield(g, x, y, s, s * 1.14); g.fillStyle = on ? K.grad(g, 0, y, 0, y + s, ["#3c78e0", "#143c94"]) : "rgba(70,80,110,.28)"; g.fill(); g.strokeStyle = on ? C.gold : "rgba(70,80,110,.5)"; g.lineWidth = 1.3; g.stroke();
    var k = s / 13; g.save(); g.translate(x + s / 2 - 4 * k, y + s * 0.56 - 4 * k); g.scale(k, k); DS.glyph(0x5A + c, 0, 0, on ? "#fff4b0" : "rgba(70,80,110,.55)"); g.restore(); if (on && (DS.tick + c * 9) % 60 < 6) K.glint(x + s * 0.76, y + s * 0.24, 5, "#fff"); return col;
  }
  // 3 人ぶんの値．st：ビット 7＝生きている，ビット 5＝どく，ビット 2＝仲間になっている
  var MAXLV = [50, 45, 35];
  function ch(V, c) {
    var st = V["st" + c] || 0, lv = Math.max(1, Math.min(MAXLV[c], V["lv" + c] || 1)), e = (V["exl" + c] || 0) + (V["exh" + c] || 0) * 65536;
    var tb = D.exp[c] || [0];
    return { c: c, st: st, on: !!(st & 4), alive: !!(st & 0x80), poison: !!(st & 0x20), lv: lv, exp: e, hp: V["hp" + c] || 0, mhp: V["mhp" + c] || 0, mp: V["mp" + c] || 0, mmp: V["mmp" + c] || 0,
             str: V["str" + c] || 0, agi: V["agi" + c] || 0, atk: V["atk" + c] || 0, def: V["def" + c] || 0,
             next: lv >= MAXLV[c] || tb[lv] === undefined ? -1 : Math.max(0, tb[lv] - e), lo: tb[lv - 1] || 0, hi: tb[lv] === undefined ? (tb[lv - 1] || 0) : tb[lv] };
  }
  function nameGlyphs(V, c, x, y, col) { for (var i = 0; i < 4; i++) { var b = V["n" + c + "_" + i]; if (b !== undefined && b < 0x90 && b !== 0x5F) DS.glyph(b, x + i * 8, y, col || "w"); } }
  // 部品（book.js）へ渡す仲間の形
  function party(V) {
    var o = []; for (var c = 0; c < 3; c++) (function (c) { var p = ch(V, c); if (!p.on) return; p.k = c; p.spr = "p" + c; p.bad = p.poison ? "どく" : ""; p.name = function (x, y, z, col) { var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); nameGlyphs(V, c, 0, 0, col); g.restore(); }; o.push(p); })(c); return o;
  }
  function items(V, c) {       // 持ち物 8 個：下位 6 ビット＝道具の番号，ビット 6＝装備中
    var out = [];
    for (var k = 0; k < 4; k++) { var v = V["it" + (c * 4 + k)] || 0; [v & 255, v >> 8].forEach(function (b) { if (b & 63) out.push({ id: b & 63, eq: !!(b & 64) }); }); }
    return out;
  }
  function hasItem(V, id) { if (id < 1) return false; for (var c = 0; c < 3; c++) { var l = items(V, c); for (var i = 0; i < l.length; i++) if (l[i].id === id) return true; } return false; }
  function itemId(name) { return D.items.indexOf(name); }
  // 呪文：spb＝戦闘用（下位バイト＝サマルトリア，上位＝ムーンブルク），spf＝移動中用．並びの表の先頭がビット 7
  function spellList(V, who, field) {
    var v = (field ? V.spf : V.spb) || 0, bits = who === 1 ? v & 255 : v >> 8, tbl = D.sp[(who === 1 ? "s" : "p") + (field ? "f" : "b")] || [], out = [];
    for (var i = 0; i < tbl.length; i++) if (tbl[i]) out.push({ id: tbl[i], on: !!((bits >> (7 - i)) & 1) });
    return out;
  }

  // ---- 戦闘 ----
  // gid：敵のグループ 4 つの種類．es/eh：敵 8 体（下位＝グループ内の番号，上位＝グループ／HP）
  function battleNow(V) { return !!V.bflag && V.bank === 4; }
  // 倒された敵はグループが $FF になる（番号は残る）．その戦闘で見た種類を覚えておき，倒したあとも灰色で並べる
  function foes(V) {
    var out = [], cnt = {}, mem = battle ? battle.slot : {};
    for (var s = 0; s < 8; s++) {
      var e = V["es" + s], n, g, id, dead = false; if (e === undefined) continue; n = e & 255; g = e >> 8;
      if (n === 0xFF || n === 0 || n > 8) continue;
      if (g <= 3) { id = V["gid" + g]; if (!id || id >= D.mons.length) continue; }
      else if (mem[s]) { id = mem[s]; dead = true; }
      else continue;
      cnt[id] = (cnt[id] || 0) + 1;
      var hp = V["eh" + s] || 0, ran = dead && hp > 0 && hp < 0x8000, rest = hp; if (dead || hp >= 0x8000) hp = 0;      // ran：HP が残ったまま居なくなった＝敵がにげた
      out.push({ s: s, g: g, id: id, k: cnt[id], hp: hp, dead: dead, ran: ran, rest: ran ? rest : hp });
    }
    return { list: out, many: cnt };
  }
  var battle = null, quiet = 0;
  function inBattle() { return !!battle; }

  // ---- ふっかつのじゅもん：会話の枠の中身（ゲームが RAM に持っている，組み立て中の窓の控え $06F8〜）から読む ----
  // w<行>_<k> は枠の中の 8 行×18 列（2 バイトずつ）．濁点の行と文字の行が交互に並ぶ（偶数行＝濁点，奇数行＝文字）
  var KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ";   // タイル $0A〜$35
  var DAKU_OK = "かきくけこさしすせそたちつてとはひふへほ", DAKU_TO = "がぎぐげござじずぜぞだぢづでどばびぶべぼ", HAN_OK = "はひふへほ", HAN_TO = "ぱぴぷぺぽ";
  var PRE = { 0x80: "じ", 0x81: "だ", 0x82: "ぶ", 0x8C: "ど" };      // 濁点つきで 1 マスの字形
  var BLANK = 0x5F, MARK = 0x6A, HMARK = 0x6B, POS = [2, 3, 4, 6, 7, 8, 10, 11, 12, 13, 15, 16];
  function winRows(V) {
    var rows = [];
    for (var r = 0; r < 8; r++) {
      var row = [];
      for (var k = 0; k < 9; k++) { var v = V["w" + r + "_" + k]; if (v === undefined) return null; row.push(v & 255, v >> 8); }
      rows.push(row);
    }
    return rows;
  }
  function kanaAt(rows, r, c) {
    var b = rows[r][c], d = rows[r - 1][c], i;
    if (PRE[b]) return d === BLANK ? PRE[b] : null;
    if (b < 0x0A || b > 0x35) return null;
    var k = KANA[b - 0x0A];
    if (d === MARK) { i = DAKU_OK.indexOf(k); return i < 0 ? null : DAKU_TO[i]; }
    if (d === HMARK) { i = HAN_OK.indexOf(k); return i < 0 ? null : HAN_TO[i]; }
    return d === BLANK ? k : null;
  }
  // 文字の行 r を呪文の 1 行（3 文字・3 文字・4 文字．5 行目だけはそのあとに 2 文字つづく．途中までのこともある）として読む．ちがえば null，空行は ""
  function pwLine(rows, r) {
    var s = "", done = false, c, i;
    for (c = 0; c < 18; c++) if (POS.indexOf(c) < 0 && (rows[r][c] !== BLANK || rows[r - 1][c] !== BLANK)) return null;
    for (i = 0; i < POS.length; i++) {
      c = POS[i];
      if (rows[r][c] === BLANK && rows[r - 1][c] === BLANK) { done = true; continue; }
      if (done) return null;
      var k = kanaAt(rows, r, c); if (!k) return null;
      s += k;
    }
    return s;
  }
  // いま枠に見えている呪文の行（つづいている行のかたまりのうち，いちばん長いもの．前後にふつうの文の行があってもよい）
  function visiblePw(V) {
    var rows = winRows(V), best = [], cur = [], r; if (!rows) return best;
    for (r = 1; r < 8; r += 2) {
      var l = pwLine(rows, r);
      if (l && cur.length && cur[cur.length - 1].length !== 10) cur = [];      // 途中の行は必ず 10 文字．エンディングの王の言葉「あわせ／へいわ」を呪文と取りちがえていた
      if (l) cur.push(l); else cur = [];
      if (cur.length > best.length) best = cur.slice();
    }
    return best;
  }
  // 枠は 4 行しか出ないので，流れていく行をつなぎ合わせる
  var acc = [], pwCand = "", pwCount = 0, pwGone = 0;
  function mergePw(vis) {
    if (!vis.length) { if (++pwGone > 12) acc = []; return; }
    pwGone = 0;
    // 枠を描き直している途中は，すでに読んだ行の一部だけが見える．その場合は何も変えない
    for (var st = 0; st + vis.length <= acc.length; st++) {
      var same = true;
      for (var i = 0; i < vis.length && same; i++) same = i === vis.length - 1 ? acc[st + i].indexOf(vis[i]) === 0 : acc[st + i] === vis[i];
      if (same) return;
    }
    for (var k = Math.min(acc.length, vis.length); k >= 1; k--) {
      var ok = true;
      for (var j = 0; j < k && ok; j++) {
        var a = acc[acc.length - k + j], b = vis[j];
        ok = j === k - 1 ? b.indexOf(a) === 0 : a === b;
      }
      if (ok) { acc = acc.slice(0, acc.length - k).concat(vis); return; }
    }
    acc = vis.slice();
  }
  function pwString() {
    if (acc.length < 2 || acc.length > 5) return null;
    for (var i = 0; i < acc.length - 1; i++) if (acc[i].length !== 10) return null;
    if (acc[acc.length - 1].length > 10 && acc.length !== 5) return null;
    var s = acc.join(""); return s.length >= 18 && s.length <= 52 ? s : null;
  }
  // 表示用：ゲームと同じ区切り（3・3・4 文字で 1 行．51・52 文字目は 5 行目の後ろ）
  function pwLines(s) {
    var out = [];
    for (var i = 0; i < Math.min(s.length, 50); i += 10) { var l = s.slice(i, i + 10); out.push((l.slice(0, 3) + " " + l.slice(3, 6) + " " + l.slice(6)).trim()); }
    if (s.length > 50) out[4] += " " + s.slice(50);
    return out;
  }
  function stamp(t) {
    var d = new Date(t), p = function (n) { return DS.pad(n, 2, "0"); };
    return d.getFullYear() + "." + p(d.getMonth() + 1) + "." + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  // ---- 呪文を入れる画面（自前アプリだけ） ----
  // 見分け：画面の並び（PPU）の見出し「ふっかつのじゅ…」と，文字盤の1行目「あいうえおまみむめもやゆ」がそろっていること
  // 入れた字は $0663 から 52 個（字の番号 0〜63．空きは $5F），いまの位置は $C6，カーソルは $C7（横 0〜11）と $C8（縦 0〜5）
  var KT = [37, 56, 15, 27, 34, 21, 58, 44, 55, 54], KB = [10, 11, 12, 13, 14, 40, 41, 42, 43, 44, 45, 46], VOID = 0x5F, AFTER = "がぎぐげござじずぜぞばびぶべぼぱぴぷぺぽ";
  function atInput(V) { return DS.ext && !!V.ptit && !!V.pkey && KT.every(function (t, i) { return V.ptit[i] === t; }) && KB.every(function (t, i) { return V.pkey[i * 2] === t; }); }
  function code(k) { var i = KANA.indexOf(k); return i >= 0 ? i : 44 + AFTER.indexOf(k); }
  function keyPos(n) { return n < 30 ? [n % 5, n / 5 | 0] : n < 35 ? [n - 25, 0] : n < 37 ? [n - 25, 0] : n < 38 ? [10, 1] : n < 43 ? [n - 33, 1] : n < 44 ? [11, 1] : [5 + (n - 44) % 5, 2 + ((n - 44) / 5 | 0)]; }
  var DEL = [10, 2], BACK = [10, 3], FWD = [10, 4], END = [10, 5];
  // 控え s と，もう入っている字を比べる → {bad: 最初にちがう所（無ければ -1），n: そろっている字数}
  function check(V, s) { var b = V.inb || [], n = 0, i; for (i = 0; i < 52; i++) { if (b[i] === VOID || b[i] === undefined) break; if (i >= s.length || b[i] !== code(s[i])) return { bad: i, n: n }; n++; } return { bad: -1, n: n }; }
  // 代わりに書きこむ：1字ごとに，矢印を消える番にして（$03），カーソルの位置を書き（$C7・$C8），A を1回押す．ゲームが受け取った（位置か字が変わった）のを見てから次へ
  var typer = null;
  function typeStep(V) {
    if (!typer) return; var at = atInput(V), sig = V.ip + ":" + (V.inb || []).join();
    if (typer.last) { if (!at) { B.say("書きこみました"); typer = null; } else if (++typer.t > 25) { B.say("書きこみが おわりました"); typer = null; } return; }
    if (!at) { typer = null; return; }
    if (typer.ph === 0) { typer.sig = sig; DS.write(0x03, 0x11); typer.ph = 1; return; }
    if (typer.ph === 1) {
      if (typer.sig !== sig) { typer.ph = 0; return; }
      var s = typer.s, c = check(V, s), want = c.bad >= 0 ? c.bad : c.n, key = V.ip > want ? BACK : V.ip < want ? FWD : want >= s.length ? c.bad >= 0 ? DEL : END : keyPos(code(s[want])); typer.last = key === END || want === 51 && V.ip === 51;
      DS.writes([[0xC7, key[0]], [0xC8, key[1]]]); DS.press("a", 3); typer.ph = 2; typer.t = 0; DS.buzz(8); return;
    }
    if (typer.sig !== sig) { typer.ph = 1; typer.sig = sig; typer.miss = 0; DS.write(0x03, 0x11); }
    else if (++typer.t > 5) { if (++typer.miss > 3) { typer = null; B.say("書きこめませんでした"); } else typer.ph = 0; }
  }

  // ---- 値が届くたび ----
  var savedT = 0, wasInput = false;
  function update(V, first) {
    if (first) battle = null; var m = V.map, sz = mapSize(m), bt = battleNow(V), f = bt ? foes(V) : null;
    // 戦闘：始まったら出会った敵を数え，HP が 0 になった敵を「倒した」に数える
    if (bt && f.list.length) {
      quiet = 0;
      if (!battle) { battle = { slot: {}, alive: {}, ids: {} }; f = foes(V); }
      f.list.forEach(function (e) {
        if (battle.alive[e.s] && !e.ran && (e.dead || e.hp === 0)) { save.kills[e.id] = (save.kills[e.id] || 0) + 1; persist(); }
        if (!battle.ids[e.id]) { battle.ids[e.id] = 1; save.seen[e.id] = (save.seen[e.id] || 0) + 1; persist(); }
        battle.slot[e.s] = e.id; battle.alive[e.s] = !e.dead && e.hp > 0;
      });
    } else if (battle && ++quiet >= 3) { battle = null; peek = false; B.battleEnd(); }
    // 町から世界地図を見たときの現在地
    if (m === 1 && !bt && !battle && V.px < sz[0] && V.py < sz[1]) save.lastWorld = { x: V.px, y: V.py };
    UT.update(V, first);
    // ふっかつのじゅもん：つなぎ合わせた読みが 4 回（約 0.4 秒）変わらなかったら控える（表示の途中を拾わないため）
    var at = atInput(V); if (at && !wasInput) { tab = 4; pwSel = 0; peek = false; } wasInput = at; typeStep(V); if (at) return;
    mergePw(visiblePw(V)); if (acc.length >= 2 && tab !== 4 && !(save.pw.length && save.pw[0].s.indexOf(acc.join("")) === 0)) { tab = 4; pwSel = 0; }
    var pw = pwString();
    if (pw && pw === pwCand) pwCount++; else { pwCand = pw; pwCount = pw ? 1 : 0; }
    if (pw && pwCount === 4) {
      var last = save.pw[0], now = Date.now();
      if (!(last && last.s === pw)) {        // 同じものは重ねて控えない
        var p0 = ch(V, 0), e = { s: pw, t: now, lv: p0.lv, g: V.gold || 0, m: m };
        if (last && pw.indexOf(last.s) === 0 && now - last.t < 120000) save.pw[0] = e;      // 途中で止まっていた続き
        else save.pw.unshift(e);
        if (save.pw.length > 50) save.pw.length = 50;
        persist(); pwSel = 0; tab = 4; guide = false; savedT = 90; DS.buzz(60);
      }
    }
  }

  // ---- ちず ----
  function nearest(px, py) {
    var best = null, bd = 1e9;
    PLACES.forEach(function (p) { var d = Math.abs(p.x - px) + Math.abs(p.y - py); if (d < bd) { bd = d; best = p; } });
    return best;
  }
  function compass(px, py) {
    var dx = px - HOME.x, dy = py - HOME.y, s = "ローレシアから";
    if (!dx && !dy) return "ローレシアのしろ";
    if (dy) s += (dy < 0 ? " きた" : " みなみ") + Math.abs(dy);
    if (dx) s += (dx < 0 ? " にし" : " ひがし") + Math.abs(dx);
    return s;
  }
  // 世界地図（16 画素/マス）は 1024 画素ずつ 16 枚．見えている所だけ読み込み，古いものは捨てる
  var chunks = {}, chunkUse = 0;
  function chunk(r, c) {
    var k = r + "_" + c, e = chunks[k];
    if (!e) {
      e = chunks[k] = new Image(); e.src = "assets/world/" + k + ".png";
      var keys = Object.keys(chunks);
      if (keys.length > 6) { keys.sort(function (a, b) { return (chunks[a].used || 0) - (chunks[b].used || 0); }); delete chunks[keys[0]]; }
    }
    e.used = ++chunkUse; return e;
  }
  var mapImgs = {}, MY = 42;
  function mapImg(m) {
    var e = mapImgs[m];
    if (!e) { e = mapImgs[m] = new Image(); e.src = "assets/maps/" + m + ".png"; }
    return e;
  }
  function deep(m) { var k = kindOf(m); return (k === "cave" || k === "tower" || m === 22) && m !== 2 && m !== 4; }      // 洞窟・塔・大きな敵の城
  function kindOf(m) { return m === 3 || m === 6 || m === 9 || m === 15 || m === 52 || m === 0 || m === 22 ? "castle" : m >= 5 && m <= 21 ? "town" : m >= 25 && m <= 43 || m === 64 ? "hokora" : m >= 73 ? "tower" : "cave"; }
  function ship(x, y, s) {      // 船（自作）
    var g = DS.g; g.save(); g.translate(x, y + Math.sin(DS.tick * 0.12) * 0.7); g.scale(s, s); g.lineJoin = "round"; g.strokeStyle = "#1c1008"; g.lineWidth = 1.6; g.fillStyle = "#a86030"; g.beginPath(); g.moveTo(-7, 1); g.lineTo(7, 1); g.lineTo(4.6, 5.6); g.lineTo(-4.6, 5.6); g.closePath(); g.stroke(); g.fill(); g.fillStyle = "#fffdf0"; g.beginPath(); g.moveTo(-0.4, -8); g.quadraticCurveTo(6.6, -4, 5.6, 0); g.lineTo(-0.4, 0); g.closePath(); g.stroke(); g.fill(); g.beginPath(); g.moveTo(-1.6, -6); g.quadraticCurveTo(-5.4, -3, -5, 0); g.lineTo(-1.6, 0); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  function lore() { var k = UT.spoil() ? "h" : "", i; if (k) for (i = 0; i < PLACES.length; i++) k += UT.hides(placeKey(PLACES[i].ms[0])) ? 0 : 1; return k; }      // 伏せている名前の組（作り置きの絵の名前に足す）
  function icons(u, big) {
    var list = []; PLACES.forEach(function (p) {
      var x = (p.x + 0.5) * u, y = (p.y + 0.5) * u, n = kindOf(p.ms[0]), z = K.size(n), s = (big ? 13 : 8.6) / Math.max(1, z[0], z[1]) * (n === "hokora" ? 0.8 : 1), nm = placeName(p.ms[0]), plain = nm === "ほこら"; K.sticker(n, x, y, s, { edge: big ? 1.3 : 1, color: "#101c48", flat: true });
      list.push({ x: x, y: y, s: plain && !big || UT.hides(placeKey(p.ms[0])) ? "" : nm, dup: plain, r: big ? 6.5 : 4.4, must: n === "castle" || n === "town", z: plain ? 8 : big ? 10 : 8.4, mx: 86 });
    }); return list;
  }
  function lead() { return "p0"; }
  function here(V) { return { x: V.map === 1 ? V.px : save.lastWorld.x, y: V.map === 1 ? V.py : save.lastWorld.y }; }
  function heading(dx, dy, x, y, w) { var a = [], i; if (dy) a.push([dy < 0 ? "きた" : "みなみ", Math.abs(dy)]); if (dx) a.push([dx < 0 ? "にし" : "ひがし", Math.abs(dx)]); for (i = 0; i < a.length; i++) { var xx = a.length > 1 ? x + w * (0.27 + i * 0.5) : x + w / 2; B.serif(a[i][0], xx - 1, y, 9.6, C.sub, "right", 24); var far = a[i][1] > 99; K.num(a[i][1], xx + 1, y + (far ? 2.6 : 1), far ? 0.9 : 1.333, C.red); } }      // 3 けた（ハーゴンの神殿のあたりなど）は，枠からはみ出さないように縮める
  function drawBook(V) {      // ぜんたい：見開きの世界地図と，3 人のページ
    var g = DS.g, h = here(V), known = V.map !== 1 && !!mapSize(V.map), x = 214, w = 102, u = 200 / 256, ms = party(V); cover(); B.frame(6, 6, 200, 200); if (DS.img.atlas && DS.img.atlas.width) g.drawImage(DS.img.atlas, 6, 6, 200, 200);
    B.layer("names" + lore(), 6, 6, 200, 200, function () { B.labels(icons(u, false), 0, 0, 200, 200); }); if ((V.flags & 2) && !(V.flags & 4)) ship(6 + (V.shipx + 0.5) * u, 6 + (V.shipy + 0.5) * u, 0.9);
    B.hero(6 + (h.x + 0.5) * u, 6 + (h.y + 0.5) * u, 1, lead()); DS.hit("zoom", 6, 6, 200, 200);
    B.page(x, 3, w, 206, "side", 11); B.column(ms, x + 6, 8, w - 12, 33); var y = 8 + 33 * Math.max(1, ms.length) + 1; B.rule(x + 6, y, w - 12); y += 3;
    var dx = h.x - HOME.x, dy = h.y - HOME.y; K.fitx("ローレシアの城から", x + w / 2, y, 8.8, C.sub, "center", w - 12); if (!dx && !dy) B.serif("ローレシアのしろ", x + w / 2, y + 12, 10, C.ink, "center", w - 12); else heading(dx, dy, x + 4, y + 11.4, w - 8); y += 27;
    if (V.flags & 2) { B.rule(x + 6, y - 1, w - 12); ship(x + 13, y + 9, 0.9); if (V.flags & 4) B.serif("船に のっている", x + 24, y + 5, 9.6, C.blue, "left", 72); else { K.fitx("ふね", x + 24, y + 1.4, 8.8, C.sub, "left", 26); heading(V.shipx - h.x, V.shipy - h.y, x + 4, y + 13, w - 8); } y += 27; }
    if (ms.length < 3) { B.rule(x + 6, y - 1, w - 12); K.fitx("ちかくの 場所", x + 8, y + 1.4, 8.8, C.sub, "left", 88); var nr = nearest(h.x, h.y); if (nr) B.serif(UT.hides(placeKey(nr.ms[0])) ? "？？？" : placeName(nr.ms[0]), x + w / 2, y + 12, 10, C.ink, "center", w - 12); }
    B.rule(x + 6, 177.6, w - 12); K.num("G", x + 7, 180.4, 1, C.sub); K.num(V.gold || 0, x + w - 7, 180.4, 1, "#8a6000", { al: "right" }); if (known) B.plate("here", x + 6, 190.6, w - 12, 16, "いまの 場所へ"); else B.plate("zoom", x + 6, 190.6, w - 12, 16, "ひろげて 見る");
  }
  function foot(s, btns) { var g = DS.g, x = W - 4, i; g.fillStyle = K.grad(g, 0, 195, 0, 214, [C.cover, C.cover2]); g.fillRect(0, 195, W, 19); g.fillStyle = C.gold; g.fillRect(0, 194.4, W, 0.9); for (i = btns.length - 1; i >= 0; i--) { x -= btns[i][2]; B.plate(btns[i][0], x, 196.6, btns[i][2] - 3, 15.4, btns[i][1]); } K.fitx(s, 7, 199, 11, C.btnInk, "left", x - 12, true); }
  function drawMap(V) {
    var g = DS.g, m = V.map, known = !!mapSize(m) && m !== 1, world = !known || showWorld, h = here(V), mh = 195 - MY;
    if (world && zoom === 2) return drawBook(V);
    if (world && zoom === 1) {      // ひろく：描いた地図を画面いっぱいに
      var s = 1000 / 3, u = s / 256, ox = Math.round(Math.max(0, Math.min(s - W, (h.x + 0.5) * u - W / 2)) * 3) / 3, oy = Math.round(Math.max(0, Math.min(s - mh, (h.y + 0.5) * u - mh / 2)) * 3) / 3;
      B.box(0, MY, W, mh, function () { if (DS.img.atlasL && DS.img.atlasL.width) g.drawImage(DS.img.atlasL, -ox, MY - oy, s, s); B.layer("namesL" + lore(), -ox, MY - oy, s, s, function () { B.labels(icons(u, true), 0, 0, s, s); }); if ((V.flags & 2) && !(V.flags & 4)) ship((V.shipx + 0.5) * u - ox, MY + (V.shipy + 0.5) * u - oy, 1.2); B.hero((h.x + 0.5) * u - ox, MY + (h.y + 0.5) * u - oy, 1, lead()); });
    } else if (world) {             // ちかく：ゲームの絵そのまま
      var sx = Math.max(0, Math.min(4096 - W, h.x * 16 + 8 - W / 2)), sy = Math.max(0, Math.min(4096 - mh, h.y * 16 + 8 - mh / 2));
      B.box(0, MY, W, mh, function () {
        for (var r = Math.floor(sy / 1024); r <= Math.floor((sy + mh - 1) / 1024); r++) for (var c = Math.floor(sx / 1024); c <= Math.floor((sx + W - 1) / 1024); c++) {
          var im = chunk(r, c); if (!im.naturalWidth) continue; var ax = Math.max(sx, c * 1024), ay = Math.max(sy, r * 1024), bx = Math.min(sx + W, c * 1024 + 1024), by = Math.min(sy + mh, r * 1024 + 1024); g.drawImage(im, ax - c * 1024, ay - r * 1024, bx - ax, by - ay, ax - sx, MY + ay - sy, bx - ax, by - ay);
        }
        PLACES.forEach(function (p) { if (UT.hides(placeKey(p.ms[0]))) return; var qx = p.x * 16 - sx, qy = MY + p.y * 16 - sy; if (qx < -40 || qx > W + 8 || qy < MY - 20 || qy + 31 > 195) return; B.sign(placeName(p.ms[0]), qx + 8, qy + 17, 10); });
        if ((V.flags & 2) && !(V.flags & 4)) ship(V.shipx * 16 + 8 - sx, MY + V.shipy * 16 + 8 - sy, 1.6); B.hero(h.x * 16 + 8 - sx, MY + h.y * 16 + 13 - sy, 1.333, lead());
      });
    }
    if (world) { DS.hit("zoom", 0, MY, W, mh); foot(known ? "せかいちず" : compass(h.x, h.y), (known ? [["here", "いまの 場所へ", 84]] : []).concat([["zoom", zoom === 1 ? "ちかくを 見る" : "せかいを 見る", 88]])); B.strip(party(V)); return; }
    // 町・城・洞窟・塔の全体図
    cover(); var img = mapImg(m), sz = mapSize(m), mw = sz[0] * 16, mhh = sz[1] * 16, fit = Math.min((W - 12) / mw, (mh - 10) / mhh), sc = zoom === 0 ? 1 : Math.min(1.667, fit); if (fit >= 1) sc = Math.min(1.667, fit); var vw = Math.min(mw, W / sc), vh = Math.min(mhh, mh / sc), x0 = Math.max(0, Math.min(mw - vw, V.px * 16 + 8 - vw / 2)), y0 = Math.max(0, Math.min(mhh - vh, V.py * 16 + 8 - vh / 2)), ox2 = (W - vw * sc) / 2, oy2 = MY + (mh - vh * sc) / 2;
    B.frame(ox2, oy2, vw * sc, vh * sc); B.box(0, MY, W, mh, function () { if (img && img.naturalWidth) { g.imageSmoothingEnabled = sc < 1; if (g.imageSmoothingQuality) g.imageSmoothingQuality = "high"; g.drawImage(img, x0, y0, vw, vh, ox2, oy2, vw * sc, vh * sc); g.imageSmoothingEnabled = false; } B.hero(ox2 + (V.px * 16 + 8 - x0) * sc, oy2 + (V.py * 16 + 13 - y0) * sc, Math.max(1, Math.min(1.333, sc)), lead()); });
    if (UT.spoil() && deep(m)) { cover(); UT.lid(30, MY + 10, 260, 134, "この 地図は ふせてあります"); fit = 1; }
    DS.hit("zoom", 0, MY, W, mh); foot(mapName(m), (fit < 1 ? [["zoom", zoom === 0 ? "ぜんたいを 見る" : "ちかくを 見る", 88]] : []).concat([["world", "せかいちず", 76]])); B.strip(party(V));
  }

  // ---- つよさ ----
  var CREST = ["たいよう", "ほし", "つき", "みず", "いのち"];        // $0112 のビット 0〜4．絵は字形 $5A〜$5E
  // 紋章のてびき（自分の言葉で短く．出典は NOTES.md）
  var HINT = ["炎のほこら（南東の小島）の床を調べる", "大灯台の上の階で，道案内の老人について行った先", "デルコンダルの城で，王様の魔物に勝つ",
              "ムーンペタの町の地下（ろうやのカギが要る）", "ロンダルキアへの洞窟の中"];
  var KEYS = ["きんのカギ", "ぎんのカギ", "ろうやのカギ", "すいもんのカギ"], KEYC = ["#e0a010", "#8c9cb0", "#8a5a30", "#2c88c8"];
  function sheets(V, key, hh, fn) { cover(); B.strip(party(V)); for (var c = 0; c < 3; c++) { var x = 3 + c * 105.3, p = ch(V, c); B.page(x, 45, 103.4, hh, key + c, 5 + c * 3); if (!p.on) { B.serif("？", x + 52, 45 + hh / 2 - 32, 34, C.sub, "center", 60); K.fitx("まだ 仲間に いない", x + 52, 45 + hh / 2 + 12, 10, C.sub, "center", 92); continue; } fn(p, c, x + 7, 89.4); } }
  function key(x, y, col, on) { var g = DS.g; g.save(); g.globalAlpha = on ? 1 : 0.25; g.strokeStyle = on ? "#1c1408" : "#40485c"; g.lineWidth = 4.4; for (var i = 0; i < 2; i++) { if (i) { g.strokeStyle = on ? col : "#70788c"; g.lineWidth = 2.4; } g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.moveTo(x + 3.2, y); g.lineTo(x + 12.4, y); g.moveTo(x + 9, y); g.lineTo(x + 9, y + 3.6); g.moveTo(x + 12, y); g.lineTo(x + 12, y + 3.6); g.stroke(); } g.restore(); }
  function drawStatus(V) {
    var g = DS.g, c; if (guide) return drawGuide(V);
    sheets(V, "st", 132, function (p, c, x, w) {
      [["ちから", p.str], ["すばやさ", p.agi], ["こうげき力", p.atk], ["しゅび力", p.def]].forEach(function (r, i) { var y = 49 + i * 15.6, big = i > 1; K.fitx(r[0], x, y, 10.5, big ? C.ink : C.sub, "left", 56, big); K.num(r[1], x + w, y, 1.333, big ? C.red : C.ink, { al: "right" }); B.rule(x, y + 12.8, w); });
      K.fitx("さいだい", x, 113, 9, C.sub, "left", 34); K.num(p.mhp, x + 62, 113.4, 1, C.green, { al: "right" }); K.num(p.mmp, x + w, 113.4, 1, C.blue, { al: "right" }); B.rule(x, 124, w);
      K.fitx("けいけん", x, 127, 9.5, C.sub, "left", 36); K.num(p.exp, x + w, 127.4, 1, C.ink, { al: "right" }); K.fitx("つぎのレベルまで", x, 140, 9.5, C.sub, "left", w); K.num(p.next < 0 ? "‥" : p.next, x + w, 151.4, 1.333, "#8a6000", { al: "right" }); B.gauge(x, 165, w, 7.4, p.exp - p.lo, Math.max(1, p.hi - p.lo), "#c88400", "#ffe070");
    });
    B.page(3, 180, 314, 31, "own", 17); K.num("G", 9, 184, 1, C.sub); K.num(V.gold || 0, 64, 184, 1.333, "#8a6000", { al: "right" }); if (V.flags & 2) ship(18, 203, 0.8); K.fitx(V.flags & 2 ? "ふね あり" : "ふね まだ", 28, 198, 9, V.flags & 2 ? C.blue : C.sub, "left", 40);
    for (c = 0; c < 5; c++) crest(c, 74 + c * 20, 185, 18, (V.crest >> c) & 1); KEYS.forEach(function (k, i) { var got = hasItem(V, itemId(k)); if (got || !UT.spoil()) key(184 + i * 19, 194, KEYC[i], got); }); K.fitx("カギ", 214, 200.4, 7.6, C.sub, "center", 60); B.plate("guide", 260, 184, 53, 23, "てびき", false, 13);
  }
  function drawGuide(V) {
    var g = DS.g, n = 0, c; cover(); B.strip(party(V)); B.page(3, 45, 314, 166, "gd", 23); for (c = 0; c < 5; c++) n += (V.crest >> c) & 1; B.serif("もんしょうの てびき", 11, 48.6, 13, C.red, "left", 180); K.num(n + "/5", 254, 50, 1.333, C.red, { al: "right" }); B.plate("guide", 262, 47.4, 50, 16, "もどる");
    for (c = 0; c < 5; c++) { var on = (V.crest >> c) & 1, y = 66 + c * 23.4; crest(c, 11, y, 18, on); B.serif(CREST[c], 36, y + 4, 11.5, on ? C.blue : C.ink, "left", 50); if (on) B.serif("てにいれた！", 92, y + 4, 12, C.green, "left", 200); else if (UT.spoil()) K.fitx("手がかりは ふせてあります", 92, y + 5, 11, C.sub, "left", 210); else K.wrap(HINT[c], 92, y + (DS.sysW(HINT[c], 10) > 216 ? 0 : 5), 218, 10, C.ink, 11.4); B.rule(10, y + 21.6, 300); }
    if (!UT.spoil()) K.fitx(n >= 5 ? "5 つそろったら，海の真ん中のほこらへ" : "「やまびこのふえ」を吹くと，紋章のある場所ではこだまが返る", 12, 185.4, 10, C.blue, "left", 296); ship(20, 202, 0.8); K.fitx(V.flags & 2 ? "ふね あり" : UT.spoil() ? "ふね まだ" : "ふね：まだ（ルプガナの町で手に入る）", 32, 197, 10, C.ink, "left", 260);
  }

  // ---- どうぐ ----
  function drawItems(V) {
    var c; sheets(V, "it", 146, function (p, c, x, w) {
      var l = items(V, c); K.fitx("もちもの", x, 48, 9.5, C.sub, "left", 50); K.num(l.length + "/8", x + w, 48, 1, l.length >= 8 ? C.red : C.sub, { al: "right" }); B.rule(x, 59, w); if (!l.length) K.fitx("なし", x, 64, 11, C.sub, "left", 50);
      l.forEach(function (it, i) { var y = 61 + i * 16; if (it.eq) { K.rr(DS.g, x - 3, y + 1, 10, 11, 2); DS.g.fillStyle = C.red; DS.g.fill(); K.num("E", x - 2, y + 2.6, 1, "#fff"); } K.fitx(B.kn(D.items[it.id]) || "？", x + 10, y + 0.6, 11, C.ink, "left", w - 10, it.eq); B.rule(x, y + 14, w); });
    });
    K.card(4, 194, 312, 17, { c: C.paper, c2: C.paper2, r: 3, key: "gb" }); K.fitx("E＝そうび", 10, 197, 9.5, C.red, "left", 50); for (c = 0; c < 5; c++) crest(c, 100 + c * 17, 195.6, 12.6, (V.crest >> c) & 1); K.num("G", 226, 198, 1.333, C.sub); K.num(V.gold || 0, 308, 197, 1.333, "#8a6000", { al: "right" });
  }

  // ---- じゅもん ----
  function drawSpells(V) {
    cover(); B.strip(party(V));
    for (var k = 0; k < 2; k++) {
      var c = k + 1, p = party(V).filter(function (m) { return m.k === c; })[0], x = 3 + k * 158; B.page(x, 45, 156, 166, "sp" + k, 7 + k); if (!p) { B.serif("？", x + 78, 90, 34, C.sub, "center", 60); K.fitx("まだ 仲間に いない", x + 78, 136, 11, C.sub, "center", 130); continue; }
      K.artc(p.spr, x + 13, 57, 1); p.name(x + 25, 52, 1.333, C.ink); K.fitx("MP", x + 96, 52, 10, C.sub, "left", 18); K.num(p.mp, x + 149, 51, 1.333, C.blue, { al: "right" }); B.rule(x + 6, 67, 144); K.tag("たたかい", x + 7, 69.6, { w: 68, z: 9, bg: C.red }); K.tag("いどう", x + 81, 69.6, { w: 68, z: 9, bg: C.blue });
      [0, 1].forEach(function (field) { spellList(V, c, field).forEach(function (s, i) { var xx = x + 9 + field * 74, yy = 88 + i * 15.2; if (s.on) K.fitx(B.kn(D.spells[s.id]) || "？", xx, yy, 11, C.ink, "left", 66, true); else K.fitx("‥‥", xx, yy, 10, "#a8a896", "left", 40); B.rule(xx - 2, yy + 13, 68); }); });
    }
  }

  // ---- ふっかつのじゅもん ----
  // ゲームと同じ 3・3・4 字（5 行目だけ＋2 字）で書く．st(i) → "ok" 入力ずみ，"next" つぎの字，"bad" まちがい，"" ふつう
  function sheet(s, len, y0, lh, st) {
    var g = DS.g, i, w = 21, pen = null, z = lh > 21 ? 19 : 17;
    for (i = 0; i < len; i++) {
      var r = Math.min(4, i / 10 | 0), k = i - r * 10, x = 19 + k * w + (k > 2 ? 9 : 0) + (k > 5 ? 9 : 0) + (k > 9 ? 9 : 0), y = y0 + r * lh, q = st ? st(i) : "", c = C.ink;
      if (q === "next" || q === "bad") { K.rr(g, x - 0.5, y - 1.5, w - 1, lh - 1, 3); g.fillStyle = q === "bad" ? "#ffb0a0" : "#ffe070"; g.fill(); g.strokeStyle = q === "bad" ? C.red : "#c88400"; g.lineWidth = 1.2; g.stroke(); } if (q === "ok") c = C.green; if (q === "bad") c = C.red;
      g.fillStyle = q === "ok" ? "rgba(28,116,52,.75)" : C.line; g.fillRect(x + 1.5, y + lh - 3.6, w - 4, q === "ok" ? 1.6 : 0.8); if (s[i]) B.serif(s[i], x + w / 2 - 0.5, y - 0.5, z, c, "center", w); else if (!pen) pen = [x + 6, y + lh - 6];
    }
    return pen;
  }
  function quill(x, y) {
    var g = DS.g; g.save(); g.translate(x + Math.sin(DS.tick * 1.3) * 1.6, y + Math.cos(DS.tick * 1.7) * 1.2); g.rotate(-0.12); g.scale(0.8, 0.8); g.shadowColor = "rgba(10,16,60,.45)"; g.shadowBlur = 4; g.shadowOffsetX = 3; g.shadowOffsetY = 3;
    g.fillStyle = "#e8f0ff"; g.beginPath(); g.moveTo(5, -7); g.quadraticCurveTo(10, -34, 40, -50); g.quadraticCurveTo(39, -22, 13, -7); g.closePath(); g.fill(); g.shadowColor = "transparent"; g.strokeStyle = "#5078c0"; g.lineWidth = 0.9; g.stroke(); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, -22, 36, -46); g.stroke(); for (var i = 0; i < 5; i++) { g.beginPath(); g.moveTo(11 + i * 5, -17 - i * 6); g.lineTo(18 + i * 5, -17 - i * 5); g.stroke(); }
    g.fillStyle = "#1c2444"; g.beginPath(); g.moveTo(0, 0); g.lineTo(3, -8); g.lineTo(6.5, -6); g.closePath(); g.fill(); g.restore();
  }
  function drawPassword(V) {
    var g = DS.g, n = save.pw.length, at = atInput(V), told = acc.join(""), live = acc.length >= 2 && savedT <= 0 && !at && !(n && save.pw[0].s.indexOf(told) === 0), shut = UT.pwShut(), i; cover(); if (savedT > 0) savedT--; pwSel = Math.max(0, Math.min(n - 1, pwSel));
    var e = save.pw[pwSel], c = at && e ? check(V, e.s) : null; B.page(4, 5, 312, 142, "pw", 15); g.strokeStyle = C.gold; g.lineWidth = 0.9; g.strokeRect(8.5, 9.5, 303, 133);
    B.serif(live ? "じゅもんを 書きとめ中…" : c ? c.bad >= 0 ? (c.bad + 1) + " 文字目が ちがいます！" : "この じゅもんを 入れよう" : "ふっかつのじゅもん", 17, 13, 14, c && c.bad >= 0 ? C.red : C.blue, "left", 196);
    if (live && shut) UT.lid(14, 32, 292, 106, told.length + " 文字目まで 書きとめました"); else if (live) { var pen = sheet(told, Math.max(told.length, 20), 34, 21, null); if (pen) quill(pen[0], pen[1]); }
    else if (!e) { K.artc("castle", 276, 38, 1.333); K.wrap("まだ控えがありません．\n王様などに話しかけて「ふっかつのじゅもん」を聞くと，画面に出た呪文をここに自動で控えます．", 20, 62, 280, 12, C.ink, 18); }
    else {
      DS.sys(stamp(e.t), 306, 12.4, 9, C.sub, "right"); K.fitx(pwSel === 0 ? "いちばん新しい控え" : pwSel + " つ前", 306, 22.6, 8.5, C.sub, "right", 90);
      if (shut) UT.lid(14, 33, 292, e.s.length <= 40 ? 91 : 106, "ふれている 間だけ 見えます", true); else sheet(e.s, e.s.length, 34, 21, c ? function (i) { return i === c.bad ? "bad" : i < c.n ? "ok" : i === c.n && c.bad < 0 ? "next" : ""; } : null);
      if (e.s.length <= 40) { K.fitx("このときの つよさ", 17, 128, 9, C.sub, "left", 84); K.fitx("レベル", 116, 128, 9, C.sub, "left", 34); K.num(e.lv, 168, 128, 1, C.ink, { al: "right" }); K.fitx("G", 186, 128, 9, C.sub, "left", 10); K.num(e.g, 240, 128, 1, C.ink, { al: "right" }); K.num(e.s.length, 284, 128, 1, C.ink, { al: "right" }); K.fitx("もじ", 288, 128, 9, C.sub, "left", 20); }
      if (savedT > 0) { var a = Math.min(1, (90 - savedT) / 7), z = 1 + (1 - a) * 1.6; g.save(); g.globalAlpha = Math.min(1, savedT / 8) * a; g.translate(270, 100); g.scale(z, z); K.stamp("控えた", 0, 0, 25, "#c01c0c", -0.22, 15); g.restore(); if (savedT > 60) for (i = 0; i < 6; i++) { var an = i * 1.047 + 0.4, d = 28 + (90 - savedT) * 0.7; K.glint(270 + Math.cos(an) * d, 100 + Math.sin(an) * d * 0.7, 5 * (savedT - 60) / 30, "#ffb818"); } }
    }
    if (at && e) {
      if (typer) { B.page(4, 150, 312, 61, "typ", 17); B.serif("書きこんでいます", 160, 155, 15, C.ink, "center", 200); B.gauge(30, 175, 260, 11, c.n, e.s.length, "#c88400", "#ffe070"); K.fitx("さわると 止まります", 160, 192, 10, C.sub, "center", 200); DS.hit("typestop", 0, 148, W, 66); }
      else { var pl = K.pulse(16); K.btn("type", 6, 152, 206, 57, c.bad >= 0 ? "直して 書きこむ" : "かわりに 書きこむ", true, { on: pl > 0.5 ? "#fff0b0" : "#ffe08a", on2: "#e09a20", line: "#7a3a08", z: 19 }); B.plate("pwprev", 218, 152, 98, 27, "あたらしい控え"); B.plate("pwnext", 218, 182, 98, 27, "ふるい控え"); }
      return;
    }
    var top = Math.max(0, Math.min(Math.max(0, n - 3), pwSel - 1)), sl = savedT > 0 ? Math.max(0, 1 - (90 - savedT) / 9) : 0; B.page(4, 150, 246, 61, "pwl", 17); if (!n) K.fitx("控えた じゅもんが ここに ならびます", 127, 174, 11, C.sub, "center", 220);
    B.box(4, 150, 246, 61, function () { for (i = 0; i < 3 && top + i < n; i++) { var k = top + i, p = save.pw[k], y = 153 + i * 18.6 - (top === 0 ? sl * 18.6 : 0), on = k === pwSel; if (on) { K.rr(g, 8, y, 238, 17.6, 3); g.fillStyle = "rgba(255,210,80,.85)"; g.fill(); } DS.sys(stamp(p.t).slice(5), 13, y + 4, 10, on ? C.red : C.sub); B.serif(shut ? "＊＊＊ ＊＊＊ ＊＊＊＊" : p.s.slice(0, 3) + " " + p.s.slice(3, 6) + " " + p.s.slice(6, 10) + "…", 84, y + 2.4, 12, on ? C.ink : C.sub, "left", 158); DS.hit("pw:" + k, 8, y, 238, 18.6); } });
    if (n) { K.fitx("控え", 285, 150, 9.5, "#ffe8a8", "center", 50, true); K.num(n, 285, 161, 1.667, "#fff", { al: "center", sh: "#050e30" }); } B.plate("pwprev", 254, 178, 30, 32, "▲"); B.plate("pwnext", 286, 178, 30, 32, "▼");
  }

  // ---- ずかん ----
  function drawMons(V) {
    var N = D.mons.length - 1, pages = Math.ceil(N / B.PER) || 1; page = Math.max(0, Math.min(pages - 1, page)); cover(); B.strip(party(V));
    B.bestiary({ hide: UT.spoil(), n: N, page: page, sel: sel - 1, name: function (i) { return D.mons[i + 1].n; }, spr: function (i) { return "m" + (i + 1); }, seen: function (i) { return save.seen[i + 1] || 0; }, kills: function (i) { return save.kills[i + 1] || 0; },
      rows: function (i) { var m = D.mons[i + 1] || {}; return [["HP", m.hp], ["こうげき", m.atk], ["しゅび", m.def], ["すばやさ", m.agi]]; } });
  }

  // ---- たたかい ----
  // 1 回のダメージのめやす：（こうげき力−しゅび力÷2）の 0.4〜0.6 倍（verify_damage.py で実測．会心は別）
  function drawBattle(V) {
    var f = foes(V), ms = party(V), able = ms.filter(function (p) { return p.alive; }), big = 0, gs = [], by = {}, m = V.map;
    f.list.forEach(function (e) {
      var mn = D.mons[e.id], av = 0, hp = e.dead ? 0 : e.hp, q = by[e.id]; if (!q) { q = by[e.id] = { n: mn.n, spr: "m" + e.id, list: [] }; gs.push(q); } able.forEach(function (p) { av += Math.max(0.5, (p.atk - mn.def / 2) * 0.5); }); av = able.length ? av / able.length : 0;
      var h = hp > 0 && av > 0 ? Math.ceil(hp / av) : 0; big += h; q.list.push({ hp: hp, max: Math.max(mn.hp, hp), hits: h });
    });
    B.battle({ groups: gs, members: ms, kind: m === 1 ? V.flags & 4 ? "sea" : "field" : m <= 24 || m >= 52 && m <= 54 || m >= 68 && m <= 72 ? "castle" : "cave", time: "day", big: big, note: "ふつうの こうげき" });
  }

  // ---- 宴（utage.js）に渡す，いまの様子 ----
  var ROWS = ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ", "らりるれろわをんっゃゅょアイオカ", "キクコサシスタテトナウヌハヒフホ", "マミムメモラルレロン\u0000\u0000\u0000\u0000\u0000 ",
              "EGHLMPVX。、\u0000\u0000゛゜？！", "「＊▶▼：‥\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000ー", "じだぶド\u0000ABCDFッ\u0000ど"], held = [];
  function letter(b) { var c = (ROWS[b >> 4] || "").charAt(b & 15); return c === "\u0000" ? "" : c; }
  function message(V) { if (!V.bm) return undefined; var o = [], r, i, s; for (r = 0; r < 11; r++) { for (s = "", i = 0; i < 32; i++) s += letter(V.bm[r * 32 + i]); s = s.replace(/[゛゜ ]/g, ""); if (s) o.push(s); } return UT.base(o.join("\n")); }      // 戦いの文（画面の並び $2220〜 の 11 行．濁点は別の行なので落とす）
  function nameOf(V, c) { var s = ""; for (var i = 0; i < 4; i++) s += letter(V["n" + c + "_" + i]); return B.kn(s.replace(/゛/g, "\u3099").replace(/゜/g, "\u309a").normalize("NFC").trim()); }
  function scan(V) {
    var m = V.map, ms = party(V), its = {}, eq = "", full = false, k; if (atInput(V) || !ms.length || ms[0].k !== 0 || !ms[0].mhp || !(V.lv0 >= 1 && V.lv0 <= 50) || !mapSize(m)) return { ok: false };
    if (battle && battleNow(V)) held = foes(V).list.map(function (e) { return { k: e.s, id: e.id, hp: e.rest }; }); k = kindOf(m);
    ms.forEach(function (p) { var l = items(V, p.k); if (l.length >= 8) full = true; l.forEach(function (it) { its[it.id] = (its[it.id] || 0) + 1; if (it.eq) eq += p.k + ":" + it.id + ","; }); });
    return { ok: true, gold: V.gold, x: V.px, y: V.py, wrap: m === 1 ? 256 : 0, items: its, eq: eq, full: full, msg: battle ? message(V) : V.bm && "", bt: battle ? held : null,
      g: ms.map(function (p) { return { id: p.k, nm: nameOf(V, p.k), lv: p.lv, ex: p.exp, hp: p.hp, mhp: p.mhp, mp: p.mp, mmp: p.mmp, on: p.alive, ps: p.alive && p.poison, cls: 0, sp: p.k ? spellList(V, p.k, 0).concat(spellList(V, p.k, 1)).filter(function (s) { return s.on; }).map(function (s) { return D.spells[s.id]; }) : [] }; }),
      pl: { key: m, name: placeName(m), v: placeKey(m), kind: m === 1 ? "world" : m === 2 || m === 4 ? "castle" : k } };
  }
  var BOSS = { 70: 1, 75: 1, 77: 1, 78: 1, 79: 1, 80: 1, 81: 1, 82: 1 }, SLIME = { 1: 1, 6: 1, 8: 1, 48: 1, 66: 1 }, KEYITEM = [14, 15, 27, 32, 35, 36, 37, 38, 39, 41, 42, 43, 44, 45, 46, 50, 55, 56, 57, 58];
  function foeOf(i) { return { n: B.kn((D.mons[i] || { n: "？" }).n), spr: "m" + i }; }
  function short(l) { return l.map(function (q) { return [q[0], foeOf(q[0]).n, q[1]]; }); }
  UT.start({ key: "dq2_utage", pw: true, read: scan, boss: BOSS, slime: SLIME, heal: 60, item: function (n) { return B.kn(D.items[n]) || "？"; }, gear: function (n) { return n > 0 && n < 36; }, keyItem: function (n) { return KEYITEM.indexOf(n) >= 0; }, foe: foeOf, parts: { cover: cover, page: B.page, serif: B.serif, rule: B.rule, C: C, kn: B.kn, plate: B.plate },
    cells: UTD.cells({ boss: BOSS, heal: true, party: true, poison: true, sleep: true, metal: [48, 66], foes: short([[2, 0], [3, 0], [4, 0], [7, 0], [8, 1], [16, 1], [18, 1], [22, 1], [28, 2], [42, 2], [44, 2]]) }), odai: UTD.odai({ slime: SLIME }) });

  DS.start({
    assets: { font: "assets/font.png", atlas: "assets/atlas.png", atlasL: "assets/atlas_l.png", art: "assets/art.png" },
    font: { rows: ROWS,
            daku: "above", dakuIdx: 0x6A, handakuIdx: 0x6B,
            alias: { "リ": "り", "ヘ": "へ", "?": "？", "!": "！", ":": "：", "　": " ", "…": "‥" } },
    init: function (V) {
      var d = { map: 1, px: HOME.x, py: HOME.y, gold: 0, crest: 0, flags: 0, shipx: 0, shipy: 0, spb: 0, spf: 0, bflag: 0, bank: 6 }, k, c;
      for (c = 0; c < 3; c++) ["st", "mhp", "mmp", "exl", "exh", "str", "agi", "atk", "def", "hp", "mp", "lv"].forEach(function (n) { d[n + c] = 0; });
      for (k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("demo")) {       // 画面確認用の仮の記録（?demo=1）
        save = { seen: { 1: 5, 2: 3, 4: 2, 14: 1, 17: 1 }, kills: { 1: 9, 2: 3, 17: 2 }, lastWorld: { x: 200, y: 56 },
                 pw: [{ s: "あいうえおかきくけこさしすせそたちつ", t: 1798300800000, lv: 1, g: 0, m: 6 },
                      { s: "なにぬねのはひふへほまみむめもやゆよらりるれろわあいうえおかきくけこさしすせそたちつてとなにぬねのはひふ", t: 1798214400000, lv: 12, g: 1234, m: 12 }] };
        persist = function () {};
      }
    },
    update: update,
    draw: function (g, V) {
      var bt = inBattle() && !peek;
      if (bt) drawBattle(V); else [drawMap, drawStatus, drawItems, drawSpells, drawPassword, drawMons, UT.draw][tab](V);
      B.tabs(TABS, bt ? -1 : tab); UT.over(bt); B.toast();
    },
    tap: function (id) {
      var V = DS.V, bt = inBattle(); if (UT.tap(id)) return;
      if (id && id.indexOf("tab:") === 0) { var t = +id.slice(4); if (bt && peek && t === tab) peek = false; else { tab = t; if (bt) peek = true; } return; }
      if (bt && !peek) return;
      if (bt && peek && !id) { peek = false; return; }
      if (id === "zoom") zoom = V.map === 1 || showWorld || !mapSize(V.map) ? (zoom + 2) % 3 : zoom === 0 ? 2 : 0;
      else if (id === "world") { showWorld = true; zoom = 2; }
      else if (id === "here") { showWorld = false; zoom = 2; }
      else if (id === "guide") guide = !guide;
      else if (id === "pgprev" || id === "pgnext") { var pn = Math.max(1, Math.ceil((D.mons.length - 1) / B.PER)); page = (page + (id === "pgnext" ? 1 : pn - 1)) % pn; }
      else if (id === "type") { if (DS.ext && atInput(V) && save.pw[pwSel] && !typer) typer = { s: save.pw[pwSel].s, ph: 0, miss: 0, t: 0 }; }
      else if (id === "typestop") typer = null;
      else if (id && id.indexOf("pw:") === 0) pwSel = +id.slice(3);
      else if (id === "pwprev") pwSel = Math.max(0, pwSel - 1);
      else if (id === "pwnext") pwSel = Math.min(save.pw.length - 1, pwSel + 1);
      else if (id && id.indexOf("mon:") === 0) sel = +id.slice(4) + 1;
    },
    closed: function () { persist(); UT.flush(); }
  });
})();
