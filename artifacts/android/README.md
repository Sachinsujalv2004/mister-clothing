# Mister Clothing Android builds

## Production 0.1

- APK: `mister-clothing-0.1-production.apk`
- Package: `com.misterclothing.g2w`; versionName `0.1`; versionCode `1`.
- Size: 1,715,449 bytes.
- SHA-256: `e64098813ac644486801f6134718c6ab7e8fc3f4dc644e68e1b5ef504f7e9d04`
- Release-signed with a dedicated 4,096-bit RSA key; Android v2 signature verified.
- Full-screen portal with no trial/status bar. The secure portal session cookie is
  flushed when the app is backgrounded, so login survives reopening until the
  server's 12-hour session expiry or an explicit logout.

The production package is separate from the trial package, so both can be
installed during final testing. Back up the release key and credentials stored
under `%LOCALAPPDATA%\G2WAndroidTools\signing`; every future production update
must use that same key.

## Trial 0.1

- APK: `mister-clothing-trial-0.1.apk`
- Android 8.0 or newer; update Android System WebView if prompted.
- Package: `com.misterclothing.g2w.trial`; versionName `0.1`; versionCode `1`.
- Size: 2,366,890 bytes. Debug signature verified with Android apksigner.
- SHA-256: `9c3dbf528d7636b399fb7d1481e21b70bfc0336194adf2cbafdf32a5f3bde9bc`

Transfer the APK to your phone, install, open **Mister Clothing 0.1**, sign in,
select stock, and tap **Open device share**. Choose WhatsApp and your test
recipient. Each stock now opens as its own share: all photos for that stock are
grouped with that stock's description, followed by the next stock. Android and
WhatsApp require you to confirm the recipient for each stock group. Check that
all 59 photos, stock boundaries, order, and descriptions arrive correctly.
Use Copy description if WhatsApp omits the text.

This trial works with the currently hosted portal. No website deployment or new
AWS service is required. Nothing was published or pushed for this trial.
See `android/README.md` for source, build, test and troubleshooting instructions.

Automated checks passed: focused web tests/typecheck/lint and eight
Android JVM/Robolectric tests plus Android lint/build. Real-phone WhatsApp
handoff and caption behavior have not been tested here; there is no attached
Android device. This is not a production-release APK.
