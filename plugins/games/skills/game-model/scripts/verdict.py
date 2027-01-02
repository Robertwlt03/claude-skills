"""The verdict of the checks that run in Blender, in the same form as report.mjs gives it in Node.

Start:  imported by check_set.py, bend_test.py, make_lods.py and bake.py
Writes: check-result.json and check.log into the folder it is given
"""

import json
from dataclasses import dataclass, field
from pathlib import Path

EXIT = {"PASS": 0, "FAIL": 1, "NOT RUN": 2}
MOST_LINES = 18  # between the first line and the last one
FILES = ("check-result.json", "check.log")


@dataclass
class Findings:
    """Collects what a check finds. Notes never decide the verdict."""

    failures: list = field(default_factory=list)  # (name, finding)
    not_run: list = field(default_factory=list)
    notes: list = field(default_factory=list)
    passed: int = 0
    total: int = 0

    def check(self, name: str, findings: list):
        """One check by name; it passes when it gets no findings."""
        self.total += 1
        self.passed += not findings
        self.failures += [(name, finding) for finding in findings]

    @property
    def verdict(self) -> str:
        """A failure always wins; nothing checked, or a part that did not run, is no pass."""
        if self.failures:
            return "FAIL"
        return "NOT RUN" if self.not_run or not self.total else "PASS"


def clear_result(folder: Path):
    """Removes the result of an earlier run, so that a crash never leaves an old pass behind."""
    folder.mkdir(parents=True, exist_ok=True)
    for name in FILES:
        (folder / name).unlink(missing_ok=True)


def report(tool: str, what: str, found: Findings, folder: Path) -> int:
    """Prints at most 20 lines, saves both files, returns the exit code."""
    lines = [*(f"{name}: {finding}" for name, finding in found.failures),
             *(f"not run: {text}" for text in found.not_run),
             *(f"note: {text}" for text in found.notes)]
    shown = lines[:MOST_LINES]
    if len(lines) > MOST_LINES:
        shown[-1] = f"and {len(lines) - MOST_LINES + 1} more, see the log"
    head = f"{found.verdict}  {what}  {found.passed}/{found.total}"
    log = folder / FILES[1]
    log.write_text("\n".join([head, *lines]) + "\n", encoding="utf-8")
    (folder / FILES[0]).write_text(json.dumps({
        "tool": tool, "engine": "none", "engineVersion": "", "verdict": found.verdict,
        "passed": found.passed, "total": found.total, "minimum": 1,
        "failures": [{"message": f"{name}: {finding}"} for name, finding in found.failures],
        "notRun": found.not_run, "notes": found.notes, "log": str(log)}, indent=2),
        encoding="utf-8")
    print("\n".join([head, *shown, f"log: {log}"]))
    return EXIT[found.verdict]
