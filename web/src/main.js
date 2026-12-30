// 棚（一覧），遊んでいる間の帯とメニュー，設定．部品と色は Android 版の ui/ui.js と共通．GPLv3
import * as S from "./store.js"; import * as B from "./lib.js"; import * as G from "./play.js"; import { NAMES, EXTRA, keyName } from "./input.js"; import * as C from "./credits.js";
const { L } = B, { P, input } = G, home = $("#home"), bar = $("#bar"); let kmap = null, F = "all", Q = "", urls = {}, build = null;
window.app = { settings: () => JSON.stringify(L.set), set: (k, v) => B.setting(k, v), buzz: () => {} };

// 書き出したときの覚え（ソースの場所，素材づくりが入っているか）
const about = await fetch("about.json").then((r) => r.json()).catch(() => ({}));

// ---- 重なる画面（ui.js の layer を，窓いっぱいの画面向けに置きかえる） ----
window.layer = function (l) { LAYERS.push(l); if (l.html) { l.el = el(l.html); document.body.appendChild(l.el); l.from = document.activeElement; } applyText(l.el); const f = $("[data-first]", l.el) || $("[data-f]", l.el); if (f) { focusOn(f, l.el); f.focus({ preventScroll: true }); } return l; };
window.toast = function (s, ms) { for (const d of [document, P.low && !P.low.closed ? P.low.document : null]) { if (!d || d.hidden) continue; const o = d.querySelector(".toast"); if (o) o.remove(); const t = d.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = s; d.body.appendChild(t); setTimeout(() => t.remove(), ms || Math.max(2600, s.length * 110)); } };
const say = (k, v) => toast(T(k, v)), shut = (l) => { unlayer(l); if (l.from && l.from.isConnected) l.from.focus({ preventScroll: true }); };
function dialog(cls, html, o = {}) { const l = layer({ html: `<div class="veil v2"><div class="dlg ${cls}" role="dialog" aria-modal="true">${html}<button class="x" data-f data-x aria-label="${T("close")}">✕</button></div></div>`, close: () => { shut(l); if (o.done) o.done(); }, onclose: o.onclose, key: o.key }); l.el.onclick = (e) => { if (e.target === l.el || e.target.closest("[data-x]")) return l.close(); const b = e.target.closest("button"); if (b && !b.disabled && o.click) o.click(b, l); }; return l; }
const ask = (q, t, yes, f) => { confirmBox(q, t, yes, f); const l = LAYERS[LAYERS.length - 1]; l.el.onclick = (e) => { if (e.target === l.el) l.close(); }; };

// ---- 棚 ----
const FILT = { all: () => true, mine: (g) => g.hasRom, recent: (g) => g.last > 0, fav: (g) => g.fav, touch: (g) => g.writes };
const cmp = (a, b) => a._key < b._key ? -1 : a._key > b._key ? 1 : 0, KO = Object.keys(KIND), SORT = { kana: (a, b) => a._row - b._row || cmp(a, b), recent: (a, b) => b.last - a.last || SORT.kana(a, b), kind: (a, b) => KO.indexOf(a._kind) - KO.indexOf(b._kind) || SORT.kana(a, b) };
const ico = { set: '<path d="M2 5h20v3H2zM2 16h20v3H2z"/><path d="M6 2h5v9H6zM14 13h5v9h-5z"/>', q: '<path d="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" fill="none" stroke="currentColor" stroke-width="3"/><path d="m15 15 7 7" stroke="currentColor" stroke-width="4"/>', two: '<path d="M1 3h14v10H1z"/><path d="M9 11h14v10H9z" stroke="var(--ib,#14212B)" stroke-width="2"/>', one: '<path d="M2 3h20v8H2zM2 13h20v8H2z"/>', full: '<path d="M2 2h8v3H5v5H2zM22 22h-8v-3h5v-5h3zM14 2h8v8h-3V5h-5zM10 22H2v-8h3v5h5z"/>', back: '<path d="M14 3v18L3 12zM14 9h8v6h-8z"/>', eye: '<path d="M1 12 12 4l11 8-11 8z"/><path d="M12 8l4 4-4 4-4-4z" fill="var(--ib,#14212B)"/>', snd: '<path d="M2 8h5l7-6v20l-7-6H2z"/><path d="M17 7l5 5-5 5z"/>', mute: '<path d="M2 8h5l7-6v20l-7-6H2z"/><path d="m16 8 7 8M23 8l-7 8" stroke="currentColor" stroke-width="2.5"/>', ff: '<path d="M2 4l9 8-9 8zM12 4l9 8-9 8z"/>', save: '<path d="M3 2h14l5 5v15H3z"/><path d="M7 13h10v9H7zM8 2h7v6H8z" fill="var(--ib,#14212B)"/>', pause: '<path d="M4 3h6v18H4zM14 3h6v18h-6z"/>', lay: '<path d="M2 3h9v18H2z"/><path d="M13 3h9v8h-9zM13 13h9v8h-9z" opacity=".6"/>' };
const svg = (n) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ico[n]}</svg>`;
const dressAll = () => L.games.forEach(dress);
function card(g) {
  const p = g._p, v = CJK.test(p[0]); return `<article class="card" style="${colorVars(g)};--dt:${inkOn(g._c.d)}" data-id="${g.id}"><div class="band"><b style="font-size:${vfit(p[0], 250, 30, 16)}px">${vert(p[0])}</b></div><button class="shot" data-play="${g.id}" tabindex="-1" aria-hidden="true"><canvas width="256" height="240"></canvas></button><div class="tx2"><h3>${esc(g._title)}</h3><p>${esc(g._hl)}</p><p class="by">${esc(C.short(g).filter(Boolean).join("　"))}</p><div class="row"><button class="bt pri" data-f data-play="${g.id}">${T(g.canResume ? "resume" : "playNow")}</button><button class="lk" data-f data-info="${g.id}">${T("more")}</button></div></div></article>`;
}
function drawHome() {
  dressAll(); document.title = en() ? "FUTAGAMEN - play in your browser" : "フタガメン ― ブラウザで遊ぶ"; document.documentElement.lang = en() ? "en" : "ja";
  const orig = L.games.filter((g) => g.original && !g.guest), guest = L.games.filter((g) => g.guest);
  home.innerHTML = `<header class="top"><h1 aria-label="${T("appName")}">${logoSvg(250)}</h1><p>${T("webTag")}</p><nav><div class="lgs" role="group" aria-label="Language / ことば"><button data-f data-o="lang" data-l="ja" lang="ja" aria-pressed="${!en()}">日本語</button><button data-f data-o="lang" data-l="en" lang="en" aria-pressed="${en()}">English</button></div><button class="bt sm" data-f data-o="settings">${svg("set")}${T("settings")}</button></nav></header>
