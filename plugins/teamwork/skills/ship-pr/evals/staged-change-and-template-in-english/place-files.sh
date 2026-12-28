#!/usr/bin/env bash
# A repository with a pull request template and one staged change.
set -eu
cp -R "$(dirname "$0")/files/." .
git init -q -b main
git add -A
git -c user.name=Tester -c user.email=tester@example.com commit -qm "feat: add shipping costs"
git switch -qc fix/free-shipping
sed -i.bak 's/total > FREE_FROM/total >= FREE_FROM/' shipping.py && rm shipping.py.bak
git add shipping.py
