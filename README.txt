Scripture Memory Master 1.0 (source)

Rebuild: needs JDK 17+ and the Android SDK (platform android-34, build-tools 35.0.0). Edit paths at the top of build.sh, then run ./build.sh.
The web app lives in www/ (plans.js lists the verse plans; kjv.js and bsb.js hold the Bible text).
keystore.jks is the signing key. Keep it: a phone only accepts an update if it is signed with the same key.

Signing key: keystore.jks is not stored in this repository. Keep your copy from the source zip next to build.sh; without it build.sh makes a new key, and phones will refuse to update over an app signed with the old one.
