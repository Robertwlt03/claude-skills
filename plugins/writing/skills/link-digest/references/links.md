# Links: where they come from, when two are one, why one fails

## Formats

| Input | How links appear | Worth keeping |
|---|---|---|
| Pasted text, chat, mail | Bare URLs, Markdown links `[text](url)`, angle brackets `<url>` | The text around a link, as a hint to what the user wanted from it |
| Browser bookmarks export (`bookmarks.html`) | Starts with `<!DOCTYPE NETSCAPE-Bookmark-file-1>`; a folder is `<DT><H3>` followed by a nested `<DL>`, a link is `<DT><A HREF="…" ADD_DATE="…">title</A>` | Folder names as the user's own hints; `ADD_DATE` (Unix seconds) to say how old a bookmark is; ignore `ICON` and `ICON_URI` |
| Read-later or bookmark app export (CSV, JSON) | A URL column or field, often with title, tags and date | Tags as hints, the date as age |
| Markdown or text reading list | One link or file path per line, sometimes with a note | The note, such as "saved copy" or "from Sam" |
| Saved pages (`.html`, `.pdf`, `.webarchive`) | Local files | Read the file itself; the original URL, if the page names it, for the entry |

Text that only looks like a link (`example.com` without a scheme, a path like `docs/setup`) is a
link when the context makes it one; otherwise list it as unclear rather than guessing a host.

## Duplicates

Compare normalized forms; write the cleanest original form in the digest.

1. Lowercase the scheme and the host. Keep `www.` and the bare host apart until both are read,
   then merge them if they are the same page.
2. Drop the default port (`:443` for https, `:80` for http) and treat `http` and `https` of the
   same address as one.
3. Drop the fragment (`#section-2`): it points into the same page.
4. Drop tracking parameters: `utm_*`, `fbclid`, `gclid`, `dclid`, `msclkid`, `mc_cid`, `mc_eid`,
   `igshid`, `ref_src`, `_hsenc`, `_hsmi`, `yclid`. Keep every other parameter, because it may
   choose the content (`?page=2`, `?id=…`, `?v=…`).
5. Treat a trailing slash, an empty path and `/index.html` as the same path.
6. Unwrap redirect links that carry the target in a parameter (`google.com/url?q=`,
   `l.facebook.com/l.php?u=`, `out.reddit.com`, mail tracking links) and compare the target.
7. After opening, merge links that redirected to the same address or whose page names the same
   canonical address (`<link rel="canonical">`).

Not duplicates: two pages on the same topic, a page and its newer version, a translation, an
article and a reply to it. These are separate entries, placed next to each other.

## Why a link failed

| Label | Evidence |
|---|---|
| not reachable | No answer, unknown host, a timeout, a certificate error |
| not found | Status 404 or 410 (410 means removed for good) |
| login needed | Status 401, or a page whose main content is a sign-in form |
| paywall | A subscription prompt instead of, or over, the text; often status 200 with only an intro. Pages may mark it with `isAccessibleForFree: false` in their structured data. With a free part, the page is an entry marked "paywall" that summarizes that part; with none, it goes under not readable |
| blocked | Status 403, 429 or a bot check (a challenge page, "verify you are human"). After 429, read the other links first and try once more at the end |
| unavailable for legal reasons | Status 451 |
| too little text | Status 200, but the page holds only a script loader, a cookie wall or a few words; say so instead of summarizing the boilerplate |
| not a page | A download, an image or a video that cannot be read; name the type and size if known |

Status 402 is reserved and says nothing reliable about a paywall. A redirect to a home page or a
search page usually means the old page is gone: label it not found and name where it led.

Read only the page itself, as the user would see it without an account. Never use the user's
cookies, a cached copy from another service or an archive service unless the user asks; when
they do, the entry names the copy and its date.
