package io.github.sayonari.futagamen;

import java.util.*;

/** スーパーファミコン（sfc）とゲームボーイ・カラー（gb）の ROM を，見出しの中身で確かめる．ファミコンは Library.isNes が受け持ち，ここには来ない．
 *  Android の部品を使わないので，PC だけで試験できる（tests/multi/）．ROM の中のロゴの絵は照合に使わず，写しも持たない */
final class RomKind {
    static final String SFC = "sfc", GB = "gb";
    static final int MAX = 8 << 20;

    final String sys; final byte[] body;                              // body＝コピー機の見出し（512 バイト）を除いた中身．指紋もコアへ渡すのもこちら
    final String title; final Map<String, Object> facts = new LinkedHashMap<>();      // 下画面に出す事実（文字・数・真偽だけ）
    private RomKind(String sys, byte[] body, String title) { this.sys = sys; this.body = body; this.title = title; }

    /** ファイル名から機種の見当をつける．違えば null */
    static String byName(String name) {
        String l = name == null ? "" : name.toLowerCase(Locale.ROOT);
        return l.endsWith(".sfc") || l.endsWith(".smc") ? SFC : l.endsWith(".gb") || l.endsWith(".gbc") ? GB : null;
    }
    /** その機種の ROM と認められなければ null */
    static RomKind of(byte[] file, String sys) { return file == null || sys == null ? null : sys.equals(SFC) ? sfc(file) : sys.equals(GB) ? gb(file) : null; }

    private static int u8(byte[] b, int i) { return b[i] & 255; }
    private static int u16(byte[] b, int i) { return u8(b, i) | u8(b, i + 1) << 8; }
    private static long sum(byte[] b, int from, int to) { long s = 0; for (int i = from; i < to; i++) s += b[i] & 255; return s; }

    // ---- ゲームボーイ ----
    private static RomKind gb(byte[] b) {
        if (b.length < 0x8000 || b.length > MAX) return null;
        int x = 0; for (int i = 0x134; i <= 0x14C; i++) x = x - u8(b, i) - 1 & 255;
        if (x != u8(b, 0x14D)) return null;                           // 見出しの検算値．実機もここが違うと起動しない
        int size = u8(b, 0x148); if (size > 8 || b.length < 0x8000 << size) return null;      // 途中で切れたファイル
        int color = u8(b, 0x143), end = (color & 0x80) != 0 ? 0x143 : 0x144; StringBuilder t = new StringBuilder();
        for (int i = 0x134; i < end && b[i] != 0; i++) t.append(u8(b, i) >= 0x20 && u8(b, i) < 0x7F ? (char) u8(b, i) : ' ');
        RomKind k = new RomKind(GB, b, t.toString().trim()); int[] ram = {0, 2, 8, 32, 128, 64}; int r = u8(b, 0x149);
        k.facts.put("color", color == 0xC0 ? "only" : (color & 0x80) != 0 ? "both" : "no");
        k.facts.put("romKB", 32 << size); k.facts.put("ramKB", r < ram.length ? ram[r] : 0); k.facts.put("mapper", String.format(Locale.ROOT, "$%02X", u8(b, 0x147)));
        k.facts.put("region", u8(b, 0x14A) == 0 ? "jp" : "other");
        k.facts.put("checksum", (sum(b, 0, b.length) - u8(b, 0x14E) - u8(b, 0x14F) & 0xFFFF) == (u8(b, 0x14E) << 8 | u8(b, 0x14F)));      // 実機は見ないので，違っても断らない
        return k;
    }

    // ---- スーパーファミコン ----
    private static final int[] AT = {0x7FC0, 0xFFC0, 0x40FFC0}; private static final String[] MAP = {"LoROM", "HiROM", "ExHiROM"};
    private static RomKind sfc(byte[] f) {
        int off = f.length % 1024 == 512 ? 512 : 0, n = f.length - off; if (n < 0x8000 || n > MAX) return null;
        byte[] b = off == 0 ? f : Arrays.copyOfRange(f, off, f.length); int best = -1, score = 4;      // 5 点に届かなければ認めない
        for (int i = 0; i < AT.length; i++) { int s = AT[i] + 0x40 > n ? -1 : score(b, AT[i], i); if (s > score) { score = s; best = i; } }
        if (best < 0) return null;
        int h = AT[best]; StringBuilder t = new StringBuilder(); for (int i = h; i < h + 21; i++) { int c = u8(b, i); t.append(c >= 0x20 && c < 0x7F ? (char) c : c >= 0xA1 && c <= 0xDF ? (char) (0xFF61 + c - 0xA1) : ' '); }
        RomKind k = new RomKind(SFC, b, t.toString().trim()); int ram = u8(b, h + 0x18), reg = u8(b, h + 0x19), type = u8(b, h + 0x16); boolean pal = reg >= 2 && reg <= 12;
        k.facts.put("mapper", best == 0 && (u8(b, h + 0x15) & 15) == 1 ? MAP[1] : MAP[best]);      // 上半分を先に並べた古い写しは，HiROM なのに見出しが LoROM の場所にある
        k.facts.put("romKB", n / 1024); k.facts.put("ramKB", ram == 0 || ram > 9 ? 0 : 1 << ram);
        k.facts.put("region", reg == 0 ? "jp" : pal ? "pal" : "other"); k.facts.put("chip", (type & 15) >= 3 ? chip(type >> 4) : "");
        Boolean ck = checksum(b, u16(b, h + 0x1E)); if (ck != null) k.facts.put("checksum", ck);
        return k;
    }
    private static String chip(int hi) { switch (hi) { case 0: return "DSP"; case 1: return "Super FX"; case 2: return "OBC1"; case 3: return "SA-1"; case 4: return "S-DD1"; case 5: return "S-RTC"; default: return "?"; } }
    /** 見出しらしさ．起動の番地が ROM を指していなければ -1 */
    private static int score(byte[] b, int h, int kind) {
        if (u16(b, h + 0x3C) < 0x8000) return -1;
        int s = 0, mode = u8(b, h + 0x15), low = mode & 15, size = u8(b, h + 0x17);
        if ((u16(b, h + 0x1C) ^ u16(b, h + 0x1E)) == 0xFFFF) s += 4;
        if ((mode & 0xE0) == 0x20 && (kind == 0 ? low == 0 || low == 2 || low == 3 : kind == 1 ? low == 1 || low == 10 : low == 5)) s += 3;
        if (size >= 5 && size <= 13) s++;
        boolean text = true; for (int i = h; i < h + 21; i++) { int c = u8(b, i); if (c < 0x20 || c == 0x7F) text = false; }
        return text ? s + 1 : s;
    }
    /** 中身の検算．2 のべき乗でない大きさは，余りを繰り返して数える．数え方を決められない大きさは null */
    private static Boolean checksum(byte[] b, int want) {
        int p = Integer.highestOneBit(b.length), r = b.length - p; if (r != 0 && p % r != 0) return null;
        long s = sum(b, 0, p); if (r != 0) s += sum(b, p, b.length) * (p / r); return (s & 0xFFFF) == want;
    }
}
