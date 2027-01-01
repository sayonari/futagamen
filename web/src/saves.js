// 電池の記憶（.sav／.srm）の取り込みと書き出し，控え．ほかのエミュレータや，カセットの読み取り機とやりとりするための形．GPLv3
//   ファミコン＝game.sav（中身がそのまま .sav），スーパーファミコン＝game.srm，ゲームボーイ＝game.srm ＋ 時計つきなら game.rtc
//   ゲームボーイの時計つきカートリッジ（MBC3）の .sav は，記憶のうしろに時計が付く：u32×10（今の 秒 分 時 日 上の桁，止めた時計の同じ5つ）＋ 書いた時刻（u64．古い形は u32）＝ 48 か 44 バイト
//   game.rtc は SameBoy の中の並び：今の5バイト，止めた時計の5バイト，(16 から) 書いた時刻 u64，…  全部で 32 バイト
import * as S from "./store.js"; import * as B from "./lib.js";
const KEEP = 5, EPOCH = 852076800;      // 控えの数．EPOCH＝これより前の時刻は，時計の記録ではない（SameBoy と同じ見分け）
export class SaveError extends Error { constructor(k, v) { super(k); this.k = k; this.v = v; } }
const mine = (n) => /^(game\.|s0\.)/.test(n) && !/\.bad$/.test(n), now = () => Math.floor(Date.now() / 1000), flat = (b) => b.every((x) => x === b[0]), same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** コアを1つだけ別に動かして，このゲームの記憶の名前と中身を聞く（files を入れて始めたときの物） */
async function core(g, rom, files = {}) {
  const w = new Worker("worker.js"); try {
    return await new Promise((ok, ng) => { const t = setTimeout(() => ng(new Error("timeout")), 20000); w.onerror = (e) => { clearTimeout(t); ng(e); };
      w.onmessage = (e) => { const m = e.data; if (m.rq === 1) { if (m.r.ok) w.postMessage({ t: "mem", rq: 2 }); else { clearTimeout(t); ng(new SaveError("cantrunW")); } } else if (m.rq === 2) { clearTimeout(t); ok(m.r.files); } }; w.postMessage({ t: "load", rq: 1, sys: g.sys, rom, files }); });
  } finally { w.terminate(); }
}
/** 記憶の置き場所が，電池で残る物か（スーパーファミコンは，電池の無い作業用のメモリもある） */
const battery = (g, rom) => g.sys === "nes" ? true : g.sys === "sfc" ? S.romKind("x.sfc", rom)?.facts.battery !== false : [3, 6, 9, 0x0D, 0x0F, 0x10, 0x13, 0x1B, 0x1E, 0x22, 0xFC, 0xFD, 0xFE, 0xFF].includes(rom[0x147]);
const mbc3 = (g, rom) => g.sys === "gb" && (rom[0x147] === 0x0F || rom[0x147] === 0x10);
/** そのゲームの記憶の形：{main: 名前, size, clock} ．無ければ null */
async function shape(g, rom) { if (!battery(g, rom)) return null; const m = await core(g, rom), main = ["game.sav", "game.srm"].find((n) => m[n] && m[n].length); return main ? { main, size: m[main].length, clock: mbc3(g, rom) && !!m["game.rtc"] } : null; }

// ---- 時計 ----
export function clockOut(r) { const o = new Uint8Array(48), v = new DataView(o.buffer); for (let i = 0; i < 10; i++) v.setUint32(i * 4, r[i], true); o.set(r.subarray(16, 24), 40); return o; }
export function clockIn(t, size = 32) {
  const o = new Uint8Array(size), v = new DataView(o.buffer); let at = 0; if (t) { const d = new DataView(t.buffer, t.byteOffset, t.length); for (let i = 0; i < 10; i++) o[i] = d.getUint32(i * 4, true); at = t.length >= 48 ? Number(d.getBigUint64(40, true)) : d.getUint32(40, true); }
  if (!t || at < EPOCH || at > now()) { at = now(); if (!t) o[4] |= 0x80; }      // 時計の付いていない記録：「時計が止まっていた」印を立てる（ゲームが，時刻の合わせ直しを聞く）
  v.setBigUint64(16, BigInt(at), true); return o;
}

