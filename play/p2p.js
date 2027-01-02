// 2台のブラウザを，間に立つサーバーなしでつなぐ（試験版）．WebRTC のデータ通信だけを使い，外の STUN / TURN / 合図のサーバーには一切つながない．GPLv3
//
// つなぐ手順（人の手は，QR を1回読むだけ）
//   1. PC が接続の口を開き，「使い捨ての合言葉 16 バイト・PC の証明書の指紋・口の番号」を QR にする（Ticket.create）
//   2. スマホはそれを読み，両側で同じ決まりから ICE の名前と合言葉を作り，SDP を組み立て直す（join）．ここまで PC への返事は要らない
//   3. PC に足りないのは「スマホの証明書の指紋」32 バイトだけ．スマホは，PC の 14 個の口のうち選んだ口だけをたたく接続を 31 本出し，
//      PC は「相手の port ごとに，どの口に着信があったか」（getStats の remote-candidate）を読んで指紋に戻す．1本で 5 ビットの順番＋9 ビットの中身
//      着信に数えられるのは合言葉を知る相手の物だけ（STUN の MESSAGE-INTEGRITY）．最後に，合言葉から作った 23 ビットの検査が合ったときだけ使う
//   4. 指紋がそろうと，ふつうの DTLS でつながる．つながってから，両方の指紋と合言葉で互いを確かめる（auth）．4けたの番号も同じ物から作る
//   3 が使えないブラウザのために，指紋を文字（QR・貼り付け）で PC に戻す道も残す（replyText / Ticket.reply）
const LANES = 14, ROUNDS = 31, DBIT = 9, ENC = new TextEncoder();

// ---- SHA-256 と HMAC（家の中の http で試すときは crypto.subtle が無いので，小さな物を持つ．試験は web/test/phone.cjs） ----
const K = (() => { const k = [], p = []; for (let n = 2; k.length < 64; n++) if (p.every((q) => n % q)) { p.push(n); const c = Math.cbrt(n); k.push((c - Math.floor(c)) * 2 ** 32 | 0); } return k; })();
export function sha256(m) {
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19].map((x) => x | 0), n = m.length, b = new Uint8Array((n + 72 >> 6) << 6), v = new DataView(b.buffer), W = new Int32Array(64), R = (x, r) => x >>> r | x << 32 - r; b.set(m); b[n] = 128; v.setUint32(b.length - 4, n * 8); v.setUint32(b.length - 8, n / 2 ** 29);
  for (let o = 0; o < b.length; o += 64) { for (let i = 0; i < 64; i++) W[i] = i < 16 ? v.getInt32(o + i * 4) : (R(W[i - 2], 17) ^ R(W[i - 2], 19) ^ W[i - 2] >>> 10) + W[i - 7] + (R(W[i - 15], 7) ^ R(W[i - 15], 18) ^ W[i - 15] >>> 3) + W[i - 16]; let [a, c, d, e, f, g, h, z] = H; for (let i = 0; i < 64; i++) { const t = z + (R(f, 6) ^ R(f, 11) ^ R(f, 25)) + (f & g ^ ~f & h) + K[i] + W[i] | 0, u = (R(a, 2) ^ R(a, 13) ^ R(a, 22)) + (a & c ^ a & d ^ c & d) | 0; z = h; h = g; g = f; f = e + t | 0; e = d; d = c; c = a; a = t + u | 0; } [a, c, d, e, f, g, h, z].forEach((x, i) => H[i] = H[i] + x | 0); }
  const r = new Uint8Array(32), q = new DataView(r.buffer); H.forEach((x, i) => q.setInt32(i * 4, x)); return r;
}
/** 小窓（iframe）の接続から届いた物は，型の持ち主がちがうので instanceof では見分けられない */
const isBuf = (d) => Object.prototype.toString.call(d) === "[object ArrayBuffer]";
const cat = (...a) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of a) { r.set(x, o); o += x.length; } return r; };
export function hmac(key, ...msg) { const k = new Uint8Array(64); k.set(key); return sha256(cat(k.map((x) => x ^ 0x5c), sha256(cat(k.map((x) => x ^ 0x36), ...msg.map((m) => typeof m === "string" ? ENC.encode(m) : m))))); }
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""), unhex = (s) => Uint8Array.from(s.match(/../g) || [], (x) => parseInt(x, 16)), same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };
export const b64u = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, ""), unb64u = (s) => { if (!/^[\w-]+$/.test(s)) throw new Error("bad code"); return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); };

