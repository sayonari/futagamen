// 使う人の ROM から，下画面の素材をブラウザの中だけで作る口．通信は同じ場所の部品の読み込みだけで，ROM はどこへも送らない．GPLv3
//   import { build } from "./builder/index.js";
//   const { files, buildKey } = await build("zelda", romBytes, p => …p.percent…, { signal });
//   await FutaGen.putGen("zelda", buildKey, files);
const HERE = new URL(".", import.meta.url).href;
const DEFAULTS = { core: new URL("../core/mesen.js", HERE).href, pyodide: HERE + "vendor/pyodide/", scripts: HERE + "packs/scripts.json", builds: HERE + "packs/builds.json", runner: HERE + "py/webbuild.py", worker: HERE + "worker.js", idle: 20000, heapLimit: 300e6, debug: false };

export class BuildError extends Error { constructor(message, code, log) { super(message); this.name = "BuildError"; this.code = code; this.log = log || ""; } }
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
/** CRC32（大文字 16 進 8 桁．アプリと同じ数え方）．ファミコンは iNES の頭 16 バイトを除く．ほかの機種は全部 */
export function romCrc(rom, from = 16) { let c = ~0; for (let i = from; i < rom.length; i++) c = TABLE[(c ^ rom[i]) & 255] ^ c >>> 8; return (~c >>> 0).toString(16).toUpperCase().padStart(8, "0"); }

export class Builder {
  constructor(opts = {}) { this.cfg = { ...DEFAULTS, ...opts }; for (const k of ["core", "pyodide", "scripts", "builds", "runner", "worker"]) this.cfg[k] = new URL(this.cfg[k], globalThis.document ? document.baseURI : HERE).href; this.chain = Promise.resolve(); this.worker = null; this.timer = 0; }
  /** 素材づくりのあるゲームの一覧 { id: { title, crc, build, steps, frames, … } } */
  list() { return this._list ||= fetch(this.cfg.builds, { cache: "no-cache" }).then(r => { if (!r.ok) throw new BuildError("素材づくりの一覧を読めません", "network"); return r.json(); }).catch(e => { this._list = null; throw e; }); }
  /** そのゲームの今の目印（gen.js の FutaGen.buildKey と同じ「CRC/build」）．素材づくりが無いゲームは null．hasGen(id, key) と組み合わせて，作り直しが要るかを決める */
  async key(id) { const g = (await this.list())[id]; return g ? g.crc + "/" + g.build : null; }
  /** 素材を作る．1本ずつ順番に動く（続けて呼べば並ぶ）．signal で中断でき，済んだ手順は次に始めるとき飛ばす */
  build(id, rom, onProgress, { signal, resume = true } = {}) {
    const p = this.chain.then(() => this._run(id, rom, onProgress || (() => {}), signal, resume)); this.chain = p.catch(() => {}); return p;
  }
  async _run(id, rom, onProgress, signal, resume) {
    const stop = () => new DOMException("素材づくりを中断しました", "AbortError"); if (signal?.aborted) throw stop();
    const g = (await this.list())[id]; if (!g) throw new BuildError("素材づくりの無いゲームです: " + id, "unknown");
    rom = new Uint8Array(rom); const nes = (g.sys || "nes") === "nes", crc = romCrc(rom, nes ? 16 : 0); if (crc !== g.crc) throw new BuildError("対応していない版の ROM です（" + crc + "）", "crc");
    if (nes && rom.length < 16 + rom[4] * 16384 + rom[5] * 8192) throw new BuildError("ROM の頭の部分（ヘッダー）が中身と合いません", "header");
    if (signal?.aborted) throw stop();
    clearTimeout(this.timer); const key = g.crc + "/" + g.build, w = this.worker ||= this._spawn();
    return new Promise((ok, ng) => {
      const end = (kill, f, v) => { w.onmessage = w.onerror = null; signal?.removeEventListener("abort", abort); if (kill) this.close(); else this.timer = setTimeout(() => this.close(), this.cfg.idle); f(v); };
      const abort = () => end(true, ng, stop()); signal?.addEventListener("abort", abort);
      w.onerror = e => { e.preventDefault?.(); end(true, ng, new BuildError(e.message || "素材づくりが止まりました", "crash")); };
      w.onmessage = ({ data: m }) => {
        if (m.type === "progress") onProgress(m);
        else if (m.type === "done") { onProgress({ id, phase: "done", percent: 100, frames: m.stat.frames, total: g.frames }); end(m.stat.heap > this.cfg.heapLimit, ok, { files: m.files, buildKey: key, stat: m.stat }); }      // 膨らんだメモリは縮まないので，大きくなったら作業場ごと捨てる
        else if (m.type === "error") end(true, ng, new BuildError(m.message, m.code, m.log));
      };
      w.postMessage({ type: "build", id, info: g, rom, key, resume });
    });
  }
  _spawn() { const w = new Worker(this.cfg.worker, { type: "module" }), { core, pyodide, scripts, runner, debug } = this.cfg; w.postMessage({ type: "config", core, pyodide, scripts, runner, debug }); return w; }
  /** 作業場を閉じてメモリを返す（しばらく使わなければ自動でも閉じる） */
  close() { clearTimeout(this.timer); this.worker?.terminate(); this.worker = null; }
}
let one; export const shared = opts => one ||= new Builder(opts);
export const build = (id, rom, onProgress, opts) => shared().build(id, rom, onProgress, opts);
export const buildKey = id => shared().key(id);
export const builds = () => shared().list();
