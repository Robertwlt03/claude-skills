# Approvals and countries of sale

## An approval belongs to one file

The overview page gives each answer with the start of the file's hash:
`hero.png [3fa9c01b22de]: keep`. The person writes `ok`; then

```sh
node license-check.mjs art/licenses.csv --files art/export --style art/style.json --seal
```

fills the empty fingerprints once. Seal right after the yes, never later: it takes the file as it
lies there, so the hash in the answer and in the list must begin alike. It changes no filled cell.

When a file changes, the check says so and the person looks again: a new `ok`, `sha256` and
`style_version` emptied, sealed again. Do not empty a fingerprint yourself to get a pass. A raised
`version` lists every older approval as outdated.

An older list without the last four columns is read but never passes. `--seal` adds them.

## Where the game is sold

One line in `art/sold-in.txt` beside the list, or `--sold-in`: `world`, `world -KR`, or `DE AT CH`.
Two letters per country (`GB`, not `UK`), `EU` for its 27 members, `EEA` for three more. Ask the
person; a store sells worldwide unless countries are switched off there.

The check follows `made_from` to the first file. If a mesh came from a tool whose license ends in
the EU, the icon drawn over its picture ends there too, as does a ban on selling, a share-alike
condition or the use of AI. Deleting the first file changes nothing. Write a tool's limits into the
row of what it made: the check does not know tools.
