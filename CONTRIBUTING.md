# Contributing

[日本語](CONTRIBUTING.ja.md)

Bug reports, fixes, reports from real devices, and new lower screens are all welcome.

## Never put these in the repository, issues or pull requests

- ROMs (`.nes`, `.fds` and so on), or links to places that offer them
- **Anything taken out of a ROM**: pictures, fonts, maps, music, dialogue, tables of names or enemy data. Make them with `games/<id>/build.py`, which reads the user's own ROM
- Save states and memory dumps (`.st`, `.sav`), and screenshots of commercial games
- Text or tables copied from guide sites. Read them for facts, write in your own words, and list the source in `NOTES.md`
- Code whose license does not fit GPLv3 or later

What is fine: memory addresses, descriptions of formats, short names needed to use the game (weapon names, for example), and explanations you wrote yourself.

## Finding addresses

1. Start the game with `tools/nesrun.py`, save a state, change one thing (lose a life, pick up an item), and compare the memory before and after.
2. Narrow it down with values you know: lives, digits of the score, coordinates.
3. **Write a different value to the address and see that the screen changes as expected.** Address lists on the web are a hint, not a proof; versions differ.
4. Put the address and how you checked it in `NOTES.md`. If you could not check it, write "unverified" (未検証).

The full steps are in [docs/ADD_GAME.en.md](docs/ADD_GAME.en.md).

## Before a pull request

- `python3 tools/make.py <id>` succeeds from an empty `.cache/<id>/`
- You have looked at every page of the lower screen, for example with `tools/shot.py`
- If the lower screen writes to memory, you have checked in the running game that the write does what you intended, and that it refuses to write when it would be harmful
- `python3 tools/i18n.py check <id>` shows no missing English text, if you can write English. If not, say so; someone can add it
- Say what you checked and what you did not. "Not tested" is a perfectly good sentence
- If you used AI, say so. You are responsible for checking the result

Your contribution is licensed under GPLv3 or later, like the rest of the project.

## Reporting a bug

Please give the device, Android version, app version, the game and its CRC32, and what you did. Describe the game's screen in words rather than attaching a screenshot of a commercial game. Never attach the ROM.

## Release builds

Create a signing key once and keep it safe: **an update signed with a different key cannot be installed over the old app.**

```sh
keytool -genkeypair -v -keystore futagamen.jks -alias futagamen -keyalg RSA -keysize 4096 -validity 10000
```

Write `android/keystore.properties` (ignored by git):

```
storeFile=/path/to/futagamen.jks
storePassword=…
keyAlias=futagamen
keyPassword=…
```

Then run `tools/apk.sh release`. Without this file, the release APK is left unsigned and cannot be installed as it is.
