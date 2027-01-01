package io.github.sayonari.futagamen;

import java.util.Arrays;

/** 電池の記憶（.sav／.srm）の形．ほかのエミュレータや吸い出し機とやり取りする形と，このアプリの中の形をつなぐ．Android の部品を使わない（tests/rewind/ で試験）
 *  ファミコン・スーパーファミコン：電池 RAM の中身そのもの．
 *  ゲームボーイ：電池 RAM の中身．時計つき（MBC3）は末尾に時計が 48 バイト（古い物は 44）付く．BGB・VBA-M・mGBA・SameBoy などで共通の形：
 *    秒・分・時・日・日の上位 を 4 バイトずつ，続けて「読み取った値」を同じ並びで，最後にその時刻（1970年からの秒数．8 バイト，古い物は 4 バイト）
 *  このアプリの中では，時計は SameBoy の並び（32 バイト）で game.rtc に持つ：今の値 5，読み取った値 5，空き 6，時刻 8，端数 4，ほか 4 */
final class SaveForm {
    static final int RTC = 32, TAIL = 48, TAIL_OLD = 44;
    private static final long OLDEST = 852076800L;      // 1997-01-01．時計つきのゲームはこれより新しい
    final byte[] ram, rtc;                               // rtc＝時計（無ければ null）
    private SaveForm(byte[] ram, byte[] rtc) { this.ram = ram; this.rtc = rtc; }

    /** 読みこむ．size＝このゲームの電池 RAM の大きさ，clock＝時計つき（MBC3）か，now＝いまの時刻（秒）．大きさが合わなければ null */
    static SaveForm read(byte[] f, int size, boolean clock, long now) {
        if (f == null || size < 0 || size == 0 && !clock) return null; int t = f.length - size;
        if (t == 0 && size > 0) return new SaveForm(f.clone(), null);
        if (!clock || t != TAIL && t != TAIL_OLD) return null;
        byte[] r = new byte[RTC]; for (int i = 0; i < 10; i++) r[i] = f[size + i * 4]; long at = le(f, size + 40, t - 40);
        if (at < OLDEST || at > now + 86400) { at = now; r[4] |= (byte) 0x80; }      // あり得ない時刻：ゲームに「時計を合わせ直して」と伝える（SameBoy と同じ扱い）
        else if (at > now) at = now;                                                  // 端末どうしの時計の小さなずれ
        put(r, 16, at, 8); return new SaveForm(Arrays.copyOf(f, size), r);
    }
    /** 書き出す．rtc が無ければ，電池 RAM の中身だけ */
    static byte[] write(byte[] ram, byte[] rtc) {
        if (rtc == null || rtc.length < 24) return ram.clone(); byte[] o = Arrays.copyOf(ram, ram.length + TAIL);
        for (int i = 0; i < 10; i++) o[ram.length + i * 4] = rtc[i]; System.arraycopy(rtc, 16, o, ram.length + 40, 8); return o;
    }
    private static long le(byte[] b, int at, int n) { long v = 0; for (int i = 0; i < n; i++) v |= (long) (b[at + i] & 255) << 8 * i; return v; }
    private static void put(byte[] b, int at, long v, int n) { for (int i = 0; i < n; i++) b[at + i] = (byte) (v >> 8 * i); }
}
