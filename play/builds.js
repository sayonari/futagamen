// 素材づくり（builder/）の順番待ち．棚を見ている間に1本ずつ作り，gen.js の入れ物に置く．GPLv3
//   遊んでいる間は，手の多い機械（論理コア 6 以上）なら遊んでいるゲームの分だけ続け，それ以外は止める．止めても，済んだ手順の続きから始まる
import { L, needsBuild, romOf, genScan } from "./lib.js"; import { Builder } from "./builder/index.js";
export class Builds {
  /** h = {show(状態 | null), toast(k, v), playing() → 遊んでいるゲーム | null} */
  constructor(h) { this.h = h; this.B = new Builder(); this.now = null; this.bad = new Set(); this.want = []; this.done = 0; this.timer = 0; }
  get off() { return L.set["web.autobuild"] === "0"; }
  queue() { const l = L.games.filter((g) => needsBuild(g) && !this.bad.has(g.id + g.crc)); const r = (g) => { const i = this.want.indexOf(g.id); return i < 0 ? 1e9 : i; }; return l.sort((a, b) => r(a) - r(b) || b.last - a.last || (a.frames || 0) - (b.frames || 0)); }      // 頼まれた物 → さいきん遊んだ物 → 早くできる物
  start(id) { this.want = [id, ...this.want.filter((x) => x !== id)]; for (const k of this.bad) if (k.startsWith(id)) this.bad.delete(k); this.once = true; if (this.now && this.now.id !== id) this.stop(); this.kick(); }
  stop() { if (this.now) this.now.ac.abort(); }
  toggle() { const on = this.off; L.set["web.autobuild"] = on ? "1" : "0"; this.once = false; if (on) this.kick(); else this.stop(); this.show(); return on; }
  kick() { clearTimeout(this.timer); this.timer = setTimeout(() => this.next(), 500); }
  allowed(g) { if (this.off && !(this.once && this.want[0] === g.id)) return false; const p = this.h.playing(); if (p) return p.id === g.id && (navigator.hardwareConcurrency || 2) >= 6; return true; }
  show() { const q = this.queue().length; this.h.show(this.now || q ? { id: this.now && this.now.id, percent: this.now ? this.now.percent : 0, done: this.done, total: this.done + q, off: this.off && !this.now } : null); }
  /** 遊び始めた・棚に戻ったとき */
  moved() { const p = this.h.playing(); if (p && needsBuild(p) && !this.off) this.want = [p.id, ...this.want.filter((x) => x !== p.id)]; if (this.now && (!this.allowed(L.by[this.now.id]) || p && this.now.id !== p.id)) this.stop(); this.kick(); }
  async next() {
    if (this.now) return; const g = this.queue()[0]; if (!g) { if (this.done) { this.done = 0; this.h.toast("allBuilt"); } return this.show(); } if (!this.allowed(g) || !L.sw) return this.show();
    const me = this.now = { id: g.id, percent: 0, ac: new AbortController() }; this.show(); let r = null;
    try { const rom = await romOf(g); if (!rom) throw Object.assign(new Error("rom"), { code: "rom" }); r = await this.B.build(g.id, rom, (m) => { const p = Math.floor(m.percent); if (p !== me.percent) { me.percent = p; this.show(); } }, { signal: me.ac.signal }); await FutaGen.putGen(g.id, r.buildKey, r.files); await genScan(); this.done++; this.want = this.want.filter((x) => x !== g.id); if (needsBuild(L.by[g.id])) throw new Error("key mismatch " + r.buildKey); }
    catch (e) { if (e.name !== "AbortError") { console.warn("build", g.id, e, e.log || ""); this.bad.add(g.id + g.crc); this.h.toast(e.code === "network" ? "offline" : "buildNg", { t: g._title || g.title }); if (e.code === "network") { this.now = null; this.show(); return; } } }      // できなかった物は，今回はもう試さない（共通の下画面で遊べる）
    this.now = null; this.show(); this.kick();
  }
}