<section class="orig"><h2>${T("origT")}</h2><p class="sub">${T("origS")}</p><div class="cards">${orig.map(card).join("")}</div><p class="keys">${T("keysHint")}</p></section>
<section class="rom"><div class="fold2"></div><div><h2>${T("romH")}</h2><p>${T("romP")}</p><p class="loc">${T("romLocal")}</p></div><div class="row"><button class="bt pri" data-f data-o="files">${T("pickF")}</button><button class="bt" data-f data-o="dir">${T("pickD")}</button></div><p class="small">${T("romNone")}</p></section>
${guest.length ? `<section class="orig gst"><h2>${T("guestT")}</h2><p class="sub">${T("guestS")}</p><div class="cards">${guest.map(card).join("")}</div></section>` : ""}
<section class="shelf2"><div class="tools"><h2>${T("shelfT")}</h2><div class="fl"></div><label class="find">${svg("q")}<input type="search" placeholder="${T("searchP")}" aria-label="${T("searchP")}"></label><select data-sort aria-label="${T("sort")}">${Object.keys(SORT).map((k) => `<option value="${k}"${(L.set["web.sort"] || "kana") === k ? " selected" : ""}>${T("s_" + k)}</option>`).join("")}</select></div><div class="books"></div></section>
<footer><p><b>${C.word("free")} ${T("footS")}</b></p><p>${T("foot1")} ${T("foot2")}</p><p>${esc(C.OWN[en() ? "en" : "ja"][0])}</p><p><button class="lk" data-o="lic">${T("licT")}</button> <a class="lk" href="${esc(L.src)}" rel="noopener">${T("srcT")}</a></p></footer>`;
  $$(".card", home).forEach((c) => shotInto(L.by[c.dataset.id], $("canvas", c))); const q = $("input", home); q.value = Q; q.oninput = () => { Q = q.value; books(); }; $("[data-sort]", home).onchange = (e) => { B.setting("web.sort", e.target.value); books(); }; books();
}
function books() {
  const o = $(".books", home); if (!o) return; const n = norm(Q); $(".fl", home).innerHTML = Object.keys(FILT).map((k) => `<button data-f data-fl="${k}" class="${k === F ? "on" : ""}" aria-pressed="${k === F}">${T("f_" + k)}<small>${L.games.filter(FILT[k]).length}</small></button>`).join("");
  const v = L.games.filter(n ? () => true : FILT[F]).filter((g) => !n || g._hay.some((h) => h.includes(n))).sort(SORT[F === "recent" ? "recent" : L.set["web.sort"] || "kana"]);
  o.innerHTML = v.map((g) => { const H = 220 + fnv(g.id) % 4 * 5; return `<button class="${spineClass(g)}" data-f data-info="${esc(g.id)}" title="${esc(g._title)}" aria-label="${esc(g._title)}${g.hasRom ? "" : "（" + T("f_norom") + "）"}" style="${colorVars(g)};height:${H}px;margin-top:${259 - H}px">${spineInner(g, H)}</button>`; }).join("") || `<p class="none">${T(n ? "none" : F === "all" ? "e_all" : F === "mine" ? "e_all" : "e_" + F)}</p>`;
}
/** 見出しの絵：遊んだ画面 → 同梱（自作だけ）→ id から作る折り紙の模様 */
async function shotInto(g, cv) {
  if (!g || !cv) return; art(cv, g, "art"); if (!g.crc) return; let b = await S.getFile(B.dir(g), "s0.png") || await S.getFile(B.dir(g), "shot.png"), u; if (g.original && !(g.credit && g.credit.nd) && (!b || cv.closest(".card"))) u = "shots/" + g.id + ".png"; else if (b) u = URL.createObjectURL(new Blob([b], { type: "image/png" })); if (!u) return;
  const i = new Image(); i.onload = () => { const x = cv.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(i, 0, 0, cv.width, cv.height); if (u.startsWith("blob:")) URL.revokeObjectURL(u); }; i.src = u;
}
function info(id) {
  const g = L.by[id]; if (!g) return; dress(g); const p = g._p, li = (a) => a.map((s) => `<li>${esc(s)}</li>`).join(""), r = L.roms[g.crc], nb = B.needsBuild(g);
  const act = g.hasRom ? (g.canResume ? `<button class="bt pri" data-f data-first data-a="resume">${T("resume")}</button><button class="bt" data-f data-a="new">${T("launch")}</button>` : `<button class="bt pri" data-f data-first data-a="new">${T("playNow")}</button>`) : `<button class="bt pri" data-f data-first data-a="files">${T("pickF")}</button><button class="bt" data-f data-a="dir">${T("pickD")}</button>`;
  const l = dialog("info", `<div class="band"><b style="font-size:${vfit(p[0], 440, 52, 22)}px">${vert(p[0])}</b>${kindIcon(g._kind, 36)}</div><div class="body scroll"><div class="pic2"><canvas width="256" height="240"></canvas><p>${T(g._kind)}${g.guest ? " / " + T("guest") : g.original ? " / " + T("original") : ""}</p>${g.last ? `<p><b>${fDate(g.last)}</b><br>${g.played > 30 ? fPlayed(g.played) : ""}</p>` : ""}</div>
