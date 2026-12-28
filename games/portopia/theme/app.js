/* ポートピア連続殺人事件（ファミコン） 2画面目「捜査手帳」
 *  ばしょ … 今いる場所の名前とメモ，ここから行ける所・調べられる物・取れる物（ゲームのメニュー表を，今のフラグで絞ったもの），行ったことのある場所
 *  ひと   … 名前の出た人物の一覧（自動）．タッチで印を切り替え（なし → あやしい → シロ → 要再調査）
 *  もの   … 手に入れた物・証拠（自動）．どこで手に入れたか．タッチで「気になる」の印
 *  めいろ … 地下迷路の自動マッピング（歩いた所と，そのとなりの壁）．現在地と向き．「全体図を見せる」「かくし壁」はヒント
 *  ヒント … 調べ方のヒントを題ごとに 1 つずつ開ける．犯人やトリックの答えは入れていない
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var W = 320, H = 240, TOP = 20, VB = H - DS.TAB_H;
  var D = window.PORTOPIA_DATA || { maze: [], words: [], move: {}, look: {}, take: {} }, T = window.PORTOPIA_TEXT;
  var TABS = ["ばしょ", "ひと", "もの", "めいろ", "ヒント"], tab = +(DS.q.get("tab") || 0);
  var EMPTY = function () { return { places: {}, np: 0, people: {}, npl: 0, marks: {}, items: {}, ni: 0, star: {}, maze: [], steps: 0, open: {}, all: false, secret: false }; };
  var save = DS.load("portopia_ds", null) || EMPTY();
  var topic = DS.q.get("topic") ? +DS.q.get("topic") : -1, prev = null, resetArm = 0, dirty = false, autoTab = -1;
  var MAZE_LOC = 6, GLASS = 0x61;       // 迷路の場所番号／語「むしめがね」

  function persist() { DS.save("portopia_ds", save); dirty = false; }
  function blink() { return (DS.tick >> 2) & 1; }
  function hex2(n) { return (n < 16 ? "0" : "") + n.toString(16); }
  function flag(V, n) { return ((V["f" + hex2(n >> 3)] || 0) & (0x80 >> (n & 7))) !== 0; }
  function zp(V, a) { return a === 0x80 ? V.loc : a === 0x82 ? V.who : (V["p" + hex2(a)] || 0); }
  // メニュー表の条件：下位 4 ビットが 0 なら「変数 c1 が c2 の上位 4 ビットと等しい」，それ以外は「フラグ（(下位−1)×256＋c1）が，上位が 0 以外なら立っている／0 なら下りている」
  function cond(V, c1, c2) {
    if ((c2 & 15) === 0) return zp(V, c1) === (c2 >> 4);
    return flag(V, (((c2 & 15) - 1) << 8) | c1) === ((c2 & 0xF0) !== 0);
  }
  function listOf(V, table, loc) {
    var out = [];
    (table[loc] || []).forEach(function (e) { if (e[0] !== GLASS && cond(V, e[1], e[2])) out.push(D.words[e[0]] || "?"); });
    return out;
  }
  function inGame(V) { return V.loc >= 1 && V.loc <= 15; }
  function place(n) { return T.places[n] || { n: "?", k: "", m: "" }; }
  function count(o) { var n = 0; for (var k in o) n++; return n; }
  function wall(x, y) { return x < 0 || y < 0 || x > 15 || y > 31 || ((D.maze[y] || 0xFFFF) >> (15 - x) & 1) === 1; }
  function walked(x, y) { return ((save.maze[y] || 0) >> x & 1) === 1; }

  // ---- 記録 ----
  function update(V, first) {
    if (!inGame(V)) { prev = null; return; }
    var loc = V.loc;
    if (!save.places[loc]) { save.places[loc] = ++save.np; dirty = true; }
    T.people.forEach(function (p) { if (V[p.v] && !save.people[p.v]) { save.people[p.v] = ++save.npl; dirty = true; } });
    T.items.forEach(function (it) { if (flag(V, it.f) && !save.items[it.f]) { save.items[it.f] = { n: ++save.ni, loc: prev ? loc : 0 }; dirty = true; } });
    if (loc === MAZE_LOC && V.mx <= 15 && V.my <= 31 && !wall(V.mx, V.my)) {
      if (!walked(V.mx, V.my)) { save.maze[V.my] = (save.maze[V.my] || 0) | (1 << V.mx); dirty = true; }
      if (prev && prev.loc === MAZE_LOC && (prev.mx !== V.mx || prev.my !== V.my)) { save.steps++; dirty = true; }
    }
    if (prev && prev.loc !== loc) {                 // 迷路に入ったら「めいろ」へ，出たら元のタブへ（自分でタブを変えたら戻さない）
      if (loc === MAZE_LOC && tab !== 3) { autoTab = tab; tab = 3; }
      else if (prev.loc === MAZE_LOC && tab === 3 && autoTab >= 0) { tab = autoTab; autoTab = -1; }
    }
    prev = { loc: loc, mx: V.mx, my: V.my };
    if (dirty) persist();
  }

  // ---- 部品 ----
  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function header(V) {
    DS.rect(0, 0, W, TOP, "#000");
    if (!inGame(V)) { DS.sys("ポートピア連続殺人事件　捜査手帳", 6, 4, 11, "o"); DS.rect(0, TOP - 1, W, 1, "d"); return; }
    DS.text(place(V.loc).n, 6, 9, "y");
    DS.sys("場所 " + count(save.places) + "　人 " + count(save.people) + "　物 " + count(save.items), 314, 5, 10, "w", "right");
    DS.rect(0, TOP - 1, W, 1, "d");
  }
  // 語を「，」でつないで幅に収めて描く．描いた行数を返す
  function flow(list, x, y, w, size, c) {
    if (!list.length) { DS.sys("（なし）", x, y, size, "g"); return 1; }
    var cx = x, rows = 1;
    list.forEach(function (s, i) {
      var t = s + (i < list.length - 1 ? "，" : ""), tw = DS.sysW(t, size);
      if (cx + tw > x + w && cx > x) { cx = x; y += size + 3; rows++; }
      DS.sys(t, cx, y, size, c); cx += tw;
    });
    return rows;
  }

  // ---- ばしょ ----
  function drawPlace(V) {
    DS.rect(0, TOP, W, VB - TOP, "#000");
    if (!inGame(V)) {
      DS.sysWrap("ゲームが始まると，行った場所・名前の出た人物・手に入れた物を自動で手帳に記録します．地下迷路は歩いた所が地図になります．", 10, TOP + 14, 300, 11, "w", 16);
      DS.sysWrap("犯人やトリックの答えは表示しません．調べ方のヒントは，下の「ヒント」で 1 つずつ開けられます．", 10, TOP + 76, 296, 10, "g", 14);
      return;
    }
    var loc = V.loc, P = place(loc), y = TOP + 6;
    DS.sys(P.k, 8, y - 1, 14, "y");
    if (loc === 7 && T.called[V.who]) DS.sys("呼んでいる人：" + T.called[V.who], 312, y + 2, 10, "c", "right");
    y += 19; y += DS.sysWrap(P.m, 8, y, 304, 10, "w", 13) * 13 + 3;
    DS.rect(6, y, 308, 1, "d"); y += 4;
    var rows = [["行ける所", listOf(V, D.move, loc), "c"], ["調べられる物", listOf(V, D.look, loc), "w"], ["取れる物", listOf(V, D.take, loc), "w"]];
    if (loc === MAZE_LOC) rows = [["行ける所", ["歩いて進む（下画面の「めいろ」に地図）"], "c"]];
    if (loc === 5) rows[0][1] = ["ちかめいろ"];
    rows.forEach(function (r) {
      DS.sys(r[0], 8, y, 10, "o");
      y += flow(r[1], 84, y, 230, 10, r[2]) * 13 + 2;
    });
    y = Math.max(y + 2, TOP + 112);
    DS.rect(6, y, 308, 1, "d"); y += 4;
    DS.sys("行ったことのある場所　" + count(save.places) + " / 15", 8, y, 10, "o"); y += 14;
    var seen = []; for (var k in save.places) seen.push([save.places[k], +k]);
    seen.sort(function (a, b) { return a[0] - b[0]; });
    flow(seen.map(function (s) { return place(s[1]).n; }), 8, y, 304, 10, "g");
  }

  // ---- ひと ----
  function drawPeople(V) {
    DS.rect(0, TOP, W, VB - TOP, "#000");
    DS.sys("名前の出た人物（タッチで印：なし → あやしい → シロ → 要再調査）", 6, TOP + 3, 9, "g");
    var y = TOP + 17;
    T.people.forEach(function (p, i) {
      var known = !!save.people[p.v], now = V[p.v] || 0, m = save.marks[p.v] || 0, M = T.marks[m];
      DS.rect(4, y, 312, 18, known ? "#101828" : "#0c0c0c");
      if (!known) { DS.text("???", 10, y + 5, "d"); y += 19; return; }
      DS.text(p.n, 10, y + 8, "w");
      if (p.note) DS.sys(p.note, 88, y + 4, 9, "g");
      if (p.find && now === 1 && inGame(V)) DS.sys("「ひと さがせ」に出る", 244, y + 4, 9, "c", "right");
      if (!p.nomark) {
        DS.frame(250, y + 1, 64, 16, M[1], m ? "#202020" : "#000");
        DS.sys(M[0] || "印なし", 282, y + 3, 10, M[1], "center");
        DS.hit("mark:" + p.v, 4, y, 312, 18);
      }
      y += 19;
    });
  }

  // ---- もの ----
  function drawItems(V) {
    DS.rect(0, TOP, W, VB - TOP, "#000");
    var have = 0; T.items.forEach(function (it) { if (flag(V, it.f)) have++; });
    DS.sys("手に入れた物・証拠（タッチで「気になる」の印）", 6, TOP + 3, 9, "g");
    DS.sys("いま持っている " + have, 314, TOP + 3, 9, "w", "right");
    var list = T.items.filter(function (it) { return save.items[it.f]; }).sort(function (a, b) { return save.items[a.f].n - save.items[b.f].n; });
    var y = TOP + 17;
    for (var i = 0; i < T.items.length; i++) {
      var yy = y + i * 16, it = list[i];
      DS.rect(4, yy, 312, 15, it ? "#101828" : "#0c0c0c");
      if (!it) { DS.text("???", 10, yy + 4, "d"); continue; }
      var rec = save.items[it.f], own = flag(V, it.f) && inGame(V);
      DS.text(it.n, 10, yy + 6, own ? "w" : "g");
      DS.sys(rec.loc ? place(rec.loc).n + " で" : "", 110, yy + 3, 9, "g");
      if (!own && inGame(V)) DS.sys("いまは持っていない", 250, yy + 3, 9, "o", "right");
      if (save.star[it.f]) DS.sys("★気になる", 312, yy + 3, 9, "y", "right");
      DS.hit("star:" + it.f, 4, yy, 312, 16);
    }
  }

  // ---- めいろ ----
  // 画面では 90 度回して横長に描く：画面の右＝迷路の y が増える向き（向き 0），上＝x が増える向き（向き 1）
  var CS = 9, MX = 16, MY = TOP + 4;
  var VEC = [[1, 0], [0, -1], [-1, 0], [0, 1]];        // 向き 0〜3 の画面上の向き
  var ONEWAY = { "3,7": 0, "10,1": 3, "3,21": 3, "8,21": 2 };      // 一方通行の壁：通れる向き
  function cellXY(x, y) { return [MX + y * CS, MY + (15 - x) * CS]; }
  function arrow(cx, cy, d, r, c) {
    var g = DS.g, v = VEC[d], px = -v[1], py = v[0];
    g.fillStyle = DS.COLORS[c] || c; g.beginPath();
    g.moveTo(cx + v[0] * r, cy + v[1] * r); g.lineTo(cx - v[0] * r + px * r, cy - v[1] * r + py * r); g.lineTo(cx - v[0] * r - px * r, cy - v[1] * r - py * r);
    g.closePath(); g.fill();
  }
  function drawMaze(V) {
    var g = DS.g, x, y, p, here = inGame(V) && V.loc === MAZE_LOC;
    DS.rect(0, TOP, W, VB - TOP, "#000");
    DS.rect(MX - 1, MY - 1, 32 * CS + 2, 16 * CS + 2, "#181818");
    for (y = 0; y < 32; y++) for (x = 0; x < 16; x++) {
      p = cellXY(x, y);
      var w = wall(x, y), wk = walked(x, y), near = walked(x - 1, y) || walked(x + 1, y) || walked(x, y - 1) || walked(x, y + 1);
      if (wk) DS.rect(p[0], p[1], CS, CS, "#3c5c8c");
      else if (w && (near || save.all)) { DS.rect(p[0], p[1], CS, CS, near ? "#a8a8a8" : "#585858"); }
      else if (!w && near) { DS.rect(p[0], p[1], CS, CS, "#182030"); DS.rect(p[0] + 3, p[1] + 3, 3, 3, "#3c5c8c"); }      // 見えているがまだ歩いていない
      else if (!w && save.all) DS.rect(p[0], p[1], CS, CS, "#101828");
      var ow = ONEWAY[x + "," + y];
      if (ow !== undefined && (wk || save.all)) arrow(p[0] + CS / 2, p[1] + CS / 2, ow, 3, "o");
    }
    p = cellXY(6, 1); if (walked(6, 1) || save.all) { DS.rect(p[0] + 2, p[1] + 2, CS - 4, CS - 4, "n"); }
    if (save.all && save.secret) { p = cellXY(9, 15); DS.rect(p[0], p[1], CS, CS, blink() ? "r" : "#a02000"); }
    if (here && V.mx <= 15 && V.my <= 31) {
      p = cellXY(V.mx, V.my);
      DS.rect(p[0], p[1], CS, CS, blink() ? "#f8d878" : "#c89030"); arrow(p[0] + CS / 2, p[1] + CS / 2, V.md & 3, 4, "k");
    }
    var ty = MY + 16 * CS + 5;
    DS.rect(8, ty + 2, 7, 7, "n"); DS.sys("入口", 18, ty, 9, "g");
    DS.rect(44, ty + 2, 7, 7, "#3c5c8c"); DS.sys("歩いた所", 54, ty, 9, "g");
    arrow(100, ty + 5, 0, 3, "o"); DS.sys("一方通行", 106, ty, 9, "g");
    if (save.all && save.secret) { DS.rect(148, ty + 2, 7, 7, "r"); DS.sys("かくし壁", 158, ty, 9, "r"); }
    var n = 0; for (y = 0; y < 32; y++) for (x = 0; x < 16; x++) if (walked(x, y)) n++;
    DS.sys("歩いた " + n + " マス・" + save.steps + " 歩", 314, ty, 9, "w", "right");
    ty += 14;
    if (here) DS.sys("現在地 よこ" + V.my + " たて" + V.mx, 8, ty + 4, 10, "y");
    else DS.sys(n ? "迷路の外（記録は残る）" : "迷路に入ると地図になります", 8, ty + 4, 10, "g");
    if (save.all) sysButton("secret", 160, ty, 76, 20, save.secret ? "壁をかくす" : "かくし壁を見せる", save.secret);
    sysButton("all", 240, ty, 76, 20, save.all ? "全体図をかくす" : "全体図を見せる", save.all);
  }

  // ---- ヒント ----
  function drawHints(V) {
    DS.rect(0, TOP, W, VB - TOP, "#000");
    var y = TOP + 4;
    if (topic < 0) {
      DS.sys("調べ方のヒント（題をタッチ．1 つずつ開けます）", 6, y, 10, "y"); y += 16;
      T.hints.forEach(function (h, i) {
        var o = save.open[i] || 0;
        DS.frame(6, y, 308, 21, o ? "c" : "w");
        DS.sys(h.t, 16, y + 5, 11, "w"); DS.sys("開けた数 " + o + " / " + h.s.length, 304, y + 6, 9, o ? "c" : "g", "right");
        DS.hit("topic:" + i, 6, y, 308, 21); y += 23;
      });
      DS.sys("犯人やトリックの答えは入っていません", 8, VB - 20, 9, "g");
      sysButton("reset", 226, VB - 26, 90, 22, resetArm ? "もう1回で消す" : "手帳を消す", resetArm > 0);
      return;
    }
    var h = T.hints[topic], o = save.open[topic] || 0;
    DS.sys(h.t, 8, y, 12, "y"); sysButton("topic:-1", 262, y - 2, 54, 18, "もどる"); y += 20;
    for (var i = 0; i < o; i++) {
      DS.sys((i + 1) + ".", 8, y, 10, "c");
      y += DS.sysWrap(h.s[i], 24, y, 288, 10, "w", 13) * 13 + 4;
    }
    if (o < h.s.length) {
      DS.frame(40, y + 2, 240, 24, "g");
      DS.sys(o ? "次のヒント（" + (o + 1) + " / " + h.s.length + "）を見る" : "ヒントは かくしてあります．タッチで 1 つ見る", 160, y + 8, 10, "w", "center");
      DS.hit("more", 40, y + 2, 240, 24);
    } else DS.sys("この題のヒントはここまで", 24, y + 2, 9, "g");
  }

  var DEF = { loc: 0, who: 0, mx: 0, my: 0, md: 0 };
  DS.start({
    assets: { font: "assets/font.png" },
    font: { rows: ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ", "らりるれろわをんッロハカウゃゅょ",
                   "っべイスタナフホマヤラー\u0000\u0000、。", "\u0000\u0000!?・…\u0000\u0000ヒ#\u0000Aトアンリ"], daku: "above", dakuIdx: 0x4C, handakuIdx: 0x4D },
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      if (DS.q.get("all")) save.all = DS.q.get("all") === "1";
      if (DS.q.get("secret")) save.secret = DS.q.get("secret") === "1";
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      [drawPlace, drawPeople, drawItems, drawMaze, drawHints][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id !== "reset") resetArm = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) { tab = +id.slice(4); autoTab = -1; }
      else if (id.indexOf("mark:") === 0) { var v = id.slice(5); save.marks[v] = ((save.marks[v] || 0) + 1) % T.marks.length; persist(); }
      else if (id.indexOf("star:") === 0) { var f = id.slice(5); if (save.star[f]) delete save.star[f]; else save.star[f] = 1; persist(); }
      else if (id.indexOf("topic:") === 0) topic = +id.slice(6);
      else if (id === "more") { save.open[topic] = (save.open[topic] || 0) + 1; persist(); }
      else if (id === "all") { save.all = !save.all; if (!save.all) save.secret = false; persist(); }
      else if (id === "secret") { save.secret = !save.secret; persist(); }
      else if (id === "reset") {
        if (resetArm > 0) { save = EMPTY(); resetArm = 0; prev = null; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
