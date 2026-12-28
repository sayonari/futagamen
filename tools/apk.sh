#!/bin/bash
# APK を組み立てる： tools/apk.sh [debug|release]
# 要るもの：JAVA_HOME，ANDROID_HOME（または android/local.properties の sdk.dir），先に core/build_android.sh
set -e
cd "$(dirname "$0")/.."; T=${1:-debug}
[ -f .cache/core/android/arm64-v8a/libmesen.so ] || { echo "先に core/build_android.sh を実行してください / run core/build_android.sh first" >&2; exit 1; }
"${PYTHON:-python3}" tools/pack_app.py
cd android
case "$T" in debug) ./gradlew assembleDebug;; release) ./gradlew assembleRelease;; *) echo "debug か release" >&2; exit 1;; esac
ls -la app/build/outputs/apk/"$T"/*.apk
