package io.github.sayonari.futagamen;

import android.app.Service;
import android.content.Intent;
import android.os.*;
import android.util.Log;
import com.chaquo.python.*;
import com.chaquo.python.android.AndroidPlatform;

/** 別プロセス（:build）で手順を1つだけ動かし，終わったらプロセスごと消える（コアは1プロセスに1つなので）． */
public final class BuildService extends Service {
    static final int RUN = 1, PROGRESS = 2, DONE = 3, STOP = 4;
    private Messenger out;
    private boolean started;

    private final Messenger in = new Messenger(new Handler(Looper.getMainLooper()) {
        @Override public void handleMessage(Message m) {
            if (m.what == STOP) android.os.Process.killProcess(android.os.Process.myPid());
            if (m.what != RUN || started) return;
            started = true; out = m.replyTo;
            Bundle b = new Bundle(m.getData());
            Thread t = new Thread(null, () -> work(b), "build", 16 << 20);
            t.start(); beat.run();
        }
    });

    /** 進みの出ない重い計算の間も，生きていることを親へ知らせる */
    private final Handler h = new Handler(Looper.getMainLooper()); private volatile long at;
    private final Runnable beat = new Runnable() { public void run() { send(PROGRESS, at, "", true); h.postDelayed(this, 5000); } };

    @Override public IBinder onBind(Intent i) { return in.getBinder(); }

    /** Python から呼ばれる：進み（コマ数と，直近の print の1行） */
    public void progress(long frames, String text) { at = frames; send(PROGRESS, frames, text, true); }

    private void send(int what, long n, String text, boolean ok) {
        Message m = Message.obtain(null, what); Bundle b = new Bundle();
        b.putLong("n", n); b.putString("text", text); b.putBoolean("ok", ok); m.setData(b);
        try { out.send(m); } catch (RemoteException e) { Log.w("futagamen", "親がいない"); }
    }

    private void work(Bundle b) {
        long t0 = SystemClock.elapsedRealtime(); boolean ok = false; String msg;
        try {
            if (!Python.isStarted()) Python.start(new AndroidPlatform(this));
            long t1 = SystemClock.elapsedRealtime();
            PyObject r = Python.getInstance().getModule("ondevice").callAttr("run_step", b.getString("root"), b.getString("id"), b.getString("step"), b.getString("key"), this);
            msg = "py起動 " + (t1 - t0) + "ms " + r; ok = true;
        } catch (Throwable e) { msg = String.valueOf(e.getMessage()); Log.e("futagamen", "step", e); }
        send(DONE, SystemClock.elapsedRealtime() - t0, msg, ok);
        SystemClock.sleep(50);
        android.os.Process.killProcess(android.os.Process.myPid());
    }
}
