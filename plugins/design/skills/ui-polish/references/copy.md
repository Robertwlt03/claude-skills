# Copy

Words in an interface help someone find their way. Write them the way the user would say it.

## For every language

- Name things as the user knows them, not as the system calls them: "notifications", not
  "webhook settings".
- A button names its action, and the action keeps that name: "Save changes", then "Saved".
  Never "Submit" or "OK" where a verb fits.
- An error says what happened and what to do next, without apologizing and without blame:
  "Enter an email address with an @", not "Invalid input".
- An empty state says what will appear here and how to add the first item, and tells apart
  first use, a search with no results, and everything hidden by a filter (with a way to clear
  it).
- One word per thing: if it is "project" on one screen, it is not "workspace" on the next.
- Numerals for counts ("3 items"); numbers, dates and currencies formatted for the user's locale
  with `Intl.NumberFormat` and `Intl.DateTimeFormat`.
- Loading text ends with an ellipsis character: "Saving…". So does a menu item that opens a
  further step: "Rename…".
- Plurals come from `Intl.PluralRules` or the project's i18n library, never from adding an "s":
  German and many other languages form them differently.
- A non-breaking space keeps a number with its unit (`10 MB`) and a key with its modifier
  (`⌘ K`), in every language; before a percent sign only where the language puts a space there,
  as German does (`5 %`).
- Brand names, code and identifiers get `translate="no"`, so automatic translation leaves them
  whole.

## Conventions by language

Follow the interface's language, not English habits:

- **German:** never English Title Case on headings and buttons: capitalize the first word and the
  nouns, as German grammar does, and nothing else, so a verb in a button stays small. Low-high
  quotes („ “), the ellipsis …, and a non-breaking space inside abbreviations (`z. B.`).
  Address the user the way the product already does, informal or formal, and never mix the two.
- **English:** follow the project's existing case for headings and buttons; when there is none,
  use sentence case. Curly quotes “ ”, the ellipsis ….
- **Other languages:** sentence case unless the language capitalizes otherwise, and its own
  quotation marks and number formats.

Change wording only where it fixes a finding. Factual statements, prices and promises stay as they
are unless the user agrees.
