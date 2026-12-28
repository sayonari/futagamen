/* アトランチスの謎（ファミコン） 2画面目
 *  ZONE   … 今いるゾーン，どこから来たか，このゾーンで見つけた出口．「ヒントを見せる」で ROM の表にある出口・宝箱・アイテムも出す
 *  MAP    … ゾーンのつながり図．入った結果を記録して自動で線を引く（10×10 のマス．1〜99，F＝FINAL，裏＝裏 FINAL）．
 *            マスをタッチすると，そのゾーンの出口と，今いるゾーンからの道順（記録したつながりで行ける最短）を出す
 *  ITEM   … 持っているアイテム 8 種（タッチで説明），残り人数，時間，点数，取った宝箱の数
 *  RECORD … 行ったゾーンの数，見つけたつながりの数，やられた回数（ゾーンごと），記録の消去
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var W = 320, H = 240, TOP = 20, VIEW_B = H - DS.TAB_H, VH = VIEW_B - TOP;
  var D = window.ATLANTIS_DATA || { doors: [], chests: {}, items: [], special: [] }, T = window.ATLANTIS_TEXT;
  var TABS = ["ZONE", "MAP", "ITEM", "RECORD"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("atlantis_ds", null) || { hide: true, seen: {}, edges: {}, deaths: {}, from: {}, total: 0, top: 0 };
  var reveal = {}, sel = DS.q.get("sel") ? +DS.q.get("sel") : -1, isel = -1, prev = null, resetArm = 0, dirty = false, cur = -1;
  var URA = 100, NODES = 101;

  function persist() { DS.save("atlantis_ds", save); dirty = false; }
  function blink() { return (DS.tick >> 2) & 1; }
  // ゾーン（0 始まり）と入口番号 → 図の中の番号．FINAL は 99，合言葉で行く裏 FINAL（入口 $E8）は 100
  function nodeOf(zone, entry) { return zone === 99 && entry === 0xE8 ? URA : zone; }
  function label(n) { return n === URA ? "裏F" : n === 99 ? "F" : String(n + 1); }
  function longName(n) { return n === URA ? "裏 FINAL ZONE" : n === 99 ? "FINAL ZONE" : "ZONE " + (n + 1); }
  function isTitle(V) { return V.p5 === 0x07 && V.p9 === 0x18 && V.pa === 0x28 && V.pb === 0x38; }      // タイトル画面の色
  function inGame(V) { return !V.demo && !isTitle(V) && V.lives <= 99 && V.zone <= 99; }
  function timeOf(V) { return V.t0 * 100 + V.t1 * 10 + V.t2; }
  function score(V) { var s = ""; for (var i = 0; i < 7; i++) { var d = V["s" + i]; if (s || d) s += d; } return s || "0"; }
  function hidden(n) { return save.hide && !reveal[n]; }
  function count(o) { var n = 0; for (var k in o) n++; return n; }

  // ---- ROM の表から作るつながり（ヒント用）----
  var KIND = { 0x82: ["扉", "w"], 0x81: ["閉じた扉（ボンで開く）", "o"], 0x84: ["隠し扉（ボンで現れる）", "p"], 0x88: ["落ちる・入るだけで移る", "c"],
               s: ["決まった場所で下を連打", "p"], n: ["合言葉のとおりにボンを爆発", "p"], d: ["ダイヤを取ると出る扉", "n"] };
  var romOut = null;
  function rom() {
    if (romOut) return romOut;
    romOut = []; for (var i = 0; i < NODES; i++) romOut.push([]);
    D.doors.forEach(function (d, i) {
      var to = D.doors[d[3]]; if (!to || d[3] === i) return;            // 行き先が自分＝スタート地点
      if (i === 0xE8) return;                                           // 裏 FINAL の出口は下で足す
      romOut[d[0]].push({ to: nodeOf(to[0], d[3]), kind: d[3] === 0xE8 ? "n" : d[4] });     // 裏 FINAL へは合言葉のワープ
    });
    var e8 = D.doors[0xE8]; if (e8 && D.doors[e8[3]]) romOut[URA].push({ to: nodeOf(D.doors[e8[3]][0], e8[3]), kind: e8[4] });
    D.special.forEach(function (s) { var to = D.doors[s[1]]; if (to) romOut[s[0]].push({ to: nodeOf(to[0], s[1]), kind: s[2] }); });
    return romOut;
  }
  function recOut(n) {           // 記録したつながり：n から行けたゾーンの一覧
    var out = [];
    for (var k in save.edges) { var p = k.split(">"); if (+p[0] === n) out.push([+p[1], save.edges[k]]); }
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }
  // 今いる所から to までの道順（幅優先）．useRom＝ヒントの線も使う
  function route(from, to, useRom) {
    if (from < 0 || to < 0) return null; if (from === to) return [from];
    var adj = [], i, k;
    for (i = 0; i < NODES; i++) adj.push([]);
    for (k in save.edges) { var p = k.split(">"); adj[+p[0]].push(+p[1]); }
    if (useRom) rom().forEach(function (L, a) { L.forEach(function (e) { if (e.to !== 41) adj[a].push(e.to); }); });      // 42 面（BLACK HOLE）は通らない
    var back = {}, q = [from]; back[from] = -1;
    while (q.length) {
      var a = q.shift();
      for (i = 0; i < adj[a].length; i++) {
        var b = adj[a][i]; if (b in back) continue;
        back[b] = a; if (b === to) { var path = [b]; while (back[path[0]] >= 0) path.unshift(back[path[0]]); return path; }
        q.push(b);
      }
    }
    return null;
  }

  // ---- 記録 ----
  function update(V, first) {
    var g = inGame(V), n = g ? nodeOf(V.zone, V.entry) : -1, now = { n: n, lives: V.lives };
    if (g) {
      if (!save.seen[n]) { save.seen[n] = 1; dirty = true; }
      var num = n === URA ? 101 : n + 1; if (num > save.top) { save.top = num; dirty = true; }
      if (prev && prev.n >= 0 && !first) {
        if (n !== prev.n && V.lives === prev.lives) {                 // 別のゾーンへ移った → つながりを記録
          var k = prev.n + ">" + n; save.edges[k] = (save.edges[k] || 0) + 1; save.from[n] = prev.n; dirty = true;
        }
        if (V.lives === prev.lives - 1 || (prev.lives === 0 && V.lives === 255)) { save.deaths[prev.n] = (save.deaths[prev.n] || 0) + 1; save.total++; dirty = true; }
      }
      if (n !== cur) reveal = {};
    } else if (prev && prev.n >= 0 && prev.lives === 0 && V.lives === 255) { save.deaths[prev.n] = (save.deaths[prev.n] || 0) + 1; save.total++; dirty = true; }
    cur = n; prev = now;
    if (dirty) persist();
  }

  // ---- 部品 ----
  function itemIcon(i, x, y, s) { var im = DS.img.items; if (im && im.naturalWidth) DS.g.drawImage(im, i * 16, 0, 16, 16, x, y, 16 * (s || 1), 16 * (s || 1)); }
  function box(x, y, w, h, c) { var g = DS.g; g.fillStyle = DS.COLORS[c] || c; g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); }
  function sysButton(id, x, y, w, h, label2, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label2, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }
  function header(V) {
    DS.rect(0, 0, W, TOP, "#000");
    if (cur < 0) { DS.text("ATLANTIS NO NAZO", 6, 6, "o"); DS.sys("ゲームが始まると表示されます", 144, 5, 10, "g"); DS.rect(0, TOP - 1, W, 1, "d"); return; }
    if (cur === URA) DS.sys("裏", 4, 4, 10, "y");
    DS.text(cur === 99 || cur === URA ? "FINAL ZONE" : "ZONE " + (cur + 1), cur === URA ? 16 : 4, 6, "y");
    var t = timeOf(V); DS.text("TIME", 108, 6, "g"); DS.text(t ? DS.pad(t, 3) : "OUT", 144, 6, t <= 100 ? "r" : "w");
    DS.text("REST", 178, 6, "g"); DS.text(String(V.lives), 214, 6, "w");
    for (var i = 0; i < 8; i++) if (V["i" + i]) DS.g.drawImage(DS.img.items, i * 16 + 2, 2, 12, 12, 232 + i * 11, 4, 10, 10); else DS.rect(235 + i * 11, 8, 3, 3, "d");
    DS.rect(0, TOP - 1, W, 1, "d");
  }

  // ---- ZONE ----
  function drawZone(V) {
    DS.rect(0, TOP, W, VH, "#000");
    sysButton("hide", 232, TOP + 3, 84, 22, save.hide ? "ヒントを見せる" : "ヒントをかくす", save.hide);
    if (cur < 0) { DS.sysWrap("扉に入るたびに，どのゾーンからどのゾーンへ行けたかを記録して，MAP タブの図に線を引きます．ヒントを見せると，ROM の表にあるつながりも出ます．", 8, TOP + 34, 300, 11, "w", 16); return; }
    var y = TOP + 3, n = cur;
    var big = n === URA ? "裏F" : n === 99 ? "FINAL" : String(n + 1), bw = DS.sysW(big, 30);
    DS.sys(big, 8, y - 2, 30, "y"); if (n < 99) DS.sys("面", 8 + bw + 3, y + 14, 11, "g");
    var fx = Math.max(96, 8 + bw + 22);
    if (save.from[n] !== undefined) DS.sys(longName(save.from[n]) + " から来た", fx, y + 2, 10, "w"); else DS.sys(n === 0 ? "スタート地点" : "", fx, y + 2, 10, "g");
    DS.sys("やられた回数 " + (save.deaths[n] || 0), fx, y + 16, 10, save.deaths[n] ? "r" : "g");
    y += 36;
    var rec = recOut(n);
    DS.sys("見つけた出口（実際に入った記録）", 6, y, 10, "c"); y += 14;
    if (!rec.length) { DS.sys("まだありません．扉に入ると自動で記録します", 12, y, 10, "g"); y += 14; }
    else {
      var x = 12;
      rec.forEach(function (r) {
        var s = "→ " + label(r[0]) + (r[1] > 1 ? "（" + r[1] + "回）" : ""), w = DS.sysW(s, 11) + 12;
        if (x + w > W - 4) { x = 12; y += 15; }
        DS.sys(s, x, y, 11, "w"); x += w;
      });
      y += 16;
    }
    y += 2;
    if (hidden(n)) {
      DS.frame(20, y, 280, 50, "g"); DS.sys("ヒントは かくしてあります", 160, y + 7, 12, "w", "center");
      sysButton("reveal", 90, y + 25, 140, 20, "このゾーンだけ見る");
      return;
    }
    DS.sys("このゾーンの出口（ROM の表）", 6, y, 10, "p"); y += 13;
    var outs = rom()[n], known = {}; rec.forEach(function (r) { known[r[0]] = 1; });
    if (!outs.length) { DS.sys("出口はありません", 12, y, 10, "g"); y += 12; }
    outs.slice(0, 6).forEach(function (e) {
      var K = KIND[e.kind] || ["?", "g"];
      DS.rect(12, y + 3, 5, 5, K[1]); DS.sys("→ " + label(e.to), 22, y, 10, "w"); DS.sys(K[0], 62, y, 10, K[1]);
      if (known[e.to]) DS.sys("済", 250, y, 9, "n");
      if (e.to === 41) DS.sys("BLACK HOLE！", 250 + (known[e.to] ? 14 : 0), y, 9, "r");
      y += 12;
    });
    if (outs.length > 6) { DS.sys("ほか " + (outs.length - 6) + " か所", 22, y, 9, "g"); y += 11; }
    var zc = n === URA ? 0 : (D.chests[n] || 0), its = [];
    D.items.forEach(function (it) { if (it[0] === n && n !== URA) its.push(it[1]); });
    DS.sys("宝箱 " + zc + " 個", 12, y + 2, 10, "y");
    if (its.length) { DS.sys("アイテム", 84, y + 2, 10, "y"); its.forEach(function (k, j) { itemIcon(k, 128 + j * 18, y - 1, 1); }); }
  }

  // ---- MAP ----
  var GX = 5, GY = TOP + 3, CW = 31, CH = 14;
  function cellPos(n) { return n === URA ? [GX + 9 * CW, GY + 10 * CH] : [GX + (n % 10) * CW, GY + Math.floor(n / 10) * CH]; }
  function line(a, b, c, alpha, w) {
    var g = DS.g, p = cellPos(a), q = cellPos(b);
    g.globalAlpha = alpha; g.strokeStyle = DS.COLORS[c] || c; g.lineWidth = w || 1; g.beginPath();
    g.moveTo(p[0] + CW / 2, p[1] + CH / 2); g.lineTo(q[0] + CW / 2, q[1] + CH / 2); g.stroke(); g.globalAlpha = 1;
  }
  function drawMap(V) {
    var g = DS.g, n, k, p, showRom = !save.hide;
    DS.rect(0, TOP, W, VH, "#000");
    for (n = 0; n < NODES; n++) {              // マス
      p = cellPos(n); var seen = !!save.seen[n];
      DS.rect(p[0], p[1], CW - 1, CH - 1, seen ? "#0c2c5c" : "#101010");
    }
    if (showRom) rom().forEach(function (L, a) { L.forEach(function (e) { line(a, e.to, "g", 0.2); }); });
    for (k in save.edges) { p = k.split(">"); line(+p[0], +p[1], "w", 0.75); }
    var focus = sel >= 0 ? sel : cur, path = (sel >= 0 && cur >= 0 && sel !== cur) ? route(cur, sel, showRom) : null;
    if (focus >= 0) recOut(focus).forEach(function (r) { line(focus, r[0], "c", 1, 2); });
    if (path) for (k = 0; k + 1 < path.length; k++) line(path[k], path[k + 1], "y", 1, 2);
    for (n = 0; n < NODES; n++) {              // 番号と印
      p = cellPos(n); var seen2 = !!save.seen[n];
      if (seen2 || showRom || n === URA) DS.ctext(n === URA ? "URA" : label(n), p[0] + CW / 2, p[1] + 3, seen2 ? "w" : "g");
      if (save.deaths[n]) DS.rect(p[0] + CW - 5, p[1] + 1, 3, 3, "r");
      if (n === sel) box(p[0] - 1, p[1] - 1, CW + 1, CH + 1, "c");
      if (n === cur) box(p[0] - 1, p[1] - 1, CW + 1, CH + 1, blink() ? "y" : "r");
      DS.hit("n:" + n, p[0], p[1], CW, CH);
    }
    DS.sys("白い線＝入った記録" + (showRom ? "　灰色＝ROM の表" : ""), GX, GY + 10 * CH + 1, 9, "g");
    var y = GY + 11 * CH + 2;
    if (focus < 0) { DS.sys("ゲームが始まると，つながりを自動で記録します", 6, y, 10, "g"); return; }
    var rec = recOut(focus), s = longName(focus) + (focus === cur ? "（いまここ）" : "") + "　出口：";
    s += rec.length ? rec.map(function (r) { return label(r[0]); }).join("，") : "まだ記録なし";
    DS.sys(s, 6, y, 10, focus === cur ? "y" : "c");
    if (sel >= 0 && sel !== cur && cur >= 0) {
      if (path) DS.sysWrap("道順（" + (path.length - 1) + " 回）：" + path.map(label).join(" → "), 6, y + 13, 308, 10, "y", 12);
      else DS.sys("道順：" + (showRom ? "行けません" : "記録したつながりでは まだ行けません"), 6, y + 13, 10, "g");
    } else DS.sys("マスをタッチ：そのゾーンの出口と，ここからの道順", 6, y + 13, 9, "g");
  }

  // ---- ITEM ----
  function drawItem(V) {
    DS.rect(0, TOP, W, VH, "#000");
    var y = TOP + 4, i, own = 0;
    for (i = 0; i < 8; i++) if (V["i" + i]) own++;
    DS.sys("アイテム（タッチで説明）", 6, y, 10, "y"); DS.sys("持っている " + own + " / 8", 314, y, 10, "w", "right"); y += 14;
    for (i = 0; i < 8; i++) {
      var has = !!V["i" + i], x = 6 + i * 39;
      DS.frame(x, y, 37, 38, isel === i ? "y" : has ? "c" : "d", has ? "#001830" : "#000");
      if (!has) DS.g.globalAlpha = 0.25; itemIcon(i, x + 3, y + 3, 2); DS.g.globalAlpha = 1;
      DS.hit("it:" + i, x, y, 37, 38);
    }
    y += 42;
    DS.frame(4, y, 312, 68, "w");
    if (isel >= 0) {
      var it = T.items[isel], h2 = !!V["i" + isel];
      DS.sys(it.n, 12, y + 5, 12, "y"); DS.sys(h2 ? "持っている" : "持っていない", 308, y + 6, 10, h2 ? "n" : "g", "right");
      DS.sysWrap(it.e, 12, y + 22, 296, 10, "w", 13);
      if (!save.hide) { var zs = []; D.items.forEach(function (d) { if (d[1] === isel && d[0] < 100) zs.push(d[0] + 1); }); DS.sys("置いてある面：" + zs.sort(function (a, b) { return a - b; }).join("，"), 12, y + 51, 10, "p"); }
      else DS.sys("置いてある面は，ヒントを見せると出ます", 12, y + 51, 9, "g");
    } else DS.sysWrap("アイテムは決まったゾーンに置いてあります．ゾーンが変わるときの画面にも，持っているアイテムが並びます．", 12, y + 8, 296, 10, "g", 14);
    y += 74;
    if (cur < 0) return;
    DS.sys("残り人数", 8, y, 10, "y"); DS.text(String(V.lives), 60, y + 2, "w");
    DS.sys("時間", 100, y, 10, "y"); var t = timeOf(V); DS.text(t ? DS.pad(t, 3) : "OUT", 128, y + 2, t <= 100 ? "r" : "w");
    DS.sys("点数", 180, y, 10, "y"); DS.text(DS.pad(score(V), 7, "0"), 208, y + 2, "w");
    y += 16;
    DS.sys("取った宝箱 " + V.chests + " 個（全部で 200）", 8, y, 10, "w");
    if (V.i4) DS.sys("「2」で得点 2 倍中", 200, y, 10, "o");
    y += 14;
    if (V.dia) DS.sys("ダイヤモンドを取った！", 8, y, 10, "n");
  }

  // ---- RECORD ----
  function drawRecord(V) {
    DS.rect(0, TOP, W, VH, "#000");
    var y = TOP + 6, total = 0, found = count(save.edges), k;
    rom().forEach(function (L) { var u = {}; L.forEach(function (e) { u[e.to] = 1; }); total += count(u); });
    DS.frame(4, y, 312, 62, "w");
    DS.sys("行ったゾーン " + count(save.seen) + " / 101", 12, y + 6, 11, "w");
    DS.sys("見つけたつながり " + found + (save.hide ? "" : " / " + total), 160, y + 6, 11, "w");
    DS.sys("いちばん大きい番号 " + (save.top ? (save.top === 101 ? "裏 FINAL" : save.top === 100 ? "FINAL" : save.top + " 面") : "-"), 12, y + 24, 10, "w");
    DS.sys("やられた回数 " + save.total, 160, y + 24, 10, save.total ? "r" : "w");
    DS.sys("通常は行けない 55・59・84 面をのぞくと 98 ゾーン", 12, y + 42, 9, "g");
    y += 68;
    DS.frame(4, y, 312, 62, "w");
    DS.sys("よくやられるゾーン", 12, y + 5, 10, "y");
    var list = []; for (k in save.deaths) list.push([+k, save.deaths[k]]);
    list.sort(function (a, b) { return b[1] - a[1] || a[0] - b[0]; });
    if (!list.length) DS.sys("まだありません", 12, y + 22, 10, "g");
    list.slice(0, 8).forEach(function (e, i) { var x = 12 + (i % 4) * 76, yy = y + 22 + (i >> 2) * 17; DS.sys(label(e[0]) + (e[0] < 99 ? " 面" : ""), x, yy, 10, "w"); DS.sys(e[1] + " 回", x + 66, yy, 10, "r", "right"); });
    sysButton("reset", 226, VIEW_B - 26, 90, 22, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
    sysButton("hide", 4, VIEW_B - 26, 100, 22, save.hide ? "ヒントを見せる" : "ヒントをかくす", save.hide);
  }

  var DEF = { zone: 0, entry: 0, lives: 0, t0: 9, t1: 9, t2: 9, chests: 0, intro: 0, dead: 0, demo: 0, dia: 0, p5: 0x07, p9: 0x18, pa: 0x28, pb: 0x38 };
  DS.start({
    assets: { font: "assets/font.png", items: "assets/items.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ"], daku: "none" },
    init: function (V) {
      var k, i;
      for (k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (i = 0; i < 7; i++) if (!(("s" + i) in V)) V["s" + i] = 0;
      for (i = 0; i < 8; i++) if (!(("i" + i) in V)) V["i" + i] = 0;
      if (DS.q.get("hide")) save.hide = DS.q.get("hide") === "1";
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      [drawZone, drawMap, drawItem, drawRecord][tab](V);
      header(V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (id !== "reset") resetArm = 0;
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "hide") { save.hide = !save.hide; reveal = {}; persist(); }
      else if (id === "reveal") reveal[cur] = true;
      else if (id.indexOf("n:") === 0) { var n = +id.slice(2); sel = sel === n ? -1 : n; }
      else if (id.indexOf("it:") === 0) { var i = +id.slice(3); isel = isel === i ? -1 : i; }
      else if (id === "reset") {
        if (resetArm > 0) { save.seen = {}; save.edges = {}; save.deaths = {}; save.from = {}; save.total = 0; save.top = 0; resetArm = 0; sel = -1; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
