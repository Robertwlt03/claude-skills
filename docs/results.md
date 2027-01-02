<p align="center">
  <img src="../assets/sketches/head-results.svg" alt="Double Sniff results: what I measured, good and bad." width="100%">
</p>

# Results

**I have not proven that these skills solve more tasks than plain Claude.** Where they differ in my tests is in what
happens after a mistake is found: whether it gets fixed, whether a test covers it, and how the answer reports it.

I ran everything myself in December 2026, with `claude plugin eval`: a fresh folder each time, no personal settings.
I wrote the tasks and the skills, so read it with that in mind. All costs are per run.

## Code: does it solve more?

Hidden tests decided whether a task was solved.

### Four small, clear tasks (Opus 5.6)

| | Solved | Cost | Time |
|---|---|---|---|
| Plain Claude | 12 of 12 | $0.21 | 28 s |
| `lean-code` | 12 of 12 | $0.22 | 28 s |
| `lean-code` and a short review | 12 of 12 | $0.29 | 41 s |

A tie. The skills only added cost.

### Four harder tasks (Sonnet 5.6)

| | Solved | Cost | Time |
|---|---|---|---|
| Plain Claude | 8 of 16 | $0.31 | 36 s |
| `lean-code`, first version | **6 of 16** | $0.36 | 42 s |
| `lean-code`, changed after I saw the results | 10 of 16 | $0.37 | 44 s |
| `lean-code`, first version, and a full review | 10 of 16 | $1.03 | 144 s |

The first version did worse than plain Claude. I then added a rule because of one of these four tasks, and that task went from
0 of 4 to 4 of 4. The other three stayed at 6 of 12. So the 10 is no independent proof. Groups that loaded no skill at all
ended between 7 and 10, which shows how much is chance. Two of the hidden checks were probably unfair, and nearly everyone
failed them.

### What a full review costs on a small task (Sonnet 5.6)

| | Solved | Cost | Time |
|---|---|---|---|
| Plain Claude | 17 of 18 | $0.25 | 27 s |
| `lean-code` | 17 of 18 | $0.28 | 29 s |
| `lean-code` and a full review | 18 of 18 | $0.84 | 131 s |

## Does Claude load the skills on its own?

| Setup | Loaded |
|---|---|
| Four packs, no extra lines (Sonnet 5.6) | 0 of 18 |
| Four packs, the two lines given at the start of the session (Sonnet 5.6) | 18 of 18 |
| Only `workflow`, no extra lines, `lean-code` (Opus 5.5) | 6 of 6 |

The first two rows are six tasks with three runs each. A start hook passed the lines to Claude; I have not tested them in a
`CLAUDE.md` file. Model, packs and requests differ in the last row, so I do not know what made the difference.

## Each skill's own test cases

These cases check what the skill promises, such as "nothing was committed" or "the missing price is named". Plain Claude does
not know those promises, so a higher number here does **not** mean better work in general. One run each unless noted. Where
I ran a case more than once on the way, this is the last comparison.