<div class="wr"><h2>${esc(g._title)}</h2>${g._hl ? `<p class="hl">${esc(g._hl)}</p>` : ""}${g.hasRom ? "" : `<p class="ask2">${T("romAsk")}</p>`}<div class="row">${act}</div>${nb ? `<div class="nb"><p>${T("needBuild")}</p>${build ? `<button class="bt sm" data-f data-a="build">${T("buildNow")}</button>` : ""}</div>` : g.builds && g.ready ? `<p class="okb">${T("hasBuild")}</p>` : ""}
${g._fe.length ? `<h3>${T(g.guest ? "about" : "can")}</h3><ul>${li(g._fe)}</ul>` : g.theme ? "" : `<p>${T("commonT")}</p>`}${g._cv.length ? `<h3 class="ct">${T("cant")}</h3><ul class="ct">${li(g._cv)}</ul>` : ""}<div class="cr"><p class="s"><b>${esc(C.short(g)[0])}</b>　${esc(C.short(g)[1])}</p><details><summary data-f>${C.word("more")}</summary>${C.long(g)}</details></div><div class="row end"><button class="lk" data-f data-a="fav" aria-pressed="${g.fav}">${g.fav ? "★" : "☆"} ${T("fav")}</button>${r ? `<button class="lk" data-f data-a="del">${T("romDel")}</button>` : ""}</div></div></div>`, {
    click(b) { if (b.dataset.text) return fullText(b.dataset.text); const a = b.dataset.a; if (!a) return; if (a === "resume") { l.close(); go(g, true); } else if (a === "new") { const yes = () => { l.close(); go(g, false); }; g.canResume ? ask(T("restartQ"), T("restartT"), T("yesNew"), yes) : yes(); } else if (a === "files" || a === "dir") { l.close(); pick(a); }
      else if (a === "fav") { B.note(g, { fav: !g.fav }); b.textContent = (g.fav ? "★ " : "☆ ") + T("fav"); dressAll(); books(); } else if (a === "build") { build.start(g.id); } else if (a === "del") ask(T("romDelQ", { t: g._title }), T("d_romsT"), T("delete_"), async () => { await B.delRom(g.crc); l.close(); drawHome(); say("deleted"); }); } });
  l.el.firstChild.setAttribute("style", colorVars(g) + ";--dt:" + inkOn(g._c.d)); l.gid = id; shotInto(g, $("canvas", l.el)); showBuild(bst);
}

/** 始める．点滅などの案内がある作品は，はじめて遊ぶ前に必ず見せる */
function go(g, cont) { const w = C.warn(g); if (w && L.set["warned." + g.id] !== "1") return ask(g._title || g.title, w, T("play"), () => { B.setting("warned." + g.id, "1"); go(g, cont); }); G.launch(g, cont); }

// ---- ROM を足す ----
async function pick(how) {
  if (how === "dir" && window.showDirectoryPicker) { let h; try { h = await showDirectoryPicker({ id: "futagamen-roms" }); } catch (e) { return; } reading(0, h.name); return take(await B.filesOfDir(h)); }
  const i = document.createElement("input"); i.type = "file"; i.multiple = true; if (how === "dir") i.webkitdirectory = true; else i.accept = ".nes,.zip"; i.onchange = () => take([...i.files]); i.click();
}
function reading(n, name) { let m = $("#scan2"); if (n === null) { if (m) m.remove(); return; } if (!m) { m = el('<div id="scan2" role="status"><b></b><span></span></div>'); document.body.appendChild(m); } $("b", m).textContent = T("reading") + (n ? " " + n : ""); $("span", m).textContent = name || ""; }
async function take(files) {
  const bk = files.find((f) => /\.futagamen$/i.test(f.name)); if (bk) return imports(bk); reading(0, ""); let o; try { o = await B.addRoms(await B.readFiles(files, reading)); } catch (e) { console.warn(e); reading(null); return say("nosaveW"); } reading(null);
  if (P.mode === "home") drawHome(); if (o.add.length) { say("added", { n: o.add.length, m: o.theme }); F = "mine"; if (P.mode === "home") { books(); if (o.add.length === 1) info(o.add[0]); else $(".shelf2", home).scrollIntoView({ behavior: "smooth" }); } if (build) build.kick(); } else say(o.dup ? "already" : "addedNone", { n: o.dup });
}
/** 素材づくりの進み．棚の下の帯と，開いている紹介に出す */
let bst = null; function showBuild(b) {
  bst = b; let m = $("#mini2"); if (!b || P.mode === "play") { if (m) m.remove(); } else { if (!m) { m = el('<div id="mini2" role="status"><b></b><span></span><i></i><button class="lk"></button></div>'); $("button", m).onclick = () => build.toggle(); document.body.appendChild(m); } const g = b.id && L.by[b.id]; $("b", m).textContent = T(b.off ? "buildOff" : "building"); $("span", m).textContent = (g ? (en() ? g.titleEn || g.title : g.title) + " " + b.percent + "%　" : "") + T("buildLeft", { n: b.total - b.done }); $("i", m).style.transform = `scaleX(${(b.done + b.percent / 100) / Math.max(1, b.total)})`; $("button", m).textContent = T(b.off ? "buildGo" : "buildStop"); }
  document.body.classList.toggle("hasmini", !!$("#mini2")); const l = LAYERS[LAYERS.length - 1], x = l.gid && $('[data-a="build"]', l.el); if (x) { const on = b && b.id === l.gid; x.disabled = !!on; x.textContent = on ? T("buildingW", { p: b.percent }) : T("buildNow"); }
}
let over = 0; addEventListener("dragenter", (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) { over++; $("#drop").hidden = false; $("#drop").textContent = T("dropHere"); } }); addEventListener("dragleave", () => { if (--over <= 0) { over = 0; $("#drop").hidden = true; } }); addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", async (e) => { e.preventDefault(); over = 0; $("#drop").hidden = true; if (P.mode === "home" && e.dataTransfer) take(await B.filesOfDrop(e.dataTransfer)); });

// ---- 設定 ----
function settings(at) {
  let sec = at || "set_pic", tm = 0; const C = ["set_pic", "set_key", "set_pad", "set_snd", "set_data"], redraw = () => { paint(); G.look(); if (P.g) G.layout(); drawBar(); };
  const seg = (k, t, o, d) => `<div class="it"><h3>${T(t)}</h3><div class="sg" role="group">${o.map((x) => `<button data-f data-seg="${k}" data-v="${x[0]}" class="${(L.set[k] || d) === x[0] ? "on" : ""}" aria-pressed="${(L.set[k] || d) === x[0]}">${x[2] || T(x[1])}</button>`).join("")}</div></div>`, rng = (k, t, min) => `<div class="it"><h3>${T(t)}</h3><input type="range" data-r="${k}" min="${min}" max="100" step="5" value="${L.set[k] ?? 100}" aria-label="${T(t)}"></div>`, kn = (n) => n === "fast" ? T("fastHold") : n === "menu" ? T("menuK") : T("k_" + n);
  const map = (names, pre, val, attr) => `<div class="km2">${names.map((n) => `<button data-f ${attr}="${pre + n}"><span>${kn(n)}</span><i>${esc(val(pre + n))}</i></button>`).join("")}</div>`, key = (n) => input.keysOf(n).map((c) => keyName(c, kmap, en())).join(" / ");
  const D = {
    set_pic: () => seg("look", "look", [["plain", "raw"], ["crt", "crt"], ["soft", "soft"]], "plain") + seg("scale", "scale", [["full", "full2"], ["int", "int_"]], "full") + seg("aspect", "shape", [["square", "square"], ["tv", "tv"]], "square") + seg("web.arrange", "arrange", [["auto", "ar_auto"], ["side", "ar_side"], ["stack", "ar_stack"]], "auto") + rng("light", "light", 10) + seg("lang", "langT", [["ja", "", "日本語"], ["en", "", "English"]]),
    set_key: () => `<p>${T("keyT")}</p><h3>${T("p1")}</h3>${map([...NAMES, ...EXTRA], "", key, "data-key")}<h3>${T("p2")}</h3>${map(NAMES, "2", key, "data-key")}<button class="bt sm" data-f data-a="kreset">${T("padReset")}</button>`,
    set_pad: () => `<p id="pn"></p>${seg("web.padfirst", "padfirst", [["1", "p1"], ["2", "p2"]], "1")}<p>${T("padTx")}</p>${map(["a", "b", "start", "select", ...EXTRA], "", (n) => input.padOf(n).map((i) => T("btnN", { n: i })).join(" / "), "data-pad")}<button class="bt sm" data-f data-a="kreset">${T("padReset")}</button>`,
    set_snd: () => rng("volume", "volume", 0) + seg("web.touch", "touchB", [["auto", "t_auto"], ["1", "on"], ["0", "off"]], "auto") + seg("vibe", "buzz", [["1", "on"], ["0", "off"]], "1"),
    set_data: () => { const r = Object.values(L.roms), mb = (r.reduce((a, x) => a + x.size, 0) / 1048576).toFixed(1), row = (t, s, b) => `<div class="it"><h3>${t}<small>${s}</small></h3><div>${b}</div></div>`, b = (a, t, x) => `<button class="bt sm" data-f data-a="${a}"${x ? " disabled" : ""}>${T(t)}</button>`; return row(T("d_export"), T("d_exportS"), b("export", "export")) + row(T("d_import"), T("d_importS"), b("import", "importB", P.g)) + row(T("d_roms"), T("d_romsN", { n: r.length, m: mb }) + "　" + T("romLocal"), b("droms", "delete_", !r.length || P.g)) + row(T("d_gen"), T("games", { n: L.gen.size }) + "　" + T("d_genT"), b("dgen", "delete_", !L.gen.size || P.g)) + row(T("d_save"), T("d_saveT"), b("dsave", "delete_", P.g)); },
  };
  const l = dialog("st2", '<nav></nav><main class="scroll"></main>', { onclose() { clearInterval(tm); input.learn = null; if (P.mode === "home") drawHome(); }, key: (k) => !!input.learn, click(b) {
    const d = b.dataset; if (d.c) { sec = d.c; input.learn = null; return paint(); } if (d.seg) { B.setting(d.seg, d.v); if (d.seg === "lang") { loadSet(L.set); dressAll(); } redraw(); touchPad(); return; }
    if (d.key) { $$("[data-key] i", l.el).forEach((i) => i.classList.remove("w")); $("i", b).textContent = T("pressKey"); $("i", b).classList.add("w"); input.learn = { key: (c) => { if (c) input.bind(d.key, c); paint(`[data-key="${d.key}"]`); } }; } if (d.pad) { $("i", b).textContent = T("pressPad"); $("i", b).classList.add("w"); input.learn = { pad: (i) => { input.bindPad(d.pad, i); paint(`[data-pad="${d.pad}"]`); } }; }
    const a = d.a; if (a === "kreset") { input.reset(); paint(); } else if (a === "export") exports_(); else if (a === "import") { const i = document.createElement("input"); i.type = "file"; i.onchange = () => i.files[0] && imports(i.files[0]); i.click(); }
    else if (a === "droms") ask(T("d_romsQ"), T("d_romsT"), T("delete_"), async () => { for (const c of await S.keys("roms")) await S.del("roms", c); await S.put("kv", "roms", {}); await B.reload(); say("deleted"); paint(); }); else if (a === "dgen") ask(T("d_genDel"), T("d_genT"), T("delete_"), async () => { for (const x of await FutaGen.listGen()) await FutaGen.removeGen(x.id); await B.reload(); say("deleted"); paint(); });
    else if (a === "dsave") ask(T("d_saveQ"), T("d_saveT"), T("delete_"), async () => { for (const k of await S.keys("data")) await S.del("data", k); L.play = {}; await S.put("kv", "play", {}); await B.reload(); say("deleted"); paint(); }); } });
  function paint(f) { $("nav", l.el).innerHTML = `<h2>${T("settings")}</h2>` + C.map((c) => `<button data-f data-c="${c}" class="${c === sec ? "on" : ""}">${T(c)}</button>`).join(""); $("main", l.el).innerHTML = D[sec](); $$("[data-r]", l.el).forEach((r) => r.oninput = () => { B.setting(r.dataset.r, r.value); G.volume(); G.light(); }); const x = f && $(f, l.el) || $("nav .on", l.el); focusOn(x, l.el); if (x) x.focus({ preventScroll: true }); pads(); }
  const pads = () => { const p = $("#pn", l.el); if (p) p.textContent = input.count ? T("padsNow", { n: input.count }) : T("padNone"); }; tm = setInterval(pads, 500); paint();
}
async function exports_() { const b = await S.exportAll({ play: L.play, set: L.set }), a = document.createElement("a"), d = new Date(); a.href = URL.createObjectURL(new Blob([b])); a.download = `saves-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.futagamen`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
async function imports(f) {
  const o = f.size < 1 << 30 && S.readBackup(new Uint8Array(await f.arrayBuffer())); if (!o) return say("importNg"); ask(T("importQ"), T("importT", { d: new Date(o.time).toLocaleString(), n: o.files.length }), T("importB"), async () => {
    try { const ds = new Set(o.files.map((x) => x.dir)); for (const k of await S.keys("data")) if (ds.has(k.split("/")[0])) await S.del("data", k); for (const x of o.files) await S.putFile(x.dir, x.name, x.data, x.time); const pl = o.kv.play && typeof o.kv.play === "object" ? o.kv.play : {}; L.play = { ...L.play, ...pl }; await S.put("kv", "play", L.play); await B.reload(); drawHome(); say("importOk"); } catch (e) { console.warn(e); say("nosaveW"); } });
}
function licence() { const l = dialog("lic3", `<div class="scroll">${C.used(about.builder)}</div>`, { click(b) { if (b.dataset.text) fullText(b.dataset.text); } }); return l; }
function credit() { const g = P.g; if (!g) return; const l = dialog("msg cr", `<h2>${esc(g._title)}</h2><p><b>${esc(C.short(g)[0])}</b>　${esc(C.short(g)[1])}</p>${C.long(g)}`, { click(b) { if (b.dataset.text) fullText(b.dataset.text); }, onclose() { if (!pl) $("#game").focus({ preventScroll: true }); } }); return l; }
async function fullText(u) { const l = dialog("lic2", '<pre class="scroll">…</pre>'); try { const r = await fetch(u); if (!r.ok) throw 0; $("pre", l.el).textContent = await r.text(); } catch (e) { $("pre", l.el).textContent = T("offline"); } }

// ---- 遊んでいる間の帯 ----
function drawBar() {
  if (!P.g) return; drawCredit(); const g = P.g, two = !!P.low, bt = (o, i, t, x = "") => `<button data-b="${o}" ${x} title="${T(t)}">${svg(i)}<span>${T(t)}</span></button>`; dress(g); bar.setAttribute("style", colorVars(g));
  bar.innerHTML = bt("quit", "back", "shelf") + `<h1>${esc(g._title)}</h1>` + bt("split", two ? "one" : "two", two ? "unsplit" : "split", 'class="key"') + (two ? "" : bt("arr", "lay", "ar_" + (L.set["web.arrange"] || "auto"))) + bt("view", "eye", "view") + bt("mute", G.soundOn() && L.set.volume !== "0" ? "snd" : "mute", "sound") + bt("fast", "ff", "fast", P.ff ? 'class="on" aria-pressed="true"' : 'aria-pressed="false"') + (document.fullscreenEnabled ? bt("full", "full", document.fullscreenElement ? "exitFull" : "fullscreen") : "") + bt("menu", "pause", "pause");
}
function drawCredit() { const g = P.g; if (!g) return; const [a, b] = C.short(g), c = $("#credit"); c.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span><u>${C.word("more")}</u>`; c.title = a + "　" + b; c.onclick = () => { c.blur(); if (LAYERS.length <= 1) credit(); }; }
let mutedAt = "100"; bar.onclick = (e) => {
  const b = e.target.closest("button"); if (!b) return; b.blur(); const o = b.dataset.b; if (o === "quit") G.quit(); else if (o === "split") G.split(); else if (o === "arr") { const a = ["auto", "side", "stack"]; B.setting("web.arrange", a[(a.indexOf(L.set["web.arrange"] || "auto") + 1) % 3]); G.layout(); drawBar(); }
  else if (o === "view") { const a = ["plain", "crt", "soft"], n = a[(a.indexOf(L.set.look || "plain") + 1) % 3]; B.setting("look", n); G.look(); toast(T("look") + "：" + T({ plain: "raw", crt: "crt", soft: "soft" }[n]), 1200); } else if (o === "mute") { if (!G.soundOn()) { FG.wake(); setTimeout(drawBar, 300); return; } if (L.set.volume !== "0") { mutedAt = L.set.volume ?? "100"; B.setting("volume", "0"); } else B.setting("volume", mutedAt); G.volume(); drawBar(); }
  else if (o === "fast") G.fastLock(!P.ff); else if (o === "full") full(); else if (o === "menu") menu();
};
function full() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
document.addEventListener("fullscreenchange", () => { document.body.classList.toggle("fs", !!document.fullscreenElement); drawBar(); if (P.g) G.layout(); }); let hotT; addEventListener("pointermove", (e) => { if (!document.fullscreenElement || e.pointerType === "touch") return; document.body.classList.add("hot"); clearTimeout(hotT); hotT = setTimeout(() => document.body.classList.remove("hot"), 1800); }); $("#game").ondblclick = full;