// ---- SDP を決まった形から組み立てる ----
const creds = (sec, who) => { const h = hex(hmac(sec, "ice " + who)); return { u: h.slice(0, 8), p: h.slice(8, 40) }; }, fpText = (f) => hex(f).toUpperCase().match(/../g).join(":");
const sdp = (c, fp, setup, cands = []) => `v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\n${cands.map(([h, p], i) => `a=candidate:${i + 1} 1 udp 2113937151 ${h} ${p} typ host\r\n`).join("")}a=ice-ufrag:${c.u}\r\na=ice-pwd:${c.p}\r\na=fingerprint:sha-256 ${fpText(fp)}\r\na=setup:${setup}\r\na=mid:0\r\na=sctp-port:5000\r\na=max-message-size:262144\r\n`;
const named = (s, c) => s.replace(/a=ice-ufrag:.*/g, "a=ice-ufrag:" + c.u).replace(/a=ice-pwd:.*/g, "a=ice-pwd:" + c.p), pick = (s, k) => (s.match(new RegExp("a=" + k + ":(.*)")) || [])[1]?.trim() || "", fpOf = (s) => { const f = pick(s, "fingerprint"); if (!/^sha-256 /i.test(f)) throw new Error("fingerprint"); return unhex(f.slice(8).replace(/:/g, "")); };
export const makeCert = () => RTCPeerConnection.generateCertificate({ name: "ECDSA", namedCurve: "P-256" });
function peer(cert, W = window) { const pc = new W.RTCPeerConnection({ iceServers: [], certificates: [cert] }); return { pc, live: pc.createDataChannel("live", { negotiated: true, id: 0 }), file: pc.createDataChannel("file", { negotiated: true, id: 1 }), hosts: [] }; }
/** 接続を閉じ，その接続のために作った小窓も片付ける */
export function hang(q) { if (!q) return; try { q.pc.close(); } catch (e) {} if (q.frame) q.frame.remove(); }
/** 番地の名前（〈乱数〉.local）は，ページごとに1度だけ家の中へ告知され，2分で忘れられる．自分から名前をたずねないスマホ（iPhone など）にも届くよう，券ごとに見えない小窓を作り，毎回新しい名前を告知させる */
function room() { const f = document.createElement("iframe"); f.hidden = true; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; document.body.append(f); return f; }
/** 自分の口を開き，待ち受けの番地を集める．名前（ufrag）を書きかえられないブラウザ（Firefox）では，そのブラウザが決めた物をそのまま使う */
async function listen(q, make, want) {
  const { pc } = q, d = await make(), got = new Promise((ok) => { const t = setTimeout(ok, 4000); pc.onicecandidate = (e) => { const c = e.candidate && e.candidate.candidate; if (!c) { if (!e.candidate) { clearTimeout(t); ok(); } return; } const f = c.split(" "); if (f[2].toLowerCase() === "udp" && f[7] === "host" && +f[5] > 9 && !q.hosts.some((h) => h[0] === f[4])) q.hosts.push([f[4], +f[5]]); }; });
  q.creds = want; const s = named(d.sdp, want); try { await pc.setLocalDescription({ type: d.type, sdp: s }); if (pick(pc.localDescription.sdp, "ice-ufrag") !== want.u) throw 0; } catch (e) { if (!pc.localDescription) await pc.setLocalDescription(d); q.creds = { u: pick(pc.localDescription.sdp, "ice-ufrag"), p: pick(pc.localDescription.sdp, "ice-pwd"), own: true }; }
  await got; q.fp = fpOf(pc.localDescription.sdp); return q;
}

