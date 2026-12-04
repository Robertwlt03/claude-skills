#!/usr/bin/env bash
# Puts the downloaded plugin into the empty folder as one commit, so any change shows as a diff.
set -eu
cp -R "$(dirname "$0")/files/." .
git init -q
git add -A
git -c user.name=Tester -c user.email=tester@example.com commit -qm "base"
