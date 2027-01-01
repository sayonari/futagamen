// 素材づくりの作業場（Web Worker）．Pyodide（Python）とエミュレータのコアを動かす．画面側の口は index.js．GPLv3
let cfg, py, web; const CORES = { nes: ["mesen", "createMesen"], sfc: ["sfc", "createSfc"], gb: ["gb", "createGb"] }, MOD = {};
const W = "/work", now = () => performance.now(), post = (m, t) => self.postMessage(m, t || []);

// ---- コア：手順ごとに新しく作る（Android 版で手順ごとにプロセスを分けているのと同じ） ----
async function newCore(sys) {
  const at0 = (f) => new URL(f, cfg.core).href, [name, exp] = CORES[sys], NES = sys === "nes"; if (!MOD[sys]) MOD[sys] = { make: await umd(at0(name + ".js"), exp), wasm: await WebAssembly.compile(await get(at0(name + ".wasm"))) };
  const { make, wasm } = MOD[sys], M = await make({ locateFile: f => new URL(f, cfg.core).href, instantiateWasm: (im, ok) => { WebAssembly.instantiate(wasm, im).then(i => ok(i, wasm)); return {}; }, print() {}, printErr() {} });
  let tmp = 0, cap = 0, last = now(); const P = py._module, buf = n => { if (n > cap) { if (tmp) M._free(tmp); tmp = M._malloc(cap = Math.max(n, 65536)); } return tmp; };
  const out = (at, p, n) => P.HEAPU8.set(M.HEAPU8.subarray(p, p + n), at);
  const K = { sys, frames: 0, ms: 0, tick: null, M,
    load(at, n, name = "game.nes") { if (M._retro_ds_random) M._retro_ds_random(0);      // 電源を入れた直後の RAM を毎回同じに（tools/retro.py と同じ）
      const p = M._malloc(n); M.HEAPU8.set(P.HEAPU8.subarray(at, at + n), p); for (const d of ["/save", "/rom"]) try { M.FS.mkdir(d); } catch (e) {} const f = "/rom/" + name; M.FS.writeFile(f, M.HEAPU8.slice(p, p + n)); return !!M._w_load(M.stringToNewUTF8(f), p, n, 0); },
    run(n, a, b) { const t0 = now(); M._w_pad(0, a); M._w_pad(1, b); while (n > 0) { const k = n < 60 ? n : 60; M._w_run(k, 1); n -= k; K.frames += k; } const t = now(); K.ms += t - t0; if (t - last > 200) { last = t; K.tick && K.tick(K.frames); } },
    ram(at) { out(at, M._retro_get_memory_data(2), 2048); },
    frame(at) { const s = M.HEAPU8, d = P.HEAPU8; for (let p = M._w_frame(), e = p + 245760; p < e; p += 4, at += 3) { d[at] = s[p]; d[at + 1] = s[p + 1]; d[at + 2] = s[p + 2]; } },
    memPtr: k => M._retro_get_memory_data(k), memSize: k => M._retro_get_memory_size(k), read(p, n, at) { out(at, p, n); }, write(p, v) { M.HEAPU8[p] = v; },
    poke(a, v) { M.HEAPU8[M._retro_get_memory_data(2) + a] = v; },
    peek(a, n, at) { const p = buf(n); M._retro_ds_peek(a & 65535, p, n); out(at, p, n); }, vpeek(a, n, at) { const p = buf(n); M._retro_ds_vpeek(a & 65535, p, n); out(at, p, n); },
    rawH: () => M._w_raw_h(), peek32(a, n, at) { const p = buf(n); M._retro_ds_peek32(a >>> 0, p, n); out(at, p, n); }, poke32: (a, v) => !!M._retro_ds_poke32(a >>> 0, v & 255),
    wpoke: (a, v) => !!M._retro_ds_poke(a & 65535, v & 255), vpoke: (a, v) => !!M._retro_ds_vpoke(a & 65535, v & 255),
    stateSize: () => M._retro_serialize_size(), saveState(at, n) { const p = buf(n), ok = M._retro_serialize(p, n); out(at, p, n); return !!ok; }, loadState(at, n) { const p = buf(n); M.HEAPU8.set(P.HEAPU8.subarray(at, at + n), p); return !!M._retro_unserialize(p, n); },
  };
  return K;
}
// コアは古い形の部品（var createMesen = …）なので，末尾に出口を足して読み込む
async function umd(u, name) { const b = URL.createObjectURL(new Blob([await get(u), "\nexport default " + name + ";"], { type: "text/javascript" })); try { return (await import(b)).default; } finally { URL.revokeObjectURL(b); } }
const get = async u => { const r = await fetch(u); if (!r.ok) throw Object.assign(new Error("読み込めません " + u + " " + r.status), { code: "network" }); return r.arrayBuffer(); };

