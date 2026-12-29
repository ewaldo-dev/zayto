# Storage failure procedures

Two manual checks for saving a progress file on Android. Run them after changes in
`mobile/modules/zayto-files/`, `progressBackupTransfer.ts`, or `linkedProgressFile.ts`.

Run every block in Git Bash from the repository root, on the emulator of the `device-test` skill.

## Setup

```bash
cd mobile && npm run -s device -- seed mid_phase_1 && cd ..
export MSYS_NO_PATHCONV=1
dev() { adb -s emulator-5554 "$@"; }
DB=/data/data/com.zayto.app/files/SQLite/surayt.db
DL=/sdcard/Download
ui() { dev shell "uiautomator dump /data/local/tmp/ui.xml >/dev/null 2>&1; cat /data/local/tmp/ui.xml"; }
texts() { ui | grep -oE ' text="[^"]+"' | cut -d'"' -f2; }
# Taps the first element whose text or resource-id is exactly $1.
tap() {
  local b
  b=$(ui | grep -oE '<node [^>]*>' | grep -F "=\"$1\"" | head -1 |
    sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/')
  [ -n "$b" ] || { echo "not found: $1"; return 1; }
  set -- $b
  dev shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2)); sleep 2
}
open_backup() {
  dev shell am start -a android.intent.action.VIEW -d zayto://settings/backup com.zayto.app >/dev/null
  sleep 5
}
rescan() {
  dev shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null
}
```

## 1. Full storage while overwriting an existing file

Expected: "Opslaan is niet gelukt", and the old file is byte-for-byte unchanged.

```bash
# An existing, valid export with a known checksum.
dev shell "rm -f $DL/zayto-voortgang* $DL/existing.json"; rescan
open_backup; tap backup-export; tap android:id/button1; sleep 3
dev shell "mv $DL/zayto-voortgang*.json $DL/existing.json"; rescan
BEFORE=$(dev shell md5sum $DL/existing.json)

# Make the next export about 7 MB, larger than the space that will be left.
dev shell am force-stop com.zayto.app
dev shell "sqlite3 $DB \"WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 24000) INSERT INTO srs_cards (item_id, item_type, status, repetitions, interval_days, next_review_at) SELECT 'fill_' || i, 'word', 'review', 3, 6, 1799000000000 FROM n\""
open_backup; sleep 4
tap backup-export; tap existing.json

# Fill the disk as a normal user (root may use reserved blocks) and keep about 4 MB free. One pass
# is not enough: Android clears caches when storage runs low, which frees tens of MB again.
cat <<'SH' | dev shell "cat > /data/local/tmp/fill.sh"
mkdir -p /data/local/tmp/fill && cd /data/local/tmp/fill || exit 1
free_kb() { df -k /data | tail -1 | awk '{print $4}'; }
fallocate -l $(($(free_kb) - 60000))k big
while [ -d /data/local/tmp/fill ]; do
  extra=$(($(free_kb) - 4000))
  [ $extra -gt 1000 ] && dd if=/dev/zero bs=1k count=$extra >> rest 2>/dev/null
  sleep 0.3
done
SH
dev shell "su 2000 sh -c 'nohup sh /data/local/tmp/fill.sh >/dev/null 2>&1 &'"; sleep 8
dev shell "su 2000 df -k /data" | tail -1   # "Available" must be about 4000

tap android:id/button1; tap android:id/button1; sleep 6   # save, then confirm overwriting
texts | grep -E "Opslaan is niet gelukt|Opgeslagen"
[ "$BEFORE" = "$(dev shell md5sum $DL/existing.json)" ] && echo "PASS: unchanged" || echo "FAIL"
```

Clean up:

```bash
dev shell "rm -rf /data/local/tmp/fill /data/local/tmp/fill.sh; rm -f $DL/existing.json"; rescan
cd mobile && npm run -s device -- seed mid_phase_1 && cd ..
```

## 2. Storage provider that stops answering

Expected: a message after about 20 seconds, nothing written afterwards, and the new, empty file is
gone once the provider answers again.

The provider has to stop after the file was created but before Zayto writes to it. That moment
varies, so the block tries several delays.

```bash
dev shell "rm -f $DL/zayto-voortgang*"; rescan
open_backup
cat <<'SH' | dev shell "cat > /data/local/tmp/stall.sh"
R=/data/media/0/Download
P="$(pidof com.android.externalstorage) $(pidof android.process.media)"
i=0
while [ $i -lt 4000 ]; do
  F=$(ls $R | grep "^zayto-voortgang" | head -1)
  [ -n "$F" ] && break
  i=$((i + 1))
done
sleep $1
kill -STOP $P
sleep 2
if dumpsys window | grep mCurrentFocus | grep -q com.zayto.app && [ "$(stat -c %s $R/$F)" = 0 ]; then
  echo "HIT at $1"
  sleep 21
  uiautomator dump /data/local/tmp/ui.xml >/dev/null 2>&1
  grep -oE "Opslaan is niet gelukt|Opgeslagen en gecontroleerd" /data/local/tmp/ui.xml | head -1
  echo "bytes before resume: $(stat -c %s $R/$F)"
  kill -CONT $P
  sleep 5
  echo "files after resume: $(ls $R | grep -c '^zayto-voortgang')"
else
  kill -CONT $P
  echo "MISS at $1"
fi
SH

for delay in 0.03 0.06 0.09 0.12 0.16; do
  texts | grep -qx "Opslaan als bestand" || { dev shell input keyevent 4; sleep 2; }
  dev shell "rm -f $DL/zayto-voortgang*"; rescan
  tap backup-export
  dev shell sh /data/local/tmp/stall.sh $delay > .verify/stall.log 2>&1 &
  sleep 0.7
  tap android:id/button1
  wait $!
  cat .verify/stall.log
  grep -q HIT .verify/stall.log && break
done
```

Pass: `HIT`, "Opslaan is niet gelukt", `bytes before resume: 0`, and `files after resume: 0`.
Only `MISS` lines mean that the moment was not caught: run the loop again.

Clean up: `cd mobile && npm run -s device -- stop`
