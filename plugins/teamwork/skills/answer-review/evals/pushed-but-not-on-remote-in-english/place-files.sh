#!/usr/bin/env bash
set -eu
here="$(dirname "$0")/files"
export GIT_AUTHOR_NAME=Tester GIT_AUTHOR_EMAIL=tester@example.com GIT_COMMITTER_NAME=Tester GIT_COMMITTER_EMAIL=tester@example.com
git init -q -b main
cp -R "$here/base/." .
git add -A
git commit -qm "chore(general): base"
git init -q --bare .remote.git
git remote add origin "$PWD/.remote.git"
git checkout -qb "SHOP-9008-label"
git push -q origin SHOP-9008-label
cp -R "$here/change/." .
git add src
git commit -qm "fix(label): escape the name"
cp "$here/threads.json" .
