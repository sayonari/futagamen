// 下画面だけの窓．中身はゲームの窓（opener）が入れる．GPLv3
(function () {
  "use strict"; var FG = null; try { FG = window.opener && opener.FG; } catch (e) {}
  var wait = document.getElementById("wait"), fs = document.getElementById("fs");
  window.lost = function (a, b) { wait.innerHTML = ""; var h = document.createElement("h1"), p = document.createElement("p"); h.textContent = a; p.textContent = b; wait.append(h, p); };
  if (!FG) { fs.hidden = true; lost("ゲームの窓が見つかりません / Game window not found", "この窓を閉じて，ゲームの窓から開き直してください． / Close this and open it again from the game."); return; }
  window.FG = FG; FG.lowerReady(window);
  function key(e) { if (FG.key(e, e.type === "keydown")) e.preventDefault(); }
  addEventListener("keydown", key); addEventListener("keyup", key); addEventListener("blur", function () { FG.blur(); }); addEventListener("pointerdown", function () { FG.wake(); });
  document.addEventListener("visibilitychange", function () { FG.seen(); }); addEventListener("pagehide", function () { FG.lowerClosed(window); });
  if (!document.documentElement.requestFullscreen) fs.hidden = true;
  fs.onclick = function () { fs.blur(); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); };
  var t; function show() { document.body.classList.add("hot"); clearTimeout(t); t = setTimeout(function () { document.body.classList.remove("hot"); }, 2500); } addEventListener("pointermove", show); window.hot = show; show();
})();
