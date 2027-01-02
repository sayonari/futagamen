/* フタガメンのページの動き．外部の部品は使わない．これが動かなくても，文とリンクはすべて読める */
'use strict';
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  $$('[data-lang]').forEach(function (a) { a.addEventListener('click', function () { try { localStorage.setItem('fg.lang', a.dataset.lang); } catch (e) {} }); });          // 自分で選んだ言葉を覚える
  var calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- 動画の絵を，近づいてから読む ---- */
  function pic(v) { if (v.dataset.poster && !v.poster) v.poster = v.dataset.poster; }
  var late = $$('video.auto[data-poster]');
  if ('IntersectionObserver' in window) { var lo = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { pic(e.target); lo.unobserve(e.target); } }); }, { rootMargin: '700px 0px' }); late.forEach(function (v) { lo.observe(v); }); } else late.forEach(pic);

  /* ---- 表紙の見本：動画は，ページが出てから読む ---- */
  var show = $('.show');
  if (show) {
    var pp = $('.pp', show), want = !calm.matches, seen = true;
    var cur = function () { return $('.slot:not(.hid) video', show); };
    var sync = function () {
      $$('video', show).forEach(function (v) { if (v !== cur()) v.pause(); });
      var v = cur(); if (!v) return; pic(v);
      if (want && seen) { if (!v.src) v.src = v.dataset.src; if (v.ended || v.classList.contains('hv') && v.paused && v.currentTime > v.duration - .1) v.currentTime = 0; v.play().catch(function () { want = false; label(); }); } else v.pause();
      label();
    };
    /* 知っているゲームの見本は，1本終わると次へ．表が見えないときは進めない */
    $$('.hv', show).forEach(function (v) { v.onended = function () { var T = $$('.tab', show), i = T.findIndex(function (b) { return b.dataset.v === v.closest('.slot').dataset.v; }); T[(i + 1) % T.length].click(); }; });
    var label = function () { pp.textContent = want ? pp.dataset.stop : pp.dataset.play; };
    pp.onclick = function () { want = !want; sync(); };
    $$('.tab', show).forEach(function (b) {
      b.onclick = function () {
        $$('.tab', show).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        $$('.slot', show).forEach(function (s) { s.classList.toggle('hid', s.dataset.v !== b.dataset.v); });
        show.style.backgroundImage = 'url(' + show.dataset.base + 'img/art/bg' + b.dataset.bg + '.svg)'; sync();
      };
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; sync(); }).observe(show);
    if (document.readyState === 'complete') sync(); else addEventListener('load', sync);
  }

  /* ---- 章の見本：見えている間だけ動かす ---- */
  var autos = $$('.auto'), pas = $$('.pa'), run = !calm.matches;
  if (autos.length) {
    var inView = new Set(), tick = function () { autos.forEach(function (v) { if (run && inView.has(v)) { if (!v.src) v.src = v.dataset.src; v.play().catch(function () {}); } else v.pause(); }); pas.forEach(function (b) { b.textContent = run ? b.dataset.stop : b.dataset.play; }); };
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { inView[e.isIntersecting ? 'add' : 'delete'](e.target); }); tick(); }, { threshold: .25 }); autos.forEach(function (v) { io.observe(v); }); }
    pas.forEach(function (b) { b.onclick = function () { run = !run; tick(); }; }); tick();
  }

  /* ---- 曲：1つだけ鳴らす ---- */
  var au = null, on = null;
  function stop() { if (au) au.pause(); if (on) { on.setAttribute('aria-pressed', 'false'); on.style.removeProperty('--p'); } on = null; }
  $$('.song').forEach(function (b) {
    b.setAttribute('aria-pressed', 'false');
    b.onclick = function () {
      if (on === b) return stop();
      stop(); $$('video').forEach(function (v) { v.pause(); });
      on = b; b.setAttribute('aria-pressed', 'true'); au = new Audio(b.dataset.src); au.volume = .8; au.onended = stop;
      au.ontimeupdate = function () { if (on === b && au.duration) b.style.setProperty('--p', au.currentTime / au.duration * 100 + '%'); };
      au.play().catch(stop);
    };
  });
  $$('video[controls]').forEach(function (v) { v.addEventListener('play', function () { stop(); $$('video[controls]').forEach(function (o) { if (o !== v) o.pause(); }); }); });

  /* ---- 棚：さがす・絞る・引き抜く ---- */
  var shelf = $('#shelf'); if (!shelf) return;
  var items = $$('li', shelf), q = $('#q'), n = $('#n'), kinds = $$('[data-kind]'), bT = $('[data-touch]'), bO = $('[data-orig]'), bG = $('[data-guest]'), bN = $('[data-new]'), bL = $('[data-list]'), kind = '', systems = $$('[data-sys]'), sys = '';
  var SMALL = { 'ぁ': 'あ', 'ぃ': 'い', 'ぅ': 'う', 'ぇ': 'え', 'ぉ': 'お', 'っ': 'つ', 'ゃ': 'や', 'ゅ': 'ゆ', 'ょ': 'よ', 'ゎ': 'わ' };
  function norm(s) { return String(s).normalize('NFKD').toLowerCase().replace(/[゙゚̀-ͯ]/g, '').replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }).replace(/[ぁぃぅぇぉっゃゅょゎ]/g, function (c) { return SMALL[c]; }).replace(/[^\p{L}\p{N}]/gu, '').replace(/ー/g, ''); }
  function pressed(b) { return b.getAttribute('aria-pressed') === 'true'; }
  function apply() {
    var w = q.value.split(/[\s　]+/).map(norm).filter(Boolean), c = 0;
    items.forEach(function (li) {
      var ok = (!sys || li.dataset.s === sys) && (!kind || li.dataset.k === kind) && (!pressed(bT) || 't' in li.dataset) && (!pressed(bO) || 'o' in li.dataset) && (!bG || !pressed(bG) || 'g' in li.dataset) && (!bN || !pressed(bN) || 'n' in li.dataset) && w.every(function (x) { return li.dataset.h.indexOf(x) >= 0; });
      li.hidden = !ok; if (ok) c++;
    });
    n.textContent = n.dataset.f.replace('{n}', c); $('#zero').hidden = c > 0;
  }
  q.oninput = apply;
  kinds.forEach(function (b) { b.onclick = function () { kind = kind === b.dataset.kind ? '' : b.dataset.kind; kinds.forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.kind === kind); }); apply(); }; });
  systems.forEach(function (b) { b.onclick = function () { sys = sys === b.dataset.sys ? '' : b.dataset.sys; systems.forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.sys === sys); }); apply(); }; });
  [bT, bO, bG, bN].filter(Boolean).forEach(function (b) { b.onclick = function () { b.setAttribute('aria-pressed', !pressed(b)); apply(); }; });
  function list(v) { shelf.classList.toggle('list', v); bL.setAttribute('aria-pressed', v); try { localStorage.setItem('ft.list', v ? 1 : ''); } catch (e) {} }
  bL.onclick = function () { list(!pressed(bL)); };
  try { if (localStorage.getItem('ft.list')) list(true); } catch (e) {}
  $$('.idx a').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); var li = $('[data-i="' + a.dataset.row + '"]', shelf), i = items.indexOf(li); while (li && li.hidden) li = items[++i]; if (li) { scrollTo({ top: li.getBoundingClientRect().top + scrollY - 90, behavior: calm.matches ? 'auto' : 'smooth' }); $('a', li).focus({ preventScroll: true }); } }; });

  var dlg = $('#dlg'), box = $('.box', dlg), from = null;
  if (!dlg.showModal) return;
  function openGame(url, li, push) {
    return fetch(url).then(function (r) { if (!r.ok) throw r; return r.text(); }).then(function (t) {
      var d = new DOMParser().parseFromString(t, 'text/html'), s = d.querySelector('.sheet'); if (!s) throw 0;
      $$('[src],[href]', s).forEach(function (e) { ['src', 'href'].forEach(function (k) { var v = e.getAttribute(k); if (v && v[0] !== '#') e.setAttribute(k, new URL(v, url).href); }); });
      $$('h1', s).forEach(function (h) { h.tabIndex = -1; });
      box.replaceChildren(document.adoptNode(s)); from = li;
      if (li) { var r = li.getBoundingClientRect(); s.style.setProperty('--x', Math.round(r.left / innerWidth * 100) + '%'); }
      if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; if (push) history.replaceState(null, '', '#' + li.dataset.i);
    });
  }
  shelf.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); openGame(a.href, a.parentNode, true).catch(function () { location.href = a.href; });
  });
  function close() { dlg.close(); }
  $('.x', dlg).onclick = close; dlg.onclick = function (e) { if (e.target === dlg) close(); };
  dlg.addEventListener('close', function () { history.replaceState(null, '', location.pathname + location.search); if (from) $('a', from).focus({ preventScroll: true }); });
  var h = decodeURIComponent(location.hash.slice(1)), li0 = h && items.find(function (x) { return x.dataset.i === h; });
  if (li0) openGame($('a', li0).href, li0, true).catch(function () {});
})();
