package io.github.sayonari.futagamen;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

/** 電池の記憶（ゲームの中でセーブした記録）の取り込み・書き出しと，その前の控え．
 *  どれもコアや保存のファイルを触るので，裏の係（MainActivity.io）から，ゲームを動かしていないときにだけ呼ぶ */
final class Saves {
    static final int MAX = 1 << 20; private static final int KEEP = 10;      // 読むファイルの上限と，ゲームごとに残す控えの数
    /** このゲームの電池の記憶．name＝いちばんの記録のファイル名（game.sav など．無いゲームは null），size＝大きさ，clock＝時計つきのゲームボーイか */
    static final class Box { String name; int size; boolean clock; }
    private final Library lib; Saves(Library lib) { this.lib = lib; }

    /** コアに ROM を渡して，電池の記憶の大きさを聞く．空の場所で動かすので，今の記録には触らない．ROM が読めなければ null */
    Box ask(Library.Game g) {
        byte[] rom = lib.rom(g); if (rom == null) return null; File d = lib.local("probe"), rf = lib.local("rom/game." + g.sys); wipe(d); d.mkdirs(); Box b = new Box();
        try {
            if (!Library.write(rf, rom) || !Core.load(-1, rf.getPath(), d.getPath(), Library.coreLib(g.sys))) return null;
            if (g.sys.equals("nes")) {      // Mesen は，持っている物を全部ファイルに書く
                Core.saveBatteries(); File[] fs = d.listFiles((x, n) -> n.startsWith("game.") && !n.endsWith(".tmp")); if (fs != null) for (File f : fs) if (b.name == null || f.getName().equals("game.sav")) { b.name = f.getName(); b.size = (int) f.length(); }
            } else { int[] n = Core.batterySize(); int k = g.sys.equals("gb") && rom.length > 0x147 ? rom[0x147] & 255 : 0; b.clock = n[1] > 0 && (k == 0x0F || k == 0x10); b.size = n[0]; if (n[0] > 0 || b.clock) b.name = "game.srm"; }
        } finally { Core.unload(); wipe(d); }
        return b;
    }
    private static void wipe(File d) { File[] fs = d.listFiles(); if (fs != null) for (File f : fs) { if (f.isDirectory()) wipe(f); f.delete(); } }

    // ---- 今の記録 ----
    private File[] now(Library.Game g) { File[] fs = lib.saveDir(g).listFiles((x, n) -> n.startsWith("game.") && !n.endsWith(".old") && !n.endsWith(".tmp") && !n.endsWith(".bad")); return fs == null ? new File[0] : fs; }
    private static boolean copy(File a, File b) { byte[] x = Library.file(a); if (x == null || !Library.write(b, x)) return false; b.setLastModified(a.lastModified()); return true; }

    // ---- 控え：no_backup/saveback/<ゲーム>/<時刻>/ に，電池の記憶と「つづきから」をまるごと写す ----
    private File backDir(Library.Game g) { return lib.local("saveback/" + lib.saveDir(g).getName()); }
    private File[] backs(Library.Game g) { File[] ds = backDir(g).listFiles((x, n) -> n.matches("[0-9]+") && new File(new File(x, n), "info.json").exists()); if (ds == null) return new File[0]; Arrays.sort(ds, (a, b) -> Long.compare(Long.parseLong(b.getName()), Long.parseLong(a.getName()))); return ds; }
    /** 今の記録を控える．1つでも写せなければ false（そのときは何も変えないこと） */
    private boolean back(Library.Game g, String why) {
        long t = System.currentTimeMillis(); File d; do d = new File(backDir(g), "" + t++); while (d.exists()); if (!d.mkdirs()) return false; long when = 0; int size = -1; boolean ok = true;
        for (File f : now(g)) { ok &= copy(f, new File(d, f.getName())); if (!f.getName().equals("game.rtc")) { when = Math.max(when, f.lastModified()); size = Math.max(size, 0) + (int) f.length(); } }
        File s = lib.stateFile(g, 0), p = new File(lib.stateDir(g), "s0.png"); if (s.exists()) ok &= copy(s, new File(d, "s0.st")); if (p.exists()) copy(p, new File(d, "s0.png"));
        try { ok = ok && Library.write(new File(d, "info.json"), new JSONObject().put("why", why).put("time", when).put("size", size).put("cont", s.exists()).put("crc", g.crc).toString().getBytes(StandardCharsets.UTF_8)); } catch (JSONException e) { ok = false; }      // これが書けて，はじめて控えとして数える
        if (!ok) { wipe(d); d.delete(); return false; }
        File[] all = backs(g); for (int i = KEEP - 1; i < all.length - 1; i++) { wipe(all[i]); all[i].delete(); }      // いちばん初めの控えは，いつまでも残す
        return true;
    }
    /** 「つづきから」は，その時の電池の記憶ごと戻ってしまうので外す（控えには入っている） */
    private void dropCont(Library.Game g) { lib.stateFile(g, 0).delete(); new File(lib.stateDir(g), "s0.png").delete(); }

