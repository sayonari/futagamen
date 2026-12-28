# Adding a lower screen

[日本語](ADD_GAME.md)

A lower screen reads and writes the memory of the running game. The ROM is never changed.
Good examples: `games/smb/` (makes pictures from the ROM, writes to memory) and `games/yoshicookie/` (few materials).

## 1. Setup

```sh
python3 -m pip install -r requirements.txt
core/build_mac.sh                       # core for analysis (macOS)
cp /path/to/your.nes roms/<id>.nes      # your own ROM; ignored by git
```

ROMs, pictures or data taken from them, and screenshots of commercial games never go into the repository. See [CONTRIBUTING.md](../CONTRIBUTING.md).

## 2. Files

```
games/<id>/game.json      { "id", "title", "rom": "<id>.nes", "crc", "profileId", "themeId", "steps", "frames" }
games/<id>/profile.json   table of memory addresses to read
games/<id>/theme/         index.html, style.css, app.js, theme.json, en.js (English dictionary, optional)
games/<id>/build.py       def build(g, theme, rom): makes theme/assets/ (only if needed)
games/<id>/capture_*.py   steps that run the game and take pictures (only if needed)
games/<id>/NOTES.md       addresses, how each was checked, what is missing, sources
```

- `crc`: CRC32 without the 16-byte iNES header, 8 upper-case digits. `python3 -c "import zlib,sys;print('%08X'%zlib.crc32(open(sys.argv[1],'rb').read()[16:]))" your.nes`
- `profileId`: a short upper-case name, the same as `targetProfileId` in `theme.json`
- Add an entry to `docs/status.json` for the text shown in the list (`highlight`, `features`, `caveats`, `writes`)

### profile.json

```json
{ "id": "MYGAME", "name": "My Game (Japan)", "platform": "NES", "gameIds": ["01234567"],
  "dataPoints": [ { "id": "lives", "type": "u8", "size": 1, "addresses": { "default": "0x075A" } } ],
  "extPoints":  [ { "id": "gold", "type": "u16_le", "size": 2, "addresses": { "default": "0x6010" } },
                  { "id": "pal", "type": "bytes", "size": 16, "addresses": { "default": "0x13F00" } } ] }
```

- `dataPoints`: internal RAM (`0x0000`–`0x07FF`)
- `extPoints`: everything above. Cartridge RAM (`0x6000`–`0x7FFF`), the ROM banks visible now (`0x8000`–), and the PPU side with `0x10000` added (tiles `0x10000`–, name tables `0x12000`–, palette `0x13F00`–)
- Types: `u8`, `u16_le`, `u16_be`, `bytes` (arrives as an array of numbers)

## 3. Find addresses

```python
import sys; sys.path.insert(0, "tools")
from nesrun import Nes
nes = Nes(game="<id>")                       # only one per process
nes.run(120); nes.press("start", 5, 30)      # a b start select up down left right
nes.hold("right", "b"); nes.run(60); nes.pad = 0
before = nes.ram                             # copy of the 2 KB RAM (numpy)
nes.poke(0x75A, 9)                           # write to RAM
nes.peek(0x6000, 64); nes.wpoke(0x6010, 1)   # any memory
nes.vpeek(0x3F00, 32); nes.vpoke(0x3F00, 1)  # PPU side
st = nes.save_state(); nes.load_state(st)
nes.screenshot(".cache/<id>/a.png", 2)
```

Save a state, change one thing, compare the memory, repeat. When you have a candidate, write a value and see whether the screen follows. Address lists on the web are useful hints, but versions differ. **Always check the addresses you use in the running game.**

```sh
python3 tools/explore.py <id> out.png "w:120 start:5 w:60 a:5 right:30" [--load name] [--save name]   # run inputs, tile the screens
python3 tools/dis.py <id> <offset in PRG> <CPU address> <lines>                                       # disassemble
```

## 4. Write the lower screen

Everything is built on `lib/ds.js`; the comment at its top lists the functions.

```js
DS.start({
  assets: { font: "assets/font.png" },
  font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV"], daku: "none" },   // which character is where in a 16-column sheet of 8×8 glyphs
  init: function (V) {}, update: function (V, first) {},                      // update runs when values arrive (every 6 frames, about 0.1 s)
  draw: function (g, V, tick) { DS.text("LIVES " + V.lives, 8, 8, "w"); DS.button("add", 8, 24, 80, 20, "+1"); },
  tap: function (id, x, y) { if (id === "add") DS.write(0x75A, DS.V.lives + 1); }
});
```

| Name | What it does |
|---|---|
| `DS.V.<id>` | Values from the address table |
| `DS.text` / `DS.sys` / `DS.sysWrap` | Text in the game's font / the system font / the system font with wrapping |
| `DS.hit(id, x, y, w, h)` | Registers a touch area; touching it calls `tap(id)` |
| `DS.tabs`, `DS.button`, `DS.bar`, `DS.frame`, `DS.rect` | Common parts |
| `DS.load(key, default)` / `DS.save(key, value)` | Keep records |
| `DS.writes([[address, value], …])` | Write. **All writes in one call go in together at the start of the same frame** |
| `DS.ppu(address)` | Address for writing to the PPU side (tiles only in CHR-RAM games) |
| `DS.press("a right", frames)` | Presses the game's buttons |
| `DS.buzz(ms)` | Vibrates the device |
| `DS.ext` | Whether `extPoints`, `DS.ppu` and `DS.press` are available. `true` in the app and in the Mac player |

- Draw in 320×240 coordinates; the result is scaled to the device
- To change how often values arrive, put `"interval": frames` (1–60) in `theme.json`
- Writes to ROM and registers are ignored
- Values arrive at intervals, so detect short events by comparing with the previous values
- **Think about when a write would be harmful.** Writing during a scene change can break the game. Refuse in those cases
- No external scripts, styles or fonts; the app has no network access
- The screen must not stop with an error when the materials have not been made yet

English: Japanese strings are replaced through `theme/en.js`, `window.DS_EN = {"日本語": "English"}`. `#` stands for a number and `{}` for any text. Writing the original strings in English is also fine; they are shown as they are.

## 5. Make materials from the ROM

`build(g, theme, rom)` in `build.py` writes pictures and data to `theme/assets/`. `gamelib.chr_tiles(rom)` gives 8×8 tiles, `gamelib.font_png(…)` makes a font sheet.

If you must run the game to take pictures, put each step in a `capture_*.py` and list them in order in `steps` of `game.json`. **The same scripts run on a Mac and inside the Android app**, so they have to follow a few rules; see [ONDEVICE_BUILD.md](ONDEVICE_BUILD.md) (Japanese, with an English summary at the top).

## 6. Try it

```sh
python3 tools/make.py <id>                                     # assemble into dist/
python3 tools/shot.py <id> out.png 'tab=0' '{"lives":3}'        # draw one picture with made-up values (uses Chrome)
python3 tools/shot.py <id> out.png 'tab=0' '[{"v":{"lives":3}},{"tap":[40,30]}]'   # feed values and touches in order; prints the writes
python3 tools/live.py <id> out.png - "start:5 w:200"            # both screens with real values
python3 tools/play.py <id>                                      # play at http://localhost:8765/_play
```

`tools/harness.js` runs a lower screen without a display, so you can write automatic tests that alternate with the emulator (example: `games/tetris/test_hold.py`).

## 7. Done when

1. `tools/make.py <id>` succeeds from an empty `.cache/<id>/`
2. You have looked at every page and nothing is broken
3. Every address you use was checked in the running game, and `NOTES.md` says how
4. The result of every write was seen in the running game
5. What you did not check is written in `NOTES.md` and `caveats`
