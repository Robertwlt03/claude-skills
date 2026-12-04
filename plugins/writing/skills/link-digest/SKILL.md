---
name: link-digest
description: Turns a pile of links (pasted URLs, a browser bookmarks export, a reading list, saved pages) into a short digest sorted by topic. It opens and reads every link instead of guessing from its URL or title, gives each page one or two plain sentences on what it says and why it may matter, groups pages by what they are about, merges duplicates such as copies with tracking parameters or a different anchor, marks every link it could not reach, that needs a login or that sits behind a paywall, and never fills a gap with invented content. Use it whenever links should be sorted, summarized or triaged, such as "what's in these links", "go through my bookmarks", "make a digest of my reading list" or "which of these are worth reading", even when the user does not name the skill. Not for research on a question across sources the user did not give, not for a summary of one long document, and not for writing a newsletter to publish.
---

# Link digest

A digest is worth having only if every line in it comes from the page behind the link. A title
can lie, a URL can be a year out of date, a page can be gone or locked. So each link is opened
and read, the digest says what each page really contains, and a link that could not be read says
so instead of being guessed.

## Ground rules

- **Read, then write.** Open every link before writing a word about it: web pages with the web fetch
  tool, local files by reading them. A command-line request may have no network where the fetch tool
  does, so a link fails only when both ways failed (private links, below, only the direct way). The
  title, the URL, a folder name or a search snippet are never a summary. When the title and the page
  disagree, the page wins, and the entry may say so in a few words.
- **Only what the page says.** Every statement in an entry comes from the text that was read. No
  numbers, findings, authors, dates or links that the page did not show. A page that was only
  partly readable is summarized from that part, and the entry says that the rest was hidden.
- **Every link accounted for.** Each link ends up as an entry, merged into another entry as a
  duplicate, or listed as unreadable with its reason. None is dropped silently.
- **Status, not guesses.** A link that fails gets a label from `references/links.md` with the
  evidence, such as not reachable (no answer, unknown host), not found (404 or 410), login needed
  (401, or a sign-in page instead of content), paywall (a subscription prompt over the text),
  blocked (403, a bot check), too little text (a page that only loads by script). A failed link is
  tried once more at most; never work around a login, paywall or bot check.
- **Duplicates by page, not by string.** Links that lead to the same page are one entry: the same
  address up to tracking parameters, a fragment, a trailing slash, letter case of the host or a
  redirect. Parameters that change the content (a page number, an article id) keep links apart.
  `references/links.md` has the rules.
- **Short and plain.** At most two sentences and about 40 words per page: what it says, then why
  it may matter to the reader. Pick the page's main fact instead of listing its contents; notes
  on duplicates, length or how much a page offers belong in the count line and the merged list,
  not in the entry. Everyday words, no praise or hype ("a great read", "must-see"), and not every
  entry starting the same way.
- **Topics from the content.** Group pages by what they are about, in a few groups with plain
  names. Browser folders and the order of the list are hints, not the grouping.
- **The user's language.** Write the digest, its labels included, in the language of the user's
  message, whatever the language of the pages, the files or this skill; keep page titles as they
  are.
- **Nothing leaves the machine but the reads.** Opening the links is the only request sent out.
  The digest is given in the answer or saved to the file the user names; nothing is posted, sent,
  published or committed unless the user asks. Links that look private (an intranet, a document
  with a sharing token) are opened only with a direct request from this machine, never through a
  hosted fetch or search service; if that fails, they are listed with their label.

## Steps

1. **Collect.** Find every link in what the user gave: pasted text, a bookmarks export, a
   Markdown or text list, an export from a read-later app, local saved pages. Note any folder,
   title, date or note that comes with a link. `references/links.md` lists the formats. With no
   link found, say so and stop. With more than about 50, say how many and ask whether to read
   all of them or one folder or topic first.
2. **Merge.** Normalize the addresses and merge duplicates before opening anything, so each page
   is read once. Keep the cleanest form of each address for the digest.
3. **Read.** Open each link. Many links can be read in parallel. For each, keep the main text
   (not menus, cookie notices or related posts) and its status. After a redirect, merge again if
   two links landed on the same page.
4. **Write the entries.** For each readable page, at most two sentences from its text: what it
   says and why it may matter. Mark partly readable pages. When the user said what they care
   about, say why a page matters to that.
5. **Group.** Sort the entries into a few topics by content, the most useful first. Within a
   group, put pages that say more before pages that say less.
6. **Check.** Count: entries plus merged duplicates plus unreadable links equal the links found.
   Read each entry against its page once more and delete any statement the page does not support;
   count the sentences of every entry and cut each one past the second, however true it is. Save the
   digest to the file the user named before anything else is said.

## Output

Labels in the user's language. With a file named, write the digest there and give the counts and
anything open in the answer.

```text
<n> links: <r> read, <d> duplicates merged, <u> not readable

## <Topic>
- <title as on the page> — <url>
  <one sentence: what it says>. <one sentence: why it may matter>.
- <title> — <url> (paywall, first part only)
  <what the free part says>.

## Not readable
- <url>: <label>, <evidence, such as "404" or "sign-in page">

Merged: <url> → <entry it joined>
```

## Example

❌ "**Postgres tuning checklist**: raise `shared_buffers`, add indexes on foreign keys and run
`VACUUM` weekly." (The page answered 404; every tip is made up from the title.)

✅ "Not readable: `https://example.org/postgres-tuning-checklist`, not found (404)." And for a
bookmark titled "Python 3.14 release notes" that leads elsewhere: "[What's New In Python
3.12](https://docs.python.org/3/whatsnew/3.12.html): the changes of Python 3.12, not 3.14 as the
bookmark says, among them friendlier error messages and more flexible f-strings. Useful only if you
still upgrade from 3.11."
