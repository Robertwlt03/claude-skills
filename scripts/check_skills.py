"""Checks that every plugin and skill sits where Claude Code finds it, named as it expects.

Start:  run by check-pipeline as the step [custom.skills]
Needs:  check-pipeline
The marketplace lists the plugins; each needs a manifest whose name matches its entry, and each
skill a SKILL.md that opens with a name like its folder's and a description Claude can show.
"""

import json
import re
from pathlib import Path

from check_pipeline.project import Codebase, place

MARKETPLACE = Path(".claude-plugin/marketplace.json")
NAME = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")  # what Claude Code accepts as a plugin's or skill's
NAME_LIMIT, DESCRIPTION_LIMIT = 64, 1024  # Claude's limits for a skill's name and description


def skill_problems(codebase: Codebase) -> list[str]:
    marketplace = codebase.root / MARKETPLACE
    problems = []
    for plugin in json.loads(marketplace.read_text())["plugins"]:
        problems += plugin_problems(codebase.root / plugin["source"], plugin["name"], marketplace)
    return problems


def plugin_problems(folder: Path, name: str, marketplace: Path) -> list[str]:
    manifest = folder / ".claude-plugin" / "plugin.json"
    if not manifest.exists():
        return [f"{place(marketplace, 1)}: plugin {name} has no {manifest.relative_to(folder)}"]
    problems = []
    if json.loads(manifest.read_text()).get("name") != name:
        problems.append(f"{place(manifest, 1)}: its name is not {name}, as the marketplace says")
    skills = sorted(folder.glob("skills/*/SKILL.md"))
    if not skills:
        problems.append(f"{place(manifest, 1)}: plugin {name} has no skills/<name>/SKILL.md")
    for skill in skills:
        problems += skill_file_problems(skill)
    return problems


def skill_file_problems(skill: Path) -> list[str]:
    """The header between the first two --- lines: a name like the folder's and a description."""
    lines = skill.read_text().splitlines()
    if not lines or lines[0] != "---" or "---" not in lines[1:]:
        return [f"{place(skill, 1)}: it must open with a --- header holding name and description"]
    header = dict(line.split(": ", 1) for line in lines[1:lines.index("---", 1)] if ": " in line)
    name, description = header.get("name", ""), header.get("description", "")
    problems = []
    if name != skill.parent.name or not NAME.fullmatch(name) or len(name) > NAME_LIMIT:
        problems.append(f"{place(skill, 2)}: name must be {skill.parent.name}, its folder's name, "
                        f"in small letters, digits and hyphens, {NAME_LIMIT} characters at most")
    if not description or len(description) > DESCRIPTION_LIMIT:
        problems.append(f"{place(skill, 3)}: description must say what the skill does and when, "
                        f"in {DESCRIPTION_LIMIT} characters at most (now {len(description)})")
    return problems
