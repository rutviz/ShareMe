# ShareMe for Android TV

Lightweight receiver app: fullscreen WebView around
https://rutviz.github.io/shareme/ with native intent routing
(YouTube/Netflix/Prime/Spotify open in their TV apps),
keep-awake, D-pad friendly, KEEP ALWAYS by default.

Build: GitHub Actions workflow `android.yml` produces a debug APK
artifact on every push touching `android/`. Sideload on TCL/Android TV
via USB or a downloader app. Play Store release later.
