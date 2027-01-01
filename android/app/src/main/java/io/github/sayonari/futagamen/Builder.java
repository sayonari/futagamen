package io.github.sayonari.futagamen;

import android.content.*;
import android.os.*;
import android.util.Log;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.zip.*;

/** 素材づくりの親．ROM のあるゲームを1本ずつ，手順ごとに別プロセス（BuildService）へ渡す．画面のスレッドだけから呼ぶ */
final class Builder {
    interface Listener { void progress(String id, int percent, int done, int total); void finished(String id, boolean ok, int done, int total); }
    private final Context ctx; private final Library lib; private final ExecutorService io; private final Listener to; private final File root;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private boolean on, busy, unpacked, stopping; private int made, attempt; private String first = ""; private Library.Game cur; private int step, base, failures; private ServiceConnection conn; private boolean finished, okStep; private long last;

    Builder(Context c, Library l, ExecutorService io, Listener to) { ctx = c; lib = l; this.io = io; this.to = to; root = l.local("work"); }

    /** 動かしてよいか（一覧にいる間だけ true）．false にすると，いまの手順を止める（済んだ手順は残る） */
    void enable(boolean e) { on = e; if (e) kick(); else cancel(); }
    /** これを先に作る */
    void prefer(String id) { first = id; }
    void kick() { ui.removeCallbacks(next); ui.postDelayed(next, 300); }
    private void cancel() { ui.removeCallbacks(next); if (conn == null) return; busy = false; cur = null; drop(); stopping = true; ui.postDelayed(() -> { stopping = false; if (on) kick(); }, 1500); }      // 前の子が消えてから次を起こす
    /** 子を終わらせて手を切る */
    private void drop() {
        ServiceConnection c = conn; conn = null; if (killer != null) try { killer.send(Message.obtain(null, BuildService.STOP)); } catch (RemoteException ignored) {} killer = null;
        if (c != null) try { ctx.unbindService(c); } catch (IllegalArgumentException ignored) {} ctx.stopService(new Intent(ctx, BuildService.class));
    }
    private Messenger killer; private final Set<String> skip = new HashSet<>();
    void retry() { skip.clear(); lib.retryBuilds(); kick(); }

    private Library.Game pick() {
        Library.Game f = lib.games.get(first); if (f != null && lib.needsBuild(f) && !skip.contains(f.id)) return f;
        Library.Game best = null; long bs = Long.MAX_VALUE;
        for (Library.Game g : lib.games.values()) if (lib.needsBuild(g) && !skip.contains(g.id)) { long s = lib.sp.getLong("last." + g.id, 0) > 0 ? g.frames - 10000000L : g.frames; if (s < bs) { bs = s; best = g; } }
        return best;
    }
    private final Runnable next = this::next;
    private void next() {
        if (!on || busy || stopping) return; Library.Game g = pick(); if (g == null) return; busy = true; cur = g; step = 0; base = 0; failures = 0;
        io.execute(() -> { boolean ok = prepare(g); ui.post(() -> { if (cur != g) return; if (ok) run(); else { busy = false; cur = null; Log.w("futagamen", "build: cannot prepare " + g.id); skip.add(g.id); to.finished(g.id, false, made, made + left()); if (on) kick(); } }); });
    }
    /** できなければ false．ROM が読めない・容量が無いのは一時的なことなので，失敗とは記録しない */
    private boolean prepare(Library.Game g) {
        try {
            File stamp = new File(root, ".version"); String v = lib.buildVersion;
            if (!unpacked && !v.equals(text(stamp))) {
                delete(root);
                try (ZipInputStream z = new ZipInputStream(new BufferedInputStream(ctx.getAssets().open("scripts.zip")))) {
                    for (ZipEntry e; (e = z.getNextEntry()) != null; ) { File f = new File(root, e.getName()); if (e.isDirectory()) { f.mkdirs(); continue; } f.getParentFile().mkdirs(); Files.copy(z, f.toPath(), StandardCopyOption.REPLACE_EXISTING); }
                }
                Library.write(stamp, v.getBytes(StandardCharsets.UTF_8));
            }
            unpacked = true; byte[] rom = lib.rom(g); if (rom == null) return false;
            new File(work(g), ".cache").mkdirs(); return Library.write(new File(work(g), "roms/" + g.romName), rom);
        } catch (IOException e) { Log.e("futagamen", "prepare", e); return false; }
    }
    private static String text(File f) { byte[] b = Library.file(f); return b == null ? "" : new String(b, StandardCharsets.UTF_8); }
    static void delete(File f) { File[] c = f.listFiles(); if (c != null) for (File x : c) delete(x); f.delete(); }

    /** 作業場．海外版・別の版は，その中の版ごとのフォルダ（tools/usver.py の workroot と同じ場所） */
    private File work(Library.Game g) { return g.tag.isEmpty() ? root : new File(root, g.tag); }

