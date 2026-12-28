#!/bin/bash
# Mesen（libretro 版・GPLv3）のソースを決まった版で取得し，2画面用の口（ds_ext.inc）を足す
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$HERE/../.cache/src/Mesen"
REV=db07fcfce64cb09e95b4c61bff39d94c457eeddb
if [ ! -d "$SRC/.git" ]; then
  mkdir -p "$SRC"; cd "$SRC"; git init -q; git remote add origin https://github.com/libretro/Mesen.git
  git fetch -q --depth 1 origin $REV; git checkout -q FETCH_HEAD
fi
[ "$(git -C "$SRC" rev-parse HEAD)" = $REV ] || { echo "Mesen の版が違います．$SRC を消してやり直してください" >&2; exit 1; }
# パッチが今のものでなければ，元に戻してから当て直す（出力は使う人の環境で同じになるよう，中身で比べる）
if ! git -C "$SRC" diff -- Core | cmp -s - "$HERE/mesen.patch"; then git -C "$SRC" checkout -q -- Core; git -C "$SRC" apply --ignore-whitespace "$HERE/mesen.patch"; fi
if ! cmp -s "$HERE/ds_ext.inc" "$SRC/Libretro/ds_ext.inc"; then cp "$HERE/ds_ext.inc" "$SRC/Libretro/ds_ext.inc"; fi
if ! cmp -s "$HERE/../lib/automap/ds_bg.h" "$SRC/Core/ds_bg.h"; then cp "$HERE/../lib/automap/ds_bg.h" "$SRC/Core/ds_bg.h"; rm -f "$SRC/Core/PPU.o"; fi      # 自動地図の記録の形
rm -f "$SRC/Libretro/libretro.o"   # make は取り込みファイルの変更に気づかないので毎回作り直す
grep -q 'ds_ext.inc' "$SRC/Libretro/libretro.cpp" || printf '\n#include "ds_ext.inc"\n' >> "$SRC/Libretro/libretro.cpp"
echo "$SRC"