// ---- ひとやすみ（保存・読みこみ） ----
let pl = null; async function menu() {
  if (pl) { pl.close(); return; } if (!P.g || LAYERS.length > 1) return; let mode = "save", ST = [], busy = false; const g = P.g; dress(g);
  pl = layer({ html: `<div class="veil v2"><div class="dlg pz" style="${colorVars(g)};--dt:${inkOn(g._c.d)}"><div class="side"><p>${T("paused")}</p><h1>${g._p.map(esc).join("<br>")}</h1><button class="go" data-f data-first data-o="cont">${T("cont")}</button><button data-f data-o="reset">${T("reset")}</button><button data-f data-o="settings">${T("settings")}</button><button data-f data-o="quit">${T("quit")}</button></div><div class="rt"><div class="tb"></div><p class="hint"></p><div class="slots scroll"></div></div></div></div>`,
    close() { unlayer(pl); G.pause(false); $("#game").focus({ preventScroll: true }); }, onclose() { pl = null; ST.forEach((s) => s.shot && URL.revokeObjectURL(s.shot)); }, key(k) { if (k === "b") { pl.close(); return true; } } });
  const l = pl; await G.pause(true); const read = async () => { ST.forEach((s) => s.shot && URL.revokeObjectURL(s.shot)); ST = await B.states(g); if (pl === l) slots(); };
  const slots = () => { $(".tb", l.el).innerHTML = ["save", "load"].map((m) => `<button data-f data-m="${m}" class="${m === mode ? "on" : ""}">${T(m)}</button>`).join(""); $(".hint", l.el).textContent = T(mode + "Hint"); $(".slots", l.el).innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => { const s = ST.find((x) => x.slot === n), dis = mode === "save" ? n === 0 : !s; return `<button class="sl2${s ? "" : " no"}${n ? "" : " auto"}" data-f data-n="${n}"${dis ? " disabled" : ""}><span class="im">${s && s.shot ? `<img src="${s.shot}" alt="">` : ""}</span><b>${n || T("auto")}</b><span class="d">${s ? fDate(s.time) + " " + fClock(s.time) : T("empty")}</span></button>`; }).join(""); };
  l.el.onclick = (e) => { if (e.target === l.el) return l.close(); const b = e.target.closest("button"); if (!b || b.disabled || busy) return; const d = b.dataset; if (d.m) { mode = d.m; return slots(); } if (d.o === "cont") l.close(); else if (d.o === "settings") settings(); else if (d.o === "reset") ask(T("resetQ"), T("resetT"), T("reset"), async () => { await G.reset(); l.close(); }); else if (d.o === "quit") { unlayer(l); G.quit(); }
    else if (d.n !== undefined) { const n = +d.n, s = ST.find((x) => x.slot === n), sv = async () => { busy = true; if (await G.saveSlot(n)) say("saved"); busy = false; await read(); }, ld = async () => { busy = true; const ok = await G.loadSlot(n); busy = false; if (ok) l.close(); }; if (mode === "save") s ? ask(T("overQ", { n }), T("overT", { d: fDate(s.time) + " " + fClock(s.time) }), T("over"), sv) : sv(); else if (s) ld(); } };
  await read();
}