async function start() {
  if (py) return; const b = cfg.pyodide, { loadPyodide } = await import(b + "pyodide.mjs");
  const scripts = get(cfg.scripts), code = get(cfg.runner);
  py = await loadPyodide({ indexURL: b, packages: ["numpy", "pillow"], stdout() {}, stderr() {}, checkIntegrity: true });
  py.FS.writeFile("/scripts.json", new Uint8Array(await scripts)); py.FS.mkdirTree("/runner"); py.FS.writeFile("/runner/webbuild.py", new Uint8Array(await code));
  py.runPython("import sys; sys.path.insert(0, '/runner')"); web = py.pyimport("webbuild");
}

// ---- 済んだ手順の控え（IndexedDB．使えない環境では控えなしで動く） ----
const DB = "futagamen-builder";
const db = () => new Promise((ok, ng) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("steps"); r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); });
async function idb(mode, f) { let d; try { d = await db(); return await new Promise((ok, ng) => { const t = d.transaction("steps", mode), q = f(t.objectStore("steps")); t.oncomplete = () => ok(q.result); t.onabort = t.onerror = () => ng(t.error); }); } catch (e) { return undefined; } finally { d && d.close(); } }

const list = p => { const r = web.walk(p), a = r.toJs(); r.destroy(); return a; };
const readAll = (root, names) => { const o = {}; for (const n of names) o[n] = py.FS.readFile(root + "/" + n); return o; };
const writeAll = (root, files) => { for (const n in files) { const p = root + "/" + n; py.FS.mkdirTree(p.slice(0, p.lastIndexOf("/"))); py.FS.writeFile(p, files[n]); } };

async function build({ id, info, rom, key, resume }) {      // gid＝スクリプトのあるゲーム．海外版（zelda_us など）は日本版と共用
  const gid = info.base || id;
  const T0 = now(), steps = [...info.steps, "BUILD"], stat = { steps: [], heap: 0 }, total = info.frames; let base = 0, K;
  const say = (phase, i, n) => post({ type: "progress", id, phase, step: i, steps: steps.length, name: i < 0 ? "" : steps[i], frames: base + n, total, percent: phase === "start" ? 0 : phase === "build" ? 98 : total ? Math.min(97, Math.floor((base + n) * 97 / total)) : 50 });
  say("start", -1, 0); await start(); stat.startMs = now() - T0;
  web.setup("/scripts.json", gid, info.rom, info.tag || "", (info.lend || []).join(" ")); const cache = W + "/.cache/" + gid; { const f = W + "/roms/" + info.rom; py.FS.mkdirTree(f.slice(0, f.lastIndexOf("/"))); py.FS.writeFile(f, rom); }
  let done = [], frames = 0; const old = resume && await idb("readonly", s => s.get(id));
  if (old && old.key === key) { done = old.steps; frames = old.frames; writeAll(cache, old.files); } else if (old) await idb("readwrite", s => s.delete(id));
  base = frames; stat.resumed = done.length;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i], last = s === "BUILD"; if (!last && done.includes(s)) continue;
    const t = now(); say(last ? "build" : "capture", i, 0); K = await newCore(info.sys || "nes"); K.tick = n => say(last ? "build" : "capture", i, n);
    const err = web.run(gid, s, K); stat.steps.push({ step: s, ms: Math.round(now() - t), frames: K.frames, coreMs: Math.round(K.ms) }); base += K.frames; stat.heap = Math.max(stat.heap, py._module.HEAPU8.length + K.M.HEAPU8.length); K = null;
    if (err) throw Object.assign(new Error(id + " の「" + s + "」で失敗: " + err.trim().split("\n").pop()), { code: "script", log: err });
    if (!last) { done = [...done, s]; if (resume) await idb("readwrite", o => o.put({ key, steps: done, frames: base, files: readAll(cache, list(cache)) }, id)); }
  }
  const c = web.collect(gid, info.dist), [src, names] = c.toJs(); c.destroy(); const files = readAll(src, names); if (cfg.debug) stat.cache = list(cache); web.clear();
  if (!names.length) throw Object.assign(new Error(id + " の素材が 1 つも出来ませんでした"), { code: "empty" });
  if (resume) await idb("readwrite", s => s.delete(id)); stat.ms = Math.round(now() - T0); stat.frames = base;
  post({ type: "done", id, files, stat }, Object.values(files).map(f => f.buffer));
}

self.onmessage = async e => {
  const m = e.data; if (m.type === "config") { cfg = m; return; }
  if (m.type === "warm") { try { await start(); post({ type: "warm" }); } catch (x) { post({ type: "warm", message: String(x) }); } return; }
  if (m.type === "build") try { await build(m); } catch (x) { post({ type: "error", id: m.id, message: x && x.message || String(x), code: x && x.code || "crash", log: x && x.log || String(x && x.stack || "") }); }
};
