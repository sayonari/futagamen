// 録画：上の画面・下の画面・音を，縦長の1本の動画にする．でき上がりは端末の中に置くだけで，どこへも送らない．GPLv3
//   ・見えている画面をそのまま撮るのではなく，専用の描き場に組み直す（帯やボタンは入らない．窓の大きさや，2つの窓に分けているかにも左右されない）
//   ・下画面をスマホに出している間に録りはじめると，上の画面だけの動画にする．録っている途中でスマホに移したら，下の半分には，その旨を出す
//   ・下画面が1枚の canvas（どのゲームの専用の下画面もこの形）ならそのまま写す．部品を並べたページ（共通の下画面）は，毎秒5回，見た目を写しとって描く
const V = ['video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4;codecs="avc1.4D0028,mp4a.40.2"', 'video/mp4;codecs="avc1.42E028,mp4a.40.2"', 'video/webm;codecs="vp8,opus"', 'video/webm;codecs="vp9,opus"', "video/mp4", "video/webm"];
/** このブラウザで書ける動画の形．録画できなければ "" */
export const kind = () => { if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return ""; return V.find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) || ""; };
/** 1本の長さの上限（秒） */
export const MAX = 180;
export class Recorder {
  /** h = {panel() → 下画面の iframe か null, view() → {w, h, tv, soft}, audio() → {ctx, node} か null, name() → [左の名前, 右の小さな字], tick(秒), full()} */
  constructor(h) { this.h = h; this.r = null; }
  get on() { return !!this.r; }
  get sec() { return this.r ? (this.sum + (this.r.state === "recording" ? performance.now() - this.t0 : 0)) / 1000 : 0; }
  start(small) {
    const type = kind(); if (this.r || !type) return false; const k = small ? 2 : 3; this.k = k; this.solo = !!this.h.away(); const c = this.cv = document.createElement("canvas"); c.width = 256 * k; c.height = (this.solo ? 256 : 448) * k; this.g = c.getContext("2d", { alpha: false });      // ゲーム 256×240 ＋ 下画面 256×192 ＋ 名前 16 の k 倍．縦横とも 16 の倍数
    this.a = document.createElement("canvas"); this.a.width = 256; this.a.height = 240; this.im = new ImageData(256, 240); this.b = document.createElement("canvas"); this.dom = null; this.domAt = 0; this.n = 0; this.names = this.h.name(); this.g.fillStyle = "#000"; this.g.fillRect(0, 0, c.width, c.height);
    try {
      const s = c.captureStream(30), au = this.h.audio(); if (au) { this.out = au.ctx.createMediaStreamDestination(); au.node.connect(this.out); this.src = au.node; for (const t of this.out.stream.getAudioTracks()) s.addTrack(t); }      // 音量のつまみの手前から取るので，音を消して遊んでいても録れる
      const r = this.r = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: small ? 2500000 : 4000000, audioBitsPerSecond: 128000 }); this.parts = []; this.bytes = 0; this.sum = 0; this.t0 = performance.now(); this.s = s;
      r.ondataavailable = (e) => { if (e.data && e.data.size) { this.parts.push(e.data); this.bytes += e.data.size; } }; r.onerror = (e) => { console.warn("rec", e); this.h.full(); }; r.start(1000);
    } catch (e) { console.warn("rec", e); this.clean(); return false; }
    this.tm = setInterval(() => { this.h.tick(this.sec); if (this.sec >= MAX) this.h.full(); }, 250); return true;
  }
  clean() { clearInterval(this.tm); if (this.src) try { this.src.disconnect(this.out); } catch (e) {} if (this.s) this.s.getTracks().forEach((t) => t.stop()); this.r = this.s = this.src = this.out = this.cv = this.g = this.a = this.b = this.dom = null; }
  pause(on) { const r = this.r; if (!r) return; if (on && r.state === "recording") { this.sum += performance.now() - this.t0; r.pause(); } else if (!on && r.state === "paused") { this.t0 = performance.now(); r.resume(); } }
  /** 止める．{blob, ext, sec} を返す（録れていなければ null） */
  stop() { const r = this.r; if (!r) return Promise.resolve(null); if (this.ending) return this.ending; const sec = this.sec; return this.ending = new Promise((ok) => { const end = () => { if (!this.ending) return; clearTimeout(t); const b = new Blob(this.parts, { type: r.mimeType.split(";")[0] }); this.parts = []; this.clean(); this.ending = null; ok(b.size > 1000 ? { blob: b, ext: /mp4/.test(b.type) ? "mp4" : "webm", sec } : null); }, t = setTimeout(end, 5000); r.onstop = end; try { r.stop(); } catch (e) { end(); } }); }
  /** ゲームの新しい絵が届くたびに呼ぶ（毎秒60回．描くのは2回に1回） */
  frame(px) {
    if (!this.r || this.r.state !== "recording" || this.n++ % 2) return; const g = this.g, k = this.k, W = 256 * k, H = 240 * k, v = this.h.view(); this.im.data.set(px); this.a.getContext("2d").putImageData(this.im, 0, 0);
    const par = v.tv ? 8 / 7 : 1, s = Math.min(W / (v.w * par), H / v.h), w = Math.round(v.w * par * s), h = Math.round(v.h * s), b = this.b, x = (W - w) / 2, y = (H - h) / 2; g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    if (v.soft || s === k && par === 1) { g.imageSmoothingEnabled = !!v.soft; g.drawImage(this.a, 0, 0, v.w, v.h, x, y, w, h); }
    else { const m = Math.ceil(s) + 1; if (b.width !== v.w * m) { b.width = v.w * m; b.height = v.h * m; } const q = b.getContext("2d"); q.imageSmoothingEnabled = false; q.drawImage(this.a, 0, 0, v.w, v.h, 0, 0, b.width, b.height); g.imageSmoothingEnabled = true; g.drawImage(b, x, y, w, h); }      // 整数倍でないときは，大きめに伸ばしてから縮める（ドットの幅をそろえる）
    if (!this.solo) this.lower(g, H, W, 192 * k);
    const y2 = (this.solo ? 240 : 432) * k; g.fillStyle = "#14212B"; g.fillRect(0, y2, W, 16 * k); g.fillStyle = "#FCFDFB"; g.textBaseline = "middle"; g.textAlign = "left"; g.font = `700 ${9 * k}px "Noto Sans CJK JP","Noto Sans JP","Hiragino Sans",sans-serif`; g.fillText(this.names[0], 6 * k, y2 + 8.5 * k); if (this.names[1]) { g.font = `500 ${7 * k}px "Noto Sans CJK JP","Noto Sans JP","Hiragino Sans",sans-serif`; g.textAlign = "right"; g.fillStyle = "#C5D1D7"; g.fillText(this.names[1], W - 6 * k, y2 + 8.5 * k, 180 * k); }
  }
  lower(g, y, w, h) {
    const f = this.h.panel(); let d = null; try { d = f && f.contentDocument; } catch (e) {} g.fillStyle = "#000"; g.fillRect(0, y, w, h); if (!d || !d.body) { const s = this.h.away(); if (s) { g.fillStyle = "#14212B"; g.fillRect(0, y, w, h); g.fillStyle = "#C5D1D7"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${11 * this.k}px "Noto Sans CJK JP","Noto Sans JP","Hiragino Sans",sans-serif`; g.fillText(s, w / 2, y + h / 2, w * .9); } return; } const c = d.getElementById("c");
    if (c && c.width && c.tagName === "CANVAS") { const s = Math.min(w / c.width, h / c.height), cw = c.width * s, ch = c.height * s; g.imageSmoothingEnabled = s % 1 !== 0; g.drawImage(c, (w - cw) / 2, y + (h - ch) / 2, cw, ch); return; }
    const t = performance.now(); if (!this.dom || t - this.domAt > 200) { this.domAt = t; const o = this.dom || (this.dom = document.createElement("canvas")); if (o.width !== w) { o.width = w; o.height = h; } try { paint(o, d); } catch (e) { console.warn("rec panel", e); } } g.drawImage(this.dom, 0, y);
  }
}
/** 部品を並べたページの見た目を写す（色の面，わく，字，canvas，絵）．共通の下画面で使っている飾りだけに対応 */
function paint(o, d) {
  const win = d.defaultView, g = o.getContext("2d"), s = Math.min(o.width / win.innerWidth, o.height / win.innerHeight), clear = /^rgba\(.*, 0\)$|^transparent$/; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = win.getComputedStyle(d.body).backgroundColor; g.fillRect(0, 0, o.width, o.height); g.setTransform(s, 0, 0, s, (o.width - win.innerWidth * s) / 2, (o.height - win.innerHeight * s) / 2);
  const text = (n, cs) => { const v = n.data; if (!v.trim()) return; const r = d.createRange(); r.selectNodeContents(n); const l = r.getClientRects(); if (!l.length) return; g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color; g.textBaseline = "middle"; g.textAlign = "left"; const put = (t, b) => t.trim() && g.fillText(t.replace(/\s+/g, " "), b.left, b.top + b.height / 2, b.width + 1);
    if (l.length === 1) return put(v.trim(), l[0]); let a = 0, y = null, box = null; for (let i = 0; i <= v.length; i++) { let b = null; if (i < v.length) { r.setStart(n, i); r.setEnd(n, i + 1); b = r.getBoundingClientRect(); if (!b.width) continue; } if (box && (!b || Math.abs(b.top - y) > 2)) { put(v.slice(a, i), box); a = i; box = null; } if (b) { if (!box) { box = { left: b.left, top: b.top, height: b.height, width: 0 }; y = b.top; } box.width = b.right - box.left; } } };
  const walk = (e) => {
    const cs = win.getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return; const r = e.getBoundingClientRect(), cut = cs.overflowX !== "visible" && r.width > 0; if (cut) { g.save(); g.beginPath(); g.rect(r.left, r.top, r.width, r.height); g.clip(); }
    const bw = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0, round = parseFloat(cs.borderTopLeftRadius) > 0 && cs.borderTopLeftRadius.includes("50%"), shape = (i) => { g.beginPath(); round ? g.ellipse(r.left + r.width / 2, r.top + r.height / 2, r.width / 2 - i, r.height / 2 - i, 0, 0, 7) : g.rect(r.left + i, r.top + i, r.width - 2 * i, r.height - 2 * i); };
    if (r.width && !clear.test(cs.backgroundColor)) { g.fillStyle = cs.backgroundColor; shape(0); g.fill(); } if (bw && cs.borderTopStyle !== "none") { g.strokeStyle = cs.borderTopColor; g.lineWidth = bw; shape(bw / 2); g.stroke(); } else if (bb && cs.borderBottomStyle !== "none") { g.fillStyle = cs.borderBottomColor; g.fillRect(r.left, r.bottom - bb, r.width, bb); }
    if (e.tagName === "CANVAS" && e.width || e.tagName === "IMG" && e.naturalWidth) { g.imageSmoothingEnabled = cs.imageRendering !== "pixelated"; if (r.width) g.drawImage(e, r.left, r.top, r.width, r.height); }
    else for (const n of e.childNodes) n.nodeType === 1 ? /^(SCRIPT|STYLE)$/.test(n.tagName) || walk(n) : n.nodeType === 3 && text(n, cs); if (cut) g.restore();
  }; walk(d.body);
}
