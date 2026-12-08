# Mister Clothing Android trial 0.1

Unpublished Android 8+ APK. Opens https://mister-clothing.vercel.app and shares
the selected photos through Android, without Chromium's Web Share file-count
check. It does not link a WhatsApp account, read contacts, or send automatically.
Choose WhatsApp/WhatsApp Business and recipients in Android/WhatsApp yourself.
WhatsApp can still impose its own limits or omit accompanying text.

## Install and test

1. Transfer `artifacts/android/mister-clothing-trial-0.1.apk` to your Android phone.
2. Open it and allow installation from the app opening the APK when prompted.
3. Launch **Mister Clothing 0.1** and sign in using your normal production account.
   This app has a separate login cookie from Chrome; it contains no password.
4. Select stocks, open Prepare share, wait for photo preparation, then tap Open
   device share. The native bar displays transfer progress and provides Cancel.
5. Choose WhatsApp, choose a test recipient, review, and send. Repeat the
   recipient confirmation when Android opens the next stock group.
6. Test 1, 10, 11, and the actual 59 photos. Confirm each stock's photos form
   one group with only that stock's description, followed by the next stock.
   Also check order, image quality, cancellation/retry, and returning to the app.
7. Test details/collage outputs, expired login, offline reload, and low storage.
   Use Copy description if WhatsApp drops the description.

The APK is debug-signed, for this trial only. Do not distribute it to everyone.
Android System WebView/Chrome must support origin-restricted document-start
injection; update Android System WebView if prompted. No broad storage or
contacts permission is required. Android's chooser does not confirm delivery.

## Architecture and compatibility

The app uses AndroidX WebKit's origin-restricted message listener, with an
additional main-frame and exact HTTPS host check. Unrelated HTTPS links open
outside the app. SSL errors are never bypassed. Credentials stay in WebView's
private cookie store; backup is disabled.

`native-share.js` exposes `G2WAndroidShare` and streams files as sequential,
acknowledged 192 KiB chunks. Native code validates job IDs, stock-group
boundaries and descriptions, file indexes, byte offsets, MIME types, disk space
and final counts before opening the stock share sheets in order.
FileProvider exposes only the dedicated private cache via read-only grants.
Cancelled/incomplete jobs are removed; handed-off files remain for at least
24 hours, with expired jobs cleaned on the next app launch.

To test **without publishing website changes**, the APK includes a narrowly
scoped compatibility handler for the current share modal. It collects the
already-prepared Download images output during a synchronous click, suppresses
actual downloads, and hands those files to Android. This respects the selected
photo-output mode. It does not fetch private data outside the signed-in page.
Future portal versions use the explicit adapter in `src/domain/android-share.ts`
and mark the share button `data-native-share-adapter="0.1"`, bypassing that shim.
The adapter and navigator replacements exist only in the APK's trusted WebView;
ordinary browsers are unaffected. If portal markup changes, retest this trial.

Private preparation progress and transfer diagnostics use the Android log tag
`G2WShare` and console prefix `[G2W Android]`; no photos, captions or URLs are logged.
Debug APK WebView inspection is available at desktop Chrome's `chrome://inspect`.

## Build

Pinned toolchain: JDK 17, Gradle 8.11.1, Android Gradle Plugin 8.9.2,
platform 35/build-tools 35.0.0, AndroidX WebKit 1.12.1. Install the SDK packages
with Android's SDK Manager. No tools or signing secrets belong in Git.

From the repository root, run:

```powershell
powershell -ExecutionPolicy Bypass -File android/build-trial.ps1
```

The script recognizes tools installed at `%LOCALAPPDATA%\G2WAndroidTools`, or
uses `JAVA_HOME` and `ANDROID_HOME`. It runs JVM tests, Robolectric intent/URI
tests, Android lint, builds the APK, and copies it into `artifacts/android/`.
On Windows, the Robolectric intent tests inspect the content-URI list and
permission flags, and separately verify the provider's cache-only configuration.
Opening those URIs from WhatsApp is part of the phone test, not a JVM simulation.
Keep the local debug keystore for installing future trial updates over this
version. A release keystore and production distribution are separate work.