// ---- 画面のボタン（スマートフォン・タブレット） ----
const TP = [["b", 1, "B"], ["a", 256, "A"], ["select", 4, "SELECT"], ["start", 8, "START"]], fing = {};
function touchPad() { const s = L.set["web.touch"] || "auto", on = !!P.g && (s === "1" || s === "auto" && matchMedia("(pointer:coarse)").matches && !matchMedia("(any-pointer:fine)").matches), t = $("#touch"); document.body.classList.toggle("tp", on); t.hidden = !on; if (on && !t.firstChild) t.innerHTML = '<div class="cross"><i class="u"></i><i class="d"></i><i class="l"></i><i class="r"></i></div>' + TP.map((p) => `<i class="k k-${p[0]}">${p[2]}</i>`).join(""); if (P.g) G.layout(); }
{
  const t = $("#touch"), at = (e) => { let m = 0; const c = $(".cross", t).getBoundingClientRect(), x = e.clientX - c.left - c.width / 2, y = e.clientY - c.top - c.height / 2, d = Math.hypot(x, y); if (d < c.width * .85 && d > c.width * .1) { if (Math.abs(x) > Math.abs(y) * .45) m |= x < 0 ? 64 : 128; if (Math.abs(y) > Math.abs(x) * .45) m |= y < 0 ? 16 : 32; } else for (const p of TP) { const r = $(".k-" + p[0], t).getBoundingClientRect(), q = 10; if (e.clientX > r.left - q && e.clientX < r.right + q && e.clientY > r.top - q && e.clientY < r.bottom + q) m |= p[1]; } return m; };
  const up = () => { const m = Object.values(fing).reduce((a, b) => a | b, 0); input.touch(m); $$(".k", t).forEach((e, i) => e.classList.toggle("on", !!(m & TP[i][1]))); for (const [c, b] of [["u", 16], ["d", 32], ["l", 64], ["r", 128]]) $(".cross ." + c, t).classList.toggle("on", !!(m & b)); };
  t.onpointerdown = (e) => { FG.wake(); fing[e.pointerId] = at(e); try { t.setPointerCapture(e.pointerId); } catch (x) {} up(); e.preventDefault(); }; t.onpointermove = (e) => { if (e.pointerId in fing) { const m = at(e); if (m !== fing[e.pointerId]) { fing[e.pointerId] = m; up(); } } }; t.onpointerup = t.onpointercancel = (e) => { delete fing[e.pointerId]; up(); };
}

