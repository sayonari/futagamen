# Futagamen (フタガメン)

[日本語](README.ja.md)

**An emulator for two-screen Android handhelds: Famicom / NES, Super Famicom / SNES and Game Boy (Color).** The game runs on the upper screen. The lower screen shows something made for that game: a map with your position, enemy HP, item switching by touch, records, and so on. The ROM is never modified; the lower screen reads and writes the memory of the running game.

![Kazemachi Keep: the game on the upper screen, a hand-drawn weather chart on the lower screen](images/kazemachi-play.png)

*The pictures on this page are from* Kazemachi Keep *and* Naraku no Urakata*, original games included with the app.*

**English and Japanese are both built in**, in the browser version and in the APK. It follows your device's language, and you can switch at any time.

**[Website](https://sayonari.github.io/futagamen/en/)** · **[Play in your browser](https://sayonari.github.io/futagamen/play/?lang=en)** (Windows, Mac, Linux; nothing to install; the game and the lower screen can be two separate windows) · **[Download the APK](https://github.com/sayonari/futagamen/releases)**

## What it does

- **Dedicated lower screens for 247 games** (134 Famicom, 57 Super Famicom, 56 Game Boy; the original games and the works by other authors are counted separately). What each one offers differs a lot: some have full maps and touch controls, some only show a few numbers. Each game's page in the app lists its features and what is known to be missing.
- **Seven original games**, ready to play without any ROM of your own: *[Dogra Magra](https://sayonari.github.io/dogra-magra/)* (a Super Famicom RPG of the whole Yumeno Kyusaku novel, in Japanese), *Kazemachi Keep* (tower defense and shooting), *Naraku no Urakata* (stage action), *Horidashi* (digging and exploring), *Zanzo Drive* (side-scrolling shooter), *FamilyBird3* (flap and fly) and *Nanaboshi Session* (a music game where playing well brings in more instruments).
- **25 homebrew games by other authors** (23 Famicom, 2 Game Boy), included unchanged with clear permission. Eleven of them have a lower screen of their own. The Game Boy ones are *Tobu Tobu Girl* and *Tobu Tobu Girl Deluxe*. Each one shows its author and license. See [guests/CREDITS.md](guests/CREDITS.md).
- **Any other ROM** (`.nes`, `.sfc`, `.smc`, `.gb`, `.gbc`) runs too. For Famicom games, the general lower screen **draws a map from the places you have walked**, and has notes, a clock, buttons and a value finder. The map suits scrolling and room-by-room games; it is not useful for puzzle games, and some scenes with moving backgrounds do not come out well.
- Save states, automatic resume, battery saves, fast forward, button mapping, square pixels or 4:3, Japanese and English.
- The app has **no network permission**. Nothing is sent anywhere.

![The eight skies and four bosses of Kazemachi Keep](images/kazemachi-stages.png)

*Naraku no Urakata* (Backstage in the Abyss): the actor fights on the upper screen while you run the stage machinery on the lower one. It can also be shared by two people.

![Upper and lower screens of Naraku no Urakata](images/naraku-duo.png)

![Six plays and their bosses](images/naraku-stages.png)

## Before you start

- **No commercial ROMs are included.** Please dump them yourself from cartridges you own, for example with a cartridge reader that connects to your PC over USB. Please do not use ROMs shared on the internet.
- The maps, pictures and fonts of commercial games are not included either. **The app makes them on your device, from your ROM.**

## Streaming and videos

**Yes, please stream it! You are completely free to use Futagamen in streams and videos.** Live streams, let's plays, clips, articles and screenshots are all fine. No permission needed, and monetized content is fine too. The same goes for our seven original games, including their art and music. Credit is not required, but a link would make us happy.

When you show a commercial game, please follow the rules of the company that owns it. For the included games by other authors, see their own terms in [guests/CREDITS.md](guests/CREDITS.md).

## Install

1. Download the APK from the Releases page and open it on your device. Android asks you to allow installing from that app; allow it once.
2. Start Futagamen. The included games can be played right away.
3. To add your own games, put the `.nes`, `.sfc`, `.smc`, `.gb` or `.gbc` files (or `.zip` files containing them) in any folder on the device or SD card and choose that folder in the app. File names do not matter; games are recognized by their contents (CRC32). **Dedicated lower screens were made for the Japanese versions, and 42 Famicom games also work with the US version** (one revision of each; see the [list](https://sayonari.github.io/futagamen/en/games.html)). Other versions run with the general lower screen.
4. While you are on the game list, the app prepares the maps and pictures one game at a time. Most take seconds; some take several minutes, and the longest took about 20 minutes on an emulator. You can play in the meantime with the general lower screen. Preparation pauses while you play and continues later.

## Devices

Android 11 or later, 64-bit ARM (`arm64-v8a`).

| Device | Status |
|---|---|
| Android emulator with two displays (1200×720 and 960×720, Android 16) | Tested during development |
| Anbernic RG DDS | **Starts on the real device (Android 16), with both screens correct** (0.3.0). Long play is still being checked |
| Other two-screen Android handhelds | Should work if the second screen is visible to apps as an Android display. Not tested |
| One-screen phones and tablets | The screen is split: top and bottom in portrait, left and right in landscape |

If you try it on a real device, a short report (device, Android version, what worked) is very welcome.

## Controls

| Button | While playing | On the list |
|---|---|---|
| D-pad / stick | D-pad | Move |
| A, X | A | A: play or resume. X: search |
| B, Y | B | B: clear the filter. Y: favorite |
| START / SELECT | START / SELECT | START: play from the beginning. SELECT: move between areas |
| R | Fast forward while held | Next filter |
| L | – | Previous filter |
| Back / Home button of the pad | Pause menu (save, load, reset, quit) | – |

Buttons can be changed in Settings. A USB or Bluetooth keyboard also works: arrows, X = A, Z = B, Enter = START, right Shift = SELECT, Esc = menu.

## FAQ

**My game is not recognized.** The dump is probably a different version or has been modified. Such files still run with the general lower screen. The expected CRC32 (without the 16-byte iNES header, or the 512-byte copier header of some Super Famicom files) is in `games/<id>/game.json`.

**Does the lower screen cheat?** Many only read. Some can write, for example to switch weapons by touch; those features do nothing until you use them.

**Can I use my saves from another emulator?** Yes, `.sav` and `.srm` files (0.6.0 and later). Your current save is backed up first.

**Does it work as a RetroArch core?** No. It is a separate app built around modified Mesen, Supafaust and SameBoy cores.

## Build

You need Python 3.10+, Python **3.13** (Chaquopy uses it during the build), JDK 17 or later, and the Android SDK with platform 36, NDK `28.2.13676358` and CMake `3.31.6`. Developed on macOS (Apple silicon); not tested on Linux or Windows.

```sh
python3 -m pip install -r requirements.txt
export JAVA_HOME=/path/to/jdk
export ANDROID_HOME=/path/to/android-sdk
core/build_android.sh          # gets Mesen (fixed commit), applies core/mesen.patch, builds libmesen.so
core/build_sfc.sh android      # Super Famicom (Supafaust)
core/build_gb.sh android       # Game Boy (SameBoy)
tools/apk.sh debug             # android/app/build/outputs/apk/debug/app-debug.apk
```

If `python3.13` is not on your `PATH`, add `buildPython=/path/to/python3.13` to `android/gradle.properties`. For a signed release build, see [CONTRIBUTING.md](CONTRIBUTING.md#release-builds).

To try lower screens on a Mac without a device:

```sh
core/build_mac.sh                     # Super Famicom: core/build_sfc.sh   Game Boy: core/build_gb.sh
cp /path/to/your.nes roms/smb.nes     # roms/<id>.nes, see games/<id>/game.json
python3 tools/make.py smb             # runs the steps, makes dist/themes/…
python3 tools/play.py smb             # open http://localhost:8765/_play
```

## Add a lower screen for another game

A game is one folder: a table of memory addresses, a small JavaScript program that draws the lower screen, and, if needed, a Python script that makes pictures from the ROM. See **[docs/ADD_GAME.en.md](docs/ADD_GAME.en.md)** and [CONTRIBUTING.md](CONTRIBUTING.md).

| Folder | Contents |
|---|---|
| `android/` | The app (Java, a little C++, HTML for its own screens) |
| `web/` | The browser version. `core/build_web.sh` and `core/build_web2.sh`, then `python3 web/builder/tools/fetch_pyodide.py` and `python3 web/build.py` |
| `guests/` | Games by other authors, unchanged, each with its own license |
| `core/` | Scripts to fetch Mesen, Supafaust and SameBoy, and our changes to them |
| `lib/ds.js` | The library every lower screen uses |
| `games/<id>/` | One folder per supported game. `NOTES.md` (Japanese) records addresses and how each was checked |
| `originals/` | The original games, with source (`dogra` is a separate work: ROM and lower screen only, not under the GPL) |
| `tools/` | Build and analysis tools |

## How this was made

**Author: Ryota Nishimura, university faculty / さよなりω (Sayonari ω).** He planned the project, set the direction and made the decisions.

**The work itself was done by AI.** Anthropic's Claude, running in Claude Code, did most of the design, code, memory-address research, lower screens, original games (pictures, music, text), tests and documents. OpenAI's Codex also took part: some of the lower screens, most of the English dictionaries of the lower screens, and reviews of the code. The emulator cores are [Mesen](https://github.com/SourMesen/Mesen), [Supafaust](https://github.com/libretro/supafaust) and [SameBoy](https://github.com/LIJI32/SameBoy), written by people. Addresses were checked by running each game in an emulator and comparing the screen with the values, mostly with automatic tests; nobody has played every game to the end. What was not checked is marked in each `NOTES.md`. There will be mistakes left. If you find one, please open an issue.

## License

Futagamen is free software under the **GNU General Public License, version 3 or later** ([LICENSE](LICENSE)). It contains modified versions of [Mesen](https://github.com/libretro/Mesen) (Copyright © 2014-2019 M. Bibaud, GPLv3), [Supafaust](https://github.com/libretro/supafaust) (Copyright © 2015-2021 Mednafen Team, GPLv2 or later) and [SameBoy](https://github.com/LIJI32/SameBoy) (Copyright © 2015-2026 Lior Halphon, Expat License). All components and notices are in [NOTICE](NOTICE); the full license texts are in [`licenses.txt`](android/app/src/main/assets/licenses.txt) and in the app under Settings.

`profile.json`, `theme.json` and the `updateData` entry point follow the file format of EmuLnk so that lower screens can be used there too. No EmuLnk code is included.

## Trademarks

**Futagamen is free, and will never ask for money.** The app itself is GPLv3. *Dogra Magra* in `originals/dogra/` is a separate work, not under the GPL; see the `LICENSE` there. The games by other authors in `guests/` are separate works under their own licenses, shown in the app and in `guests/CREDITS.md`. **If you sell this app or any part of it, remove the games marked non-commercial (`"nc": true`) first**; see `guests/README.md`. If you are an author and want your game removed, please open an issue and we will take it out.

This is an unofficial fan project. It is not affiliated with, or endorsed by, Nintendo, any game publisher, Anbernic, or the authors of Mesen, Supafaust, SameBoy or EmuLnk. Game titles and product names are trademarks of their owners and are used only to say what the software works with.
