/* ファザナドゥ（ファミコン） 2画面目
 *  ちず     … 区域ごとの「画面のつながり」の図（ROM の表から作った本物のつながり）．現在地，行った画面，扉（建物・別の画面・別の区域）
 *  つよさ   … 体力・マジック・ゴールド・経験値・称号，装備（武器・よろい・たて・魔法・道具）
 *  もちもの … 武器・よろい・たて・魔法・道具の一覧と，鍵の数
 *  きろく   … 区域ごとの行った画面の数，入った建物の数
 * 体力・マジック・ゴールド・経験値は上端の帯にいつも出す．
 * 教会で表示された合言葉を端末内に自動で控える（拡張環境のみ）．
 */
(function () {
  "use strict";
  var D = window.FAX_DATA || { areas: [], names: { w: [], a: [], s: [], m: [], i: [] }, ranks: [], exp: [] };
  var W = 320, H = 240, TOP = 13, BOT = H - DS.TAB_H, VH = BOT - TOP;
  var TABS = ["ちず", "つよさ", "もちもの", "きろく", "あいことば"], tab = +(DS.q.get("tab") || 0);
  var viewArea = DS.q.get("area") !== null ? +DS.q.get("area") : -1;      // -1＝いまいる区域を追う
  var store = DS.load("faxanadu_ds", null) || { v: 1, seen: {}, bld: {}, out: null };
  var dirty = false, confirmReset = 0, cand = "", candN = 0, prevKey = null;
  // 区域の呼び名（自分で書いた）．エオリスだけは町の人のせりふで確かめた．ほかは番号のまま
  var AN = ["エオリス", "ちいき 1", "ちいき 2", "まちの とおり", "たてものの なか", "ちいき 5", "ちいき 6", "ちいき 7"];
  var BUILDING = 4;

  function persist() { DS.save("faxanadu_ds", store); dirty = false; }
  function gold(V) { return (V.gold | 0) + ((V.gold2 | 0) << 16); }
  function playing(V) { return V.hp !== undefined && V.area < 8 && (V.hp > 0 || V.exp > 0 || gold(V) > 0 || V.scr > 0); }
  function mapArea(V) { return V.area === BUILDING ? (store.out ? store.out.a : 0) : V.area; }
  function mapScr(V) { return V.area === BUILDING ? (store.out ? store.out.s : 0) : V.scr; }

  var passwords = DS.load("faxanadu_passwords", []), pwSel = 0, pwCandidate = "", pwStable = 0;
  function capturePassword(V) {
    if (!DS.ext || V.pwScript !== 0xA9F8 || V.pwStep !== 3 || !(V.dialog & 128) ||
        (V.pwRemain !== 0 && V.pwPageCount !== 16) || !V.pwPageCount ||
        !Array.isArray(V.pwNt) || V.pwNt.length !== 960 || !Array.isArray(V.pwFont) || V.pwFont.length !== 4096) {
      pwCandidate = ""; pwStable = 0; return;
    }
    // 上画面に表示された文字だけを控える．文字の絵は端末内のlocalStorageだけに保存する．
    var packed = "";
    for (var y = 0; y < 48; y++) for (var tx = 0; tx < 16; tx++) {
      var tile = V.pwNt[(17 + (y >> 3)) * 32 + 12 + tx], off = tile * 16 + (y & 7);
      packed += String.fromCharCode(V.pwFont[off] | V.pwFont[off + 8]);
    }
    var key = btoa(packed);
    if (key !== pwCandidate) { pwCandidate = key; pwStable = 1; return; }
    if (++pwStable !== 3) return;
    if (passwords.length && passwords[0].bits === key) return;
    passwords.unshift({ bits: key, time: Date.now(), rank: V.rank, checkpoint: V.checkpoint, more: V.pwRemain > 0 });
    passwords = passwords.slice(0, 12); pwSel = 0; DS.save("faxanadu_passwords", passwords);
  }
  function drawPassword(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    DS.sys("教会の合言葉・自動控え", 10, 23, 13, "y");
    if (!DS.ext) { DS.sys("自前アプリで使えます", 10, 60, 12, "g"); return; }
    if (!passwords.length) { DS.sysWrap("教会で合言葉を最後まで表示すると，自動で控えます．複数ページはそれぞれ保存します．", 12, 65, 296, 12, "w", 20); return; }
    var p = passwords[pwSel], bytes = atob(p.bits);
    DS.frame(26, 50, 268, 108, "w");
    for (var y = 0; y < 48; y++) for (var tx = 0; tx < 16; tx++) {
      var b = bytes.charCodeAt(y * 16 + tx);
      for (var bit = 0; bit < 8; bit++) if (b & (128 >> bit)) DS.rect(32 + (tx * 8 + bit) * 2, 56 + y * 2, 2, 2, "w");
    }
    var date = new Date(p.time);
    DS.sys(date.toLocaleString("ja-JP") + " ／ " + (D.ranks[p.rank] || ""), 10, 165, 9, "g");
    DS.sys(p.more ? "このページには続きがあります" : "この合言葉の最後のページ", 10, 184, 10, "c");
    DS.button("pwprev", 212, 181, 46, 26, "前", false); DS.button("pwnext", 264, 181, 46, 26, "次", false);
    DS.sys((pwSel + 1) + " / " + passwords.length, 10, 200, 9, "g");
  }

  function update(V, first) {
    if (!DS.ext && tab >= 4) tab = 0;
    capturePassword(V);
    if (!playing(V)) return;
    var key = V.area + ":" + V.scr;
    if (key === cand) candN++; else { cand = key; candN = 1; }
    if (candN < 2) return;                          // 画面の切り替え中のゆれを避ける
    if (V.area === BUILDING) {
      if (prevKey && prevKey.indexOf(BUILDING + ":") !== 0 && store.out) {       // 外から建物へ入った → どの扉かを横の位置で決めて記録する
        var ar = D.areas[store.out.a], best = null, col = store.out.x >> 4;
        if (ar) ar.doors.forEach(function (d) { if (d[0] === store.out.s && d[2] >= 0x20 && d[2] < 0xFE) { var dd = Math.abs((d[1] & 15) - col); if (best === null || dd < best[0]) best = [dd, d]; } });
        if (best && best[0] <= 2) { var bk = store.out.a + ":" + store.out.s + ":" + best[1][1]; if (store.bld[bk] !== V.scr) { store.bld[bk] = V.scr; dirty = true; } }
      }
    } else {
      var ar2 = D.areas[V.area];
      if (ar2 && V.scr < ar2.n) {
        if (!store.seen[key]) { store.seen[key] = 1; dirty = true; }
        store.out = { a: V.area, s: V.scr, x: V.px, y: V.py };
      }
    }
    prevKey = key;
    if (dirty && first) persist();
  }

  function header(V) {
    DS.rect(0, 0, W, TOP, "#000");
    if (playing(V)) {
      DS.sys("P", 3, 1, 10, "p"); DS.bar(12, 3, 60, 7, V.hp, 80, V.hp <= 16 ? "r" : "p"); DS.sys(String(V.hp), 75, 1, 10, "w");
      DS.sys("M", 98, 1, 10, "n"); DS.bar(108, 3, 50, 7, V.mp, 80, "n"); DS.sys(String(V.mp), 161, 1, 10, "w");
      DS.sys("G " + gold(V), 186, 1, 10, "y"); DS.sys("E " + V.exp, W - 3, 1, 10, "c", "right");
    } else DS.sys("ファザナドゥ", 3, 1, 10, "y");
    DS.rect(0, TOP - 1, W, 1, "#fff");
  }

  // ---- ちず ----
  function drawMap(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    var ok = playing(V), ca = ok ? mapArea(V) : 0, cs = ok ? mapScr(V) : 0, a = viewArea < 0 ? ca : viewArea, ar = D.areas[a], i;
    // 区域の切り替え
    var chips = [-1, 0, 1, 2, 3, 5, 6, 7], cw = 40;
    for (i = 0; i < chips.length; i++) {
      var c = chips[i], on = c === viewArea, x = i * cw;
      DS.rect(x, TOP, cw - 1, 13, on ? "#fff" : (c === ca && c >= 0 ? "#503000" : "#282828"));
      DS.sys(c < 0 ? "いま" : c === 0 ? "エオリス" : c === 3 ? "まち" : String(c), x + cw / 2 - 0.5, TOP + 2, c === 0 ? 8 : 9, on ? "#000" : "#fff", "center");
      DS.hit("area:" + c, x, TOP, cw, 15);
    }
    DS.sys(AN[a] + (ok && V.area === BUILDING && a === ca ? "（いまは たてものの なか）" : ""), 4, TOP + 16, 10, "y");
    if (!ar || !ar.n) return;
    var xs = [], ys = [], k;
    for (k in ar.pos) { xs.push(ar.pos[k][0]); ys.push(ar.pos[k][1]); }
    var cols = Math.max.apply(null, xs) + 1, rows = Math.max.apply(null, ys) + 1;
    var cwid = cols <= 22 ? Math.min(26, Math.floor(312 / cols)) : 16, chei = Math.max(9, Math.round(cwid * 0.72));
    var areaY = TOP + 30, areaH = BOT - 14 - areaY, total = cols * cwid, ox;
    if (total <= 312) ox = Math.round((W - total) / 2);
    else {
      var fx = (a === ca && ar.pos[cs]) ? ar.pos[cs][0] : cols / 2;
      ox = Math.round(W / 2 - (fx + 0.5) * cwid); ox = Math.min(4, Math.max(W - 4 - total, ox));
    }
    var oy = areaY + Math.max(0, Math.round((areaH - rows * chei) / 2));
    function cx(s) { return ox + ar.pos[s][0] * cwid; }
    function cy(s) { return oy + ar.pos[s][1] * chei; }
    g.save(); g.beginPath(); g.rect(0, areaY - 2, W, areaH + 4); g.clip();
    // つながり（となりに置けなかった所は線で結ぶ）
    g.strokeStyle = "#7c7c7c"; g.lineWidth = 1;
    for (k in ar.pos) {
      var s = +k, nb = ar.nb[s];
      for (var d = 0; d < 4; d++) {
        var t = nb[d]; if (t === 0xFF || !ar.pos[t]) continue;
        var dx = ar.pos[t][0] - ar.pos[s][0], dy = ar.pos[t][1] - ar.pos[s][1], adj = (d === 0 && dx === -1 && dy === 0) || (d === 1 && dx === 1 && dy === 0) || (d === 2 && dy === -1 && dx === 0) || (d === 3 && dy === 1 && dx === 0);
        if (adj) {
          g.fillStyle = "#7c7c7c";
          if (d === 1) g.fillRect(cx(s) + cwid - 2, cy(s) + (chei >> 1) - 1, 3, 2);
          if (d === 3) g.fillRect(cx(s) + (cwid >> 1) - 1, cy(s) + chei - 2, 2, 3);
        } else if (d === 1 || d === 3 || ar.nb[t][d ^ 1] !== s) {
          g.beginPath(); g.moveTo(cx(s) + cwid / 2, cy(s) + chei / 2); g.lineTo(cx(t) + cwid / 2, cy(t) + chei / 2); g.stroke();
        }
      }
    }
    // 扉で結ばれた画面
    g.strokeStyle = "#f878f8";
    ar.doors.forEach(function (dr) {
      if (dr[2] < 0x20 && dr[3] >= 0 && ar.pos[dr[0]] && ar.pos[dr[3]] && dr[0] !== dr[3]) {
        g.setLineDash([2, 2]); g.beginPath(); g.moveTo(cx(dr[0]) + cwid / 2, cy(dr[0]) + chei / 2); g.lineTo(cx(dr[3]) + cwid / 2, cy(dr[3]) + chei / 2); g.stroke(); g.setLineDash([]);
      }
    });
    // 画面
    for (k in ar.pos) {
      var s2 = +k, x2 = cx(s2), y2 = cy(s2), seen = store.seen[a + ":" + s2], cur = ok && a === ca && s2 === cs;
      g.fillStyle = cur ? ((DS.tick >> 2) & 1 ? "#f8d878" : "#fca044") : seen ? "#0058f8" : "#202020"; g.fillRect(x2 + 1, y2 + 1, cwid - 3, chei - 3);
      g.strokeStyle = seen || cur ? "#fff" : "#606060"; g.strokeRect(x2 + 1.5, y2 + 1.5, cwid - 3, chei - 3);
    }
    // 扉の印
    ar.doors.forEach(function (dr) {
      if (!ar.pos[dr[0]]) return;
      var px = cx(dr[0]) + 2 + Math.round((dr[1] & 15) / 15 * (cwid - 7)), py = cy(dr[0]) + chei - 5;
      if (dr[2] >= 0xFE) { g.fillStyle = "#f83800"; g.fillRect(px, py - 2, 3, 5); }
      else if (dr[2] >= 0x20) { var e = store.bld[a + ":" + dr[0] + ":" + dr[1]]; g.fillStyle = e === undefined ? "#fca044" : e === 2 ? "#fff" : "#58d854"; g.fillRect(px, py, 3, 3); }
      else { g.fillStyle = "#f878f8"; g.fillRect(px, py, 3, 3); }
    });
    if (ok && a === ca && ar.pos[cs] && V.area !== BUILDING) {      // 画面の中の立ち位置
      g.fillStyle = "#000"; g.fillRect(cx(cs) + 2 + Math.round(V.px / 255 * (cwid - 7)), cy(cs) + 2 + Math.round(Math.min(V.py, 208) / 208 * (chei - 7)), 3, 3);
    }
    g.restore();
    var ly = BOT - 12;
    DS.rect(4, ly + 3, 5, 5, "#0058f8"); DS.sys("いった", 11, ly, 8, "w"); DS.rect(42, ly + 4, 3, 3, "#fca044"); DS.sys("たてもの", 47, ly, 8, "w");
    DS.rect(84, ly + 4, 3, 3, "#58d854"); DS.sys("はいった", 89, ly, 8, "w"); DS.rect(126, ly + 4, 3, 3, "#fff"); DS.sys("きょうかい", 131, ly, 8, "w");
    DS.rect(176, ly + 4, 3, 3, "#f878f8"); DS.sys("べつの がめんへ", 181, ly, 8, "w"); DS.rect(246, ly + 2, 3, 5, "#f83800"); DS.sys("べつの ちいきへ", 251, ly, 8, "w");
    if (!ok) DS.sys("ゲームを はじめると げんざいちが でます", W / 2, areaY + areaH - 12, 10, "g", "center");
  }

  // ---- つよさ ----
  function nameOf(k, id) { return id === 0xFF || id === undefined ? "－" : (D.names[k][id] || "?" + id); }
  function drawStatus(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    if (!playing(V)) { DS.sys("ゲームを はじめると ここに でます", 10, TOP + 20, 11, "g"); return; }
    var y = TOP + 6, r = V.rank, nx = D.exp[r];
    DS.sys("たいりょく", 6, y, 10, "p"); DS.bar(70, y, 180, 11, V.hp, 80, V.hp <= 16 ? "r" : "p"); DS.sys(V.hp + " / 80", 256, y, 11, "w");
    y += 16; DS.sys("マジック", 6, y, 10, "n"); DS.bar(70, y, 180, 11, V.mp, 80, "n"); DS.sys(V.mp + " / 80", 256, y, 11, "w");
    y += 20; DS.sys("ゴールド", 6, y, 10, "y"); DS.sys(String(gold(V)), 150, y - 1, 12, "w", "right");
    DS.sys("けいけんち", 166, y, 10, "c"); DS.sys(String(V.exp), 314, y - 1, 12, "w", "right");
    y += 18; DS.sys("しょうごう", 6, y, 10, "c"); DS.sys(D.ranks[r] || "?", 70, y - 1, 12, "y"); DS.sys((r + 1) + " / 16", 314, y, 10, "g", "right");
    y += 15;
    if (nx !== undefined) {
      DS.sys("つぎ " + (D.ranks[r + 1] || ""), 6, y, 9, "g"); DS.bar(120, y + 1, 110, 8, V.exp - (r ? D.exp[r - 1] : 0), nx - (r ? D.exp[r - 1] : 0), "c");
      DS.sys(V.exp >= nx ? "きょうかいへ" : "あと " + (nx - V.exp), 314, y, 9, V.exp >= nx ? "y" : "w", "right");
    }
    y += 16; DS.rect(0, y - 3, W, 1, "#606060");
    var E = [["ぶき", "w", V.ew], ["よろい", "a", V.ea], ["たて", "s", V.es], ["まほう", "m", V.em], ["どうぐ", "i", V.ei]];
    DS.sys("そうび", 6, y, 10, "c");
    for (var i = 0; i < 5; i++) { var yy = y + 14 + i * 13; DS.sys(E[i][0], 16, yy, 10, "g"); DS.sys(nameOf(E[i][1], E[i][2]), 70, yy, 11, E[i][2] === 0xFF ? "g" : "w"); }
  }

  // ---- もちもの ----
  function drawItems(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    if (!playing(V)) { DS.sys("ゲームを はじめると ここに でます", 10, TOP + 20, 11, "g"); return; }
    var C = [["ぶき", "w", V.nw, 4, V.ew], ["よろい", "a", V.na, 4, V.ea], ["たて", "s", V.ns, 4, V.es], ["まほう", "m", V.nm, 4, V.em]], i, j;
    for (i = 0; i < 4; i++) {
      var x = 4 + (i % 2) * 158, y = TOP + 4 + (i >> 1) * 56, n = Math.min(C[i][2] | 0, C[i][3]);
      DS.sys(C[i][0], x, y, 10, "c"); DS.sys(n + "/4", x + 150, y, 9, n >= 4 ? "r" : "g", "right");
      for (j = 0; j < n; j++) { var id = V[C[i][1] + j]; DS.sys((id === C[i][4] ? "E " : "  ") + nameOf(C[i][1], id), x + 4, y + 12 + j * 10, 9, id === C[i][4] ? "y" : "w"); }
      if (!n) DS.sys("なし", x + 12, y + 12, 9, "g");
    }
    var y2 = TOP + 118, ni = Math.min(V.ni | 0, 8), keys = [0, 0, 0, 0, 0];
    DS.rect(0, y2 - 3, W, 1, "#606060");
    DS.sys("どうぐ", 4, y2, 10, "c"); DS.sys(ni + "/8", 60, y2, 9, ni >= 8 ? "r" : "g");
    for (j = 0; j < ni; j++) { var it = V["i" + j]; if (it >= 4 && it <= 8) keys[it - 4]++; DS.sys(nameOf("i", it), 8 + (j % 2) * 158, y2 + 12 + (j >> 1) * 10, 9, it === V.ei ? "y" : "w"); }
    if (!ni) DS.sys("なし", 16, y2 + 12, 9, "g");
    DS.sys("エルフの ゆびわ", 8, BOT - 13, 9, V.sp & 0x80 ? "w" : "g"); DS.sys(V.sp & 0x80 ? "●" : "○", 84, BOT - 13, 9, V.sp & 0x80 ? "n" : "g");
    var KN = ["A", "K", "Q", "J", "JO"], kx = 96;
    DS.sys("カギ", kx, y2, 10, "y");
    for (j = 0; j < 5; j++) { DS.sys(KN[j], kx + 34 + j * 38, y2, 10, keys[j] ? "w" : "g"); DS.sys("×" + keys[j], kx + 34 + j * 38 + (j === 4 ? 16 : 9), y2, 10, keys[j] ? "y" : "g"); }
  }

  // ---- きろく ----
  function drawLog(g, V) {
    DS.rect(0, TOP, W, VH, "#000");
    DS.sys("いった がめんの かず", 6, TOP + 4, 11, "y");
    var row = 0, tot = 0, all = 0;
    for (var a = 0; a < D.areas.length; a++) {
      if (a === BUILDING) continue;
      var ar = D.areas[a], n = 0, m = 0, k, nb = 0, mb = 0;
      for (k in ar.pos) { m++; if (store.seen[a + ":" + k]) n++; }
      ar.doors.forEach(function (d) { if (d[2] >= 0x20 && d[2] < 0xFE) { mb++; if (store.bld[a + ":" + d[0] + ":" + d[1]] !== undefined) nb++; } });
      var y = TOP + 22 + row * 17; row++; tot += n; all += m;
      DS.sys(AN[a], 8, y, 10, "w"); DS.bar(96, y + 1, 110, 9, n, m, "b"); DS.sys(n + " / " + m, 250, y, 10, "w", "right");
      if (mb) DS.sys("たてもの " + nb + "/" + mb, 314, y + 1, 8, "n", "right");
    }
    DS.sys("ぜんぶで " + tot + " / " + all, 8, TOP + 22 + row * 17 + 2, 10, "y");
    DS.button("reset", W - 100, BOT - 19, 96, 16, "", confirmReset > 0, "g"); DS.sys(confirmReset > 0 ? "もういちどで けす" : "きろくを けす", W - 52, BOT - 16, 9, confirmReset > 0 ? "r" : "g", "center");
  }

  function draw(g, V) {
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    [drawMap, drawStatus, drawItems, drawLog, drawPassword][tab](g, V);
    header(V); DS.tabs(DS.ext ? TABS : TABS.slice(0, 4), tab);
    if (confirmReset > 0) confirmReset--;
    if (dirty && (DS.tick % 30) === 0) persist();
  }
  function tap(id) {
    if (!id) return;
    if (id === "pwprev") { pwSel = Math.min(passwords.length - 1, pwSel + 1); return; }
    if (id === "pwnext") { pwSel = Math.max(0, pwSel - 1); return; }
    if (id.indexOf("tab:") === 0) { tab = +id.substr(4); return; }
    if (id.indexOf("area:") === 0) { viewArea = +id.substr(5); return; }
    if (id === "reset") {
      if (confirmReset > 0) { store = { v: 1, seen: {}, bld: {}, out: null }; persist(); confirmReset = 0; } else confirmReset = 45;
    }
  }
  DS.start({ update: update, draw: draw, tap: tap });
})();
