// 台帳：対応している下画面（packs/index.json），使う人の ROM，遊んだ記録，設定．GPLv3
import * as S from "./store.js";
export const L = { games: [], by: {}, play: {}, set: {}, crcs: {}, gen: new Set(), sw: false };
/** ROM の名札：ファミコンは指紋そのまま，ほかは機種を頭に付ける（Library.java の tagged と同じ） */
export const tagged = (sys, crc) => sys === "nes" ? crc : sys + "-" + crc;
const save = (k, v) => S.put("kv", k, v).catch((e) => console.warn("kv", e));
export async function init() {
  await S.open(); L.play = await S.get("kv", "play") || {}; L.set = await S.get("kv", "set") || {}; const ql = new URLSearchParams(location.search).get("lang"); if (ql === "ja" || ql === "en") { if (L.set.lang !== ql) { L.set.lang = ql; await S.put("kv", "set", L.set); } history.replaceState(null, "", location.pathname + location.hash); } if (!L.set.lang) L.set.lang = (navigator.language || "ja").startsWith("ja") ? "ja" : "en"; if (!L.set.scale) L.set.scale = "full";
  L.index = await (await fetch("packs/index.json")).json(); await reload();
}
export function setting(k, v) { L.set[k] = String(v); save("set", L.set); }
/** 番号を変えたゲームの記録と保存を1度だけ引き継ぐ（Library.java の adopt と同じ．こちらは保存先にも番号が入るので，保存も写す）．元は消さない．両方にあれば新しいほうを使い，古いほうは .old に残す */
async function adopt(from, to, crc) {
  const p = L.play[from]; if (!p || p.moved) return; const a = from + "-" + crc, b = to + "-" + crc;
  for (const k of await S.keys("data")) { if (!k.startsWith(a + "/")) continue; const n = k.slice(a.length + 1), r = await S.getRec(a, n), q = await S.getRec(b, n); if (!r || q && q.time >= r.time) continue; if (q) await S.putFile(b, n + ".old", q.data, q.time); await S.putFile(b, n, r.data, r.time); }
  const o = L.play[to] || {}; L.play[to] = { ...o, last: Math.max(o.last || 0, p.last || 0), played: (o.played || 0) + (p.played || 0), fav: !!(o.fav || p.fav) }; L.play[from] = { ...p, moved: 1 }; await S.put("kv", "play", L.play);
}
export async function reload() {
  await adopt("tetrisflash_us", "tetris2usa", "9C537919").catch((e) => console.warn("adopt", e));
  const m = {}; L.crcs = {}; for (const e of L.index) { const g = { ...e, sys: e.system || "nes", points: e.points || [], crcs: e.crc || [], interval: Math.max(1, Math.min(60, e.interval || 6)), rom: null, crc: "", hasRom: !!(e.original || e.guest) }; m[g.id] = g; for (const c of e.crc || []) L.crcs[tagged(g.sys, c)] = g.id; if (g.hasRom) { g.original = true; g.crc = e.crc[0]; } }
  const roms = await S.get("kv", "roms") || {}; const main = (c) => { const g = m[L.crcs[c]]; return !!g && tagged(g.sys, g.crcs[0]) === c; }; for (const c of Object.keys(roms).sort((a, b) => main(b) - main(a))) { const r = roms[c]; let g = m[L.crcs[c]]; if (g && !g.original && g.hasRom) g = null; const sys = r.sys || "nes"; if (g && !g.original) await adopt(sys === "nes" ? "rom-" + c : c, g.id, sys === "nes" ? c : c.slice(sys.length + 1)).catch((e) => console.warn("adopt", e));      // 前の版では専用の下画面が無かった ROM：保存先の名前に番号が入っているので，保存ごと引き継ぐ
    if (!g) { const id = sys === "nes" ? "rom-" + c : c; g = m[id] = { id, sys, title: r.name.replace(/\.(nes|sfc|smc|gbc?|zip)$/i, ""), points: [], interval: 6, theme: false, features: [], highlight: "" }; } if (g.crc && g.hasRom) continue; g.crc = sys === "nes" ? c : c.slice(sys.length + 1); g.key = c; g.facts = r.facts; g.hasRom = true; }
  L.by = m; L.roms = roms; L.saved = new Set((await S.keys("data")).filter((k) => k.endsWith("/s0.st")).map((k) => k.split("/")[0])); await genScan();
  const other = new Set(Object.values(m).filter((g) => g.ver && g.hasRom).map((g) => g.base)); L.games = Object.values(m).filter((g) => g.hasRom || !g.tag && !other.has(g.id)); for (const g of L.games) stat(g);      // 海外版・別の版は，その ROM を持っている人にだけ見せる．別の版だけを持っている人には，基準の版を「ROM がまだ」と並べない
}
/** 素材のそろっているゲームを調べ直す．調べ終わるまでは前の一覧を使う（途中で空にすると，その間に始めたゲームが共通の下画面になる） */
export async function genScan() { const gen = new Set(); if (self.caches) try { for (const x of await FutaGen.listGen()) gen.add(x.id + "|" + x.key); } catch (e) {} L.gen = gen; for (const g of Object.values(L.by)) g.ready = ready(g); }
function stat(g) { const p = L.play[g.id] || {}; g.last = p.last || 0; g.played = p.played || 0; g.fav = !!p.fav; g.canResume = g.hasRom && L.saved.has(dir(g)); g.ready = ready(g); }
export const dir = (g) => g.id + "-" + g.crc;
/** 専用の下画面を出せるか（素材づくりが要るゲームは，今の ROM と版の素材がそろっているとき） */
export const ready = (g) => !!g.theme && (!g.builds || !!g.crc && L.gen.has(g.id + "|" + FutaGen.buildKey(g, g.crc)));
export const needsBuild = (g) => !!(g.theme && g.builds && g.hasRom && !ready(g));
export function note(g, o) { L.play[g.id] = { ...L.play[g.id], ...o }; stat(g); save("play", L.play); }
export function markSaved(g) { L.saved.add(dir(g)); g.canResume = true; }
export async function romOf(g) {
  let b = null; if (g.original) { const r = await fetch("roms/" + g.id + "." + g.sys); if (!r.ok) throw new Error("offline"); b = new Uint8Array(await r.arrayBuffer()); if (g.sys !== "nes") return S.hex8(S.crc32(b)) === g.crc ? b : null; if (S.isNes(b) && S.romCrc(b) !== g.crc) g.crc = S.romCrc(b); return b; }      // ファミコン以外の指紋は，ファイル全体で計る
  const r = await S.get("roms", g.key || g.crc); b = r && r.data; if (!b) return null; return g.sys === "nes" ? S.isNes(b) && S.romCrc(b) === g.crc ? b : null : S.hex8(S.crc32(b)) === g.crc ? b : null;
}
/** ROM を足す．items＝[名前, 中身]．{add, theme, dup} を返す */
export async function addRoms(items) {
  const roms = { ...L.roms }, o = { add: [], theme: 0, dup: 0 }; for (const [name, b] of items) {
    const k = S.romKind(name, b); if (!k) continue; const c = tagged(k.sys, k.crc), more = k.sys === "nes" ? {} : { sys: k.sys, facts: { ...k.facts, title: k.title } }; if (L.crcs[c] && L.by[L.crcs[c]].original || roms[c]) { o.dup++; if (!roms[c]) continue; }
    await S.put("roms", c, { crc: c, name, data: k.body.slice(), size: k.body.length, time: Date.now(), ...more }); if (!roms[c]) { o.add.push(L.crcs[c] || (k.sys === "nes" ? "rom-" + c : c)); if (L.crcs[c] && L.by[L.crcs[c]].theme) o.theme++; } roms[c] = { name, size: k.body.length, time: Date.now(), ...more };
  } await S.put("kv", "roms", roms); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); await reload(); return o;
}
export async function delRom(c) { await S.del("roms", c); const r = { ...L.roms }; delete r[c]; await S.put("kv", "roms", r); await reload(); }
/** 選ばれた物・落とされた物から ROM を読み出す */
export async function readFiles(files, at) {
  const out = []; let n = 0; for (const f of files) { const z = /\.zip$/i.test(f.name); if (!z && !S.ROMX.test(f.name) || f.size > (z ? 256 << 20 : S.MAX_ROM)) continue; at && at(++n, f.name); try { const b = new Uint8Array(await f.arrayBuffer()); if (z) out.push(...await S.unzip(b)); else out.push([f.name, b]); } catch (e) { console.warn("skip", f.name, e); } } return out;
}
export async function filesOfDir(h, out = [], d = 0) { for await (const e of h.values()) { if (out.length > 20000) break; if (e.kind === "file") { if (/\.(nes|sfc|smc|gbc?|zip)$/i.test(e.name)) out.push(await e.getFile()); } else if (d < 12) await filesOfDir(e, out, d + 1); } return out; }
export async function filesOfDrop(dt) {
  const es = [...dt.items || []].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean); if (!es.length) return [...dt.files]; const out = [];
  const walk = async (e, d) => { if (e.isFile) { if (/\.(nes|sfc|smc|gbc?|zip|futagamen)$/i.test(e.name)) out.push(await new Promise((a, b) => e.file(a, b))); } else if (d < 12) { const r = e.createReader(); for (;;) { const l = await new Promise((a, b) => r.readEntries(a, b)); if (!l.length) break; for (const x of l) await walk(x, d + 1); } } }; for (const e of es) await walk(e, 0).catch(() => {}); return out;
}
export async function states(g) {
  const o = []; const ks = new Set((await S.keys("data")).filter((k) => k.startsWith(dir(g) + "/s"))); for (let i = 0; i < 10; i++) if (ks.has(dir(g) + "/s" + i + ".st")) { const r = await S.getRec(dir(g), "s" + i + ".st"), p = await S.getFile(dir(g), "s" + i + ".png"); if (r) o.push({ slot: i, time: r.time, shot: p ? URL.createObjectURL(new Blob([p], { type: "image/png" })) : null }); } return o;
}
