#!/bin/bash
# Installs the release app on a running emulator and walks through both roles. Needs CODE and app-release.apk.
adb install app-release.apk
# A real phone reports its position again and again. The emulator only does so when told.
(while sleep 2; do adb emu geo fix 30.1301 -1.9366; done) > /dev/null 2>&1 &
trap 'kill $!' EXIT
mkdir -p shots; bad=0
for flow in client worker; do
  maestro test -e CODE="$CODE" --debug-output "$RUNNER_TEMP/$flow" "apps/mobile/e2e/$flow.yaml" && continue
  bad=1; echo "== $flow failed"
  adb logcat -d -s ReactNativeJS:V AndroidRuntime:E | tail -40
  adb exec-out uiautomator dump /dev/tty > "$RUNNER_TEMP/last.xml"
  # The repository is public, so a screen that shows the sign-in code is never kept.
  if ! grep -q "$CODE" "$RUNNER_TEMP/last.xml"; then adb exec-out screencap -p > "shots/$flow-last.png"; grep -oE 'text="[^"]+"' "$RUNNER_TEMP/last.xml" | head -40; fi
done
# Only the named pictures, for the same reason.
find . "$RUNNER_TEMP" -name '[01][0-9]-*.png' -not -path './node_modules/*' -exec cp -n {} shots/ \;
exit $bad