    private void run() {
        Library.Game g = cur; if (g == null || !on) { busy = false; cur = null; return; } String s = step < g.steps.size() ? g.steps.get(step) : "BUILD"; finished = false; okStep = false;
        ServiceConnection me = conn = new ServiceConnection() {
            @Override public void onServiceConnected(ComponentName n, IBinder ib) {
                if (conn != this) return; killer = new Messenger(ib); Message m = Message.obtain(null, BuildService.RUN); Bundle b = new Bundle();
                b.putString("root", root.getPath()); b.putString("id", g.id); b.putString("step", s); b.putString("key", g.crc + g.build); m.setData(b); ServiceConnection self = this;
                m.replyTo = new Messenger(new Handler(Looper.getMainLooper(), x -> { if (conn == self) on(x); return true; })); try { killer.send(m); } catch (RemoteException ignored) {}
            }
            @Override public void onServiceDisconnected(ComponentName n) { if (conn != this) return; conn = null; killer = null; try { ctx.unbindService(this); } catch (IllegalArgumentException ignored) {} after(g); }
        };
        int me2 = ++attempt; boolean ok = false; try { ok = ctx.bindService(new Intent(ctx, BuildService.class), me, Context.BIND_AUTO_CREATE); } catch (SecurityException e) { Log.e("futagamen", "bind", e); }
        // 子が起きない・消えたのに気づけないときの見張り（子は動いている間，5 秒ごとに知らせてくる）．60 秒何も無ければやり直す
        heard = SystemClock.elapsedRealtime(); ui.postDelayed(new Runnable() { public void run() { if (attempt != me2 || conn != me) return; if (SystemClock.elapsedRealtime() - heard > 60000) { Log.w("futagamen", "build: no answer"); finished = false; drop(); after(g); } else ui.postDelayed(this, 10000); } }, ok ? 10000 : 1);
        if (!ok) heard = 0;
    }
    private int stepFrames; private long heard;
    private void on(Message m) {
        Bundle b = m.getData(); heard = SystemClock.elapsedRealtime();
        if (m.what == BuildService.PROGRESS) { stepFrames = (int) b.getLong("n"); long t = SystemClock.elapsedRealtime(); if (t - last > 400 && cur != null) { last = t; to.progress(cur.id, cur.frames <= 0 ? 0 : Math.min(99, (int) ((base + stepFrames) * 100L / cur.frames)), made, made + left()); } }
        else { finished = true; okStep = b.getBoolean("ok"); Log.i("futagamen", "build " + (cur == null ? "" : cur.id) + " " + step + (okStep ? " ok " : " NG ") + b.getLong("n") + "ms " + b.getString("text")); }
    }
    private int left() { int n = 0; for (Library.Game g : lib.games.values()) if (lib.needsBuild(g) && !skip.contains(g.id)) n++; return n; }
    /** 子プロセスが消えた：済んでいれば次の手順へ．途中で消えたら1回だけやり直す */
    private void after(Library.Game g) {
        if (cur != g) return;
        if (!finished || !okStep) { if (++failures < 2) { ui.postDelayed(() -> { if (cur == g) run(); }, 1500); return; } fail(g); return; }
        base += stepFrames; stepFrames = 0; failures = 0;
        if (step < g.steps.size()) { step++; run(); return; }
        io.execute(() -> { boolean ok = collect(g); ui.post(() -> { if (!ok) skip.add(g.id); done(g, ok); }); });
    }
    private void fail(Library.Game g) { Log.w("futagamen", "build failed " + g.id); lib.markBuild(g, false); done(g, false); }
    private void done(Library.Game g, boolean ok) { busy = false; cur = null; if (ok) made++; to.finished(g.id, ok, made, made + left()); if (on) kick(); }
    /** 出来たもののうち，同梱のプログラムと違うファイル（素材）だけを gen/<id>/ へ移す */
    private boolean collect(Library.Game g) {
        File src = new File(work(g), "dist/themes/" + g.dist), tmp = lib.local("gen/" + g.id + ".tmp"), dst = lib.local("gen/" + g.id); delete(tmp); int[] n = {0, 0};
        try (java.util.stream.Stream<Path> w = Files.walk(src.toPath())) {
            w.filter(Files::isRegularFile).forEach(p -> { String rel = src.toPath().relativize(p).toString(); if (rel.equals("ds.js") || rel.equals("theme.json")) return; byte[] b = Library.file(p.toFile()); if (b == null) { n[1]++; return; } if (Arrays.equals(b, lib.asset("packs/" + g.id + "/" + rel))) return; if (Library.write(new File(tmp, rel), b)) n[0]++; else n[1]++; });
        } catch (IOException e) { Log.e("futagamen", "collect", e); return false; }
        if (n[0] == 0 || n[1] > 0) { Log.e("futagamen", "collect " + g.id + " " + n[0] + " ok " + n[1] + " ng"); delete(tmp); return false; }      // 1つでも写せなければ，前のものを残す
        delete(dst); if (!tmp.renameTo(dst)) return false; lib.markBuild(g, true);
        delete(src); delete(new File(work(g), ".cache/" + g.base)); new File(work(g), "roms/" + g.romName).delete(); return true;
    }
}
