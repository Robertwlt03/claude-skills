<p align="center">
  <img src="../assets/sketches/head-scope.svg" alt="Double Sniff scope: can it do that? Here, built in, or someone else's." width="100%">
</p>

# Can it do that?

What Claude Code or a specialist already does well, I link instead of copying. Linked packs belong to other people and I
have not tested them, so read a pack before you install it. `skill-audit` can help with that.

**Measured** means: I have a stored result with and without the skill. It does not mean the skill always wins. The numbers
are in the [results](results.md).

## Code and teamwork

| You want to | Answer |
|---|---|
| fix a bug you can reproduce | `lean-code` · measured |
| check your change before you commit | `review-until-clean` · measured |
| plan a large piece of work | `build-plan` · tried, not compared |
| clean up messy code | `code-cleanup` · not measured yet |
| split a big branch, or write a pull request | `split-changes`, `ship-pr` · measured |
| review someone else's pull request, or answer comments on yours | `review-pr`, `answer-review` · measured |
| look over the security of a branch | Built into Claude Code: `/security-review` |
| get failing checks on a pull request fixed | Built into Claude Code: `/steward` |
| check a skill before you install it | `skill-audit` · tried, not compared |
| check your dependencies for risks | Not covered. Look at [supply-chain-risk-auditor](https://github.com/trailofbits/skills/tree/main/plugins/supply-chain-risk-auditor) |

## Running software

| You want to | Answer |
|---|---|
| find out why production is down | Not covered. Look at [engineering](https://github.com/anthropics/knowledge-work-plugins/tree/main/engineering) by Anthropic |
| change a live database without downtime | Not covered. Look at [deprecation-and-migration](https://github.com/addyosmani/agent-skills/blob/main/skills/deprecation-and-migration/SKILL.md) |
| deploy, or review Docker, Kubernetes or Terraform | Not covered |
| find slow database queries | Partly. `review-until-clean` reads the code but measures nothing |
| deal with a leaked key | Not covered. Revoke the key first, check whether it was used, then clean the history |

## Pages, pictures and slides

| You want to | Answer |
|---|---|
| build a page or an app screen | `design-direction` · tried, not compared |
| build a website for a shop, practice or club | `local-business-site` · measured |
| finish an interface you already have | `ui-polish` · not measured yet |
| build exactly from a finished design | Not covered |
| test a native phone app, or check it with a screen reader | Not covered. `ui-polish` has notes on the code only |
| draw a chart or a diagram | `charts`, `diagram` · tried, not compared |
| make slides | `slide-story` · measured |
| make a carousel, a video or a picture | `social-carousel`, `explainer-video`, `image-prompts` · not measured yet |
| open Word, Excel, PowerPoint or PDF files | Look at [Anthropic's skills](https://github.com/anthropics/skills) |

## Texts and research

| You want to | Answer |
|---|---|
| write a clear message or report | `plain-writing` · tried, not compared |
| write an ad, a landing page or a newsletter sign-up | `conversion-copy` · measured |
| draft the legal pages of a German website | `legal-pages-de` · tried, not compared. A lawyer still has to check them |
| research a topic | `topic-scan` · tried, not compared. Claude Code also has `/deep-research` |
| sort a pile of links | `link-digest` · not measured yet |
| improve a website's place in search results | Only for local businesses. Look at [marketingskills](https://github.com/coreyhaines31/marketingskills) |
| check the numbers in a table | Not covered. Look at [validate-data](https://github.com/anthropics/knowledge-work-plugins/blob/main/data/skills/validate-data/SKILL.md) by Anthropic |
| turn a meeting into tickets | Not covered |
| make worksheets | Not covered |
| grade pupils | Left out on purpose: it needs personal data |

## Games

| You want to | Answer |
|---|---|
| make jumps, hits and pickups feel better | `game-feel` · code for Roblox, notes for browser, Godot and Unity · not measured yet |
| start a new game | `roblox-starter`, only for Roblox · not measured yet |
| make 3D models or music | Not covered: that needs a tool of its own |

Something missing? [Open an issue](https://github.com/Robertwlt03/double-sniff-claude-skills/issues) with the job you wanted
done.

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
