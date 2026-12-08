#!/usr/bin/env bash
# Builds the signed Mister Clothing release (AAB for Google Play + APK) on macOS/Linux.
# The upload key lives in artifacts/android/signing/ (git-ignored). BACK IT UP: losing it
# means you cannot publish updates until Google resets the upload key.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"
VERSION="1.0"
SIGNING="$ROOT/artifacts/android/signing"
KEY="$SIGNING/mister-clothing-release.p12"
CREDS="$SIGNING/mister-clothing-release.json"

export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 17 2>/dev/null || echo /opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home)}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
[ -x "$JAVA_HOME/bin/java" ] || { echo "Set JAVA_HOME to a JDK 17"; exit 1; }
[ -d "$ANDROID_HOME/platforms/android-36" ] || { echo "Set ANDROID_HOME to an Android SDK with platform 36"; exit 1; }

mkdir -p "$SIGNING"; chmod 700 "$SIGNING"
if [ ! -f "$KEY" ]; then
  PASS="$(openssl rand -hex 32)"
  "$JAVA_HOME/bin/keytool" -genkeypair -storetype PKCS12 -keystore "$KEY" -storepass "$PASS" -keypass "$PASS" \
    -alias mister-clothing -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=Mister Clothing, O=Mister Clothing, C=IN"
  printf '{"storePassword":"%s","keyPassword":"%s"}\n' "$PASS" "$PASS" > "$CREDS"
  chmod 600 "$KEY" "$CREDS"
fi
PASS="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["storePassword"])' "$CREDS")"
export G2W_RELEASE_KEYSTORE="$KEY" G2W_RELEASE_STORE_PASSWORD="$PASS" G2W_RELEASE_KEY_PASSWORD="$PASS" G2W_RELEASE_KEY_ALIAS="mister-clothing"

./gradlew --no-daemon --console=plain :app:testReleaseUnitTest :app:testAssistedUnitTest :app:lintRelease :app:assembleRelease :app:bundleRelease

OUT="$ROOT/artifacts/android"
"$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --print-certs app/build/outputs/apk/release/app-release.apk
cp app/build/outputs/apk/release/app-release.apk "$OUT/mister-clothing-$VERSION-production.apk"
cp app/build/outputs/bundle/release/app-release.aab "$OUT/mister-clothing-$VERSION-production.aab"
shasum -a 256 "$OUT/mister-clothing-$VERSION-production.aab" "$OUT/mister-clothing-$VERSION-production.apk"
