package io.github.sayonari.futagamen;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.database.Cursor;
import android.util.Log;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.*;

/** ゲームの台帳：対応している下画面（assets/packs/index.json），使う人の ROM，保存データ，遊んだ記録 */
final class Library {
    static final class Point { String id, type; int addr, size; }
    static final class Game {
        String id, title, crc = "";   // crc＝実際に使う ROM の中身の指紋（保存先もこれで分ける）
        String sys = "nes"; JSONObject facts = new JSONObject();      // 機種（nes・sfc・gb）と，ROM の見出しから分かったこと（RomKind）
        boolean theme, original; JSONObject info = new JSONObject();
        List<Point> points = new ArrayList<>(); int interval = 6;
        String uri, zipEntry;         // 使う人が選んだフォルダの ROM
        boolean builds; String build = "", base = "", tag = ""; List<String> steps = new ArrayList<>(); int frames; String romName = "", dist = "", file = "";   // 端末の中で素材を作る手順
        boolean assetRom;             // 同梱（オリジナル作品）
        boolean hasRom() { return uri != null || assetRom; }
    }
    interface Progress { void at(int done, String name); }

    final Context ctx; final AssetManager am; final File dir; final SharedPreferences sp;
    volatile Map<String, Game> games = new LinkedHashMap<>();      // 作り直すときは新しい表に差し替える（ほかの係が読んでいる途中で中身が変わらないように）
    private Map<String, String> byCrc = new HashMap<>();

    Library(Context c) {
        ctx = c.getApplicationContext(); am = ctx.getAssets(); dir = ctx.getFilesDir(); sp = ctx.getSharedPreferences("app", 0);
        adopt("tetrisflash_us", "tetris2usa"); reload();
    }
    /** 番号を変えたゲームの，遊んだ記録とお気に入りを1度だけ引き継ぐ（元の値は消さない）．0.3.0〜0.3.1 は北米版テトリス2を tetrisflash_us として登録していた．保存データは ROM の指紋で分けているので，そのまま使える */
    private void adopt(String from, String to) {
        if (sp.getBoolean("moved." + from, false) || !sp.contains("last." + from) && !sp.contains("fav." + from)) return;
        sp.edit().putLong("last." + to, Math.max(sp.getLong("last." + to, 0), sp.getLong("last." + from, 0))).putLong("played." + to, sp.getLong("played." + to, 0) + sp.getLong("played." + from, 0))
            .putBoolean("fav." + to, sp.getBoolean("fav." + to, false) || sp.getBoolean("fav." + from, false)).putBoolean("moved." + from, true).apply();
    }

    // ---- 機種 ----
    /** 機種をまたいで混ざらない指紋の書き方（ファミコンは指紋だけ） */
    private static String tagged(String sys, String crc) { return sys.equals("nes") ? crc : sys + "-" + crc; }
    /** その機種を動かすコアのファイル名 */
    static String coreLib(String sys) { return sys.equals("nes") ? "libmesen.so" : "libcore_" + sys + ".so"; }
    /** コアが入っている機種だけを扱う．SFC・GB のコアを入れない版では，今までどおりファミコンだけになる */
    boolean hasCore(String sys) { return sys.equals("nes") || new File(ctx.getApplicationInfo().nativeLibraryDir, coreLib(sys)).exists(); }
    private boolean wanted(String name) { String l = name == null ? "" : name.toLowerCase(Locale.ROOT), s = RomKind.byName(l); return l.endsWith(".nes") || s != null && hasCore(s); }

