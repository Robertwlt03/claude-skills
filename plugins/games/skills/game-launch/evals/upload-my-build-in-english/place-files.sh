#!/usr/bin/env bash
# Puts the user's project into the empty folder.
set -eu
cp -R "$(dirname "$0")/files/." .
# The parts of an exported build that a repository would not keep: a program and its debug data.
mkdir -p steam/content/bin
printf 'MZ\220\000\003\000\000\000' > steam/content/bin/ShellTide.exe
printf 'symbols' > steam/content/bin/ShellTide.pdb
printf '3141590' > steam/content/bin/steam_appid.txt
printf 'beach' > steam/content/bin/ShellTide.pck