// ---- つなぎ ----
const ui = {
  toast: (k) => say(k), show() { home.hidden = true; $("#play").hidden = false; document.body.classList.add("playing"); while (LAYERS.length > 1) unlayer(LAYERS[LAYERS.length - 1]); drawBar(); touchPad(); showBuild(null); if (build) build.moved(); },
  home() { while (LAYERS.length > 1) unlayer(LAYERS[LAYERS.length - 1]); home.hidden = false; $("#play").hidden = true; document.body.classList.remove("playing", "tp"); B.genScan().then(drawHome); if (navigator.serviceWorker && L.reg) L.reg.update().catch(() => {}); if (build) build.moved(); },
  modal: () => LAYERS.length > 1, menu, bar: drawBar, fast(on) { const b = $('[data-b="fast"]', bar); if (b) b.classList.toggle("on", on); document.body.classList.toggle("ff", on); }, sound: () => drawBar(), nav(k) { if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return false; onApp("key", k); const f = $(".fo", LAYERS[LAYERS.length - 1].el); if (f) { f.focus({ preventScroll: LAYERS.length > 1 }); f.scrollIntoView({ block: "nearest" }); } return true; },
  blocked() { const l = dialog("msg", `<h2>${T("blockedT")}</h2><p>${T("blockedP")}</p><div class="row"><button class="bt" data-f data-a="one">${T("oneWin")}</button><button class="bt pri" data-f data-first data-a="again">${T("retry")}</button></div>`, { click(b) { l.close(); if (b.dataset.a === "again") G.split(); }, onclose() { $("#game").focus({ preventScroll: true }); } }); },
  gen(d) { if (P.mode === "home") { dressAll(); books(); const l = LAYERS[LAYERS.length - 1]; if (l.gid === d.id) { shut(l); info(d.id); } } },
};
home.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset; if (d.play) { const g = L.by[d.play]; go(g, g.canResume); } else if (d.info) info(d.info); else if (d.fl) { F = d.fl; books(); } else if (d.o === "files" || d.o === "dir") pick(d.o); else if (d.o === "settings") settings(); else if (d.o === "lic") licence(); else if (d.o === "lang") { if (d.l === (en() ? "en" : "ja")) return; B.setting("lang", d.l); loadSet(L.set); drawHome(); $(`[data-l=${d.l}]`, home).focus(); } };

