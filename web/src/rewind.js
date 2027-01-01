// 巻き戻しの控え．Worker（worker.js）が使う．GPLv3
//   ・いちばん新しい状態だけを丸ごと持ち，それより前は「1つ新しい状態との違い」だけを，決まった大きさの輪にためる．輪が一周したら，古い方から捨てる
//   ・使うメモリは，はじめに取った分（輪＋状態2つぶん）から増えない
//   ・違いの並び：［飛ばす語数 << 16 | 続く語数］＋ その語の XOR，のくり返し（1語＝4バイト）
"use strict";
class Rewind {
  /** M＝コア，cap＝輪の大きさ（バイト），sec＝さかのぼれる長さ（秒） */
  constructor(M, cap, sec = 30) { this.M = M; this.ring = new Uint32Array(cap >> 2); this.max = sec * 60; this.every = 4; this.n = 0; this.p = 0; this.cost = 0; this.reset(); }
  reset() { this.pad = [0, 0]; this.q = []; this.wp = 0; this.has = false; this.at = this.f = -99; }
  free() { if (this.p) this.M._free(this.p); this.p = 0; this.n = 0; }
  /** さかのぼれるコマ数 */
  depth() { return this.q.length ? this.f - this.q[0].f : 0; }
  bytes() { return this.ring.length * 4 + (this.n >> 2) * 12; }
  used() { let s = 0; for (const e of this.q) s += e.n; return s * 4; }
  /** いまの状態を控える．at＝コアの通し番号（コマ），pad＝そのコマで押していたボタン（2人ぶん）．
   *  SameBoy は，押していたボタンを状態に入れない．もどすときは，このボタンで1コマ動かしてから load() すると，そのときとまったく同じ続きになる */
  take(at, pad = [0, 0]) {
    const M = this.M, t = performance.now(), n = M._retro_serialize_size(); if (!n) return false;
    if (n !== this.n) { this.free(); this.p = M._malloc(n + 8); if (!this.p) return false; this.n = n; const w = n + 3 >> 2; this.cur = new Uint32Array(w); this.tmp = new Uint32Array(w + (w >> 1) + 8); this.reset(); }
    const w = this.cur.length, a = this.p >> 2; M.HEAPU32[a + w - 1] = 0; if (!M._retro_serialize(this.p, n)) return false;
    const h = M.HEAPU32.subarray(a, a + w); if (this.has) this.push(h, w); this.cur.set(h); this.pad = pad; this.has = true; this.f += this.at < 0 ? 0 : Math.max(1, at - this.at); this.at = at;
    const c = performance.now() - t; this.cost += (Math.min(c, 4) - this.cost) / 32; if (this.cost > 1.2 && this.every < 12) { this.every += 2; this.cost = 0; }      // 遅い機械では，控える間隔をあける
    return true;
  }
  push(h, w) {
    const c = this.cur, o = this.tmp; let k = 0, last = 0;
    for (let i = 0; i < w;) {
      if (h[i] === c[i]) { i++; continue; } let skip = i - last; while (skip > 65535) { o[k++] = 65535 << 16 >>> 0; skip -= 65535; } const at = k++, s = i;
      while (i < w && h[i] !== c[i] && i - s < 65535) { o[k++] = h[i] ^ c[i]; i++; } o[at] = (skip << 16 | i - s) >>> 0; last = i;
    }
    const R = this.ring, q = this.q; if (k > R.length >> 1) { q.length = 0; this.wp = 0; return; }
    if (this.wp + k > R.length) { let d = 0; while (d < q.length && q[d].o >= this.wp) d++; q.splice(0, d); this.wp = 0; }
    let d = 0; while (d < q.length && q[d].o < this.wp + k && q[d].o + q[d].n > this.wp) d++; while (d < q.length && this.f - q[d].f > this.max - this.every) d++; if (d) q.splice(0, d);
    R.set(o.subarray(0, k), this.wp); q.push({ o: this.wp, n: k, f: this.f, pad: this.pad }); this.wp += k;
  }
  /** 1つ前の控えへ戻る．もう無ければ false */
  back() { const e = this.q.pop(); if (!e) return false; const R = this.ring, c = this.cur; let i = 0; for (let p = e.o, z = e.o + e.n; p < z;) { const v = R[p++]; i += v >>> 16; for (let k = v & 65535; k--;) c[i++] ^= R[p++]; } this.wp = e.o; this.f = e.f; this.pad = e.pad; return true; }
  /** いま指している控えを，コアに読ませる */
  load() { const M = this.M; if (!this.has) return false; M.HEAPU32.set(this.cur, this.p >> 2); return !!M._retro_unserialize(this.p, this.n); }
}
if (typeof module !== "undefined") module.exports = { Rewind };
