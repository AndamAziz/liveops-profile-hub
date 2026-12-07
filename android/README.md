# Kurd Tik for Android (WebView shell)

Version 1 of the Android app: a full-screen WebView of https://tik.andam.uk with
camera/microphone for LIVE, file picking for uploads, fullscreen video, system back
navigation, an offline retry page and `https://tik.andam.uk/...` link handling.
Other sites open in the phone's browser.

## Build a signed APK

Needs JDK 17+ and the Android SDK (platform 35, build-tools 35).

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
3. `./gradlew assembleRelease`
4. The APK is `app/build/outputs/apk/release/app-release.apk`.

For each new release raise `versionCode` (and `versionName`) in `app/build.gradle`.