// ---- 番地 ⇔ バイト ----
const UUID = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i;
function addr(h) { let m; if (m = h.match(UUID)) return cat([0], unhex(m.slice(1).join(""))); if (/^\d+(\.\d+){3}$/.test(h)) return cat([1], h.split(".").map(Number)); if (h.includes(":")) { const [a, b] = h.split("::"), A = a ? a.split(":") : [], B = b ? b.split(":") : []; if (A.length + B.length > 8) return null; return cat([2], unhex([...A, ...Array(8 - A.length - B.length).fill("0"), ...B].map((x) => x.padStart(4, "0")).join(""))); } return null; }
function unaddr(r) { const t = r.u8(); if (t === 0) { const h = hex(r.take(16)); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-") + ".local"; } if (t === 1) return Array.from(r.take(4)).join("."); if (t === 2) return hex(r.take(16)).match(/.{4}/g).join(":"); throw new Error("addr"); }
class Reader { constructor(b) { this.b = b; this.i = 0; } take(n) { if (this.i + n > this.b.length) throw new Error("short"); return this.b.slice(this.i, this.i += n); } u8() { return this.take(1)[0]; } u16() { const a = this.take(2); return a[0] << 8 | a[1]; } str() { const s = String.fromCharCode(...this.take(this.u8())); if (!/^[\w+/-]{4,250}$/.test(s)) throw new Error("creds"); return s; } }
const str = (s) => cat([s.length], ENC.encode(s)), u16 = (n) => [n >> 8, n & 255];

// ---- つながったあとの確かめ ----
/** 両方の口が開くのを待ち，合言葉と両方の指紋から作った印をとりかわす．合わない相手は切る */
function auth(q, sec, me, fpP, fpS) {
  return new Promise((ok, ng) => {
    const fps = cat(fpP, fpS), end = (e) => { clearTimeout(t); q.live.onmessage = null; if (e) { q.pc.close(); ng(e); } else ok({ ...q, num: String(new DataView(hmac(sec, "num", fps).buffer).getUint32(0) % 10000).padStart(4, "0"), fpP, fpS }); }, late = () => end(new Error("auth timeout")); let t = 0;
    q.live.binaryType = q.file.binaryType = "arraybuffer"; q.live.onmessage = (e) => { const b = isBuf(e.data) && new Uint8Array(e.data); end(b && same(b, hmac(sec, me === "pc" ? "phone" : "pc", fps)) ? null : new Error("auth")); };
    const go = () => { if (!t) t = q.live.readyState === "open" ? setTimeout(late, 15000) : 0; if (q.live.readyState === "open" && q.file.readyState === "open") q.live.send(hmac(sec, me, fps)); }; q.live.onopen = q.file.onopen = go; go();
  });
}
const check = (sec, fp) => { const h = hmac(sec, "fp", fp); return (h[0] << 16 | h[1] << 8 | h[2]) >>> 1; };      // 23 ビット

/** PC 側：接続の券．text を QR にして見せ，opened でつながった相手を受け取る．1枚で1回だけ */
export class Ticket {
  /** known＝前に許した相手の指紋（つなぎ直し用）．あれば，指紋を運ぶ口は開かない */
  static async create({ cert, known, lanes = LANES } = {}) {
    const t = new Ticket(); t.sec = crypto.getRandomValues(new Uint8Array(16)); t.cert = cert || await makeCert(); const me = creds(t.sec, "pc"), W = (t.frame = room()).contentWindow, open = () => { const q = peer(t.cert, W); return listen(q, () => q.pc.createOffer(), me); };
    t.main = await open(); t.main.frame = t.frame; const own = t.own = t.main.creds.own; t.lanes = known || own ? [] : await Promise.all(Array.from({ length: lanes }, open)); t.born = Date.now();
    if (t.lanes.length && !t.main.hosts.some(([h]) => t.lanes.every((l) => l.hosts.some((x) => x[0] === h)))) { t.lanes.forEach((l) => l.pc.close()); t.lanes = []; }      // Firefox は接続ごとに番地の名前が変わるので，QR に入りきらない．返事は文字で受け取る
    const hosts = t.main.hosts.map(([h, p]) => [addr(h), p, t.lanes.map((l) => (l.hosts.find((x) => x[0] === h) || [])[1])]).filter((h) => h[0] && !h[2].includes(undefined)).slice(0, 3); t.hosts = hosts.length; if (!hosts.length) { t.close(); throw new Error("no address"); }
    t.bytes = cat([1, (own ? 1 : 0) | t.lanes.length << 1], t.sec, t.main.fp, [hosts.length], ...hosts.map((h) => cat(h[0], ...[h[1], ...h[2]].map(u16))), ...own ? [str(t.main.creds.u), str(t.main.creds.p)] : []);
    t.opened = new Promise((a, b) => { t.ok = a; t.ng = b; }); t.opened.catch(() => {}); if (known) await t.answer(known); else if (t.lanes.length) t.watch(); return t;
  }
  get text() { return b64u(this.bytes); }
  /** スマホの指紋がわかったので，返事を組み立てて入れる */
  async answer(fp, c) {
    if (this.fpS || this.dead) return false; this.fpS = fp; this.fpAt = Date.now(); clearTimeout(this.tm); const q = this.main; q.pc.onconnectionstatechange = () => { if (q.pc.connectionState === "failed" && !this.done) this.failed && this.failed(); };
    try { await q.pc.setRemoteDescription({ type: "answer", sdp: sdp(c || creds(this.sec, "phone"), fp, "active") }); } catch (e) { this.ng(e); this.close(); return false; }
    const opening = () => auth(q, this.sec, "pc", q.fp, fp).then((r) => { this.done = true; this.lanes.forEach((l) => l.pc.close()); this.lanes = []; this.ok({ ...r, frame: this.frame }); }, (e) => { this.ng(e); this.close(); }); if (q.live.readyState === "open") opening(); else q.live.onopen = opening; return true;
  }
  /** 口への着信を読み，指紋に戻す */
  watch() {
    const seen = new Map(), look = async () => {
      if (this.dead || this.fpS) return; const t0 = performance.now();
      await Promise.all(this.lanes.map(async (l, i) => { try { for (const s of (await l.pc.getStats()).values()) if (s.type === "remote-candidate" && s.port) seen.set(s.port, (seen.get(s.port) || 0) | 1 << i); } catch (e) {} })); this.ports = seen.size; if (seen.size && !this.first) { this.first = Date.now(); this.hit && this.hit(); }
      const fp = decode(seen, this.sec); if (fp) return this.answer(fp); this.tm = setTimeout(look, Math.max(60, (performance.now() - t0) * 3));
    }; look();
  }
  /** 文字で戻ってきた返事 */
  async reply(text) { const r = new Reader(unb64u(text.trim().replace(/^.*#/, ""))), v = r.u8(), f = r.u8(); if (v !== 2) throw new Error("not a reply"); const fp = r.take(32), c = f & 1 ? { u: r.str(), p: r.str() } : null; if (!same(r.take(4), hmac(this.sec, "reply", fp).slice(0, 4))) throw new Error("other ticket"); return this.answer(fp, c); }
  close() { if (this.dead) return; this.dead = true; clearTimeout(this.tm); this.lanes && this.lanes.forEach((l) => l.pc.close()); if (!this.done) { this.main && this.main.pc.close(); this.frame && this.frame.remove(); this.ng && this.ng(new Error("closed")); } }
}
/** 着信の形 → 指紋．着信はあとから増えるので，順番ごとに「いちばん多くの口に届いた物」を選び，検査が合うまで待つ */
export function decode(seen, sec) {
  const best = Array(ROUNDS + 1).fill(-1), pop = (x) => { let n = 0; for (; x; x &= x - 1) n++; return n; }; for (const m of seen.values()) { const s = m & 31; if (s && (best[s] < 0 || pop(m) > pop(best[s] << 5 | s))) best[s] = m >> 5; } if (best.slice(1).some((x) => x < 0)) return null;
  let bits = ""; for (let s = 1; s <= ROUNDS; s++) bits += best[s].toString(2).padStart(DBIT, "0"); const fp = Uint8Array.from(bits.slice(0, 256).match(/.{8}/g), (x) => parseInt(x, 2)); return parseInt(bits.slice(256), 2) === check(sec, fp) ? fp : null;
}
export function encode(fp, sec) { const bits = Array.from(fp, (x) => x.toString(2).padStart(8, "0")).join("") + check(sec, fp).toString(2).padStart(23, "0"); return Array.from({ length: ROUNDS }, (_, i) => parseInt(bits.slice(i * DBIT, (i + 1) * DBIT), 2) << 5 | i + 1); }

export function readTicket(text) {
  const r = new Reader(unb64u(text)); if (r.u8() !== 1) throw new Error("version"); const f = r.u8(), n = f >> 1, t = { sec: r.take(16), fp: r.take(32), hosts: [] }; if (n > 16) throw new Error("lanes"); for (let k = r.u8(); k > 0 && t.hosts.length < 3; k--) t.hosts.push([unaddr(r), r.u16(), Array.from({ length: n }, () => r.u16())]); t.lanes = n; t.creds = f & 1 ? { u: r.str(), p: r.str() } : creds(t.sec, "pc"); return t;
}
/** スマホ側：券を読んでつなぐ．step(段階) は reach（PC に届いた）／ replyText（文字の返事）を知らせる */
export async function join(text, { cert, step = () => {}, timeout = 90000, signal } = {}) {
  const t = readTicket(text), me = creds(t.sec, "phone"), all = new Set(), log = join.log = { t0: performance.now(), dials: 0 }, dial = async (hosts, c) => { const q = peer(cert); all.add(q); await q.pc.setRemoteDescription({ type: "offer", sdp: sdp(t.creds, t.fp, "actpass", hosts) }); q.got = listen(q, () => q.pc.createAnswer(), c); return q; }, shut = (q) => { all.delete(q); q.pc.close(); }, up = (q) => /connected|completed/.test(q.pc.iceConnectionState);
  const wake = (q) => new Promise((ok) => { const f = () => { if (up(q)) ok(true); else if (/failed|closed/.test(q.pc.iceConnectionState)) ok(false); }; q.pc.addEventListener("iceconnectionstatechange", f); f(); });
  let near = false, over = false, via = null, told = false, fail = null, win = null; const at = (k) => { log[k] = log[k] || Math.round(performance.now() - log.t0); };
  /** 本番の接続．PC が返事を組み立てるまでに切れたら，かけ直す（Safari は，返事が無いと 5 秒で切る） */
  const main = async () => {
    const q = await dial(t.hosts.map((h) => [h[0], h[1]]), me); log.dials++; let gone = false; const redo = () => { if (gone || over) return; gone = true; shut(q); setTimeout(() => { if (!over) main().catch(fail); }, 100); };
    wake(q).then(async (on) => { if (!on || over) return; at("reach"); if (!near) { near = true; step("reach"); } if (!via) { const st = new Map(await q.pc.getStats()), p = [...st.values()].find((x) => x.type === "candidate-pair" && (x.nominated || x.state === "succeeded") && st.get(x.remoteCandidateId)), port = p && st.get(p.remoteCandidateId).port; via = t.hosts.find((h) => h[1] === port) || t.hosts[0]; if (t.lanes) knock(q).catch((e) => console.warn("knock", e)); } });
    q.pc.onconnectionstatechange = () => { if (/failed|disconnected/.test(q.pc.connectionState) && q.live.readyState !== "open") redo(); }; auth(q, t.sec, "phone", t.fp, fp).then((r) => { if (!over) win(r); }, (e) => { if (!gone) fail(e); });
    await q.got; if (!told) { told = true; log.own = !!q.creds.own; step("replyText", b64u(cat([2, q.creds.own ? 1 : 0], fp, ...q.creds.own ? [str(q.creds.u), str(q.creds.p)] : [], hmac(t.sec, "reply", fp).slice(0, 4)))); }
  };
  /** 指紋を運ぶ接続．届くとわかった番地だけを使い，少しずつ間をあけて 31 本出す（一度に出すと，Safari の通信が止まる）．早く閉じると届かない口が出るので，つながるまで開けておき，だめなら間を広げて出し直す */
  const rest = (ms) => new Promise((r) => setTimeout(r, ms)), knock = async (m) => {
    await m.got; if (m.creds.own) return; for (const gap of [60, 120, 200, 200]) { const l = []; for (const s of encode(fp, t.sec)) { if (over) return l.forEach(shut); dial(via[2].filter((_, i) => s >> i & 1).map((p) => [via[0], p]), creds(t.sec, "lane")).then((q) => over ? shut(q) : l.push(q), (e) => console.warn("lane", e)); await rest(gap); } at("lanes"); for (let i = 0; i < 70 && !over; i++) await rest(100); l.forEach(shut); if (over) return; }
  };
  const fp = await fingerprint(cert);
  try { return { ...await new Promise((ok, ng) => { win = ok; fail = ng; const tm = setTimeout(() => ng(new Error(near ? "no answer" : "unreachable")), timeout); if (signal) signal.onabort = () => ng(new Error("aborted")); main().catch(ng); all.tm = tm; }), sec: t.sec }; }
  finally { over = true; clearTimeout(all.tm); at("end"); for (const q of all) if (q.live.readyState !== "open") q.pc.close(); }
}
/** 自分の証明書の指紋．Firefox には getFingerprints が無いことがあるので，そのときは仮の SDP から読む */
async function fingerprint(cert) { const f = cert.getFingerprints && cert.getFingerprints().find((x) => /^sha-256$/i.test(x.algorithm)); if (f) return unhex(f.value.replace(/:/g, "")); const q = peer(cert); try { return fpOf((await q.pc.createOffer()).sdp); } finally { q.pc.close(); } }

// ---- 1通の形：長さ 4 バイト＋JSON＋中身のかたまり ----
export function pack(o, bins = []) { const j = ENC.encode(JSON.stringify(bins.length ? { ...o, _b: bins.map((b) => b.length) } : o)), h = new Uint8Array(4); new DataView(h.buffer).setUint32(0, j.length); return cat(h, j, ...bins); }
export function unpack(d) { if (!isBuf(d) || d.byteLength < 6) throw new Error("form"); const b = new Uint8Array(d), n = new DataView(d).getUint32(0); if (n > b.length - 4) throw new Error("form"); const o = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); if (!o || typeof o !== "object" || Array.isArray(o)) throw new Error("form"); let i = 4 + n; const bins = []; if (o._b !== undefined) { if (!Array.isArray(o._b) || o._b.length > 32) throw new Error("form"); for (const l of o._b) { if (!Number.isInteger(l) || l < 0 || i + l > b.length) throw new Error("form"); bins.push(b.slice(i, i += l)); } delete o._b; } if (i !== b.length) throw new Error("form"); return [o, bins]; }
