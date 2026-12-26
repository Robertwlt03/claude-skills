#!/usr/bin/env bash
# Lists the generated-looking details in built files, one line per hit: label, line, text.
#
# Start:  bash tells.sh index.html [styles.css ...]  (step 8 of design-direction)
# Needs:  bash and grep; prints "no hits" when the files are clean.
set -u
[ $# -gt 0 ] || { echo "usage: bash tells.sh <file> [file ...]" >&2; exit 2; }
hits=0
check() {  # label, extended regular expression, grep's case flag (default -i, "" for exact)
  local out
  out=$(grep -n ${3--i} -E -- "$2" "${files[@]}" | cut -c1-160)
  [ -n "$out" ] || return 0
  while IFS= read -r line; do echo "$1: $line"; done <<< "$out"
  hits=1
}
files=("$@")
check "capitals (an eyebrow or label above a heading?)" 'text-transform: *uppercase'
check "middle dot joining text" ' · '
check "label shaped WORD — fragment" '[[:upper:]]{2,} +— ' ''
check "near-black standing in for black" '#(111|111111|0b0b0b|0a0a0a|121212)\b'
check "the accent of Claude's interface" '#d97757'
number='-?[0-9.]+(px|rem)'
check "hard offset shadow without blur" "box-shadow:[^;]*$number +$number +0(px)?( |;|,|\$)"
check "monospace outside code" 'font-family:[^;]*mono'
check "transition: all" 'transition: *all'
check "gradient text" 'background-clip: *text'
check "generated words" 'elevate|seamless|unlock|empower|effortless|next-level|game-changer'
check "generated phrases" 'crafted with care|your journey|where .{1,30} meets'
check "Tailwind: capitals, monospace, gradient text, transition-all" \
  '(^|[" :])(uppercase|font-mono|bg-clip-text|transition-all)([" ]|$)'
check "Tailwind: hard offset shadow" 'shadow-\[[^]]*_0(px)?(_|\])'
check "generated words, German" 'nahtlos|m[^ ]{1,2}helos|ganzheitlich|n[^ ]{1,2}chste level'
[ "$hits" = 1 ] || echo "no hits"
