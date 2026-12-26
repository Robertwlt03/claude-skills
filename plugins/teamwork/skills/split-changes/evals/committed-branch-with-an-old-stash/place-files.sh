#!/usr/bin/env bash
# A branch with everything committed, an unrelated old stash, and a target that has moved on.
set -eu
cp -R "$(dirname "$0")/files/." .
git init -q -b main
git add -A
git -c user.name=Tester -c user.email=tester@example.com commit -qm "base"
echo "half an idea" >> notes.txt
git -c user.name=Tester -c user.email=tester@example.com stash push -qm "old idea"
git switch -qc feature
sed -i.bak 's/"Total"/"Total (net)"/' report.py && rm report.py.bak
sed -i.bak 's/LIMIT = 10/LIMIT = 25/' paging.py && rm paging.py.bak
git -c user.name=Tester -c user.email=tester@example.com commit -qam "report label and paging limit"
git switch -q main
sed -i.bak 's/SIZE = 1/SIZE = 2/' paging.py && rm paging.py.bak
git -c user.name=Tester -c user.email=tester@example.com commit -qam "page size"
git switch -q feature
