// 音の出口．Worker から直接とどく音をためて流し，どれだけ流したかを返す（Worker はこれに合わせて進む）．GPLv3
class Out extends AudioWorkletProcessor {
  constructor() {
    super(); this.N = 1 << 14; this.l = new Float32Array(this.N); this.r = new Float32Array(this.N); this.rd = this.wr = 0; this.played = 0; this.under = 0; this.gap = 0; this.on = false; this.primed = false; this.prime = 900; this.a = this.b = 0; this.k = 0; this.port2 = null;
    this.port.onmessage = (e) => { if (e.data.port) { if (this.port2) this.port2.close(); this.port2 = e.data.port; this.clear(); this.port2.onmessage = (m) => this.take(m.data); } if (e.data.off && this.port2) { this.port2.close(); this.port2 = null; this.on = false; } };
  }
  clear() { this.rd = this.wr = 0; this.played = 0; this.under = 0; this.gap = 0; this.primed = false; }
  take(d) {
    if (d.on !== undefined) { this.on = d.on; this.primed = false; this.rd = this.wr; if (d.prime) this.prime = d.prime; this.say(); return; }
    const s = d, n = s.length >> 1, M = this.N - 1; if (this.wr - this.rd + n > this.N) return;
    for (let i = 0; i < n; i++) { const w = this.wr++ & M; this.l[w] = s[i * 2] / 32768; this.r[w] = s[i * 2 + 1] / 32768; }
  }
  // rd はこれまでに取り出した数（Worker 側の「送った数」と引き算すると，たまっている量になる）
  say() { this.port2 && this.port2.postMessage([this.rd, this.under, this.gap, this.primed ? 1 : 0]); }
  process(_, out) {
    const L = out[0][0], R = out[0][1] || L, n = L.length, M = this.N - 1; let i = 0;
    if (!this.primed && this.on && this.wr - this.rd >= this.prime) this.primed = true;
    if (this.primed) for (; i < n && this.rd !== this.wr; i++) { const p = this.rd++ & M; this.a = L[i] = this.l[p]; this.b = R[i] = this.r[p]; }
    if (i < n) { if (this.primed && this.on) { this.under++; } if (this.primed) this.gap += n - i; this.primed = false; for (; i < n; i++) { L[i] = this.a *= .985; R[i] = this.b *= .985; } }      // 足りないときはプツッと鳴らないよう静かに 0 へ
    if (++this.k >= 6) { this.k = 0; if (this.on) this.say(); }
    return true;
  }
}
registerProcessor("fg-out", Out);