    /** 取り込む．先に今の記録を控える．返り値は null＝できた，それ以外は出す文の名前 */
    String take(Library.Game g, Box b, SaveForm f) {
        if (!back(g, "in")) return "sv_nospace"; dropCont(g); File d = lib.saveDir(g); d.mkdirs(); boolean ok = f.ram.length == 0 || Library.write(new File(d, b.name), f.ram); if (ok && f.rtc != null) ok = Library.write(new File(d, "game.rtc"), f.rtc);
        if (!ok) { File[] all = backs(g); if (all.length > 0) put(g, all[0]); return "sv_nospace"; }
        return null;
    }
    /** 控えに戻す．戻す前の記録も控えるので，やり直せる */
    String restore(Library.Game g, String id) {
        File d = new File(backDir(g), id); if (!id.matches("[0-9]+") || !new File(d, "info.json").exists()) return "sv_noback";
        Map<String, byte[]> keep = new LinkedHashMap<>(); for (File f : files(d)) keep.put(f.getName(), Library.file(f));      // 控えの整理で消えても戻せるよう，先に読んでおく
        if (keep.containsValue(null)) return "sv_noback"; if (!back(g, "re")) return "sv_nospace"; File prev = backs(g)[0];
        if (!d.exists()) { d.mkdirs(); for (Map.Entry<String, byte[]> e : keep.entrySet()) Library.write(new File(d, e.getKey()), e.getValue()); boolean ok = put(g, d); wipe(d); d.delete(); if (ok) return null; } else if (put(g, d)) return null;
        put(g, prev); return "sv_nospace";
    }
    private static File[] files(File d) { File[] fs = d.listFiles((x, n) -> !n.equals("info.json") && !n.endsWith(".tmp")); return fs == null ? new File[0] : fs; }
    private boolean put(Library.Game g, File d) {
        dropCont(g); for (File f : now(g)) if (!new File(d, f.getName()).exists()) f.delete(); boolean ok = true;
        for (File f : files(d)) ok &= copy(f, f.getName().equals("s0.st") ? lib.stateFile(g, 0) : f.getName().equals("s0.png") ? new File(lib.stateDir(g), "s0.png") : new File(lib.saveDir(g), f.getName()));
        return ok;
    }
    /** 書き出す中身．まだ記録が無ければ null */
    byte[] give(Library.Game g, Box b) { byte[] r = Library.file(new File(lib.saveDir(g), b.name)), t = b.clock ? Library.file(new File(lib.saveDir(g), "game.rtc")) : null; if (r == null && b.size == 0 && t != null) r = new byte[0]; return r == null ? null : SaveForm.write(r, t); }

    /** 画面に出す中身 */
    JSONObject info(Library.Game g, Box b) throws JSONException {
        JSONObject o = new JSONObject().put("id", g.id).put("ok", b != null).put("size", b == null || b.name == null ? 0 : Math.max(b.size, b.clock ? 1 : 0)).put("clock", b != null && b.clock); JSONArray a = new JSONArray();
        if (b != null && b.name != null) { File f = new File(lib.saveDir(g), b.name); if (f.exists()) o.put("time", f.lastModified()); }
        for (File d : backs(g)) { byte[] j = Library.file(new File(d, "info.json")); if (j != null) a.put(new JSONObject(new String(j, StandardCharsets.UTF_8)).put("key", d.getName())); }
        return o.put("backs", a).put("ext", g.sys.equals("sfc") ? ".srm" : ".sav");
    }
    /** 書き出すときのファイル名．ROM の名前（ほかのエミュレータが同じ名前を探すため）．無ければ題名 */
    static String fileName(Library.Game g) { String n = g.file.isEmpty() ? g.title : g.file.replaceAll("\\.[A-Za-z0-9]{2,4}$", ""); return n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim() + (g.sys.equals("sfc") ? ".srm" : ".sav"); }
}