    // ---- 小道具 ----
    static final int MAX_ROM = 8 << 20;
    static byte[] readAll(InputStream in) throws IOException { return readAll(in, 64 << 20); }
    /** max を超えたら失敗にする（大きすぎるファイルや細工された ZIP で固まらないように） */
    static byte[] readAll(InputStream in, int max) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) { if (o.size() + n > max) throw new IOException("too large"); o.write(b, 0, n); } return o.toByteArray(); }
    byte[] asset(String p) { try (InputStream in = am.open(p)) { return readAll(in); } catch (IOException e) { return null; } }
    boolean hasAsset(String p) { try { am.open(p).close(); return true; } catch (IOException e) { return false; } }
    static byte[] file(File f) { if (!f.exists()) return null; try (InputStream in = new FileInputStream(f)) { return readAll(in); } catch (IOException e) { return null; } }
    static boolean write(File f, byte[] b) {       // 途中で電源が切れても壊れないよう，別名で書いてから置き換える
        if (b == null) return false;
        File p = f.getParentFile(); if (p != null) p.mkdirs();
        File t = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(b); o.getFD().sync(); } catch (IOException e) { Log.e("futagamen", "write " + f, e); t.delete(); return false; }
        if (!t.renameTo(f)) { Log.e("futagamen", "rename " + f); return false; } return true;
    }
    static String crc(byte[] rom) { return crc(rom, 16); }      // ファミコン：見出し 16 バイトを除く
    static String crc(byte[] rom, int from) { CRC32 c = new CRC32(); c.update(rom, from, rom.length - from); return String.format("%08X", c.getValue()); }
    /** iNES の印があり，プログラムの大きさが 0 でなく，中身がそれに足りている */
    static boolean isNes(byte[] b) {
        if (b == null || b.length <= 16 || b.length > MAX_ROM || b[0] != 'N' || b[1] != 'E' || b[2] != 'S' || b[3] != 0x1A) return false;
        boolean v2 = (b[7] & 0x0C) == 8; int lo = b[4] & 255, hi = v2 ? b[9] & 15 : 0;
        if (hi == 15 || v2 && (b[9] & 0xF0) == 0xF0) return false;      // 指数で書く特殊な大きさは扱わない
        long prg = (hi << 8 | lo) * 16384L; return prg > 0 && b.length - 16 >= Math.min(prg, 16384);
    }

    // ---- 対応表 ----
    private void loadPacks(Map<String, Game> games) {
        try {
            byte[] ix = asset("packs/index.json"); if (ix == null) return;
            byte[] bv = asset("packs/version.txt"); if (bv != null) buildVersion = new String(bv, StandardCharsets.UTF_8).trim();
            JSONArray a = new JSONArray(new String(ix, StandardCharsets.UTF_8));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i); Game g = new Game(); g.id = o.getString("id"); g.title = o.getString("title"); g.info = o;
                g.sys = o.optString("system", "fc"); if (g.sys.equals("fc")) g.sys = "nes"; if (!hasCore(g.sys)) continue; g.theme = o.optBoolean("theme"); g.original = o.optBoolean("original"); g.interval = Math.max(1, Math.min(60, o.optInt("interval", 6)));
                JSONArray ps = o.optJSONArray("points");
                for (int k = 0; ps != null && k < ps.length(); k++) { JSONArray p = ps.getJSONArray(k); Point q = new Point(); q.id = p.getString(0); q.addr = p.getInt(1); q.size = p.getInt(2); q.type = p.getString(3); g.points.add(q); }
                JSONArray cs = o.optJSONArray("crc"); for (int k = 0; cs != null && k < cs.length(); k++) byCrc.put(tagged(g.sys, cs.getString(k)), g.id);
                g.builds = o.optBoolean("builds"); g.build = o.optString("build"); g.frames = o.optInt("frames"); g.romName = o.optString("rom"); g.base = o.optString("base", g.id); g.tag = o.optString("tag"); g.dist = o.optString("dist"); JSONArray ss = o.optJSONArray("steps"); for (int k = 0; ss != null && k < ss.length(); k++) g.steps.add(ss.getString(k));
                g.assetRom = hasAsset("roms/" + g.id + "." + g.sys); if (cs != null && cs.length() > 0) g.crc = cs.getString(0);
                games.put(g.id, g);
            }
        } catch (JSONException e) { Log.e("futagamen", "packs", e); }
    }
    private void loadRomIndex(Map<String, Game> games) {
        byte[] b = file(new File(dir, "roms.json")); if (b == null) return;
        try { JSONArray a = new JSONArray(new String(b, StandardCharsets.UTF_8)); for (boolean first : new boolean[]{true, false}) for (int i = 0; i < a.length(); i++) {      // 1本に2つの指紋があるゲームは，先に書いてある指紋（前から対応していた ROM）を優先する
            JSONObject o = a.getJSONObject(i); String crc = o.optString("crc"), id = byCrc.get(tagged(o.optString("sys", "nes"), crc)); Game g = id == null ? null : games.get(id); if ((g != null && g.crc.equals(crc)) == first) addRom(games, o);
        } } catch (JSONException e) { Log.e("futagamen", "roms", e); }
    }
    private void addRom(Map<String, Game> games, JSONObject o) {
        String sys = o.optString("sys", "nes"); if (!sys.equals("nes")) { addOther(games, o, sys); return; }
        String crc = o.optString("crc"), id = byCrc.get(crc); Game g = id == null ? null : games.get(id); if (g != null && g.uri != null) g = null;      // もう1つの指紋の ROM で埋まっていれば，今までどおり共通の下画面の1本にする
        if (g == null) { g = new Game(); g.id = "rom-" + crc; g.title = o.optString("name").replaceAll("(?i)\\.(nes|zip)$", ""); games.put(g.id, g); }
        if (!g.id.startsWith("rom-")) inherit("rom-" + crc, g.id);
        g.crc = crc; g.file = o.optString("name"); g.uri = o.optString("uri"); g.zipEntry = o.has("entry") ? o.optString("entry") : null;
    }

    /** 前の版では未対応だった ROM：遊んだ記録とお気に入りを引き継ぐ（保存データは ROM の指紋で分けているので，そのまま使える） */
    private void inherit(String r, String id) {
        if (!sp.contains("last." + r) && !sp.contains("fav." + r)) return;
        SharedPreferences.Editor e = sp.edit(); if (!sp.contains("last." + id)) e.putLong("last." + id, sp.getLong("last." + r, 0)).putLong("played." + id, sp.getLong("played." + r, 0)); if (sp.getBoolean("fav." + r, false)) e.putBoolean("fav." + id, true);
        e.remove("last." + r).remove("played." + r).remove("fav." + r).apply();
    }

    /** ファミコン以外の ROM．専用の下画面があるゲーム（packs/index.json の system と crc）でなければ，共通の情報の画面（ui/sys.html）で遊ぶ */
    private void addOther(Map<String, Game> games, JSONObject o, String sys) {
        if (!hasCore(sys)) return; String crc = o.optString("crc"), id = tagged(sys, crc), own = byCrc.get(id); if (own != null && games.get(own).uri != null) own = null; Game g = games.get(own != null ? own : id); if (own != null) inherit(id, own);
        if (g == null) { g = new Game(); g.id = id; g.sys = sys; g.title = o.optString("name").replaceAll("(?i)\\.(sfc|smc|gbc?|zip)$", ""); games.put(id, g); }
        JSONObject f = o.optJSONObject("facts"); if (f != null) g.facts = f; g.crc = crc; g.file = o.optString("name"); g.uri = o.optString("uri"); g.zipEntry = o.has("entry") ? o.optString("entry") : null;
    }

    /** 選んだフォルダの下を全部調べ，ROM の台帳を作り直す（ROM 自体は写さず，場所だけ覚える） */
    private long told;
    void scan(Uri tree, Progress pg) {
        JSONArray out = new JSONArray(); Set<String> seen = new HashSet<>(); Deque<String> q = new ArrayDeque<>(); q.add(DocumentsContract.getTreeDocumentId(tree)); int n = 0;
        while (!q.isEmpty()) {
            String doc = q.poll();
            try (Cursor c = ctx.getContentResolver().query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, doc),
                    new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_SIZE}, null, null, null)) {
                while (c != null && c.moveToNext()) {
                    String id = c.getString(0), name = c.getString(1), mime = c.getString(2); long size = c.getLong(3);
                    if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) { q.add(id); continue; }
                    String l = name == null ? "" : name.toLowerCase(Locale.ROOT); boolean zip = l.endsWith(".zip");
                    if (!wanted(l) && !zip || size > MAX_ROM) continue;
                    Uri u = DocumentsContract.buildDocumentUriUsingTree(tree, id);
                    try {
                        try (InputStream in = ctx.getContentResolver().openInputStream(u)) {
                            if (!zip) add(out, seen, readAll(in, MAX_ROM), name, u, null);
                            else unzip(in, null, (en, b) -> { try { add(out, seen, b, name, u, en); } catch (JSONException ignored) {} });
                        }
                    } catch (Exception e) { Log.w("futagamen", "skip " + name + " " + e); }
                    ++n; long now = android.os.SystemClock.elapsedRealtime(); if (now - told > 200) { told = now; pg.at(n, name); }
                }
            } catch (Exception e) { Log.w("futagamen", "scan " + e); }
        }
        write(new File(dir, "roms.json"), out.toString().getBytes(StandardCharsets.UTF_8));
    }
    /** 試験用：アプリ用フォルダに adb で置いた ROM を登録する */
    void scanDir(File d) { JSONArray out = new JSONArray(); Set<String> seen = new HashSet<>(); File[] fs = d == null ? null : d.listFiles(); if (fs != null) for (File f : fs) try { byte[] b = file(f); if (b != null) add(out, seen, b, f.getName(), Uri.fromFile(f), null); } catch (JSONException ignored) {} write(new File(dir, "roms.json"), out.toString().getBytes(StandardCharsets.UTF_8)); }
    private interface Entry { void at(String name, byte[] rom); }
    /** ZIP の中の .nes（コアがあれば .sfc・.gb なども）を順に渡す．want があればそれだけ．1つの大きさ，数，全部の量に上限を付ける */
    private void unzip(InputStream in, String want, Entry f) throws IOException {
        try (ZipInputStream z = new ZipInputStream(in)) {
            ZipEntry e; int n = 0; long total = 0; byte[] b = new byte[65536];
            while ((e = z.getNextEntry()) != null && ++n <= 2000) {
                boolean take = want != null ? e.getName().equals(want) : wanted(e.getName()); ByteArrayOutputStream o = take ? new ByteArrayOutputStream() : null; int r;
                while ((r = z.read(b)) > 0) { total += r; if (total > 256L << 20) throw new IOException("zip too large"); if (o != null) { if (o.size() + r > MAX_ROM) o = null; else o.write(b, 0, r); } }
                if (o != null) { f.at(e.getName(), o.toByteArray()); if (want != null) return; }
            }
        }
    }
    private void add(JSONArray out, Set<String> seen, byte[] rom, String name, Uri u, String entry) throws JSONException {
        String label = entry != null ? new File(entry).getName() : name;
        if (!isNes(rom)) { addOther(out, seen, rom, label, u, entry); return; } String c = crc(rom); if (!seen.add(c)) return;
        JSONObject o = new JSONObject().put("crc", c).put("name", label).put("uri", u.toString()); if (entry != null) o.put("entry", entry); out.put(o);
    }
    /** ファミコンでない物：拡張子で見当をつけ，中身の見出しが合っていて，コアもあるときだけ登録する */
    private void addOther(JSONArray out, Set<String> seen, byte[] rom, String label, Uri u, String entry) throws JSONException {
        String sys = RomKind.byName(label); if (sys == null || !hasCore(sys)) return; RomKind k = RomKind.of(rom, sys); if (k == null) { Log.w("futagamen", "not a valid rom " + label); return; }
        String c = crc(k.body, 0); if (!seen.add(sys + "-" + c)) return;
        JSONObject o = new JSONObject().put("sys", sys).put("crc", c).put("name", label).put("uri", u.toString()).put("facts", new JSONObject(k.facts).put("title", k.title)); if (entry != null) o.put("entry", entry); out.put(o);
    }
    void reload() { Map<String, Game> m = new LinkedHashMap<>(); byCrc = new HashMap<>(); loadPacks(m); loadRomIndex(m); games = m; }

    /** ROM を読む．登録したときと中身が変わっていたら null（別のゲームの保存と混ざらないように，起動しない） */
    byte[] rom(Game g) {
        byte[][] r = {null};
        if (g.uri != null) try (InputStream in = ctx.getContentResolver().openInputStream(Uri.parse(g.uri))) {
            if (g.zipEntry == null) r[0] = readAll(in, MAX_ROM); else unzip(in, g.zipEntry, (n, b) -> r[0] = b);
        } catch (Exception e) { Log.e("futagamen", "rom", e); }
        else if (g.assetRom) r[0] = asset("roms/" + g.id + "." + g.sys);
        if (!g.sys.equals("nes")) { RomKind k = RomKind.of(r[0], g.sys); if (k == null || !crc(k.body, 0).equals(g.crc)) { Log.w("futagamen", "rom changed " + g.id); return null; } return k.body; }
        if (!isNes(r[0])) return null; String c = crc(r[0]); if (g.crc.isEmpty()) g.crc = c; if (!c.equals(g.crc)) { Log.w("futagamen", "rom changed " + g.id + " " + c); return null; }
        return r[0];
    }

    // ---- 素材 ----
    String buildVersion = "0";
    private String buildKey(Game g) { return g.crc + "/" + g.build; }
    /** 素材がそろっていて，専用の下画面を出せるか */
    boolean ready(Game g) { return g.theme && (!g.builds || hasAsset("gen/" + g.id + "/ok.txt") || sp.getString("gen." + g.id, "").equals(buildKey(g)) && local("gen/" + g.id).isDirectory()); }
    boolean needsBuild(Game g) { return g.theme && g.builds && g.hasRom() && !ready(g) && !sp.getString("genng." + g.id, "").equals(buildKey(g)); }
    void markBuild(Game g, boolean ok) { sp.edit().putString((ok ? "gen." : "genng.") + g.id, buildKey(g)).remove((ok ? "genng." : "gen.") + g.id).commit(); }
    /** ROM を選び直したときなど：前にできなかったものを，もう一度試す */
    void retryBuilds() { android.content.SharedPreferences.Editor e = sp.edit(); for (String k : sp.getAll().keySet()) if (k.startsWith("genng.")) e.remove(k); e.apply(); }

    // ---- 保存 ----
    /** 保存の名前．市販の ROM は中身の指紋だけ（あとの版でそのゲームに対応しても変わらない）．同梱の自作は，直して指紋が変わっても電池保存を引き継げるよう id */
    private static String key(Game g) { return !g.sys.equals("nes") && !g.original && !g.crc.isEmpty() ? tagged(g.sys, g.crc) : g.original || g.info.optBoolean("guest") || g.crc.isEmpty() ? g.id : g.crc; }
    /** 電池保存（端末のバックアップに入る） */
    File saveDir(Game g) { return new File(dir, "save/" + key(g)); }
    /** 途中保存・画面の絵・自動地図．ゲームの絵を含むので，端末のバックアップには入れない */
    File stateDir(Game g) { return local("state/" + key(g)); }
    File stateFile(Game g, int slot) { return new File(stateDir(g), "s" + slot + (g.original ? "-" + g.crc : "") + ".st"); }
    File picture(String id, String name) { Game g = games.get(id); return g == null ? null : new File(stateDir(g), name); }
    /** ROM の写しと作った素材は，端末のバックアップ（クラウド）に入らない場所に置く */
    File local(String p) { return new File(ctx.getNoBackupFilesDir(), p); }
    // 状態の入れ物：印 8 ＋ ROM の指紋 8 ＋ 中身の検算値 8 ＋ 中身．壊れたものや別の ROM のものをコアに渡すと落ちるので，ここで止める
    private static byte[] head(String rom, byte[] s, int off) { CRC32 c = new CRC32(); c.update(s, off, s.length - off); return ("FTGMST2 " + (rom + "        ").substring(0, 8) + String.format("%08X", c.getValue())).getBytes(StandardCharsets.US_ASCII); }
    boolean putState(Game g, int slot, byte[] s) { byte[] h = head(g.crc, s, 0), b = new byte[24 + s.length]; System.arraycopy(h, 0, b, 0, 24); System.arraycopy(s, 0, b, 24, s.length); return write(stateFile(g, slot), b); }
    byte[] getState(Game g, int slot) { byte[] b = file(stateFile(g, slot)); return b == null || b.length < 88 || !Arrays.equals(Arrays.copyOf(b, 24), head(g.crc, b, 24)) ? null : Arrays.copyOfRange(b, 24, b.length); }
    /** 始める前に，前回までの電池保存を1世代ぶん控える．短く壊れていたら控えから戻し，true を返す（元は .bad に残す） */
    boolean keepOld(Game g) {
        boolean back = false; File[] fs = saveDir(g).listFiles((x, n) -> n.startsWith("game.") && !n.endsWith(".old") && !n.endsWith(".tmp") && !n.endsWith(".bad")); if (fs == null) return false;
        for (File f : fs) {
            File o = new File(f.getPath() + ".old"); byte[] b = file(f), p = file(o);
            if (b != null && p != null && b.length < p.length) { write(new File(f.getPath() + ".bad"), b); if (write(f, p)) back = true; }
            else if (!blank(b)) write(o, b);
        }
        return back;
    }
    /** 空，または全部 0．良い控えを，壊れたり消えたりした中身で潰さないための見分け */
    static boolean blank(byte[] b) { if (b == null) return true; for (byte x : b) if (x != 0) return false; return true; }
    /** ほとんど1色の絵（暗転中など）．棚の写真には使わず，撮り直す */
    static boolean blank(int[] px) { if (px == null || px.length == 0) return true; int[] s = px.clone(); java.util.Arrays.sort(s); int best = 0; for (int i = 0, j; i < s.length; i = j) { for (j = i; j < s.length && s[j] == s[i]; ) j++; best = Math.max(best, j - i); } return best > s.length * 0.985; }
    static boolean blank(File f) { Bitmap b = BitmapFactory.decodeFile(f.getPath()); if (b == null) return true; int[] p = new int[b.getWidth() * b.getHeight()]; b.getPixels(p, 0, b.getWidth(), 0, 0, b.getWidth(), b.getHeight()); return blank(p); }
    void putShot(File f, int[] argb) {
        Bitmap b = Bitmap.createBitmap(argb, argb.length == 160 * 144 ? 160 : 256, argb.length == 160 * 144 ? 144 : 240, Bitmap.Config.ARGB_8888); ByteArrayOutputStream o = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.PNG, 100, o); write(f, o.toByteArray());
    }
    JSONArray states(Game g) {
        JSONArray a = new JSONArray(); String id = g.id;
        for (int i = 0; i < 10; i++) { File f = stateFile(g, i); if (f.exists()) try { a.put(new JSONObject().put("slot", i).put("time", f.lastModified()).put("shot", "/state/" + id + "/" + i + ".png?" + f.lastModified())); } catch (JSONException ignored) {} }
        return a;
    }

    String listJson() {
        JSONArray a = new JSONArray(); Set<String> other = new HashSet<>(); for (Game g : games.values()) if (g.info.has("ver") && g.hasRom()) other.add(g.base);
        for (Game g : games.values()) try {
            if (!g.hasRom() && (!g.tag.isEmpty() || other.contains(g.id))) continue;      // 海外版・別の版は，その ROM を持っている人にだけ見せる．別の版だけを持っている人には，基準の版を「ROM がまだ」と並べない
            JSONObject o = new JSONObject().put("id", g.id).put("title", g.title).put("theme", g.theme ? g.id : JSONObject.NULL).put("hasRom", g.hasRom()).put("original", g.original).put("sys", g.sys)
                .put("highlight", g.info.optString("highlight")).put("features", g.info.has("features") ? g.info.getJSONArray("features") : new JSONArray()).put("writes", g.info.optBoolean("writes"))
                .put("kana", g.info.optString("kana")).put("caveats", g.info.has("caveats") ? g.info.getJSONArray("caveats") : new JSONArray())
                .put("last", sp.getLong("last." + g.id, 0)).put("played", sp.getLong("played." + g.id, 0)).put("fav", sp.getBoolean("fav." + g.id, false)).put("ready", ready(g)).put("canResume", stateFile(g, 0).exists());
            for (String k : new String[]{"kind", "titleEn", "highlightEn", "featuresEn", "caveatsEn", "guest", "author", "creditJa", "creditEn", "warnJa", "warnEn", "panelFeatures", "panelFeaturesEn", "vers", "ver"}) if (g.info.has(k)) o.put(k, g.info.get(k));
            File s = new File(stateDir(g), "shot.png");
            o.put("shot", s.exists() ? "/shot/" + g.id + ".png?" + s.lastModified() : g.assetRom && hasAsset("shots/" + g.id + ".png") ? "/shot/" + g.id + ".png" : JSONObject.NULL);
            a.put(o);
        } catch (JSONException ignored) {}
        return a.toString();
    }
}
