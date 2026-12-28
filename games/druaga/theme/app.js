/* ドルアーガの塔 2画面目
 *  HINT  … 今いる階の宝箱の出し方・効果（「ヒントをかくす／見せる」をタッチで切り替え），取りのがしの警告
 *  ITEM  … 持っている宝の一覧（60階ぶんのマス．タッチで説明）
 *  MAP   … 今の階の迷路の全体図と，自分・鍵・とびら・宝箱の位置
 *  RECORD… 階ごとの最高記録（クリア時の残りタイム），やられた回数
 * メモリへの書き込みはしない（読むだけ）．番地の意味は NOTES.md．
 */
(function () {
  "use strict";
  var HINTS = window.DRUAGA_HINTS, NEEDS = window.DRUAGA_NEEDS;
  var TABS = ["HINT", "ITEM", "MAP", "RECORD"], tab = +(DS.q.get("tab") || 0);
  var save = DS.load("druaga_ds", null) || { hide: false, best: {}, deaths: {}, chest: {}, total: 0, top: 0 };
  var reveal = {}, sel = +(DS.q.get("sel") || 0), prev = null, lastTime = 0, playFloor = 0, resetArm = 0, mazeCache = {};
  var KIND = { must: ["かならず取る", "r"], good: ["取ると楽", "n"], opt: ["どちらでも", "g"], trap: ["取ると損", "p"], none: ["宝箱なし", "g"] };
  var ROWS = 7, COLS = 16;

  function persist() { DS.save("druaga_ds", save); }
  function has(V, n) { return V["i" + n] > 0; }
  function hint(f) { return HINTS[f] || { n: "", h: "", e: "", k: "none" }; }
  function timeOf(V) {
    var s = "";
    for (var i = 0; i < 5; i++) { var d = V["t" + i] - 0x60; s += (d >= 0 && d <= 9) ? d : (s ? "0" : ""); }
    return +s || 0;
  }
  function inGame(V) { return V.floor >= 1 && V.floor <= 60; }
  // 宝箱の状態：0=まだ 1=出た 2=取った 3=この階には無い
  function chestState(V) {
    var f = V.floor;
    if (hint(f).k === "none") return 3;
    if (V.taken || has(V, f)) return 2;
    return V.chest ? 1 : 0;
  }
  function hidden(f) { return save.hide && !reveal[f]; }

  // ---- 迷路：階数だけから作る（PRG $C668〜 と同じ手順．games/druaga/mazegen.py と同じ内容）----
  function mazeGen(floor) {
    if (mazeCache[floor]) return mazeCache[floor];
    var s54 = (floor * 3 + 3) & 255, s53 = (s54 + 2) & 255, m = [], i;
    for (i = 0; i < 128; i++) m.push(0);
    function rng() {
      s53 = (s53 * 5 + 1) & 255;
      var carry = s54 >> 7; s54 = (s54 << 1) & 255;
      if (carry === ((s54 >> 5) & 1)) s54 = (s54 + 1) & 255;
      return s54 ^ s53;
    }
    var DIRS = [[0x11, 0x14, -16], [0x14, 0x11, 16], [0x18, 0x12, -1], [0x12, 0x18, 1]], ND = [-16, 16, -1, 1];
    for (var start = 0x10; start !== 0x70; start++) {
      for (i = 0; i < 128; i++) m[i] &= 15;
      var cur = start;
      if (m[cur] !== 0) continue;
      for (;;) {
        if ((cur & 15) === 15) break;
        var free = false;
        for (i = 0; i < 4; i++) if (!(m[(cur + ND[i]) & 127] & 0xF0)) free = true;
        if (!free) break;
        var d, nx;
        do { d = DIRS[rng() & 3]; nx = (cur + d[2]) & 127; } while (m[nx] & 0xF0);
        var old = m[nx]; m[nx] |= d[1]; m[cur] |= d[0]; cur = nx;
        if (old || (cur & 15) === 15 || cur >= 0x70 || cur < 0x10) break;
      }
    }
    if (floor === 60) {
      for (i = 0; i < 128; i++) m[i] = 0x0A;
      for (var x = 0x0E, k = 0; k < 7; k++, x += 0x10) { m[x] = 8; m[x + 1] = 2; }
    }
    for (i = 0; i < 128; i++) m[i] &= 15;
    return (mazeCache[floor] = m);
  }
  function wallRight(m, r, c) { return c === COLS - 1 || !!(m[r * 16 + c] & 4) || !!(m[(r + 1) * 16 + c] & 1); }
  function wallDown(m, r, c) { return r === ROWS - 1 || (c > 0 && !!(m[(r + 1) * 16 + c - 1] & 2)) || !!(m[(r + 1) * 16 + c] & 8); }

  // ---- 取りのがしの警告 ----
  function warnings(V) {
    var f = V.floor, h = hint(f), out = [], cs = chestState(V), hid = hidden(f);
    if (h.bal && !has(V, h.bal) && cs !== 2) out.push(["r", h.bal + "階のバランスが無い！ この階の宝は呪いの品になる．取らないこと"]);
    if (h.lock && !has(V, h.lock) && cs !== 2) out.push(["o", "この階は鍵つきの宝箱．" + h.lock + "階のアンロックが無いと開かない"]);
    if (h.k === "trap" && cs !== 2 && !hid) out.push(["p", "この階の宝は取ると損．出ても取らないほうがよい"]);
    if (h.k === "must" && cs !== 2 && !(h.bal && !has(V, h.bal))) {
      out.push([V.key ? "r" : "y", V.key ? "まだ宝を取っていない！ とびらに入る前に取ること" : "この階の宝は先で必要になる．取ってから上へ"]);
    }
    var seen = {};
    NEEDS.forEach(function (n) {
      var a = n[0], b = n[1];
      if (a >= f || has(V, a) || seen[a] || (b === f && (a === h.bal || a === h.lock))) return;
      if (b < 59 && (has(V, b) || b < f)) return;      // もう使い終わった／相手の階を過ぎた（その階自体の警告が別に出る）
      seen[a] = 1;
      out.push(["r", a + "階の" + (save.hide ? "宝" : hint(a).n) + "を取っていない → " + n[2]]);
    });
    return out;
  }

  // ---- 記録 ----
  // やられた直後は階数（$C0）が一瞬だけ 1 つ下がってから戻る（実測）．その間は直前に遊んでいた階として扱う
  function fixFloor(V) {
    if (!V.play && playFloor && V.floor === playFloor - 1) V.floor = playFloor;
  }
  function update(V, first) {
    fixFloor(V);
    var f = V.floor, t = timeOf(V), now = { f: f, lives: V.lives, chest: V.chest, play: V.play };
    if (prev && !first) {
      if (playFloor >= 1 && f === playFloor + 1 && prev.f === playFloor) {     // 遊んでいた階の 1 つ上へ進んだ＝クリア
        if (!(save.best[playFloor] >= lastTime)) save.best[playFloor] = lastTime;
        persist();
      }
      if (inGame(V) && prev.f >= 1 && V.lives < prev.lives) death(f);
      if (f === 0 && prev.f >= 1 && prev.lives === 0) death(prev.f);   // 最後の1人がやられてタイトルへ
      if (inGame(V) && f === prev.f && !prev.chest && V.chest && !(save.chest[f] >= t)) { save.chest[f] = t; persist(); }
    }
    if (inGame(V)) {
      if (V.play) { lastTime = t; playFloor = f; }
      if (f > save.top) { save.top = f; persist(); }
      if (!prev || prev.f !== f) sel = f;
    }
    if (f === 0) playFloor = 0;
    prev = now;
  }
  function death(f) { save.deaths[f] = (save.deaths[f] || 0) + 1; save.total++; persist(); }

  // ---- 部品 ----
  function icon(f, x, y, s) {
    var im = DS.img.items; if (!im || !im.naturalWidth) return;
    DS.g.drawImage(im, ((f - 1) % 10) * 16, Math.floor((f - 1) / 10) * 16, 16, 16, x, y, 16 * (s || 1), 16 * (s || 1));
  }
  function box(x, y, w, h, c) { var g = DS.g; g.strokeStyle = DS.COLORS[c] || c; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
  function sysButton(id, x, y, w, h, label, on) {
    DS.frame(x, y, w, h, on ? "y" : "w", on ? "#303030" : "#000");
    DS.sys(label, x + w / 2, y + (h - 10) / 2 - 1, 10, on ? "y" : "w", "center");
    DS.hit(id, x, y, w, h);
  }

  function header(V) {
    DS.rect(0, 0, 320, 240, "k");
    if (!inGame(V)) {
      DS.text("THE TOWER OF DRUAGA", 8, 6, "o");
      DS.sys("ゲームが始まると，ここに階の情報が出ます", 8, 18, 10, "g");
      return;
    }
    var f = V.floor, cs = chestState(V), t = timeOf(V);
    DS.text("FLOOR", 4, 4, "o"); DS.text(DS.pad(f, 2), 48, 4, "w");
    DS.text("TIME", 76, 4, "o"); DS.text(DS.pad(t, 5), 112, 4, t <= 5000 ? "r" : "w");
    DS.text("GIL", 164, 4, "o"); DS.text("" + V.lives, 192, 4, "w");
    DS.sys("のこり", 204, 3, 9, "g");
    DS.sys("鍵", 4, 16, 10, "g"); DS.sys(V.key ? "取った" : "まだ", 16, 16, 10, V.key ? "n" : "w");
    DS.sys("宝箱", 60, 16, 10, "g");
    var L = [["まだ出ていない", "w"], ["出た！", "y"], ["取った", "n"], ["この階には無い", "g"]][cs];
    DS.sys(L[0], 84, 16, 10, (cs === 1 && (DS.tick >> 2) & 1) ? "o" : L[1]);
    DS.rect(0, 29, 320, 1, "d");
  }

  // ---- HINT ----
  function drawHint(V) {
    sysButton("hide", 236, 2, 82, 24, save.hide ? "ヒントを見せる" : "ヒントをかくす", save.hide);
    if (!inGame(V)) { DS.sysWrap("宝箱の出し方は，階に入ると自動で切りかわります．右上のボタンで，ヒントをかくすことができます．", 10, 60, 300, 12, "w", 17); return; }
    var f = V.floor, h = hint(f), y = 34, cs = chestState(V), K = KIND[h.k];
    if (hidden(f)) {
      DS.frame(20, 40, 280, 62, "g");
      DS.sys("ヒントは かくしてあります", 160, 50, 13, "w", "center");
      sysButton("reveal", 90, 72, 140, 22, "この階だけ見る");
      y = 108;
    } else {
      if (h.k !== "none") {
        DS.rect(5, y - 1, 34, 34, "d"); icon(f, 6, y, 2);
        DS.sys(h.n + (h.u ? " ？" : ""), 46, y, 14, "y");
        DS.sys(K[0], 46, y + 19, 10, K[1]);
        if (save.chest[f]) DS.sys("最速で出したとき 残りタイム " + save.chest[f], 316, y + 20, 9, "g", "right");
        y += 38;
        DS.sys("出し方", 6, y, 10, "c"); y += 13;
        y += DS.sysWrap(h.h, 10, y, 304, 12, "w", 15) * 15 + 3;
        DS.sys("効果", 6, y, 10, "c"); y += 13;
        y += DS.sysWrap(h.e, 10, y, 304, 11, "w", 14) * 14 + 3;
        if (h.u) { DS.sys("？＝資料によって書き方がちがう階", 10, y, 9, "g"); y += 12; }
      } else {
        DS.sys("この階に宝箱はありません", 6, y, 13, "g"); y += 20;
        if (h.h) y += DS.sysWrap(h.h, 10, y, 304, 12, "w", 15) * 15 + 3;
      }
    }
    var ws = warnings(V), maxY = 240 - DS.TAB_H - 2;
    for (var i = 0; i < ws.length; i++) {
      var lines = Math.ceil(DS.sysW(ws[i][1], 10) / 300), more = i < ws.length - 1 ? 13 : 0;
      if (y + lines * 12 + more > maxY) { DS.sys("ほかに " + (ws.length - i) + " 件（ITEM の赤わくが取りのがし）", 10, y, 10, "r"); break; }
      DS.rect(4, y + 1, 3, 9, ws[i][0]);
      y += DS.sysWrap(ws[i][1], 10, y, 306, 10, ws[i][0], 12) * 12 + 1;
    }
  }

  // ---- ITEM ----
  var GX = 5, GY = 32, CW = 31, CH = 23;
  function grid(V, cell) {
    for (var f = 1; f <= 60; f++) {
      var x = GX + ((f - 1) % 10) * CW, y = GY + Math.floor((f - 1) / 10) * CH;
      cell(f, x, y);
      if (inGame(V) && f === V.floor) box(x, y, CW, CH, "y");
      if (f === sel) box(x + 1, y + 1, CW - 2, CH - 2, "c");
      DS.hit("f:" + f, x, y, CW, CH);
    }
  }
  function drawItems(V) {
    var cur = inGame(V) ? V.floor : 0, n = 0;
    grid(V, function (f, x, y) {
      var h = hint(f), own = has(V, f), miss = h.k === "must" && !own && f < cur;
      DS.rect(x, y, CW - 1, CH - 1, own ? "#202020" : "#0c0c0c");
      DS.text(DS.pad(f, 2), x + 1, y + 1, own ? "w" : (miss ? "r" : "d"));
      if (own) { icon(f, x + 14, y + 7, 1); n++; }
      else if (h.k === "none") DS.text("-", x + 18, y + 11, "d");
      if (miss) box(x, y, CW - 1, CH - 1, "r");
    });
    var y = GY + 6 * CH + 3, h = hint(sel);
    if (sel >= 1 && sel <= 60) {
      var own = has(V, sel), secret = save.hide && !own && !reveal[sel];
      DS.sys(sel + "階", 6, y, 11, "c");
      DS.sys(h.k === "none" ? "宝箱なし" : (secret ? "？？？" : h.n), 36, y, 11, "y");
      DS.sys(own ? "持っている" : (h.k === "none" ? "" : "持っていない"), 316, y, 10, own ? "n" : "g", "right");
      if (h.k !== "none" && !secret) DS.sysWrap(h.e, 6, y + 14, 308, 10, "w", 12);
    } else DS.sys("マスをタッチすると説明が出ます．持っている数 " + n, 6, y, 10, "g");
  }

  // ---- MAP ----
  function drawMap(V) {
    if (!inGame(V)) { DS.sys("ゲームが始まると，階の迷路が出ます", 10, 60, 12, "w"); return; }
    var g = DS.g, f = V.floor, m = mazeGen(f), S = 18, X0 = 16, Y0 = 36, r, c;
    DS.rect(X0 - 3, Y0 - 3, COLS * S + 6, ROWS * S + 6, "#9c9c9c");
    DS.rect(X0, Y0, COLS * S, ROWS * S, "#6c0600");
    g.fillStyle = "#e8e8e8";
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
      if (c < COLS - 1 && wallRight(m, r, c)) g.fillRect(X0 + (c + 1) * S - 1, Y0 + r * S - 1, 2, S + 2);
      if (r < ROWS - 1 && wallDown(m, r, c)) g.fillRect(X0 + c * S - 1, Y0 + (r + 1) * S - 1, S + 2, 2);
    }
    function cx(px) { return X0 + ((px - 9) / 24 + 0.5) * S; }
    function cy(py) { return Y0 + ((py - 0x20) / 24 + 0.5) * S; }
    var blink = (DS.tick >> 2) & 1, cs = chestState(V);
    // とびら
    var dx = X0 + V.dc * S, dy = Y0 + V.dr * S;
    DS.rect(dx + 4, dy + 3, 10, 13, "c"); DS.rect(dx + 6, dy + 5, 6, 11, "k"); DS.rect(dx + 10, dy + 10, 2, 2, "c");
    // 宝箱（出る場所＝階のスタート地点）．物体の表（$0600〜）の X は自機の座標より 24 大きい
    if (cs !== 3 && cs !== 2) {
      var tx = Math.round(cx(V.sxh * 256 + V.sxl - 24)), ty = Math.round(cy(V.sy));
      if (cs === 1) { DS.rect(tx - 6, ty - 5, 12, 10, blink ? "y" : "o"); DS.rect(tx - 6, ty - 1, 12, 1, "k"); DS.rect(tx - 1, ty - 2, 2, 3, "k"); }
      else box(tx - 6, ty - 5, 12, 10, "o");
    }
    // 鍵
    if (!V.key) {
      var kx = Math.round(cx(V.kxh * 256 + V.kxl - 24)), ky = Math.round(cy(V.ky));
      g.fillStyle = DS.COLORS.o; g.fillRect(kx - 5, ky - 3, 6, 6); g.fillRect(kx + 1, ky - 1, 6, 2); g.fillRect(kx + 4, ky + 1, 2, 2);
      g.fillStyle = "#6c0600"; g.fillRect(kx - 3, ky - 1, 2, 2);
    }
    // 自分
    var px = Math.round(cx(((V.xh * 256 + V.xl) - 0x21) & 0xFFFF)), py = Math.round(cy(V.y));
    DS.rect(px - 4, py - 4, 8, 8, "k"); DS.rect(px - 3, py - 3, 6, 6, blink ? "w" : "y");
    // 凡例
    var ly = Y0 + ROWS * S + 8;
    DS.rect(10, ly + 2, 6, 6, "y"); DS.sys("自分", 20, ly, 10, "w");
    DS.rect(54, ly + 2, 6, 6, "o"); DS.sys("鍵", 64, ly, 10, "w");
    DS.rect(88, ly + 1, 6, 8, "c"); DS.sys("とびら", 98, ly, 10, "w");
    box(140, ly + 1, 9, 8, "o"); DS.sys(cs === 1 ? "宝箱（出た！）" : "宝箱の出る場所", 153, ly, 10, cs === 1 ? "y" : "w");
    var left = has(V, 29) ? "何回でも" : has(V, 7) ? "あと " + Math.max(0, 4 - V.mat) + " 回" : has(V, 1) ? "あと " + Math.max(0, 2 - V.mat) + " 回" : "";
    if (left) DS.sys("マトック " + left, 316, ly, 10, "n", "right");
    DS.sys("こわした壁は出ません．暗い階，見えない鍵・とびらも出ます", 10, ly + 15, 9, "g");
  }

  // ---- RECORD ----
  function drawRecord(V) {
    var cleared = 0, f;
    for (f = 1; f <= 60; f++) if (save.best[f] !== undefined) cleared++;
    grid(V, function (f, x, y) {
      var b = save.best[f], d = save.deaths[f] || 0;
      DS.rect(x, y, CW - 1, CH - 1, b !== undefined ? "#102810" : "#0c0c0c");
      DS.text(DS.pad(f, 2), x + 1, y + 1, f <= save.top ? "g" : "d");
      if (d) DS.rtext("" + Math.min(d, 99), x + CW - 2, y + 1, "r");
      if (b !== undefined) DS.rtext("" + Math.floor(b / 100), x + CW - 2, y + 13, "w");
    });
    var y = GY + 6 * CH + 3;
    DS.sys("白＝クリアしたときの残りタイム÷100（最高）　赤＝やられた回数", 6, y, 9, "g");
    DS.sys("最高 " + save.top + "階　クリア " + cleared + "階ぶん　やられた回数 " + save.total, 6, y + 13, 10, "w");
    if (sel >= 1 && sel <= 60 && save.best[sel] !== undefined) DS.sys(sel + "階の最高 " + save.best[sel], 6, y + 26, 10, "c");
    sysButton("reset", 230, y + 12, 86, 22, resetArm ? "もう1回で消す" : "記録を消す", resetArm > 0);
  }

  var DEF = { floor: 0, lives: 2, t0: 0x62, t1: 0x60, t2: 0x60, t3: 0x60, t4: 0x60, key: 0, chest: 0, taken: 0, play: 0, xh: 1, xl: 2, y: 0xB0,
              sxh: 0, sxl: 0xF9, sy: 0xB0, kxh: 0, kxl: 0xB1, ky: 0x98, dc: 5, dr: 6, mat: 0 };
  DS.start({
    assets: { font: "assets/font.png", items: "assets/items.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOP\u0000RSTUV", "WXYZ\u0000."], daku: "none" },
    init: function (V) {
      for (var k in DEF) if (!(k in V)) V[k] = DEF[k];
      for (var i = 1; i <= 58; i++) if (!(("i" + i) in V)) V["i" + i] = 0;
      if (DS.q.get("hide")) save.hide = DS.q.get("hide") === "1";
      if (DS.q.get("rec")) { try { var r = JSON.parse(DS.q.get("rec")); for (var j in r) save[j] = r[j]; } catch (e) {} }
    },
    update: update,
    draw: function (g, V) {
      if (resetArm > 0) resetArm--;
      header(V);
      [drawHint, drawItems, drawMap, drawRecord][tab](V);
      DS.tabs(TABS, tab);
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "hide") { save.hide = !save.hide; reveal = {}; persist(); }
      else if (id === "reveal") reveal[DS.V.floor] = true;
      else if (id.indexOf("f:") === 0) { var f = +id.slice(2); sel = sel === f ? 0 : f; }
      else if (id === "reset") {
        if (resetArm > 0) { save.best = {}; save.deaths = {}; save.chest = {}; save.total = 0; save.top = 0; resetArm = 0; persist(); }
        else resetArm = 45;
      }
    }
  });
})();
