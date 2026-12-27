#!/bin/bash
# Installs the release app on a running emulator and walks through both roles with other.js as the other person. Needs CODE and app-release.apk.
adb install app-release.apk
# A slow test machine makes Android's own home screen freeze, and its warning covers the app. A crash of our app still fails the steps below.
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null
# A real phone reports its position again and again. The emulator only does so when told.
(while sleep 2; do adb emu geo fix 30.1301 -1.9366; done) > /dev/null 2>&1 &
trap 'kill $!' EXIT
# A phone that has just started puts its own home screen over the first app. Wait until ours stays in front.
for _ in 1 2 3 4 5 6; do
  adb shell monkey -p rw.pointme.app -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1; sleep 10
  adb shell dumpsys window | grep -m1 mCurrentFocus | grep -q rw.pointme.app && break
done
mkdir -p shots; bad=0
api="${API_URL:-https://pointme-api-staging.onrender.com}"
for flow in client match worker voice signin; do
  maestro test -e CODE="$CODE" -e API_URL="$api" --debug-output "$RUNNER_TEMP/$flow" "apps/mobile/e2e/$flow.yaml" && continue
  bad=1; echo "== $flow failed"
  adb logcat -d -s ReactNativeJS:V AndroidRuntime:E | tail -40
  adb exec-out uiautomator dump /dev/tty > "$RUNNER_TEMP/last.xml"
  # The repository is public, so a screen that shows the sign-in code is never kept.
  if ! grep -q "$CODE" "$RUNNER_TEMP/last.xml"; then adb exec-out screencap -p > "shots/$flow-last.png"; grep -oE 'text="[^"]+"' "$RUNNER_TEMP/last.xml" | head -40; fi
done
# Only the named pictures, for the same reason.
find . "$RUNNER_TEMP" -name '[0-4][0-9]-*.png' -not -path './node_modules/*' -exec cp -n {} shots/ \;
exit $bad
