#!/usr/bin/env bash
# Builds Scripture-Memory-Master.apk without Gradle (aapt2 + javac + d8 + apksigner).
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-/home/claude/sdk/android-sdk}"
BT="$SDK/build-tools/35.0.0"
JAR="$SDK/platforms/android-34/android.jar"
VER_CODE="${VER_CODE:-1}"; VER_NAME="${VER_NAME:-1.0}"
rm -rf build && mkdir -p build/gen build/classes build/dex build/assets
cp -r www build/assets/www
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml --java build/gen \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$VER_CODE" --version-name "$VER_NAME" \
  -A build/assets build/res.zip
javac -nowarn -g:none -Xlint:-options --release 8 -classpath "$JAR" -d build/classes $(find src build/gen -name '*.java') 2>&1 | grep -v '^Note:\|warning: \[options\]' || true
"$BT/d8" --lib "$JAR" --min-api 24 --output build/dex $(find build/classes -name '*.class')
( cd build/dex && zip -q -j ../base.apk classes.dex )
"$BT/zipalign" -p -f 4 build/base.apk build/aligned.apk
if [ ! -f keystore.jks ]; then
  keytool -genkeypair -keystore keystore.jks -storepass smm-personal -keypass smm-personal -alias smm -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Scripture Memory Master, O=Personal" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks keystore.jks --ks-pass pass:smm-personal --key-pass pass:smm-personal --ks-key-alias smm --out Scripture-Memory-Master.apk build/aligned.apk
"$BT/apksigner" verify --verbose Scripture-Memory-Master.apk | head -5
ls -la Scripture-Memory-Master.apk
