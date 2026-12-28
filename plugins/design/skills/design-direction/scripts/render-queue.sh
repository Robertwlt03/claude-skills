#!/usr/bin/env bash
# Runs render commands one at a time and lets the computer cool down in between.
#
# Start:  bash render-queue.sh jobs.txt
#         Each line: the file it makes, a tab, the command that makes it. Finished files are
#         skipped, so the same call goes on after a stop. "touch halt" beside jobs.txt ends it
#         after the current picture, also while it waits for the computer to cool down.
# Needs:  bash; on a Mac it also waits while the system reports heat (pmset).
# Prints: one line per picture with its seconds, FAILED for a command that broke off or made no
#         file. What a broken one left is kept as <file>.failed.
set -u
[ $# -eq 1 ] && [ -f "$1" ] || { echo "usage: bash render-queue.sh <jobs.txt>" >&2; exit 2; }
halt="$(dirname "$1")/halt"
failed=0
warm() {  # true while a Mac slows itself down or reports a warning
  command -v pmset > /dev/null || return 1
  pmset -g therm |
    grep -qiE 'CPU_Speed_Limit[[:space:]]*=[[:space:]]*[0-9]{1,2}$|warning level[ =]+[1-9]'
}
stop_if_asked() {
  [ -e "$halt" ] || return 0
  rm -f "$halt"
  echo "halted before $1"
  exit $failed
}
while IFS=$'\t' read -r file job || [ -n "$file" ]; do
  job=${job%$'\r'}
  if [ -z "$file" ] || [ -s "$file" ]; then continue; fi
  stop_if_asked "$file"
  while warm; do
    echo "warm, waiting a minute"
    sleep 60
    stop_if_asked "$file"
  done
  start=$SECONDS
  if nice -n 15 bash -c "$job" < /dev/null > /dev/null 2>&1 && [ -s "$file" ]; then
    took=$((SECONDS - start))
    echo "$file ${took}s"
  else
    took=$((SECONDS - start))
    if [ -e "$file" ]; then mv "$file" "$file.failed"; fi
    echo "FAILED $file"
    failed=1
  fi
  sleep $((took > 5 ? took : 5))
done < "$1"
rm -f "$halt"
exit $failed
