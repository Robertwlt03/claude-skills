# Security in the change

Security bugs rarely look wrong: the code works for every honest input. So this angle follows the
data, not the lines. Start where outside data enters (a request, a file, user input, a message
from another service, an environment the user controls) and follow it to every place that acts on
it. A finding needs both ends: who controls the input, and what they get.

## Where outside data must not reach unchecked

- **Queries and commands.** SQL, shell commands, LDAP or template strings built by joining text.
  The fix is the API that keeps data apart from code: bound parameters, an argument list instead
  of a shell string, the template engine's escaping.
- **Paths.** A file name from outside joined to a folder: `../` or an absolute path leaves it.
  Resolve the full path and check that it still lies inside the folder.
- **Pages.** Text written into HTML, an attribute, a URL or a script without the escaping that
  fits that spot; raw-HTML switches (`innerHTML`, `|raw`, `dangerouslySetInnerHTML`, `{!! !!}`).
- **Outgoing requests and redirects.** A URL from outside that the server fetches (it can point
  at internal services), or a redirect target taken from the request. An allowlist must compare
  whole hosts, not check whether the text starts with or contains an allowed name.
- **Parsing.** Loading data formats that can create objects or run code (`pickle`, `unserialize`,
  YAML's unsafe loaders, XML with external entities) from anything outside.

- **Logs.** A value from outside can hold a line break or be endless: encode it and limit its length.

## Who may do what

- **Someone else's record.** For every id taken from a request: if user A sends user B's id, what
  stops them? A lookup by id alone, without the owner or a permission check, is the classic hole.
- **The sibling check.** When the change adds a handler, route or command next to existing ones,
  compare their guards: a login, role or ownership check the siblings have and the new one lacks
  is a finding.
- **Guards and allowlists.** Read the code that consumes the input and list every name and value it
  accepts. For login, tokens and uploads compare with the framework's own solution and the OWASP
  cheat sheet.

## What must not leak

- Secrets in the code, in config files that are committed, in logs, in error messages or in URLs.
- Personal data written to logs or sent to a service that does not need it.
- Error pages that show stack traces, queries or file paths to the outside.
- Security switched off: certificate checks disabled, a weak random source (`random`,
  `Math.random`) for tokens or passwords, a fast hash (MD5, SHA-1, plain SHA-256) for passwords.

## Not a finding

- Missing rate limits, timeouts or protection against overload, unless the task is about them.
- Input that only the person running the program controls: command-line arguments, environment
  variables, local config.
- A placeholder secret in a development fallback that is clearly not used in production.
- Settings that are not secret (a port, a public URL, a feature flag).
- A theoretical attack that needs access the attacker would already need to do worse.

## Confirming a security finding

Answer three questions before it counts, from the code you read:

1. **Reach:** can someone outside actually get their input to this line, along a path you traced?
2. **Impact:** what do they gain: read, change or delete data, run code, act as someone else?
3. **Defense:** is there a check on the way that stops it? Read it; do not assume one.

Then show it the way every finding is shown: a test with the hostile input that fails before the
fix (the query returns all rows, the path leaves the folder) and passes after it. A security
finding is always blocking.
