package io.github.sayonari.futagamen;

import android.app.Activity;
import android.app.Presentation;
import android.content.Context;
import android.content.Intent;
import android.graphics.*;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.*;
import android.webkit.JavascriptInterface;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** 画面の割り当て（上＝ゲーム，下＝下画面のプログラム），操作，ゲームの始めと終わり */
public class MainActivity extends Activity implements DisplayManager.DisplayListener {
    private static final int MENU = 0, PLAY = 1, PAUSE = 2;
    private static final int B = 1, SELECT = 4, START = 8, UP = 16, DOWN = 32, LEFT = 64, RIGHT = 128, A = 256;

    private Library lib; private final Handler ui = new Handler(Looper.getMainLooper());
    private int mode = MENU; private volatile Library.Game cur;
    private static final ExecutorService io = Executors.newSingleThreadExecutor();      // コアはアプリに1つなので，この係も1つ（画面が作り直されても同じ係を使う）．ROM の読み込み・保存・コアの出し入れは全部この係が順番に行う
    private Builder builder;
    private static volatile int session; private boolean busy, dead; private volatile String listCache = "[]";
    private FrameLayout root; private Presentation pres; private DisplayManager dm;
    private GameView game; private Web topWeb, menuWeb, panel; private FrameLayout gameHost, panelHost;
    private boolean resumed; private int sentFrame = -1; private boolean first; private long playStart; private int[] ranges;
    private int keyMask, axisMask, touchMask; private String selected = "";

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        lib = new Library(this); refreshList();
        builder = new Builder(getApplicationContext(), lib, io, new Builder.Listener() {
            @Override public void progress(String id, int percent, int done, int total) { toMenu("build", "{\"id\":\"" + id + "\",\"done\":" + done + ",\"total\":" + Math.max(1, total) + ",\"percent\":" + percent + "}"); }
            @Override public void finished(String id, boolean ok, int done, int total) { refreshList(); toMenu("list", "{}"); toMenu("build", "{\"id\":\"" + id + "\",\"end\":true,\"ok\":" + ok + ",\"done\":" + done + ",\"total\":" + total + "}"); }
        }); dm = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE); dm.registerDisplayListener(this, ui); im = (android.hardware.input.InputManager) getSystemService(Context.INPUT_SERVICE); im.registerInputDeviceListener(pads, ui);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this); root.setBackgroundColor(Color.BLACK); setContentView(root);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        layout(); ui.post(tick);
        String id = dev() ? getIntent().getStringExtra("play") : null; if (id != null) { boolean c = getIntent().getBooleanExtra("resume", false); ui.postDelayed(() -> launch(id, c), 300); }     // 試験用：am start … --es play <id>
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (!dev()) return; String id = i.getStringExtra("play"); if (id != null) launch(id, i.getBooleanExtra("resume", false)); String c = i.getStringExtra("cmd"); if (c != null) debug(c); }

    private boolean dev() { return (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0; }

    // ---- 画面の割り当て ----
    private String set(String k, String def) { return lib.sp.getString("set." + k, def); }
    private Display second() {
        Display best = null;
        for (Display d : dm.getDisplays()) if (d.getDisplayId() != getDisplay().getDisplayId() && (d.getFlags() & Display.FLAG_PRIVATE) == 0 && d.getState() != Display.STATE_OFF)
            if (best == null || (d.getFlags() & Display.FLAG_PRESENTATION) != 0 && (best.getFlags() & Display.FLAG_PRESENTATION) == 0) best = d;
        return best;
    }
    private String secondSize = ""; private static String sizeOf(Display d) { DisplayMetrics m = new DisplayMetrics(); d.getRealMetrics(m); return m.widthPixels + "x" + m.heightPixels + "@" + m.densityDpi; }
    private static double panelFit(Display d) { DisplayMetrics m = new DisplayMetrics(); d.getRealMetrics(m); double r = (double) Math.max(m.widthPixels, m.heightPixels) / Math.min(m.widthPixels, m.heightPixels); return Math.abs(r - 4 / 3.0); }

    /** 画面の部品をいちど全部作り直して並べる（画面の数・向き・設定が変わったとき） */
    private void layout() {
        if (pres != null) { pres.setOnDismissListener(null); pres.dismiss(); pres = null; }
        for (Web w : new Web[]{topWeb, menuWeb}) if (w != null) { if (w.getParent() != null) ((ViewGroup) w.getParent()).removeView(w); w.destroy(); }
        bye(panel); clearInput(); topWeb = menuWeb = panel = null; root.removeAllViews();
        hideBars(getWindow());
        Display d2 = set("dual", "auto").equals("off") ? null : second();
        FrameLayout here = new FrameLayout(this), there = null; Context ctx2 = this;
        if (d2 != null) {
            pres = new Second(this, d2); try { pres.show(); } catch (RuntimeException e) { Log.w("futagamen", "second display", e); pres = null; }
            if (pres != null) { pres.setOnDismissListener(x -> { pres = null; later(); }); secondSize = sizeOf(d2); }
        }
        if (pres != null) {
            ctx2 = pres.getContext(); there = ((Second) pres).root; root.addView(here, match());
            // 下画面は 4:3 に近いほうの画面へ．設定で入れかえられる
            boolean panelThere = panelFit(d2) <= panelFit(getDisplay()); if (set("swap", "0").equals("1")) panelThere = !panelThere;
            gameHost = panelThere ? here : there; panelHost = panelThere ? there : here;
        } else {                                                      // 1画面の端末：縦なら上下，横なら左右に分ける
            boolean port = getResources().getConfiguration().orientation == android.content.res.Configuration.ORIENTATION_PORTRAIT;
            LinearLayout l = new LinearLayout(this); l.setOrientation(port ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL); there = new FrameLayout(this);
            LinearLayout.LayoutParams p1 = new LinearLayout.LayoutParams(port ? -1 : 0, port ? 0 : -1, port ? 1 : 1.25f), p2 = new LinearLayout.LayoutParams(port ? -1 : 0, port ? 0 : -1, 1);
            l.addView(here, p1); l.addView(there, p2); root.addView(l, match()); gameHost = here; panelHost = there;
        }
        Context gc = gameHost == here ? this : ctx2, pc = panelHost == here ? this : ctx2;
        game = new GameView(gc); gameHost.addView(game, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        topWeb = new Web(gc, lib); topWeb.addJavascriptInterface(new App(), "app"); gameHost.addView(topWeb, match());
        newPanel(pc);
        menuWeb = new Web(pc, lib); menuWeb.addJavascriptInterface(new App(), "app"); panelHost.addView(menuWeb, match());
        for (Web w : new Web[]{topWeb, menuWeb, panel}) w.gone = this::later;
        topWeb.go("ui/top.html"); menuWeb.go(mode == PAUSE ? "ui/pause.html" : "ui/menu.html");
        if (cur != null) openPanel();
        light(); show();
    }
    /** 下画面のプログラムに「終わり」を知らせ（記録を書かせ），少し待ってから片づける */
    private void bye(Web w) {
        if (w == null) return; if (w.getParent() != null) ((ViewGroup) w.getParent()).removeView(w);
        if (!w.ready) { w.destroy(); return; } boolean[] once = {false}; Runnable end = () -> { if (!once[0]) { once[0] = true; w.destroy(); } };
        w.evaluateJavascript("try{window.onGameClosed&&onGameClosed()}catch(e){}", v -> ui.postDelayed(end, 50)); ui.postDelayed(end, 800);
    }
    /** 下画面の WebView．ゲームが替わるたびに作り直し，前のゲームのプログラムを確実に終わらせる */
    private void newPanel(Context c) { bye(panel); panel = new Web(c, lib); panel.gone = this::later; panel.addJavascriptInterface(new Link(session), "emulink"); panelHost.addView(panel, 0, match()); panel.setVisibility(mode == MENU ? View.INVISIBLE : View.VISIBLE); }
    private static FrameLayout.LayoutParams match() { return new FrameLayout.LayoutParams(-1, -1); }
    private void show() {
        boolean m = mode == MENU;
        topWeb.setVisibility(m ? View.VISIBLE : View.GONE); game.setVisibility(m ? View.INVISIBLE : View.VISIBLE);
        menuWeb.setVisibility(mode == PLAY ? View.GONE : View.VISIBLE); panel.setVisibility(m ? View.INVISIBLE : View.VISIBLE);
    }
    static void hideBars(Window w) {
        View v = w.getDecorView(); if (v.getTag() instanceof Runnable) { v.post((Runnable) v.getTag()); return; }      // 見張りは窓ごとに1回だけ付ける
        w.setDecorFitsSystemWindows(false);
        Runnable hide = () -> { WindowInsetsController c = w.getInsetsController(); if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); } };
        v.setTag(hide); v.post(hide); v.postDelayed(hide, 600);
        // 2枚目の画面の主役がホーム画面のアプリに移っていると，隠す命令は無視される．主役が戻ったら（さわったときなど）もう一度隠し，それまでは，下が隠れないよう縮めておく
        View c = w.findViewById(android.R.id.content);
        v.setOnApplyWindowInsetsListener((x, in) -> {
            android.graphics.Insets b = in.getInsets(WindowInsets.Type.systemBars()); c.setPadding(b.left, b.top, b.right, b.bottom);
            if (in.isVisible(WindowInsets.Type.navigationBars()) || in.isVisible(WindowInsets.Type.statusBars())) { v.removeCallbacks(hide); v.postDelayed(hide, 300); }
            return x.onApplyWindowInsets(in); });
    }

    /** もう1枚の画面．触るとボタン操作の行き先がこちらに移るので，届いた操作は全部 MainActivity へ回す（フォーカスを取らない窓にすると，下の操作バーを隠せない） */
    private final class Second extends Presentation {
        FrameLayout root;
        Second(Context c, Display d) { super(c, d, android.R.style.Theme_Black_NoTitleBar_Fullscreen); }
        @Override protected void onCreate(Bundle b) {
            super.onCreate(b); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); setCancelable(false);
            if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, MainActivity.this::back);
            root = new FrameLayout(getContext()); root.setBackgroundColor(Color.BLACK); setContentView(root); hideBars(getWindow());
        }
        @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(getWindow()); }
        @Override public boolean dispatchKeyEvent(KeyEvent e) { return MainActivity.this.key(e) || super.dispatchKeyEvent(e); }
        @Override public boolean dispatchGenericMotionEvent(MotionEvent e) { return MainActivity.this.stick(e) || super.dispatchGenericMotionEvent(e); }
    }

    /** ゲームの絵．整数倍で描き，必要なら横だけ伸ばす */
    private final class GameView extends SurfaceView implements SurfaceHolder.Callback {
        GameView(Context c) { super(c); getHolder().addCallback(this); getHolder().setFormat(PixelFormat.RGBX_8888); }
        @Override protected void onMeasure(int ws, int hs) {
            int w = MeasureSpec.getSize(ws), h = MeasureSpec.getSize(hs); String fit = set("aspect", "square"); boolean gb = cur != null && cur.sys.equals("gb"); int pw = gb ? 160 : 256, ph = gb ? 144 : 240;      // ゲームボーイは 160×144 だけを大きく映す（画素は正方形）
            double par = fit.equals("tv") && !gb ? 8 / 7.0 : 1; int k = (int) Math.min(w / (pw * par), h / (double) ph);
            double s = k < 1 || set("scale", "int").equals("full") ? Math.min(w / (pw * par), h / (double) ph) : k;
            setMeasuredDimension((int) Math.round(pw * par * s), (int) Math.round(ph * s));
        }
        @Override public void surfaceCreated(SurfaceHolder h) {}
        @Override public void surfaceChanged(SurfaceHolder h, int f, int w, int hh) { if (this == game) Core.setSurface(h.getSurface(), look()); }
        @Override public void surfaceDestroyed(SurfaceHolder h) { if (this == game) Core.setSurface(null, 0); }
    }
    private int look() { String l = set("look", "plain"); return l.equals("crt") ? 1 : l.equals("soft") ? 2 : 0; }

    // ---- ゲームの始めと終わり ----
    private void launch(String id, boolean cont) {
        Library.Game g = lib.games.get(id); if (busy) return; if (g == null || !g.hasRom()) { toast("norom"); return; }
        builder.enable(false); if (cur != null) stop(); busy = true; int ses = ++session;
        io.execute(() -> {
            String err = null; boolean lost = false, fixed = false; byte[] rom = lib.rom(g); byte[] st = cont && rom != null ? lib.getState(g, 0) : null;
            if (rom == null) err = "badrom";
            else {
                File rf = lib.local("rom/game." + g.sys), sd = lib.saveDir(g); sd.mkdirs(); lib.stateDir(g).mkdirs(); fixed = lib.keepOld(g);      // 電池保存は saveDir/game.sav などにコアが書く
                if (!Library.write(rf, rom)) err = "nospace"; else if (!Core.load(ses, rf.getPath(), sd.getPath(), Library.coreLib(g.sys))) err = "cantrun";
                else if (st != null && !Core.loadState(st)) lost = true; else if (cont && st == null && lib.stateFile(g, 0).exists()) lost = true;
                if (lost) { File f = lib.stateFile(g, 0); f.renameTo(new File(f.getPath() + ".bad")); }      // 読めなかった続きは消さずに控える
            }
            String fe = err; boolean fl = lost, ff = fixed; ui.post(() -> { busy = false; if (dead || ses != session) { if (ses == session) io.execute(Core::unload); return; } if (fe != null) { toast(fe); if (mode == MENU) builder.enable(resumed); } else { begin(g); if (fl) toast("lost"); else if (ff) toast("fixed"); String w = g.info.optString(ja() ? "warnJa" : "warnEn"); if (!w.isEmpty()) android.widget.Toast.makeText(panel.getContext(), w, android.widget.Toast.LENGTH_LONG).show(); } });
        });
    }
    private void begin(Library.Game g) {
        builder.enable(false); cur = g; mode = PLAY; clearInput(); lib.sp.edit().putLong("last." + g.id, System.currentTimeMillis()).apply(); lastSave = SystemClock.elapsedRealtime(); playStart = 0; clock(resumed);
        openPanel(); show(); game.requestLayout(); volume(); if (resumed) Core.setPaused(false); ui.removeCallbacks(shot); ui.postDelayed(shot, 12000);
    }
    private boolean ja() { String l = set("lang", "auto"); return l.equals("auto") ? Locale.getDefault().getLanguage().equals("ja") : l.equals("ja"); }
    private void toast(String k) {
        boolean j = ja(); String t;
        switch (k) {
            case "norom": t = j ? "ROM がありません" : "No ROM for this game"; break;
            case "badrom": t = j ? "ROM を読めないか，登録したときと中身が変わっています．ROM の場所を選び直してください" : "The ROM cannot be read or has changed. Please choose the ROM folder again"; break;
            case "cantrun": t = j ? "この ROM は動かせませんでした" : "This ROM could not be started"; break;
            case "nospace": t = j ? "空き容量が足りません" : "Not enough free space"; break;
            case "lost": t = j ? "前回の続きを読めなかったので，はじめから始めます" : "Could not load the last session. Starting from the beginning"; break;
            case "fixed": t = j ? "電池保存がこわれていたので，1つ前の控えから戻しました" : "The battery save was damaged. Restored the previous copy"; break;
            case "badstate": t = j ? "この保存は読めませんでした" : "This save could not be loaded"; break;
            default: t = j ? "保存できませんでした" : "Could not save";
        }
        if (mode == PLAY) android.widget.Toast.makeText(panel.getContext(), t, android.widget.Toast.LENGTH_LONG).show(); else toMenu("toast", "{\"key\":\"" + k + "\",\"text\":" + JSONObject.quote(t) + "}");
    }
    private final Runnable shot = new Runnable() { public void run() { Library.Game g = cur; if (g != null) { int[] px = Core.frame(); if (Library.blank(px)) { ui.postDelayed(this, 5000); return; } io.execute(() -> { File f = new File(lib.stateDir(g), "shot.png"); if (!f.exists() || Library.blank(f)) { lib.putShot(f, px); ui.post(MainActivity.this::refreshList); } }); } } };
    private void openPanel() {
        int[] r = new int[cur.points.size() * 2]; for (int i = 0; i < cur.points.size(); i++) { r[i * 2] = cur.points.get(i).addr; r[i * 2 + 1] = cur.points.get(i).size; }
        if (!cur.sys.equals("nes") && !lib.ready(cur)) { ranges = r; first = true; sentFrame = -1; newPanel(panel.getContext()); panel.go("ui/sys.html?id=" + cur.id); return; }      // 専用の下画面が無い，ファミコン以外のゲーム：共通の情報の画面（自動地図は使えない）
        if (!lib.ready(cur)) { String mf = new File(lib.stateDir(cur), "automap.bin").getPath(); io.execute(() -> Core.automapOn(mf)); }      // 専用の下画面が無いゲームは，歩いた所を地図にする
        ranges = r; first = true; sentFrame = -1; newPanel(panel.getContext()); panel.go(lib.ready(cur) ? "t/" + cur.id + "/index.html" : "ui/any.html?id=" + cur.id + ("none".equals(cur.info.optString("map")) ? "&map=none" : ""));
    }
    /** 遊んだ時間を数える．ゲームが動いている間だけ（「ひとやすみ」や画面を消している間は入れない）．playStart の 0 は止まっている印 */
    private void clock(boolean run) {
        long now = SystemClock.elapsedRealtime(), s = playStart == 0 ? 0 : (now - playStart) / 1000;
        if (cur != null && s > 0) lib.sp.edit().putLong("played." + cur.id, lib.sp.getLong("played." + cur.id, 0) + s).apply();
        playStart = !run ? 0 : playStart == 0 ? now : playStart + s * 1000;
    }
    /** 状態（続き用）と電池保存．止めてから呼ぶ．読み出しも書き込みも裏の係が順番どおりに行う（直前の「読みこみ」と前後しないように） */
    private Future<?> autosave() {
        Library.Game g = cur; if (g == null) return null;
        clock(false); lastSave = SystemClock.elapsedRealtime();
        return io.submit(() -> {
            byte[] s = Core.saveState(); int[] px = Core.frame(); boolean ok = saveAll();
            if (s != null && lib.putState(g, 0, s)) lib.putShot(new File(lib.stateDir(g), "s0.png"), px); else ok = false;
            boolean fok = ok; ui.post(() -> { refreshList(); if (dead) return; if (mode == MENU) toMenu("list", "{}"); if (!fok) toast("nosave"); });      // 書き終わる前に棚が開いていたら，「つづきから」が出るように読み直させる
        });
    }
    /** 電池保存と自動地図を書く（裏の係から呼ぶ） */
    private static boolean saveAll() { boolean m = Core.automapSave(); return Core.saveBatteries() && m; }
    private void stop() {
        Core.setPaused(true); autosave(); ui.removeCallbacks(shot); clearInput(); cur = null; session++; io.execute(Core::unload); newPanel(panel.getContext());
    }
    private void clearInput() { keyMask = axisMask = touchMask = 0; Core.setPad(0, 0); Core.setFast(false); Core.flushInput(); }

    private void refreshList() { listCache = lib.listJson(); }
    private void pauseMenu(boolean open) {
        if (cur == null) return; mode = open ? PAUSE : PLAY; Core.setPaused(open || !resumed); clock(!open && resumed); clearInput();
        if (open) { menuWeb.go("ui/pause.html"); } show();
    }
    private void quit() { stop(); mode = MENU; menuWeb.go("ui/menu.html"); show(); builder.enable(resumed); }
    private void back() { if (mode == PLAY) pauseMenu(true); else if (mode == PAUSE) pauseMenu(false); else toMenu("key", "\"back\""); }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) hideBars(getWindow()); }
    @Override protected void onResume() { super.onResume(); resumed = true; hideBars(getWindow()); if (mode == MENU) builder.enable(true); if (mode == PLAY) { clock(true); Core.setPaused(false); } }
    @Override protected void onPause() { resumed = false; builder.enable(false); clearInput(); if (cur != null) { Core.setPaused(true); Future<?> f = autosave(); if (f != null) try { f.get(1500, TimeUnit.MILLISECONDS); } catch (Exception ignored) {} } super.onPause(); }      // ここを過ぎると，いつ終わらされてもおかしくないので少しだけ待つ
    @Override protected void onDestroy() { dead = true; dm.unregisterDisplayListener(this); im.unregisterInputDeviceListener(pads); ui.removeCallbacksAndMessages(null); if (pres != null) { pres.setOnDismissListener(null); pres.dismiss(); }
        if (cur != null) { Core.setPaused(true); cur = null; session++; io.execute(Core::unload); } for (Web w : new Web[]{topWeb, menuWeb, panel}) if (w != null) { if (w.getParent() != null) ((ViewGroup) w.getParent()).removeView(w); w.destroy(); } super.onDestroy(); }
    private final Runnable relayout = this::layout;
    private void later() { ui.removeCallbacks(relayout); ui.postDelayed(relayout, 400); }
    @Override public void onDisplayAdded(int id) { later(); }
    @Override public void onDisplayRemoved(int id) { later(); }
    @Override public void onDisplayChanged(int id) { if (pres == null && !set("dual", "auto").equals("off") && getDisplay() != null && id != getDisplay().getDisplayId() && second() != null) later();      // 消えていた2枚目が点いた
        if (pres != null && pres.getDisplay().getDisplayId() == id && !sizeOf(pres.getDisplay()).equals(secondSize)) later(); }
    @Override public void onConfigurationChanged(android.content.res.Configuration c) { super.onConfigurationChanged(c); later(); }

    // ---- エミュ → 下画面：決まったコマ数ごとに値を渡す ----
    private long lastSave;
    private final Runnable tick = new Runnable() { public void run() {
        ui.postDelayed(this, 8);
        if (cur == null || mode == MENU) return;
        if (SystemClock.elapsedRealtime() - lastSave > 30000) { lastSave = SystemClock.elapsedRealtime(); io.execute(MainActivity::saveAll); }
        if (!panel.ready) return;
        int f = Core.frames(); if (!first && f - sentFrame < cur.interval) return;
        sentFrame = f; byte[] b = Core.peek(ranges); StringBuilder s = new StringBuilder(b.length * 4 + 256).append("{\"isConnected\":true,\"values\":{\"_ext\":1,\"_frame\":").append(f); int o = 0;
        for (Library.Point p : cur.points) {
            s.append(",\"").append(p.id).append("\":");
            if (p.type.equals("bytes")) { s.append('['); for (int i = 0; i < p.size; i++) { if (i > 0) s.append(','); s.append(b[o + i] & 255); } s.append(']'); }
            else { long v = 0; boolean be = p.type.endsWith("_be"); for (int i = 0; i < p.size; i++) v |= (long) (b[o + (be ? p.size - 1 - i : i)] & 255) << 8 * i; s.append(v); }
            o += p.size;
        }
        panel.js("window.updateData&&updateData('" + Base64.encodeToString(s.append("}}").toString().getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP) + "'," + first + ")"); first = false;
    } };

    /** 下画面のプログラムが使う口（window.emulink） */
    private final class Link {
        final int ses; Link(int ses) { this.ses = ses; }      // このページを開いたときのゲームの番号．替わった後に届いたものは捨てられる
        @JavascriptInterface public void write(int addr, int size, int val) { if (size < 1 || size > 4) return; int[] l = new int[size * 2]; for (int i = 0; i < size; i++) { l[i * 2] = addr + i; l[i * 2 + 1] = val >> 8 * i & 255; } Core.poke(ses, l); }
        @JavascriptInterface public void writes(String json) { if (json == null || json.length() > 1 << 20) return; try { JSONArray a = new JSONArray(json); int[] l = new int[a.length() * 2]; for (int i = 0; i < a.length(); i++) { JSONArray w = a.getJSONArray(i); l[i * 2] = w.getInt(0); l[i * 2 + 1] = w.getInt(1); } Core.poke(ses, l); } catch (JSONException e) { Log.w("futagamen", "writes " + e); } }
        @JavascriptInterface public void press(int mask, int frames) { Core.press(ses, mask, Math.max(1, Math.min(600, frames))); }
        @JavascriptInterface public void pad(int mask) { ui.post(() -> { if (ses != session) return; touchMask = mask; Core.setPad(0, keyMask | axisMask | touchMask); }); }      // 画面上のボタン（押している間）
        @JavascriptInterface public String peek(int addr, int len) { if (ses != session) return ""; return Base64.encodeToString(Core.peek(new int[]{addr, Math.max(1, Math.min(0x10000, len))}), Base64.NO_WRAP); }
        @JavascriptInterface public String automap(int full) { if (ses != session) return ""; byte[] b = Core.automap(full != 0); return b == null ? "" : Base64.encodeToString(b, Base64.NO_WRAP); }      // 自動地図の，前回から変わった所（lib/automap/README.md）
        @JavascriptInterface public void automapDo(int op, int id) { if (ses == session) Core.automapDo(op, id); }
        @JavascriptInterface public String info() { Library.Game g = cur; if (ses != session || g == null) return "{}"; try { return new JSONObject(g.facts.toString()).put("sys", g.sys).put("name", g.title).put("crc", g.crc).put("soon", g.theme).toString(); } catch (JSONException e) { return "{}"; } }      // ROM の見出しから分かること（ui/sys.html）
        @JavascriptInterface public String lang() { return ja() ? "ja" : "en"; }
        @JavascriptInterface public void buzz(int ms) { vibrate(ms); }
        @JavascriptInterface public void log(String s) { Log.i("futagamen.js", s); }
    }
    private void vibrate(int ms) { if (set("vibe", "1").equals("0")) return; Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE); if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(300, ms)), VibrationEffect.DEFAULT_AMPLITUDE)); }

    /** アプリ自身の画面が使う口（window.app．docs/APP.md） */
    private final class App {
        @JavascriptInterface public String list() { return listCache; }
        @JavascriptInterface public void launch(String id) { ui.post(() -> MainActivity.this.launch(id, false)); }
        @JavascriptInterface public void resume(String id) { ui.post(() -> MainActivity.this.launch(id, true)); }
        @JavascriptInterface public void select(String id) { ui.post(() -> { selected = id; builder.prefer(id); try { JSONArray a = new JSONArray(listCache); for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).getString("id").equals(id)) topWeb.js("window.onApp&&onApp('select'," + JSONObject.quote(a.getJSONObject(i).toString()) + ")"); } catch (JSONException ignored) {} }); }
        @JavascriptInterface public String selected() { return selected; }
        @JavascriptInterface public String current() { Library.Game g = cur; return g == null ? "" : g.id; }
        @JavascriptInterface public void pickRoms() { ui.post(() -> startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION), 1)); }
        @JavascriptInterface public void retryBuild() { ui.post(() -> { builder.retry(); if (mode == MENU) builder.enable(resumed); }); }
        @JavascriptInterface public void fav(String id, boolean on) { lib.sp.edit().putBoolean("fav." + id, on).apply(); ui.post(MainActivity.this::refreshList); }
        @JavascriptInterface public String settings() { JSONObject o = new JSONObject(); try { for (Map.Entry<String, ?> e : lib.sp.getAll().entrySet()) if (e.getKey().startsWith("set.")) o.put(e.getKey().substring(4), String.valueOf(e.getValue())); if (!o.has("lang") || "auto".equals(o.optString("lang"))) o.put("lang", ja() ? "ja" : "en"); o.put("_version", BuildInfo.version(MainActivity.this)).put("_displays", dm.getDisplays().length); } catch (JSONException ignored) {} return o.toString(); }
        @JavascriptInterface public void set(String k, String v) { lib.sp.edit().putString("set." + k, v).apply(); ui.post(() -> applySetting(k)); }
        @JavascriptInterface public String states() { Library.Game g = cur; return g == null ? "[]" : lib.states(g).toString(); }
        @JavascriptInterface public void saveState(int n) { ui.post(() -> {
            Library.Game g = cur; if (g == null || n < 1 || n > 9) return; byte[] s = Core.saveState(); int[] px = Core.frame();
            io.execute(() -> { boolean ok = s != null && lib.putState(g, n, s); if (ok) lib.putShot(new File(lib.stateDir(g), "s" + n + ".png"), px); ui.post(() -> { toMenu("state", "{\"slot\":" + n + ",\"ok\":" + ok + "}"); if (!ok) toast("nosave"); }); });
        }); }
        @JavascriptInterface public void loadState(int n) { ui.post(() -> {
            Library.Game g = cur; if (g == null || n < 0 || n > 9) return;
            io.execute(() -> { byte[] s = lib.getState(g, n); Core.flushInput(); boolean ok = s != null && Core.loadState(s); ui.post(() -> { if (ok) { first = true; pauseMenu(false); } else toast("badstate"); }); });
        }); }
        @JavascriptInterface public void reset() { ui.post(() -> { io.execute(() -> { Core.flushInput(); Core.reset(); }); first = true; pauseMenu(false); }); }
        @JavascriptInterface public void fast(boolean f) { ui.post(() -> { pauseMenu(false); Core.setFast(f); }); }
        @JavascriptInterface public void quit() { ui.post(MainActivity.this::quit); }
        @JavascriptInterface public void closeMenu() { ui.post(() -> pauseMenu(false)); }
        @JavascriptInterface public void buzz(int ms) { vibrate(ms); }
        @JavascriptInterface public void tell(String json) { ui.post(() -> { String j = "window.onApp&&onApp('tell'," + JSONObject.quote(json) + ")"; topWeb.js(j); }); }
        @JavascriptInterface public String licenses() { byte[] b = lib.asset("licenses.txt"), c = lib.asset("guests.txt"); return (b == null ? "" : new String(b, StandardCharsets.UTF_8)) + (c == null ? "" : new String(c, StandardCharsets.UTF_8)); }
        @JavascriptInterface public void bind(String btn) { ui.post(() -> binding = btn); }     // 次に押したボタンを btn に割り当てる
    }
    private void applySetting(String k) {
        if (k.equals("swap") || k.equals("dual")) later(); else if (k.equals("aspect") || k.equals("scale")) game.requestLayout(); else if (k.equals("look")) Core.setLook(look()); else if (k.equals("volume")) volume(); else if (k.equals("light")) light();
    }
    private void volume() { int v = 100; try { v = Integer.parseInt(set("volume", "100")); } catch (NumberFormatException ignored) {} Core.setVolume(Math.max(0, Math.min(100, v))); }
    /** 下画面だけの明るさ．上に黒い膜を重ねる（端末の明るさは変えない） */
    private void light() { int v = 100; try { v = Integer.parseInt(set("light", "100")); } catch (NumberFormatException ignored) {} if (panelHost != null) panelHost.setForeground(v >= 100 ? null : new android.graphics.drawable.ColorDrawable(Color.argb((100 - Math.max(10, v)) * 230 / 100, 0, 0, 0))); }
    private void toMenu(String ev, String json) { if (menuWeb != null) menuWeb.js("window.onApp&&onApp('" + ev + "'," + JSONObject.quote(json) + ")"); }
    @Override protected void onActivityResult(int rq, int rs, Intent d) {
        if (rq != 1 || rs != RESULT_OK || d == null || d.getData() == null) return; Uri u = d.getData();
        getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        new Thread(() -> { lib.scan(u, (n, name) -> ui.post(() -> toMenu("scan", "{\"count\":" + n + ",\"name\":" + JSONObject.quote(name) + "}"))); ui.post(() -> { lib.reload(); refreshList(); toMenu("list", "{}"); builder.retry(); if (mode == MENU) builder.enable(resumed); }); }).start();
    }

    // ---- 操作 ----
    private android.hardware.input.InputManager im;
    /** 無線のパッドが切れたとき，押したままにならないように */
    private final android.hardware.input.InputManager.InputDeviceListener pads = new android.hardware.input.InputManager.InputDeviceListener() {
        @Override public void onInputDeviceAdded(int id) {} @Override public void onInputDeviceChanged(int id) {} @Override public void onInputDeviceRemoved(int id) { keyMask = axisMask = 0; Core.setPad(0, touchMask); Core.setFast(false); } };
    private String binding;
    private static final Object[][] DEF = {{"a", KeyEvent.KEYCODE_BUTTON_A}, {"b", KeyEvent.KEYCODE_BUTTON_B}, {"b2", KeyEvent.KEYCODE_BUTTON_Y}, {"a2", KeyEvent.KEYCODE_BUTTON_X}, {"start", KeyEvent.KEYCODE_BUTTON_START}, {"select", KeyEvent.KEYCODE_BUTTON_SELECT},
        {"up", KeyEvent.KEYCODE_DPAD_UP}, {"down", KeyEvent.KEYCODE_DPAD_DOWN}, {"left", KeyEvent.KEYCODE_DPAD_LEFT}, {"right", KeyEvent.KEYCODE_DPAD_RIGHT}, {"l", KeyEvent.KEYCODE_BUTTON_L1}, {"r", KeyEvent.KEYCODE_BUTTON_R1}, {"menu", KeyEvent.KEYCODE_BUTTON_MODE},
        {"a", KeyEvent.KEYCODE_X}, {"b", KeyEvent.KEYCODE_Z}, {"start", KeyEvent.KEYCODE_ENTER}, {"select", KeyEvent.KEYCODE_SHIFT_RIGHT}, {"menu", KeyEvent.KEYCODE_ESCAPE}};
    private String nameOf(int code) {
        for (Object[] d : DEF) { String s = lib.sp.getString("set.key." + d[0], null); if (s != null && s.equals("" + code)) return (String) d[0]; }
        for (Object[] d : DEF) if ((Integer) d[1] == code && lib.sp.getString("set.key." + d[0], null) == null) return (String) d[0];
        return null;
    }
    private static int bit(String n) { switch (n) { case "a": case "a2": return A; case "b": case "b2": return B; case "start": return START; case "select": return SELECT; case "up": return UP; case "down": return DOWN; case "left": return LEFT; case "right": return RIGHT; } return 0; }
    /** スーパーファミコンは X・Y・L・R も使う（値は libretro のボタン番号のビット）．ほかの機種は今までどおり X→A，Y→B */
    private boolean sfc() { Library.Game g = cur; return g != null && g.sys.equals("sfc"); }
    private int bitNow(String n) { if (sfc()) switch (n) { case "b2": return 2; case "a2": return 512; case "l": return 1024; case "r": return 2048; } return bit(n); }
    @Override public boolean dispatchKeyEvent(KeyEvent e) { return key(e) || super.dispatchKeyEvent(e); }
    boolean key(KeyEvent e) {
        int c = e.getKeyCode(); if (KeyEvent.isGamepadButton(c) && e.isCanceled()) return true; boolean dn = e.getAction() == KeyEvent.ACTION_DOWN;
        if (binding != null && c != KeyEvent.KEYCODE_BACK) { if (dn) { lib.sp.edit().putString("set.key." + binding, "" + c).apply(); toMenu("bound", "{\"btn\":\"" + binding + "\",\"code\":" + c + ",\"name\":\"" + KeyEvent.keyCodeToString(c).replace("KEYCODE_", "") + "\"}"); binding = null; } return true; }
        if (c == KeyEvent.KEYCODE_BACK) { if (Build.VERSION.SDK_INT >= 33) return false;      // 33 以上は onBackInvoked だけで受ける（両方で受けると2回ぶん効く）
            if (dn && e.getRepeatCount() == 0) back(); return true; }
        String n = nameOf(c); if (n == null) return false;
        if (n.equals("menu")) { if (dn && e.getRepeatCount() == 0) back(); return true; }
        if (mode == PLAY) {
            if (n.equals("r") && !sfc()) { Core.setFast(dn); return true; }
            int b = bitNow(n); keyMask = dn ? keyMask | b : keyMask & ~b; Core.setPad(0, keyMask | axisMask | touchMask); return true;
        }
        if (dn) toMenu("key", "\"" + (n.equals("a2") ? "x" : n.equals("b2") ? "y" : n) + "\""); return true;
    }
    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) { return stick(e) || super.dispatchGenericMotionEvent(e); }
    boolean stick(MotionEvent e) {
        if (!e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.getAction() != MotionEvent.ACTION_MOVE) return false;
        float x = e.getAxisValue(MotionEvent.AXIS_X), y = e.getAxisValue(MotionEvent.AXIS_Y), hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y); if (Math.abs(hx) > .5) x = hx; if (Math.abs(hy) > .5) y = hy;
        int m = (x < -.45 ? LEFT : 0) | (x > .45 ? RIGHT : 0) | (y < -.45 ? UP : 0) | (y > .45 ? DOWN : 0), add = m & ~axisMask; axisMask = m;
        if (mode == PLAY) Core.setPad(0, keyMask | axisMask | touchMask); else if (add != 0) toMenu("key", "\"" + ((add & UP) != 0 ? "up" : (add & DOWN) != 0 ? "down" : (add & LEFT) != 0 ? "left" : "right") + "\"");
        return true;
    }
    /** 試験用（adb から）：am start -n … --es cmd "state"｜"pad 128 60"｜"menu"｜"quit" */
    private void debug(String c) {
        String[] a = c.split(" ");
        switch (a[0]) {
            case "pad": Core.press(session, Integer.parseInt(a[1]), Integer.parseInt(a[2])); break;
            case "roms": io.execute(() -> { lib.scanDir(getExternalFilesDir("roms")); ui.post(() -> { lib.reload(); refreshList(); toMenu("list", "{}"); builder.enable(mode == MENU && resumed); }); }); break;
            case "menu": back(); break; case "quit": if (cur != null) quit(); break; case "js": panel.js(c.substring(3)); break;
            case "state": Log.i("futagamen", "STATE mode=" + mode + " id=" + (cur == null ? "-" : cur.id) + " frames=" + Core.frames() + " drawn=" + Core.drawn() + " busyUs=" + Core.busyUs() + " mapUs=" + Core.automapUs() + " t=" + SystemClock.elapsedRealtime() + " underruns=" + Core.underruns() + " sound=" + java.util.Arrays.toString(Core.sound()).replace(" ", "") + " displays=" + dm.getDisplays().length + " panel=" + panel.getWidth() + "x" + panel.getHeight() + " game=" + game.getWidth() + "x" + game.getHeight()); break;
        }
    }
}