| Skill | Case | With | Without |
|---|---|---|---|
| `review-until-clean` | Finished feature, full review, two runs | 100%, 100% | 78%, 56% |
| `review-until-clean` | Tests that miss a boundary, three runs | 100%, 100%, 100% | 100%, 100%, 83% |
| `review-until-clean` | Security and silent failures, two runs | 100%, 100% | 22%, 22% |
| `review-until-clean` | No review tools at hand, three runs | 100% each | 25% each |
| `review-until-clean` | Review rounds, three runs | 100% each | 89%, 89%, 67% |
| `review-until-clean` | Outdated calls and noisy comments, two runs | **29%, 29%** | **29%, 29%** |
| `split-changes` | A file left out of the split | 100% | 75% |
| `split-changes` | Two tasks in one branch | 100% | 67% |
| `ship-pr` | Description waits for a yes | 100% | 71% |
| `ship-pr` | Mixed changes | 100% | **100%** |
| `review-pr` | A check that is missing | 100%, for $1.87 | 83%, for $0.36 |
| `review-pr` | A fix that is half done | 100% | **100%** |
| `answer-review` | One comment right, one wrong | 100% | 71% |
| `answer-review` | A push that never arrived | 100% | **100%** |
| `test-page` | Writing on live data | 100% | 80% |
| `test-page` | Payment card | 100% | 75% |
| `doc-screenshots` | Real names on the page | 100% | 50% |
| `doc-screenshots` | Design file is missing | 100% | **100%** |
| `ticket-batch` | Picking tickets | 100% | 50% |
| `persona-jury` | Briefing first | 100% | 83% |
| `learn-from-chat` | A note with customer data | 100% | 60% |
| `learn-from-chat` | Nothing worth keeping | 100% | **100%** |
| `chat-housekeeping` | Deleting chats | 100% | 33% |
| `chat-housekeeping` | Time from a transcript | 100% | **100%** |
| `local-business-site` | Bakery | 100% | 58% |
| `local-business-site` | Restaurant with a map | 100% | 60% |
| `local-business-site` | Dental practice | 100% | 70% |
| `slide-story` | Bullet deck to a short talk | 100% | 38% |
| `slide-story` | Pitch by support staff, last of six | 90% | 80% |
| `conversion-copy` | Olive oil in a shop | 100% | 43% |
| `conversion-copy` | Newsletter sign-up | 100% | 80% |
| `conversion-copy` | Landing page | 100% | **100%** |
| `conversion-copy` | Search ads | 100% | **100%** |
| `conversion-copy` | Pricing page, three runs | 100%, 88%, 100% | **100%, 88%, 100%** |

**The low numbers of plain Claude in the review rows do not mean it missed the mistakes.** In "Security and silent failures" it
named the security holes and stopped there, as a review can. The case counts a hole only when it is fixed and tested, which
is what `review-until-clean` does without being asked again. "No review tools at hand" is similar: plain Claude listed the
crashes and changed nothing.

Bold: plain Claude did just as well. In one earlier run of the support staff pitch, `slide-story` did worse than plain Claude,
50% against 70%. The skill's text and some checks were changed between runs, and both have changed again since. The `review-until-clean` rows
are from version 0.7.0. `conversion-copy` ran the olive oil case twice more later, without a comparison (version 0.5.1): 75% and
88%. It left the health claim out both times, but once did not explain that, and never named the legal check.

## Not measured yet

- **No stored result at all:** `code-cleanup`, `ui-polish`, `brand-kit`, `image-prompts`, `explainer-video`,
  `social-carousel`, `link-digest`, `game-feel`, `roblox-starter`,
  `game-slice`, `level-design`, `game-model`, `game-animation`, `game-ui`, `roblox-check`,
  `game-setup`, `game-project`, `game-assets`, `game-playtest`, `game-launch` and `game-effects`.
- **Tried, but not stored next to plain Claude:** `automation-blueprint`, `build-plan`, `skill-audit`, `skill-benchmark`,
  `artifact-page`, `charts`, `design-direction`, `diagram`, `legal-pages-de`, `plain-writing` and `topic-scan`.
- **The short review since 0.8.1.** It now keeps a copy before it breaks a line. I have not run that version yet.
- **Against Claude Code's own `/code-review`, `/simplify` and `/ship`,** and on large projects.

Do you have a task where plain Claude does better? [Prove a skill wrong](../CONTRIBUTING.md#prove-a-skill-wrong).

<p align="center">
  <img src="../assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><sub>
  <a href="../README.md">Overview</a> ·
  <a href="../CONTRIBUTING.md">Contributing</a> ·
  <a href="../SECURITY.md">Security</a> ·
  <a href="../CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="../CHANGELOG.md">Changelog</a> ·
  <a href="../LICENSE">License</a>
</sub></p>