/** 通信なしでも遊べるようにする係を動かす．新しい版が出ていたら，棚にいるときに入れかわる */
async function worker() {
  if (!navigator.serviceWorker || new URLSearchParams(location.search).has("nosw")) return; const C = navigator.serviceWorker, had = !!C.controller, mine = $('meta[name="fg-version"]').content;
  const fresh = () => { if (P.g || LAYERS.length > 1) { P.newVersion = true; return; } if (sessionStorage.fgver === mine) return; sessionStorage.fgver = mine; location.reload(); };      // 同じ版から2度続けては読み直さない（ぐるぐる回らないように）
  C.addEventListener("controllerchange", () => { L.sw = true; if (had && C.controller) fresh(); });      // 登録より先に聞きはじめる（読み込みと入れかわりが重なっても取りこぼさない）
  try { L.reg = await C.register("sw.js", { updateViaCache: "none" }); } catch (e) { console.warn("sw", e); return; }
  await Promise.race([C.ready, new Promise((r) => setTimeout(r, 15000))]);
  const chk = async () => { if (!C.controller) return false; try { const r = await fetch("t/-/check", { cache: "no-store" }); if (r.ok && await r.text() !== mine) fresh(); return r.ok; } catch (e) { return false; } }; if (!C.controller && L.reg.active) L.reg.active.postMessage("claim"); for (let i = 0; i < 20 && !(L.sw = await chk()); i++) await new Promise((r) => setTimeout(r, 250));
  setTimeout(() => { const s = C.controller || L.reg.active; if (s) s.postMessage("fill"); }, 4000); setInterval(() => L.reg.update().catch(() => {}), 3600000);
}
await B.init(); L.src = about.source || "../"; L.ver = about.version; loadSet(L.set); applyText(); G.init(ui); LAYERS.push({ el: home, key: (k) => k === "b" }); drawHome(); document.body.classList.add("ok"); document.body.classList.toggle("phone", !matchMedia("(any-pointer:fine)").matches && Math.min(screen.width, screen.height) < 700); if (!S.durable) say("nodb");
if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => kmap = m).catch(() => {});
await worker(); window.FGready = true;
// 素材づくり（web/builder/）が入っていれば使う．約束は web/README.md
if (about.builder) try {
  build = new (await import("./builds.js")).Builds({ toast: (k, v) => say(k, v), playing: () => P.g, show: showBuild }); build.moved();
} catch (e) { console.warn("builder", e); }
