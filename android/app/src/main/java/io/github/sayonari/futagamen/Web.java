package io.github.sayonari.futagamen;

import android.annotation.SuppressLint;
import android.content.Context;
import android.util.Log;
import android.view.View;
import android.webkit.*;
import java.io.*;
import java.util.*;

/** 端末の中のファイルだけを見せる WebView．https://futagamen.local/… を下の場所に読みかえる
 *   /ui/…          assets/ui（アプリ自身の画面）
 *   /t/<id>/…      作った素材 files/gen/<id>/… → 同梱の素材 assets/gen/<id>/… → 下画面のプログラム assets/packs/<id>/…
 *   /shot/<id>.png  一覧の絵　　/state/<id>/<n>.png  状態保存の絵 */
@SuppressLint({"SetJavaScriptEnabled", "ViewConstructor"})
final class Web extends WebView {
    static final String HOST = "https://futagamen.local";
    private static final Map<String, String> MIME = new HashMap<>();
    static { String[] m = {"html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "png", "image/png", "jpg", "image/jpeg", "svg", "image/svg+xml", "wav", "audio/wav", "txt", "text/plain"}; for (int i = 0; i < m.length; i += 2) MIME.put(m[i], m[i + 1]); }
    boolean ready; Runnable gone;      // 表示の部品が落ちたときに作り直す合図
    private final List<String> waiting = new ArrayList<>();

    Web(Context c, final Library lib) {
        super(c);
        WebSettings s = getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        s.setTextZoom(100); s.setMediaPlaybackRequiresUserGesture(false); s.setSupportZoom(false); s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        setBackgroundColor(0xFF000000); setOverScrollMode(View.OVER_SCROLL_NEVER); setVerticalScrollBarEnabled(false); setHorizontalScrollBarEnabled(false);
        setOnLongClickListener(v -> true); setLongClickable(false); setHapticFeedbackEnabled(false);
        setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.i("futagamen.js", m.message() + " @" + m.sourceId() + ":" + m.lineNumber()); return true; }
        });
        setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString(); if (!u.startsWith(HOST + "/")) return empty(403);
                String p = r.getUrl().getPath(); if (p == null || p.contains("..")) return empty(403);
                byte[] b = open(lib, p.substring(1)); if (b == null) { return empty(404); }
                String ext = p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT), m = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
                return new WebResourceResponse(m, m.startsWith("image") ? null : "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(b));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().startsWith(HOST + "/"); }
            @Override public void onPageFinished(WebView v, String u) { ready = true; for (String j : waiting) evaluateJavascript(j, null); waiting.clear(); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { Log.e("futagamen", "WebView renderer gone"); if (gone != null) new android.os.Handler(android.os.Looper.getMainLooper()).post(gone); return true; }
        });
    }
    private static WebResourceResponse empty(int code) { return new WebResourceResponse("text/plain", "utf-8", code, code == 404 ? "Not Found" : "Forbidden", new HashMap<>(), new ByteArrayInputStream(new byte[0])); }
    static byte[] open(Library lib, String p) {
        if (p.startsWith("ui/")) return lib.asset(p);
        if (p.startsWith("t/")) { String q = p.substring(2); byte[] b = Library.file(lib.local("gen/" + q)); if (b == null) b = lib.asset("gen/" + q); return b != null ? b : lib.asset("packs/" + q); }
        if (p.startsWith("shot/")) { String id = p.substring(5).replace(".png", ""); File f = lib.picture(id, "shot.png"); byte[] b = f == null ? null : Library.file(f); return b != null ? b : lib.asset("shots/" + id + ".png"); }
        if (p.startsWith("state/")) { String[] q = p.substring(6).split("/"); return q.length == 2 && q[1].matches("[0-9]\\.png") && lib.games.containsKey(q[0]) ? Library.file(lib.picture(q[0], "s" + q[1])) : null; }
        return null;
    }
    void go(String path) { ready = false; waiting.clear(); loadUrl(HOST + "/" + path); }
    void js(String code) { if (ready) evaluateJavascript(code, null); else waiting.add(code); }
}
