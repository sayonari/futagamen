/* ドラゴンクエストII 悪霊の神々 2画面目
 *  ちず     … 世界地図（256×256 マス）と現在地・足あと・船の位置・行ったことのある町や洞窟の名前．町や洞窟の中ではその場所の全体図
 *  つよさ   … 3 人ぶんのレベル・HP・MP・経験値・次のレベルまで・能力，ゴールド・紋章・船・カギ．「てびき」で紋章の集まり具合
 *  どうぐ   … 3 人ぶんの持ち物（E＝装備中）
 *  じゅもん … サマルトリアの王子とムーンブルクの王女が覚えた呪文（戦闘用／移動中用）
 *  ふっかつ … 王様などが言った「ふっかつのじゅもん」を自動で控える（日時つきの履歴）
 *  ずかん   … 出会った敵・倒した数・強さ
 *  戦闘中は自動で「たたかい」画面（敵 1 体ごとの HP，味方の HP・MP・状態）に切り替わる
 * 名前や数値の表（道具・敵・呪文・経験値・出入口）は build.py が ROM から作る assets/data.js（window.DQ2）を使う．
 * この中に書いてあるのは，場所の呼び名（マップ番号ごと），紋章のてびき，画面の文だけ．
 */
(function () {
  "use strict";
  var W = 320, H = 240, HEAD = 20, VIEW_Y = HEAD, VIEW_H = H - DS.TAB_H - HEAD;   // 表示域 y=20〜214（高さ 194）
  var D = window.DQ2 || { exp: [[0], [0], [0]], items: [""], mons: [null], spells: [""], sp: { sb: [], pb: [], sf: [], pf: [] }, places: [], maps: {}, world: [256, 256] };
  var TABS = ["ちず", "つよさ", "どうぐ", "じゅもん", "ふっかつ", "ずかん"];
  var q = function (k, d) { return +(DS.q.get(k) || d || 0); };
  var tab = q("tab"), zoom = q("zoom"), page = q("page"), sel = q("sel", 1), pwSel = q("pw"), guide = DS.q.get("guide") === "1";
  var showWorld = DS.q.get("world") === "1", peek = false;
  var HOME = { x: 214, y: 59 };      // ローレシアの城（世界地図上．出入口の表で確認）

  // 場所の呼び名（マップ番号 → 「名前 階」）．地名は build.py が ROM の文から読む．番号と場所の対応の確かめ方は NOTES.md
  var MAPN = D.mapn || { 1: "せかいちず" };
  function mapName(m) { return MAPN[m] || "？"; }
  function placeName(m) { return mapName(m).split(" ")[0]; }
  // 世界地図の入口（同じ場所に入口が 2 つある所はまとめる）
  var PLACES = [];
  D.places.forEach(function (p) {
    for (var i = 0; i < PLACES.length; i++) if (PLACES[i].x === p.x && PLACES[i].y === p.y) { PLACES[i].ms.push(p.m); return; }
    PLACES.push({ x: p.x, y: p.y, ms: [p.m] });
  });

  // ---- 保存するもの ----
  var save = DS.load("dq2_ds", { seen: {}, kills: {}, pw: [], visited: {}, lastWorld: { x: HOME.x, y: HOME.y } });
  var trails = {}, trailDirty = false, worldTrail = null;
  function persist() { DS.save("dq2_ds", save); }
  function mapSize(m) { return m === 1 ? D.world : D.maps[m]; }
  // 足あと（保存は 1 マス 1 ビット）
  function trail(m) {
    if (trails[m]) return trails[m];
    var sz = mapSize(m); if (!sz) return null;
    var t = new Uint8Array(sz[0] * sz[1]), s = DS.load("dq2_trail_" + m, null);
    if (s) { try { var bin = atob(s); for (var i = 0; i < t.length; i++) t[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1; } catch (e) {} }
    return (trails[m] = t);
  }
  function saveTrails() {
    if (!trailDirty) return; trailDirty = false;
    for (var m in trails) if (trails[m].dirty) {
      var t = trails[m], s = "";
      for (var i = 0; i < t.length; i += 8) { var b = 0; for (var k = 0; k < 8 && i + k < t.length; k++) if (t[i + k]) b |= 1 << k; s += String.fromCharCode(b); }
      DS.save("dq2_trail_" + m, btoa(s)); t.dirty = false;
    }
  }
  setInterval(saveTrails, 5000);
  // 世界地図の足あとは 1 マス 1 画素の絵にしておく（ひろく・ぜんたい表示で 65536 マスを毎回なぞらないため）
  function worldTrailCanvas() {
    if (worldTrail) return worldTrail;
    var t = trail(1), c = document.createElement("canvas"); c.width = D.world[0]; c.height = D.world[1];
    var x = c.getContext("2d"); x.fillStyle = "#f8d878";
    for (var i = 0; i < t.length; i++) if (t[i]) x.fillRect(i % D.world[0], (i / D.world[0]) | 0, 1, 1);
    return (worldTrail = c);
  }
  function step(m, x, y) {
    var sz = mapSize(m), t = trail(m); if (!t || x >= sz[0] || y >= sz[1]) return;
    var i = y * sz[0] + x; if (t[i]) return;
    t[i] = 1; t.dirty = true; trailDirty = true;
    if (m === 1) { var c = worldTrailCanvas().getContext("2d"); c.fillStyle = "#f8d878"; c.fillRect(x, y, 1, 1); }
  }

  // ---- 小物 ----
  var msg = "", msgT = 0;
  function say(s) { msg = s; msgT = 75; }
  function T(s, x, y, c) { return DS.text(s, x, y, c || "w"); }
  function R(s, rx, y, c) { return DS.rtext(String(s), rx, y, c || "w"); }
  function hpColor(v, m) { var r = m > 0 ? v / m : 0; return r > 0.5 ? "n" : r > 0.25 ? "y" : "r"; }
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
  function stColor(p) { return !p.alive ? "r" : p.poison ? "p" : "y"; }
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
      var hp = V["eh" + s] || 0; if (dead || hp >= 0x8000) hp = 0;
      out.push({ s: s, g: g, id: id, k: cnt[id], hp: hp, dead: dead });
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

  // ---- 値が届くたび ----
  function update(V, first) {
    var m = V.map, sz = mapSize(m), bt = battleNow(V), f = bt ? foes(V) : null;
    // 戦闘：始まったら出会った敵を数え，HP が 0 になった敵を「倒した」に数える
    if (bt && f.list.length) {
      quiet = 0;
      if (!battle) { battle = { slot: {}, alive: {}, ids: {} }; f = foes(V); }
      f.list.forEach(function (e) {
        if (battle.alive[e.s] && (e.dead || e.hp === 0)) { save.kills[e.id] = (save.kills[e.id] || 0) + 1; persist(); }
        if (!battle.ids[e.id]) { battle.ids[e.id] = 1; save.seen[e.id] = (save.seen[e.id] || 0) + 1; persist(); }
        battle.slot[e.s] = e.id; battle.alive[e.s] = !e.dead && e.hp > 0;
      });
    } else if (battle && ++quiet >= 3) { battle = null; peek = false; }
    // 足あと・行った場所
    if (sz && !bt && !battle && V.px < sz[0] && V.py < sz[1]) {
      step(m, V.px, V.py);
      if (m === 1) { if (save.lastWorld.x !== V.px || save.lastWorld.y !== V.py) save.lastWorld = { x: V.px, y: V.py }; }
      else if (!save.visited[m]) { save.visited[m] = 1; persist(); }
    }
    // ふっかつのじゅもん：つなぎ合わせた読みが 4 回（約 0.4 秒）変わらなかったら控える（表示の途中を拾わないため）
    mergePw(visiblePw(V));
    var pw = pwString();
    if (pw && pw === pwCand) pwCount++; else { pwCand = pw; pwCount = pw ? 1 : 0; }
    if (pw && pwCount === 4) {
      var last = save.pw[0], now = Date.now();
      if (!(last && last.s === pw)) {        // 同じものは重ねて控えない
        var p0 = ch(V, 0), e = { s: pw, t: now, lv: p0.lv, g: V.gold || 0, m: m };
        if (last && pw.indexOf(last.s) === 0 && now - last.t < 120000) save.pw[0] = e;      // 途中で止まっていた続き
        else save.pw.unshift(e);
        if (save.pw.length > 50) save.pw.length = 50;
        persist(); pwSel = 0; tab = 4; guide = false; say("ふっかつのじゅもんを ひかえました");
      }
    }
  }

  // ---- 上の帯：いつでも見える 3 人の HP とゴールド ----
  function header(V) {
    DS.rect(0, 0, W, HEAD, "#000"); DS.rect(0, HEAD - 1, W, 1, "#fff");
    var y = 9, n = 0;
    for (var c = 0; c < 3; c++) {
      var p = ch(V, c); if (!p.on) continue;
      var x = 4 + n * 86; n++;
      nameGlyphs(V, c, x, y, stColor(p)); R(p.hp, x + 64, y, p.alive ? hpColor(p.hp, p.mhp) : "r");
    }
    T("G", 264, y, "c"); R(V.gold || 0, 316, y);
  }

  // ---- ちず ----
  function marker(x, y, s) {
    var b = (DS.tick >> 2) & 1, g = DS.g; x = Math.round(x); y = Math.round(y);
    if (s >= 12) {
      g.fillStyle = "#000"; g.fillRect(x - 3, y - 3, s + 6, 1); g.fillRect(x - 3, y + s + 2, s + 6, 1); g.fillRect(x - 3, y - 3, 1, s + 6); g.fillRect(x + s + 2, y - 3, 1, s + 6);
      g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(x - 2, y - 2, s + 4, 2); g.fillRect(x - 2, y + s, s + 4, 2); g.fillRect(x - 2, y - 2, 2, s + 4); g.fillRect(x + s, y - 2, 2, s + 4);
      return;
    }
    var d = 5, cx = x + Math.round(s / 2) - 2, cy = y + Math.round(s / 2) - 2;
    g.fillStyle = "#000"; g.fillRect(cx - 1, cy - 1, d + 2, d + 2);
    g.fillStyle = b ? "#fff" : "#f83800"; g.fillRect(cx, cy, d, d);
    g.fillStyle = b ? "#f83800" : "#fff"; g.fillRect(cx + 1, cy + 1, d - 2, d - 2);
  }
  // 町・洞窟の印（ひろく・ぜんたい用）：行ったことがあれば黄，まだなら灰
  function dot(x, y, s, vis) {
    var g = DS.g, cx = Math.round(x + s / 2) - 1, cy = Math.round(y + s / 2) - 1;
    g.fillStyle = "#000"; g.fillRect(cx - 1, cy - 1, 5, 5); g.fillStyle = vis ? "#f8d878" : "#bcbcbc"; g.fillRect(cx, cy, 3, 3);
  }
  function shipMark(x, y, s) {      // 船の位置（水色のひし形）
    var g = DS.g, cx = Math.round(x + s / 2), cy = Math.round(y + s / 2);
    g.fillStyle = "#000"; g.fillRect(cx - 4, cy - 2, 9, 5); g.fillRect(cx - 2, cy - 4, 5, 9);
    g.fillStyle = "#3cbcfc"; g.fillRect(cx - 3, cy - 1, 7, 3); g.fillRect(cx - 1, cy - 3, 3, 7);
    g.fillStyle = "#fff"; g.fillRect(cx - 1, cy - 1, 3, 3);
  }
  function btn(id, x, y, w, label, c) { DS.frame(x, y, w, 20, c || "w", "#000"); DS.ctext(label, x + w / 2, y + 9, c || "w"); DS.hit(id, x, y, w, 20); }
  function label(s, cx, y) {
    var w = DS.textW(s) + 4, x = Math.max(0, Math.min(W - w, Math.round(cx - w / 2)));
    DS.g.fillStyle = "rgba(0,0,0,.72)"; DS.g.fillRect(x, y, w, 17); T(s, x + 2, y + 8, "w");
  }
  function visitedPlace(p) { for (var i = 0; i < p.ms.length; i++) if (save.visited[p.ms[i]]) return p.ms[i]; return -1; }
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
  var mapImgs = {};
  function mapImg(m) {
    var e = mapImgs[m];
    if (!e) { e = mapImgs[m] = new Image(); e.src = "assets/maps/" + m + ".png"; }
    return e;
  }
  // 表示域（0, VIEW_Y, areaW, mh）に地図を描く．返り値＝マス (tx,ty) の画面上の位置を出す関数
  function drawMapImage(m, px, py, areaW) {
    var g = DS.g, sz = mapSize(m), mw = sz[0] * 16, mhh = sz[1] * 16, mh = VIEW_H - 17;
    var fit = Math.min(areaW / mw, mh / mhh), scale = m === 1 ? (zoom === 0 ? 1 : zoom === 1 ? 0.25 : fit) : (zoom === 0 ? 1 : Math.min(1, fit));
    if (m !== 1 && fit >= 1) scale = 1;
    var vw = Math.min(mw, areaW / scale), vh = Math.min(mhh, mh / scale);
    var sx = Math.max(0, Math.min(mw - vw, px * 16 + 8 - vw / 2)), sy = Math.max(0, Math.min(mhh - vh, py * 16 + 8 - vh / 2));
    if (scale === 1) { sx = Math.round(sx); sy = Math.round(sy); }
    var ox = Math.round((areaW - vw * scale) / 2), oy = VIEW_Y + Math.round((mh - vh * scale) / 2);
    if (m === 1 && scale === 1) {
      for (var r = Math.floor(sy / 1024); r <= Math.floor((sy + vh - 1) / 1024); r++) for (var c = Math.floor(sx / 1024); c <= Math.floor((sx + vw - 1) / 1024); c++) {
        var im = chunk(r, c); if (!im.naturalWidth) continue;
        var ax = Math.max(sx, c * 1024), ay = Math.max(sy, r * 1024), bx = Math.min(sx + vw, c * 1024 + 1024), by = Math.min(sy + vh, r * 1024 + 1024);
        g.drawImage(im, ax - c * 1024, ay - r * 1024, bx - ax, by - ay, ox + ax - sx, oy + ay - sy, bx - ax, by - ay);
      }
    } else {
      var img = m === 1 ? DS.img.worlds : mapImg(m), k = m === 1 ? 4 : 1;
      if (img && img.naturalWidth) { g.imageSmoothingEnabled = scale * k < 1; g.drawImage(img, sx / k, sy / k, vw / k, vh / k, ox, oy, vw * scale, vh * scale); g.imageSmoothingEnabled = false; }
    }
    var f = function (tx, ty) { return [ox + (tx * 16 - sx) * scale, oy + (ty * 16 - sy) * scale]; };
    f.scale = scale; f.x0 = Math.floor(sx / 16); f.y0 = Math.floor(sy / 16); f.x1 = Math.min(sz[0] - 1, Math.ceil((sx + vw) / 16)); f.y1 = Math.min(sz[1] - 1, Math.ceil((sy + vh) / 16));
    // 足あと
    var cs = 16 * scale;
    if (m === 1 && scale < 1) {
      g.globalAlpha = 0.9; g.drawImage(worldTrailCanvas(), sx / 16, sy / 16, vw / 16, vh / 16, ox, oy, vw * scale, vh * scale); g.globalAlpha = 1;
    } else {
      var t = trail(m), d = Math.max(1.5, 4 * scale);
      if (t) {
        g.fillStyle = "rgba(248,216,120,.85)";
        for (var ty = f.y0; ty <= f.y1; ty++) for (var tx = f.x0; tx <= f.x1; tx++) if (t[ty * sz[0] + tx]) {
          var p = f(tx, ty), qx = p[0] + (cs - d) / 2, qy = p[1] + (cs - d) / 2;
          if (qx >= ox && qy >= oy && qx < ox + vw * scale && qy < oy + vh * scale) g.fillRect(qx, qy, d, d);
        }
      }
    }
    return f;
  }
  function drawMap(V) {
    var m = V.map, known = !!mapSize(m) && m !== 1, world = !known || showWorld;
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var infoY = H - DS.TAB_H - 17;
    if (world) {
      var px = m === 1 ? V.px : save.lastWorld.x, py = m === 1 ? V.py : save.lastWorld.y;
      var side = zoom === 2, f = drawMapImage(1, px, py, side ? 178 : W), cs = 16 * f.scale;
      PLACES.forEach(function (p) {
        if (p.x < f.x0 || p.x > f.x1 || p.y < f.y0 || p.y > f.y1) return;
        var q = f(p.x, p.y), vm = visitedPlace(p);
        if (zoom === 0) { if (q[1] + 16 < infoY - 16) label(vm >= 0 ? placeName(vm) : "？", q[0] + 8, q[1] + 16); }
        else dot(q[0], q[1], cs, vm >= 0);
      });
      if ((V.flags & 2) && !(V.flags & 4) && V.shipx >= f.x0 && V.shipx <= f.x1 && V.shipy >= f.y0 && V.shipy <= f.y1) { var qs = f(V.shipx, V.shipy); shipMark(qs[0], qs[1], cs); }
      var q0 = f(px, py); marker(q0[0], q0[1], Math.round(cs));
      if (side) {
        var x = 182; DS.frame(x, VIEW_Y + 1, W - x - 2, VIEW_H - 19, "w");
        T("げんざいち", x + 8, VIEW_Y + 12, "y");
        var dx = px - HOME.x, dy = py - HOME.y;
        DS.sys("ローレシアの城から", x + 8, VIEW_Y + 24, 10, "g");
        T(dy < 0 ? "きた" : "みなみ", x + 8, VIEW_Y + 46); R(Math.abs(dy), x + 124, VIEW_Y + 46);
        T(dx < 0 ? "にし" : "ひがし", x + 8, VIEW_Y + 62); R(Math.abs(dx), x + 124, VIEW_Y + 62);
        var nr = nearest(px, py);
        T("ちかく", x + 8, VIEW_Y + 86, "y");
        if (nr) { var vm2 = visitedPlace(nr), nm = vm2 >= 0 ? placeName(vm2) : "？？？"; T(nm.slice(0, 15), x + 8, VIEW_Y + 102); }
        if (V.flags & 2) {
          T("ふね", x + 8, VIEW_Y + 126, "c");
          if (V.flags & 4) T("のっている", x + 32, VIEW_Y + 126);
          else { var sdx = V.shipx - px, sdy = V.shipy - py; T((sdy < 0 ? "きた" : "みなみ") + Math.abs(sdy), x + 8, VIEW_Y + 142); T((sdx < 0 ? "にし" : "ひがし") + Math.abs(sdx), x + 68, VIEW_Y + 142); }
        }
        var t = trail(1), n = 0; if (t) for (var i = 0; i < t.length; i++) n += t[i];
        T("あしあと", x + 8, VIEW_Y + 160, "y"); R(n, x + 124, VIEW_Y + 160);
      }
      DS.rect(0, infoY, W, 17, "#000");
      if (known) { T("せかいちず", 4, infoY + 8, "y"); btn("here", W - 64, infoY - 3, 64, "もどる", "c"); }
      else { T(compass(px, py), 4, infoY + 8, "w"); T(["ちかく", "ひろく", "ぜんたい"][zoom], W - 68, infoY + 8, "y"); }
      DS.hit("zoom", 0, VIEW_Y, W, VIEW_H - 18);
    } else {
      var f2 = drawMapImage(m, V.px, V.py, W), q2 = f2(V.px, V.py);
      marker(q2[0], q2[1], Math.round(16 * f2.scale));
      DS.rect(0, infoY, W, 17, "#000");
      T(mapName(m), 4, infoY + 8, "w");
      btn("world", W - 92, infoY - 3, 92, "せかいちず", "c");
      DS.hit("zoom", 0, VIEW_Y, W, VIEW_H - 18);
    }
  }

  // ---- つよさ ----
  var CREST = ["たいよう", "ほし", "つき", "みず", "いのち"];        // $0112 のビット 0〜4．絵は字形 $5A〜$5E
  // 紋章のてびき（自分の言葉で短く．出典は NOTES.md）
  var HINT = ["炎のほこら（南東の小島）の床を調べる", "大灯台の上の階で，道案内の老人について行った先", "デルコンダルの城で，王様の魔物に勝つ",
              "ムーンペタの町の地下（ろうやのカギが要る）", "ロンダルキアへの洞窟の中"];
  var KEYS = ["きんのカギ", "ぎんのカギ", "ろうやのカギ", "すいもんのカギ"];
  function drawStatus(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, c;
    if (guide) return drawGuide(V);
    for (c = 0; c < 3; c++) {
      var p = ch(V, c), x = 4 + c * 105;
      DS.frame(x, y0, 102, 158, p.on ? (p.alive ? "w" : "r") : "d");
      if (!p.on) { T("‥‥", x + 10, y0 + 14, "d"); DS.sys("まだ仲間に", x + 10, y0 + 40, 10, "g"); DS.sys("なっていない", x + 10, y0 + 54, 10, "g"); continue; }
      nameGlyphs(V, c, x + 8, y0 + 12, stColor(p)); T("LV", x + 56, y0 + 12, "c"); R(p.lv, x + 94, y0 + 12);
      T("HP", x + 8, y0 + 28, "c"); R(p.hp, x + 56, y0 + 28, hpColor(p.hp, p.mhp)); R(p.mhp, x + 94, y0 + 28, "g"); DS.bar(x + 8, y0 + 38, 86, 6, p.hp, p.mhp, hpColor(p.hp, p.mhp));
      T("MP", x + 8, y0 + 48, "c"); R(p.mp, x + 56, y0 + 48); R(p.mmp, x + 94, y0 + 48, "g"); DS.bar(x + 8, y0 + 58, 86, 6, p.mp, p.mmp, "c");
      T("E", x + 8, y0 + 70, "c"); R(p.exp, x + 94, y0 + 70);
      T("つぎ", x + 8, y0 + 86, "c"); R(p.next < 0 ? "‥" : p.next, x + 94, y0 + 86, "y");
      DS.bar(x + 8, y0 + 96, 86, 5, p.exp - p.lo, Math.max(1, p.hi - p.lo), "y");
      [["ちから", p.str], ["すばやさ", p.agi], ["こうげき", p.atk], ["しゅび", p.def]].forEach(function (r, i) { var yy = y0 + [106, 118, 134, 146][i]; T(r[0], x + 8, yy, "c"); R(r[1], x + 94, yy); });
      if (!p.alive) DS.sys("しに", x + 20, y0 + 68, 10, "r"); else if (p.poison) DS.sys("どく", x + 20, y0 + 68, 10, "p");
    }
    // 下の帯：ゴールド・紋章・船・カギ
    var y1 = y0 + 160; DS.frame(4, y1, 312, 32, "w");
    T("G", 12, y1 + 16, "c"); R(V.gold || 0, 64, y1 + 16);
    for (c = 0; c < 5; c++) DS.glyph(0x5A + c, 72 + c * 10, y1 + 16, (V.crest >> c) & 1 ? "y" : "d");
    T("ふね", 128, y1 + 16, V.flags & 2 ? "c" : "d");
    var xs = [150, 170, 190, 218], sh = ["きん", "ぎん", "ろうや", "すいもん"];
    KEYS.forEach(function (k, i) { T(sh[i], xs[i], y1 + 16, hasItem(V, itemId(k)) ? "y" : "d"); });
    btn("guide", 256, y1 + 6, 56, "てびき", "c");
  }
  function drawGuide(V) {
    var y0 = VIEW_Y + 2, n = 0, c;
    DS.frame(4, y0, 312, 190, "y"); T("もんしょうの てびき", 14, y0 + 12, "y");
    for (c = 0; c < 5; c++) n += (V.crest >> c) & 1;
    R(n, 286, y0 + 12); T("‥5", 288, y0 + 12, "g");
    for (c = 0; c < 5; c++) {
      var on = (V.crest >> c) & 1, y = y0 + 28 + c * 24;
      DS.glyph(0x5A + c, 14, y + 6, on ? "y" : "g"); T(CREST[c], 28, y + 6, on ? "y" : "w");
      if (on) T("てにいれた", 100, y + 6, "n"); else DS.sysWrap(HINT[c], 100, y + 3, 208, 10, "w", 12);
    }
    var y2 = y0 + 150;
    DS.sys(n >= 5 ? "5 つそろったら，海の真ん中のほこらへ" : "「やまびこのふえ」を吹くと，紋章のある場所ではこだまが返る", 14, y2, 10, "c");
    T("ふね", 14, y2 + 26, V.flags & 2 ? "c" : "d"); DS.sys(V.flags & 2 ? "あり" : "まだ（ルプガナの町で手に入る）", 36, y2 + 23, 10, V.flags & 2 ? "w" : "g");
    btn("guide", 252, y0 + 166, 60, "もどる", "c");
  }

  // ---- どうぐ ----
  function drawItems(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, c;
    for (c = 0; c < 3; c++) {
      var p = ch(V, c), x = 4 + c * 105, l = items(V, c);
      DS.frame(x, y0, 102, 164, p.on ? "w" : "d");
      if (!p.on) { T("‥‥", x + 10, y0 + 14, "d"); continue; }
      nameGlyphs(V, c, x + 8, y0 + 12, stColor(p)); R(l.length, x + 78, y0 + 12, l.length >= 8 ? "r" : "g"); T("‥8", x + 78, y0 + 12, "g");
      l.forEach(function (it, i) { var y = y0 + 32 + i * 16; if (it.eq) T("E", x + 6, y, "c"); T(D.items[it.id] || "？", x + 16, y, it.eq ? "y" : "w"); });
    }
    var y1 = y0 + 166; DS.frame(4, y1, 312, 26, "w");
    T("E", 12, y1 + 13, "c"); DS.sys("＝装備中", 22, y1 + 11, 10, "g");
    T("もんしょう", 110, y1 + 13, "g"); for (c = 0; c < 5; c++) DS.glyph(0x5A + c, 196 + c * 10, y1 + 13, (V.crest >> c) & 1 ? "y" : "d");
    T("G", 256, y1 + 13, "c"); R(V.gold || 0, 310, y1 + 13);
  }

  // ---- じゅもん ----
  function drawSpells(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2;
    for (var k = 0; k < 2; k++) {
      var c = k + 1, p = ch(V, c), x = 4 + k * 158;
      DS.frame(x, y0, 154, 190, p.on ? "w" : "d");
      if (!p.on) { T("‥‥", x + 10, y0 + 14, "d"); DS.sys("まだ仲間になっていない", x + 10, y0 + 40, 10, "g"); continue; }
      nameGlyphs(V, c, x + 8, y0 + 12, stColor(p)); T("MP", x + 88, y0 + 12, "c"); R(p.mp, x + 146, y0 + 12);
      T("たたかい", x + 8, y0 + 30, "c"); T("いどう", x + 82, y0 + 30, "c");
      [0, 1].forEach(function (field) {
        spellList(V, c, field).forEach(function (s, i) {
          var xx = x + 8 + field * 74, yy = y0 + 48 + i * 17;
          if (s.on) T(D.spells[s.id] || "？", xx, yy, "w"); else T("‥‥", xx, yy, "d");
        });
      });
    }
  }

  // ---- ふっかつのじゅもん ----
  function drawPassword(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, n = save.pw.length, g = DS.g;
    DS.frame(4, y0, 312, 150, "y"); T("ふっかつのじゅもん", 14, y0 + 12, "y");
    if (!n) {
      DS.sysWrap("まだ控えがありません．\n王様などに話しかけて「ふっかつのじゅもん」を聞くと，画面に出た呪文をここに自動で控えます．", 14, y0 + 32, 290, 11, "w", 15);
    } else {
      pwSel = Math.max(0, Math.min(n - 1, pwSel));
      var e = save.pw[pwSel], ls = pwLines(e.s);
      R(e.s.length, 290, y0 + 12, "g"); T("もじ", 292, y0 + 12, "g");
      g.save(); g.translate(40, y0 + 22); g.scale(2, 2);
      ls.forEach(function (l, i) { T(l, 0, 5 + i * 12, "w"); });
      g.restore();
    }
    var y1 = y0 + 152; DS.frame(4, y1, 150, 40, "w");
    if (n) {
      var e2 = save.pw[pwSel];
      DS.sys(stamp(e2.t) + (pwSel === 0 ? "（最新）" : "（" + pwSel + "つ前）"), 12, y1 + 6, 10, "c");
      T("LV", 12, y1 + 24, "c"); R(e2.lv, 48, y1 + 24); T("G", 64, y1 + 24, "c"); R(e2.g, 120, y1 + 24);
    } else T("‥‥", 12, y1 + 16, "d");
    DS.button("pwprev", 158, y1, 68, 40, "あたらしい", false, pwSel > 0 ? "w" : "d");
    DS.button("pwnext", 230, y1, 52, 40, "ふるい", false, pwSel < n - 1 ? "w" : "d");
    R(n ? pwSel + 1 : 0, 302, y1 + 10, "y"); T("‥" + n, 296, y1 + 24, "g");
  }

  // ---- ずかん ----
  var PER = 14;
  function drawBook(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var N = D.mons.length - 1, y0 = VIEW_Y + 2, pages = Math.ceil(N / PER) || 1, i; page = Math.max(0, Math.min(pages - 1, page));
    var seen = 0, kills = 0; for (i = 1; i <= N; i++) { if (save.seen[i]) seen++; kills += save.kills[i] || 0; }
    T("であった", 8, y0 + 10, "y"); R(seen, 96, y0 + 10); T("たおした", 112, y0 + 10, "y"); R(kills, 216, y0 + 10);
    btn("page", 248, y0, 68, (page + 1) + "‥" + pages + " ▶", "c");
    for (i = 0; i < PER; i++) {
      var id = page * PER + i + 1; if (id > N) break;
      var x = 4 + ((i / 7) | 0) * 158, y = y0 + 24 + (i % 7) * 16, s = save.seen[id], on = id === sel;
      if (on) DS.rect(x, y + 1, 154, 16, "#203060");
      T(s ? D.mons[id].n : "？？？", x + 4, y + 9, s ? (on ? "y" : "w") : "d");
      if (save.kills[id]) R(save.kills[id], x + 150, y + 9, "c");
      DS.hit("mon:" + id, x, y, 154, 16);
    }
    var y1 = y0 + 140; DS.frame(4, y1, 312, 52, "w");
    var mn = D.mons[sel];
    if (mn && save.seen[sel]) {
      T(mn.n, 12, y1 + 14, "y"); var x2 = T("であった", 150, y1 + 14, "g"); R(save.seen[sel], x2 + 24, y1 + 14);
      x2 = T("たおした", 232, y1 + 14, "g"); R(save.kills[sel] || 0, x2 + 24, y1 + 14);
      var xx = T("HP", 12, y1 + 34, "c"); R(mn.hp, xx + 28, y1 + 34);
      xx = T("こうげき", 64, y1 + 34, "c"); R(mn.atk, xx + 28, y1 + 34); xx = T("しゅび", 136, y1 + 34, "c"); R(mn.def, xx + 28, y1 + 34);
      xx = T("すばやさ", 222, y1 + 34, "c"); R(mn.agi, xx + 28, y1 + 34);
    } else DS.sys("出会った敵をタッチすると強さを表示します", 12, y1 + 19, 11, "g");
  }

  // ---- たたかい ----
  var LET = "ABCDEFGH";
  function drawBattle(V) {
    DS.rect(0, VIEW_Y, W, VIEW_H, "#000");
    var y0 = VIEW_Y + 2, f = foes(V), l = f.list;
    DS.frame(4, y0, 312, 118, "w");
    if (!l.length) T("‥‥", 14, y0 + 14, "g");
    var two = l.length > 6, rowH = two ? 27 : 18;
    l.forEach(function (e, i) {
      var mn = D.mons[e.id], x = two ? 10 + (i % 2) * 154 : 10, y = y0 + 4 + (two ? (i >> 1) : i) * rowH, dead = e.dead || e.hp === 0, c = dead ? "d" : hpColor(e.hp, mn.hp);
      var nm = mn.n + (f.many[e.id] > 1 ? LET[e.k - 1] || "" : "");
      T(nm, x, y + 9, dead ? "d" : "w");
      if (two) { DS.bar(x, y + 19, 100, 6, e.hp, mn.hp, c); R(e.hp, x + 146, y + 17, c); }
      else { T("HP", x + 114, y + 9, "c"); R(e.hp, x + 164, y + 9, c); DS.bar(x + 170, y + 9, 96, 8, e.hp, mn.hp, c); R(mn.hp, x + 296, y + 9, "g"); }
    });
    var y1 = y0 + 120; DS.frame(4, y1, 312, 72, "w");
    var n = 0;
    for (var c = 0; c < 3; c++) {
      var p = ch(V, c); if (!p.on) continue;
      var y = y1 + 8 + n * 20; n++;
      nameGlyphs(V, c, 12, y + 6, stColor(p));
      T("HP", 52, y + 6, "c"); R(p.hp, 100, y + 6, p.alive ? hpColor(p.hp, p.mhp) : "r"); DS.bar(104, y + 6, 84, 8, p.hp, p.mhp, hpColor(p.hp, p.mhp));
      T("MP", 196, y + 6, "c"); R(p.mp, 244, y + 6); DS.bar(248, y + 6, 40, 8, p.mp, p.mmp, "c");
      if (!p.alive) DS.sys("しに", 292, y + 4, 10, "r"); else if (p.poison) DS.sys("どく", 292, y + 4, 10, "p");
    }
  }

  function toast() {
    if (msgT <= 0) return; msgT--;
    var w = DS.textW(msg) + 16, x = (W - w) >> 1, y = VIEW_Y + 2;
    DS.frame(x, y, w, 24, "y", "#000"); T(msg, x + 8, y + 11, "y");
  }

  DS.start({
    assets: { font: "assets/font.png", worlds: "assets/world_s.png" },
    font: { rows: ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ",
                   "らりるれろわをんっゃゅょアイオカ", "キクコサシスタテトナウヌハヒフホ", "マミムメモラルレロン\u0000\u0000\u0000\u0000\u0000 ",
                   "EGHLMPVX。、\u0000\u0000゛゜？！", "「＊▶▼：‥\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000ー", "じだぶド\u0000ABCDFッ\u0000ど"],
            daku: "above", dakuIdx: 0x6A, handakuIdx: 0x6B,
            alias: { "リ": "り", "ヘ": "へ", "?": "？", "!": "！", ":": "：", "　": " ", "…": "‥" } },
    init: function (V) {
      var d = { map: 1, px: HOME.x, py: HOME.y, gold: 0, crest: 0, flags: 0, shipx: 0, shipy: 0, spb: 0, spf: 0, bflag: 0, bank: 6 }, k, c;
      for (c = 0; c < 3; c++) ["st", "mhp", "mmp", "exl", "exh", "str", "agi", "atk", "def", "hp", "mp", "lv"].forEach(function (n) { d[n + c] = 0; });
      for (k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("demo")) {       // 画面確認用の仮の記録（?demo=1）
        save = { seen: { 1: 5, 2: 3, 4: 2, 14: 1, 17: 1 }, kills: { 1: 9, 2: 3, 17: 2 }, visited: { 3: 1, 5: 1, 6: 1 }, lastWorld: { x: 200, y: 56 },
                 pw: [{ s: "あいうえおかきくけこさしすせそたちつ", t: 1798300800000, lv: 1, g: 0, m: 6 },
                      { s: "なにぬねのはひふへほまみむめもやゆよらりるれろわあいうえおかきくけこさしすせそたちつてとなにぬねのはひふ", t: 1798214400000, lv: 12, g: 1234, m: 12 }] };
        persist = function () {}; trails = {}; trailDirty = false; worldTrail = null;
        var t = (trails[1] = new Uint8Array(65536)); for (var x = 168; x < 215; x++) t[59 * 256 + x] = 1; for (var y = 50; y < 60; y++) t[y * 256 + 168] = 1;
      }
    },
    update: update,
    draw: function (g, V) {
      var bt = inBattle() && !peek;
      if (bt) drawBattle(V); else [drawMap, drawStatus, drawItems, drawSpells, drawPassword, drawBook][tab](V);
      header(V);
      DS.tabs(TABS, bt ? -1 : tab);
      toast();
    },
    tap: function (id) {
      var V = DS.V, bt = inBattle();
      if (id && id.indexOf("tab:") === 0) { var t = +id.slice(4); if (bt && peek && t === tab) peek = false; else { tab = t; if (bt) peek = true; } return; }
      if (bt && !peek) return;
      if (bt && peek && !id) { peek = false; return; }
      if (id === "zoom") zoom = (zoom + 1) % (V.map === 1 || showWorld || !mapSize(V.map) ? 3 : 2);
      else if (id === "world") { showWorld = true; zoom = 2; }
      else if (id === "here") { showWorld = false; zoom = 0; }
      else if (id === "guide") guide = !guide;
      else if (id === "page") page = (page + 1) % Math.max(1, Math.ceil((D.mons.length - 1) / PER));
      else if (id === "pwprev") pwSel = Math.max(0, pwSel - 1);
      else if (id === "pwnext") pwSel = Math.min(save.pw.length - 1, pwSel + 1);
      else if (id && id.indexOf("mon:") === 0) sel = +id.slice(4);
    },
    closed: saveTrails
  });
})();