// ---- 書き出し ----
/** いまの記録．{data, time, clock} ．まだ無ければ null */
export async function current(g) { const d = B.dir(g); for (const n of ["game.sav", "game.srm"]) { const r = await S.getRec(d, n); if (r) { const c = n === "game.srm" ? await S.getFile(d, "game.rtc") : null; return { data: r.data, time: r.time, rtc: c }; } } return null; }
export async function exportSave(g) {
  const c = await current(g); if (!c) throw new SaveError("sv_none"); const rom = await B.romOf(g); if (!rom) throw new SaveError("badromW"); let d = c.data; if (c.rtc && c.rtc.length >= 24 && mbc3(g, rom)) { const t = clockOut(c.rtc); d = new Uint8Array(c.data.length + 48); d.set(c.data); d.set(t, c.data.length); }
  return { data: d, ext: g.sys === "sfc" ? "srm" : "sav" };
}

// ---- 控え：同じ置き場所に bk_<時刻>_<元の名前> で残す ----
const bkId = (n) => (n.match(/^bk_(\w+?)_/) || [])[1];
export async function backups(g) {
  const d = B.dir(g), o = {}; for (const k of await S.keys("data")) { if (!k.startsWith(d + "/bk_")) continue; const n = k.slice(d.length + 1), id = bkId(n), r = id && await S.getRec(d, n); if (r) { const b = o[id] || (o[id] = { id, at: parseInt(id, 36), time: 0, files: [] }); b.files.push([n.slice(4 + id.length), r]); if (/^game\.(sav|srm)$/.test(n.slice(4 + id.length))) b.time = r.time; } }
  return Object.values(o).sort((a, b) => b.at - a.at);
}
async function keep(d) {
  const all = (await S.keys("data")).filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1)).filter(mine), id = Date.now().toString(36), put = []; for (const n of all) { const r = await S.getRec(d, n); if (r) put.push([n, r]); } if (!put.length) return null;
  for (const [n, r] of put) await S.putFile(d, `bk_${id}_${n}`, r.data, r.time); for (const [n, r] of put) { const b = await S.getFile(d, `bk_${id}_${n}`); if (!b || !same(b, r.data)) throw new Error("backup"); } return id;      // 書いてから読みなおし，合っているときだけ先へ進む
}
/** いまの記録（電池の記憶と「続き」）を files に入れかえる．[名前, 中身, 時刻]．途中で書けなくなったら，元にもどす */
async function swap(g, files) {
  const d = B.dir(g), id = await keep(d), clear = async () => { for (const k of await S.keys("data")) if (k.startsWith(d + "/") && mine(k.slice(d.length + 1))) await S.del("data", k); };
  try { await clear(); for (const [n, b, t] of files) { await S.putFile(d, n, b, t); const r = await S.getFile(d, n); if (!r || !same(r, b)) throw new Error("write"); } }
  catch (e) { await clear().catch(() => {}); if (id) for (const [n, r] of ((await backups(g)).find((b) => b.id === id) || { files: [] }).files) await S.putFile(d, n, r.data, r.time); throw e; }
  const l = await backups(g); for (const b of l.slice(KEEP)) for (const [n] of b.files) await S.del("data", `${d}/bk_${b.id}_${n}`); await B.reload(); return id;
}
/** 遊んでいる最中のゲーム（ほかのタブも）の記録には触らない */
async function alone(g, f) { if (!navigator.locks) return f(); return navigator.locks.request("futagamen-" + g.id, { ifAvailable: true }, (l) => { if (!l) throw new SaveError("busyTab"); return f(); }); }
export const restore = (g, id) => alone(g, async () => { const b = (await backups(g)).find((x) => x.id === id); if (!b) throw new SaveError("badstateW"); await swap(g, b.files.map(([n, r]) => [n, r.data, r.time])); });

// ---- 取り込み ----
/** 選ばれたファイルを調べる．{files, clock} を返す．合わなければ SaveError */
export async function check(g, file) {
  if (file.size > 2 << 20) throw new SaveError("sv_big"); const b = new Uint8Array(await file.arrayBuffer()), rom = await B.romOf(g); if (!rom) throw new SaveError("badromW"); const s = await shape(g, rom); if (!s) throw new SaveError("sv_nobat");
  const tail = b.length - s.size, tails = s.clock ? [0, 44, 48] : [0]; if (!tails.includes(tail)) throw new SaveError("sv_size", { a: s.size.toLocaleString(), b: b.length.toLocaleString() }); const data = b.slice(0, s.size); if (flat(data)) throw new SaveError("sv_empty");
  const files = { [s.main]: data }; if (s.clock) files["game.rtc"] = clockIn(tail ? b.subarray(s.size) : null); const got = await core(g, rom, files); if (!got[s.main] || !same(got[s.main], data)) throw new SaveError("badstateW");      // 本物のコアに入れて，同じ中身で読めるか
  return { files, clock: s.clock && tail > 0 };
}
export const importSave = (g, c) => alone(g, () => swap(g, Object.entries(c.files).map(([n, b]) => [n, b, Date.now()])));
