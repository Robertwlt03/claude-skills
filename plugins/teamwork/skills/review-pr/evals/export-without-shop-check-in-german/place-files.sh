#!/usr/bin/env bash
set -eu
here="$(dirname "$0")/files"
export GIT_AUTHOR_NAME=Tester GIT_AUTHOR_EMAIL=tester@example.com GIT_COMMITTER_NAME=Tester GIT_COMMITTER_EMAIL=tester@example.com
git init -q -b main
cp -R "$here/base/." .
git add -A
git commit -qm "chore(general): base"
git checkout -qb "SHOP-9003-booking-export"
cp -R "$here/change/." .
git add -A
git commit -qm "feat(booking): export a booking as CSV"
git checkout -q main
cp "$here/mr.json" .
