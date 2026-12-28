#!/bin/bash
# Installs the release app on a running emulator and walks through both roles with other.js as the other person. Needs CODE and app-release.apk.
adb install app-release.apk
# A slow test machine makes Android's own home screen freeze, and its warning covers the app. A crash of our app still fails the steps below.
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null
# A real phone reports its position again and again. The emulator only does so when told.
(while sleep 2; do adb emu geo fix 30.1301 -1.9366; done) > /dev/null 2>&1 &
geo=$!; node scripts/phone-keys.mjs & keys=$!
trap 'kill $geo $keys' EXIT
# A phone that has just started puts its own home screen over the first app. Wait until ours stays in front.
for _ in 1 2 3 4 5 6; do
  adb shell monkey -p rw.pointme.app -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; sleep 10
  adb shell dumpsys window | grep -m1 mCurrentFocus | grep -q rw.pointme.app && break
done
mkdir -p shots; bad=0
api="${API_URL:-https://pointme-api-staging.onrender.com}"
API_URL="$api" SANDBOX_CODE="$CODE" node scripts/test-client.mjs || exit 1
# Name, file, language, dark or light, network. The end of the journey runs in each language, and in Kinyarwanda on a slow connection.
while read -r flow file language night network <&3; do
  # Only the build of a pull request shows alerts by itself.
  [ "$flow" = alerts ] && [ -z "$API_URL" ] && continue
  adb shell cmd uimode night "$night" > /dev/null
  adb emu network speed "$network" > /dev/null; adb emu network delay "$([ "$network" = full ] && echo none || echo "$network")" > /dev/null
  adb shell input keyevent KEYCODE_WAKEUP; adb shell wm dismiss-keyguard # The flow before may have left the phone locked.
  maestro test -e CODE="$CODE" -e API_URL="$api" -e LANGUAGE="$language" -e MARK="$flow" --debug-output "$RUNNER_TEMP/$flow" "apps/mobile/e2e/$file.yaml" < /dev/null && continue
  bad=1; echo "== $flow failed"
  [ -f api.log ] && grep -E "HTTP|ERROR" api.log | tail -n 15 | cut -c1-300 # What the phone asked the server.
  adb logcat -d -s ReactNativeJS:V AndroidRuntime:E | tail -40
  # Why the app closed, when it did: a native crash, no answer, or closed by Android.
  adb logcat -d -b crash | tail -30; adb logcat -d -s ActivityManager:I libc:F DEBUG:F | grep -E "rw.pointme.app|Fatal|signal" | tail -20
  adb exec-out uiautomator dump /dev/tty > "$RUNNER_TEMP/last.xml"
  # The repository is public, so a screen that shows the sign-in code is never kept.
  if ! grep -q "$CODE" "$RUNNER_TEMP/last.xml"; then adb exec-out screencap -p > "shots/$flow-last.png"; grep -oE 'text="[^"]+"' "$RUNNER_TEMP/last.xml" | head -40; fi
done 3<<'FLOWS'
client client English no full
match match English no full
worker worker English no full
voice voice English no full
language language Français no full
signin signin English no full
staff staff English no full
alerts alerts English no full
end-en end English yes full
end-fr end Français no full
end-rw end Ikinyarwanda no edge
FLOWS
adb logcat -d -b crash | grep -q rw.pointme.app && { echo '== our app crashed'; adb logcat -d -b crash | tail -60; bad=1; }
# Only the named pictures, for the same reason.
find . "$RUNNER_TEMP" -name '[0-4][0-9]-*.png' -not -path './node_modules/*' -exec cp -n {} shots/ \;
exit $bad
