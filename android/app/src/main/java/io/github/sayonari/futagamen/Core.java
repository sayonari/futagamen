package io.github.sayonari.futagamen;

/** 内蔵エミュ（cpp/frontend.cpp）への口．番地の書き方は機種ごと（docs/ADD_GAME.md）．ファミコンは PPU を足すと PPU 側（絵・画面の並び・色） */
final class Core {
    static { System.loadLibrary("futagamen"); }
    static final int PPU = 0x10000;
    /** lib＝使うコア（Library.coreLib）．自動地図の口があるのは libmesen.so だけ */
    static native boolean load(int session, String romPath, String saveDir, String lib);
    static native void unload();
    static native void setPaused(boolean p);
    static native void setSurface(android.view.Surface s, int look);
    static native void setLook(int look);
    static native void setPad(int port, int mask);
    static native void press(int session, int mask, int frames);
    static native void setFast(boolean f);
    /** 巻き戻し：押している間 true．false にすると，その所から続けられる状態になってから戻る */
    static native void setRewind(boolean on);
    /** 巻き戻しのための控えをとるか（切ると控えを捨てる） */
    static native void setRewindOn(boolean on);
    /** 戻したコマ数．戻していなければ -1 */
    static native int rewinding();
    /** [戻れるコマ数, 使っているメモリ（バイト）, 控えにかかる時間の平均, 同じく最大（マイクロ秒）, 状態の大きさ, 控えの間隔（コマ）] */
    static native int[] rewindInfo();
    /** 電池の記憶と時計の大きさ（ファミコン以外） */
    static native int[] batterySize();
    static native void setVolume(int percent);
    static native void reset();
    static native int frames();
    static native int underruns(); static native int[] sound();
    static native void tapSound(String file);      // 試験用
    static native int busyUs();
    static native int drawn();
    static native byte[] peek(int[] ranges);
    static native void poke(int session, int[] list);
    static native byte[] saveState();
    static native boolean loadState(byte[] b);
    static native boolean saveBatteries();
    static native void flushInput();
    /** いまの画面．横 160 の絵（ゲームボーイ）なら長さが 160×144 になる */
    static native int[] frame();
    static native void automapOn(String file);
    static native byte[] automap(boolean full);
    static native void automapDo(int op, int id);
    static native boolean automapSave();
    static native int automapUs();
    private Core() {}
}
