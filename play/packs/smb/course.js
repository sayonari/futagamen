/* コースの図：全体図の絵に，敵・ブロックの中身・土管の行き先・いまの場所を重ねて描く（app.js から使う）
 *   CO.now(V) … いまいる所のデータ（ボーナス面や雲の上もふくむ）／ CO.update(V) … 値が届くたび
 *   CO.view(V, x, y, w, h, 倍率, 左端, 上端, 見せ方) … 図の一部を描く．見せ方 2＝敵とひみつ 1＝敵だけ 0＝地形だけ
 * データ（window.SMB_DATA）は build.py が手元の ROM から作る */
window.CO = (function () {
  "use strict";
  var D = window.SMB_DATA || { areas: {}, levels: [] }, K = {}, imgs = {}, byAdr = {}, used = {}, usedKey = "", f;
  for (f in D.areas) byAdr[D.areas[f].adr] = D.areas[f];
  // 敵の番号 → 絵の名前（無いものは描かない）．$37〜$3E は群れ
  var ART_OF = { 0: "koopa", 1: "rkoopa", 2: "buzzy", 3: "rkoopa", 4: "koopa", 5: "hammer", 6: "goomba", 7: "blooper", 8: "bullet", 9: "para", 10: "cheep", 11: "rcheep", 12: "podoboo", 13: "piranha", 14: "para", 15: "rpara", 16: "para", 17: "lakitu", 18: "spiny", 20: "rcheep", 45: "bowser", 50: "spring", 51: "bullet", 53: "toad" };
  var BLK = { P: [0xC1], hC: [0x5F], h1: [0x60] };
  K.D = D;
  K.img = function (a) { if (!a) return null; var e = imgs[a.file]; if (!e) { e = imgs[a.file] = new Image(); e.src = "assets/levels/" + a.file; } return e.complete && e.naturalWidth ? e : null; };
  K.level = function (w, a) { for (var i = 0; i < D.levels.length; i++) if (D.levels[i].w === w && D.levels[i].a === a) return D.areas[D.levels[i].file]; return null; };
  K.first = function () { return D.levels.length ? D.areas[D.levels[0].file] : null; };
  // いま読み込まれている地形の番地 $E7/$E8 で探す．無ければ（古い値の列など）ワールドとエリアの番号で
  K.now = function (V) {
    if (V.adh) return byAdr[V.adl | V.adh << 8] || null;
    var a = K.level(V.world, V.area); return a && a.type === V.atype ? a : null;
  };
  K.px = function (V) { return V.ppage * 256 + V.px; };
  K.cam = function (V) { return V.spage * 256 + V.sx; };
  // ゴールまでのマスの数．旗のある所は旗，城はクッパ，そのほかは右端
  K.goal = function (a) { var b = a.flag; if (!b) (a.foes || []).forEach(function (e) { if (e[2] === 45) b = e[0]; }); return b || a.width - 40; };
  K.left = function (V, a) { return Math.max(0, Math.round((K.goal(a) - K.px(V)) / 16)); };
  K.dest = function (V, a, x) { var r = null; (a.go || []).forEach(function (g) { if (g[1] === V.world && g[0] <= (x + 12) * 16) r = g[2]; }); return r; };
  K.destName = function (p) { return p === null ? "" : p === 0x42 ? "コインの部屋" : p === 0x2F ? "ワープの部屋" : p === 0x2B || p === 0x34 ? "雲の上" : ["海の中", "地上", "地下", "城の別の所"][p >> 5 & 3]; };

  // 使ったブロック（自前アプリだけ：地形の控え $0500〜 を見る）
  K.update = function (V) {
    var a = K.now(V), k = a ? a.file : ""; if (V.oper !== 1 || V.task !== 3 || k !== usedKey) { used = {}; usedKey = V.task === 3 ? k : ""; }
    var b = V.bbuf; if (!a || !b || b.length < 416 || V.oper !== 1 || V.task !== 3) return;
    var L = K.cam(V) + 16, R = L + 208;
    a.sec.forEach(function (s) { var x = s[0] * 16; if (x < L || x > R) return; var m = b[(s[0] >> 4 & 1 ? 208 : 0) + s[1] * 16 + (s[0] & 15)]; if (m === 0xC4 || m === 0 || BLK[s[2]] && BLK[s[2]].indexOf(m) < 0) used[s[0] + "," + s[1]] = 1; });
  };
  K.isUsed = function (s) { return !!used[s[0] + "," + s[1]]; };

  function group(id, V) { return id >= 0x37 && id <= 0x3E ? { n: 2 + (id - 0x37 & 1), art: id < 0x3B ? V.hard1 ? "buzzy" : "goomba" : "koopa", low: (id - 0x37 & 2) === 0 } : null; }
  // クリア後の2周目（$76A）は，クリボーがメットに替わる
  // これから出てくる敵：[絵, 中心x, 足もとy, 番号]
  K.ahead = function (V, a, all) {
    var out = [], lim = all ? -1 : (K.cam(V) + 255 + 48) & ~15;
    (a.foes || []).forEach(function (e) {
      if (e[3] && !V.hard || e[0] <= lim) return; var gr = group(e[2], V), i;
      if (gr) { for (i = 0; i < gr.n; i++) out.push([gr.art, e[0] + i * 24 + 8, gr.low ? 176 : 112, e[2]]); return; }
      if (e[2] >= 0x1B && e[2] <= 0x1F) { out.push(["*bar", e[0] + 8, e[1] * 16 + 8, e[2]]); return; }
      var n = e[2] === 53 && V.world === 7 ? "peach" : ART_OF[e[2] === 6 && V.hard1 ? 2 : e[2]]; if (n) out.push([n, e[0] + (n === "bowser" ? 16 : 8), e[1] * 16, e[2]]);
    });
    if (V.world | V.area) (a.pipe || []).forEach(function (p) { if (p[0] * 16 > lim) out.push(["piranha", p[0] * 16 + 16, p[1] * 16, 13]); });      // 1-1 のほかは，どの土管にもパックンが付く
    return out;
  };
  // いま画面にいる敵．クッパは枠を2つ使うので，前半分の枠（$368）だけを描く
  K.live = function (V) {
    var out = []; for (var i = 0; i < 5; i++) if (V["f" + i] && !(V["e" + i] === 45 && V.bfront !== undefined && V.bfront !== i)) { var id = V["e" + i], n = id === 53 && V.world === 7 ? "peach" : ART_OF[id]; if (n && V["ey" + i] < 240) out.push([n, V["ep" + i] * 256 + V["ex" + i] + (n === "bowser" ? 16 : 8), V["ey" + i] - 8, id]); }
    return out;
  };

  function bubble(x, y, s, tipY, c, lim) {            // 行き先の札
    var g = DS.g, z = 8.5, w = DK.fitw(s, z) + 9; var tx = x; x = Math.max(w / 2 + 2, Math.min((lim || 318) - w / 2, x)); tx = Math.max(x - w / 2 + 6, Math.min(x + w / 2 - 6, tx)); g.fillStyle = "rgba(0,0,0,.45)"; DK.rr(g, x - w / 2 + 1, y + 1.4, w, 13, 4); g.fill();
    g.fillStyle = c || "#fff"; g.beginPath(); g.moveTo(tx - 4, y + 12); g.lineTo(tx + 4, y + 12); g.lineTo(tx, tipY); g.closePath(); g.fill(); DK.rr(g, x - w / 2, y, w, 13, 4); g.fill();
    DK.fitx(s, x, y + 1.6, z, "#20140c", "center", w - 4, true);
  }
  K.view = function (V, x, y, w, h, s, ox, oy, mode, o) {
    o = o || {}; var g = DS.g, a = o.area || K.now(V), im = K.img(a), r = 1 / 3, i;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); DS.rect(x, y, w, h, a ? a.sky : "#101018");
    if (!im) { g.restore(); return; }
    function X(v) { return Math.round((x + (v - ox) * s) / r) * r; } function Y(v) { return Math.round((y + (v - oy) * s) / r) * r; }
    var x0 = Math.max(0, ox), x1 = Math.min(a.width, ox + w / s), y0 = Math.max(0, oy), y1 = Math.min(208, oy + h / s);
    g.imageSmoothingEnabled = s < 0.6; if (x1 > x0) g.drawImage(im, x0, y0, x1 - x0, y1 - y0, x + (x0 - ox) * s, y + (y0 - oy) * s, (x1 - x0) * s, (y1 - y0) * s); g.imageSmoothingEnabled = false;
    var es = o.es || s, near = function (v) { return X(v) > x - 30 && X(v) < x + w + 30; }, bob = DK.pulse(18) * 1.6;
    if (s >= 0.5) a.sec.forEach(function (q) {        // はてなブロックと，使ったあとのブロック
      if (q[2][0] === "b" || !near(q[0] * 16)) return; var u = !o.demo && K.isUsed(q); if (u || q[2][0] !== "h") DK.art(u ? "used" : "q", X(q[0] * 16), Y(q[1] * 16), s);
    });
    if (mode >= 1) {
      K.ahead(V, a, o.demo || o.all).concat(o.demo ? [] : K.live(V)).forEach(function (e) {
        if (!near(e[1])) return; var px = X(e[1]), py = Y(e[2]);
        if (e[0] === "*bar") { var t = DS.tick / 9 * (e[3] & 1 ? 1 : -1); for (i = 0; i < (e[3] === 0x1F ? 11 : 6); i++) { g.fillStyle = i & 1 ? "#f8b030" : "#f83800"; g.beginPath(); g.arc(px + Math.cos(t) * i * 8 * s, py + Math.sin(t) * i * 8 * s, 3.4 * s, 0, 6.3); g.fill(); } return; }
        var hop = (DS.tick >> 2) & 1; DK.artb(e[0], px, py, es, { flip: e[3] === 13 ? false : e[0] === "goomba" ? hop === 1 : K.px(V) < e[1] });
      });
    }
    if (mode >= 2) {
      a.sec.forEach(function (q) {
        if (q[2] === "C" || K.isUsed(q) || !near(q[0] * 16)) return; var k = q[2], hid = k[0] === "h", n = { P: V.status ? "flower" : "mush", C: "coin", "1": "oneup", S: "star", V: "vine" }[k[k.length - 1]], bx = X(q[0] * 16), by = Y(q[1] * 16), z = 16 * s, cx = bx + z / 2;
        if (hid) { g.strokeStyle = "rgba(255,255,255," + (0.55 + 0.45 * DK.pulse(12)) + ")"; g.lineWidth = 1.3; g.setLineDash([2.4, 1.6]); g.lineDashOffset = -DS.tick / 4; var hz = o.small ? z : Math.max(z, 21); g.strokeRect(cx - hz / 2 + 0.6, by + z / 2 - hz / 2 + 0.6, hz - 1.2, hz - 1.2); g.setLineDash([]); }
        if (n === "vine") { if (DS.tick % 30 < 26) { g.strokeStyle = "#20140c"; g.lineWidth = 3.4; g.beginPath(); g.moveTo(cx, by); g.lineTo(cx, by - 17); g.stroke(); g.strokeStyle = "#58d838"; g.lineWidth = 2; g.stroke(); [5, 10, 15].forEach(function (d, j) { g.fillStyle = "#58d838"; g.beginPath(); g.arc(cx + (j & 1 ? 2.4 : -2.4), by - d, 2, 0, 6.3); g.fill(); }); } if (!o.small) bubble(cx, by - 33, K.destName(K.dest(V, a, q[0])) || "つる", by - 16, "#c8f8a0", o.es === 1 && by < y + 56 ? 217 : 0); return; }
        var zz = Math.max(2 / 3, es) * (o.small ? 0.85 : 1); DK.sticker(n, cx, hid ? by + z / 2 : by - 6 * zz - 1.5 - bob, Math.round(zz * 3) / 3 || 1 / 3, { edge: 0.9, flat: true });
        if (k === "bC" && !o.small) DK.txt("×10", cx + 6, by - 14 - bob, 7.5, "#ffe060", "left", "#20140c", 2);
      });
      (a.pipe || []).forEach(function (p) {
        if (!p[2] || !near(p[0] * 16 + 16)) return; var cx = X(p[0] * 16 + 16), py = Y(p[1] * 16), n = K.destName(K.dest(V, a, p[0])); if (o.small) { DK.artc("coin", cx, py - 7 - bob, 2 / 3); return; }
        bubble(cx, Math.max(y + 2, py - 29 - bob), a.ptr === 0x2F ? "ワープ土管" : n || "入れる土管", py - 11 - bob, "#fff2a8", o.es === 1 && py < y + 52 ? 217 : 0); g.fillStyle = "#ffe040"; g.strokeStyle = "#20140c"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 5, py - 9 + bob); g.lineTo(cx + 5, py - 9 + bob); g.lineTo(cx, py - 2 + bob); g.closePath(); g.stroke(); g.fill();
      });
      (a.foes || []).forEach(function (e) { if (e[2] === 0x34 && near(e[0]) && !o.small) bubble(X(e[0] + 24), y + 5, "ワープ土管", y + 24, "#ffb8f0", o.es === 1 ? 217 : 0); });
    }
    if (!o.demo && !o.all) {
      if (V.pu_flag && V.pu_id === 0x2E && V.pu_hi === 1) DK.sticker(["mush", "flower", "star", "oneup"][V.pu_type] || "mush", X(V.pu_page * 256 + V.pu_x + 8), Y(V.pu_y - 32 + 8), Math.max(es, 2 / 3), { edge: 0.8, flat: true });
      K.mario(V, X(K.px(V) + 8), Y(Math.max(oy + 14, V.phi === 1 ? V.py : V.phi > 1 ? 260 : 0)), o.ms || es);
    }
    g.restore();
  };
  var lastX = 0, moving = 0;
  K.mario = function (V, cx, by, s) {
    var x = K.px(V); if (x !== lastX) moving = 5; else if (moving > 0) moving--; lastX = x;
    var n = (V.status ? "big" : "small") + (V.air ? "j" : moving ? ["", "1", "2"][(DS.tick >> 1) % 3] : "") + (V.status === 2 ? "F" : ""), z = DK.size(n); if (V.star && DS.tick & 1) DK.glint(cx + (DS.tick * 7 % 17) - 8, by - (DS.tick * 5 % 20), 5, "#fff080");
    DK.artb(n, cx, by, s, { flip: V.face === 2 });
    if (s >= 2 / 3) { var g = DS.g, ay = by - z[1] * s - 9 + DK.pulse(10) * 3; g.beginPath(); g.moveTo(cx - 5, ay); g.lineTo(cx + 5, ay); g.lineTo(cx, ay + 6); g.closePath(); g.strokeStyle = "#20140c"; g.lineWidth = 2; g.stroke(); g.fillStyle = "#ff3818"; g.fill(); }
  };
  return K;
})();
