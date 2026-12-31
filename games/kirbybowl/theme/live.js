/* カービィボウル：ホールの見とり図（カメラが写した所の，本物の画面の並びをつないで1枚にする），的（敵とカップ），ねらいの向き．番地は NOTES.md
 *   LV.on … ホールの中か ／ LV.map … {cv, x0, y0, x1, y1}（つないだ範囲．画面の点） ／ LV.targets … [{x, y（マス）, px, py（図の点）, k:"foe"|"cup"}]
 *   LV.line(角度, 長さ) … 玉から，その向きへ n マス行った所の図の点 */
window.LV = (function () {
  "use strict";
  var L = { on: false, map: null, targets: [], sig: "", ball: null, OX: 128, OY: 288 }, W = 192, H = 144, maps = {}, order = [], gfx = null, wait = 0, cam = null, busy = false, age = 0;
  function w16(b, i) { return b ? b[i * 2] | b[i * 2 + 1] << 8 : 0; } function s16(v) { return v > 32767 ? v - 65536 : v; }
  L.play = function (V) { return V.sc === 0x51 && V.sc2 === 0x59 && (V.bright & 143) === 15 && V.shot > 0 && V.shot < 100 && V.ty && w16(V.ty, 0) !== 0xFFFF && w16(V.ty, 0) > 0; };
  function table(V) {
    var out = [], i, s = 0; for (i = 0; i < 32; i++) { var t = w16(V.ty, i); if (t === 0xFFFF) break; var x = w16(V.ox, i), y = w16(V.oy, i); s = (s * 31 + x * 67 + y * 131 + i) % 1000003; out.push({ t: t, x: x, y: y, px: s16(w16(V.tx, i)) + 32, py: s16(w16(V.tz, i)) }); } L.tableSig = V.hole + ":" + s + ":" + out.length; return out;
  }
  function targets(V, T) {      // 生きている敵は，動いている物の表（種類 2）に同じ場所で載っている
    var live = {}, i; for (i = 0; i < 32; i++) if (w16(V.sf, i) === 2 && w16(V.sk, i) === 2) live[s16(w16(V.sx, i)) + "," + s16(w16(V.sy, i))] = 1;
    return T.filter(function (o) { return o.t === 8 || live[(o.px - 32) + "," + o.py] && o.t !== 2; }).map(function (o) { return { x: o.x + 0.5, y: o.y + 0.5, px: o.px, py: o.py, k: o.t === 8 ? "cup" : "foe" }; });
  }
  function unwrap(r, near) { r &= 1023; return r + Math.round((near - r) / 1024) * 1024; }
  function newMap(sig) { if (maps[sig]) return maps[sig]; var c = DK.mk(W * 8, H * 8), g = c.getContext("2d"), im = g.createImageData ? g.createImageData(8, 8) : null, m = maps[sig] = { cv: c, g: g, im: im, buf: im && im.data ? new Uint32Array(im.data.buffer) : null, cell: new Uint32Array(W * H), x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, tiles: 0 }; order.push(sig); if (order.length > 3) delete maps[order.shift()]; return m; }
  function stitch(M, b, cx, cy) {      // b＝背景 1・2 の並び（8KB）．見えている 32×28 マスの，ふちを除いた所だけ
    var x, y, tx0 = Math.ceil(cx / 8) + 1, ty0 = Math.ceil(cy / 8) + 1, k, p = { w: 8, h: 8, px: null }; if (!M.buf) return; for (y = ty0; y < ty0 + 25; y++) for (x = tx0; x < tx0 + 29; x++) {
      var X = x + (L.OX >> 3), Y = y + (L.OY >> 3); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; var o = ((x & 31) + (y & 31) * 32 + (x & 32 ? 1024 : 0)) * 2, e1 = b[o] | b[o + 1] << 8, e2 = b[o + 0x1000] | b[o + 0x1001] << 8, id = (e1 | e2 << 16) >>> 0; if (e1 === 0 && !(e2 & 1023)) id = 0; k = Y * W + X; if (M.cell[k] === id) continue; M.cell[k] = id; M.g.clearRect(X * 8, Y * 8, 8, 8); if (!id) continue;
      p.px = new Uint32Array(64); if (e1) VR.sfc(p, gfx.v, 0, e1, 4, gfx.pal, 0, 0); if (e2 & 1023) VR.sfc(p, gfx.v, 0, e2, 4, gfx.pal, 0, 0); var any = 0, i; for (i = 0; i < 64; i++) if (p.px[i]) { any = 1; break; } if (!any) continue; M.buf.set(p.px); M.g.putImageData(M.im, X * 8, Y * 8); M.tiles++; M.x0 = Math.min(M.x0, x * 8); M.y0 = Math.min(M.y0, y * 8); M.x1 = Math.max(M.x1, x * 8 + 8); M.y1 = Math.max(M.y1, y * 8 + 8);
    }
  }
  L.line = function (deg, n) { var a = deg * Math.PI / 180, dx = Math.cos(a) * n, dy = Math.sin(a) * n; return [L.ball.px + 32 * (dx + dy), L.ball.py + 16 * (dx - dy)]; };
  L.angle = function (t) { var a = Math.atan2(t.y - L.ball.y, t.x - L.ball.x) * 180 / Math.PI; return a < 0 ? a + 360 : a; };
  L.dist = function (t) { return Math.hypot(t.x - L.ball.x, t.y - L.ball.y); };
  L.tick = function (V, first) {
    age++; if (first) { L.sig = ""; cam = null; } var on = L.play(V); L.on = on; if (!on) { wait = 0; cam = null; return; } wait++; var T = table(V);
    L.ball = { x: V.fx / 256, y: V.fy / 256, px: s16(V.px), py: s16(V.py) }; L.targets = targets(V, T); var h = V.h0 | V.h1 << 8, v = V.v0 | V.v1 << 8, cx, cy;
    if (L.sig !== L.tableSig) { if (wait < 8) return; L.sig = L.tableSig; gfx = null; cam = null; L.map = null; }
    if (cam) { cx = unwrap(h, cam[0]); cy = unwrap(v, cam[1]); if (Math.abs(cx - cam[0]) > 90 || Math.abs(cy - cam[1]) > 90) cam = null; } if (!cam) { cx = unwrap(h, L.ball.px - 128); cy = unwrap(v, L.ball.py - 112); if (Math.abs(L.ball.px - 128 - cx) > 150 || Math.abs(L.ball.py - 112 - cy) > 130) return; } cam = [cx, cy]; L.cam = cam;
    if (!gfx) { if (busy || wait < 12) return; busy = true; VR.many([[VR.VRAM, 0x8000], [VR.PAL, 256]], function (a) { busy = false; if (!a || !L.on) return; gfx = { v: new Uint8Array(0x10000), pal: VR.rgb(a[1]) }; gfx.v.set(a[0]); L.map = newMap(L.sig); }); return; }
    if (busy || !L.map) return; busy = true; var M = L.map; VR.many([[VR.VRAM + 0xA000, 0x2000], [VR.REG, 0x50]], function (a) { busy = false; if (!a || M !== L.map || !L.on || (a[1][7] !== 0x51) || !cam) return; var x = unwrap(a[1][0x40] | a[1][0x41] << 8, cam[0]), y = unwrap(a[1][0x42] | a[1][0x43] << 8, cam[1]); if (Math.abs(x - cam[0]) > 90 || Math.abs(y - cam[1]) > 90) return; stitch(M, a[0], x, y); });
  };
  return L;
})();
