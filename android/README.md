# Kurd Tik for Android (WebView shell)

Version 1 of the Android app: a full-screen WebView of https://tik.andam.uk with
camera/microphone for LIVE, file picking for uploads, fullscreen video, system back
navigation, an offline retry page and `https://tik.andam.uk/...` link handling.
Other sites open in the phone's browser.

## Build a signed APK

Needs JDK 17+ and the Android SDK (platform 36, build-tools 36).

1. `echo "sdk.dir=/path/to/android-sdk" > local.properties`
2. Put the release key at `keystore/kurdtik-release.jks` and its passwords in
   `keystore.properties` (both are git-ignored; keep a safe copy — every update
   must be signed with the same key or phones refuse to install it):
   ```
   storeFile=keystore/kurdtik-release.jks
   storePassword=...
   keyAlias=kurdtik
   keyPassword=...
   ```
3. `./gradlew assembleDirectRelease bundlePlayRelease`
4. Two builds, same key and version:
   - `app/build/outputs/apk/direct/release/app-direct-release.apk`: the APK for our site
     (`public/app/kurdtik.apk`) and APKPure, with everything.
   - `app/build/outputs/bundle/playRelease/app-play-release.aab`: the Google Play upload. Its
     user agent carries `KurdTikPlay`, so the web app hides buying coins, resellers and cash out
     (Google Play allows only its own billing for digital items).

In Play Console choose to use your own app signing key (upload this same key), so the Play app
and the APK from our site can update each other.

For each new release raise `versionCode` (and `versionName`) in `app/build.gradle`.
