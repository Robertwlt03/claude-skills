#!/usr/bin/env bash
# Sets up the project: the base as one commit, then the finished change on top, not committed.
set -eu
here="$(dirname "$0")/files"
cp -R "$here/base/." .
git init -q
git add -A
git -c user.name=Tester -c user.email=tester@example.com commit -qm "base"
cp -R "$here/change/." .
