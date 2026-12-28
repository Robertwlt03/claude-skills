"""Active time of Claude chats: the gaps between entries that are shorter than a break.

Start: python3 active_time.py [--break 15] <session id or transcript path> ...
Needs: Python 3.11 or newer
"""

import argparse
import json
import os
import re
import sys
from datetime import datetime, timedelta
from itertools import pairwise
from pathlib import Path


def find_transcript(id_or_path: str) -> Path | None:
    """The transcript at a path or of a session id, None when there is none."""
    if Path(id_or_path).is_file():
        return Path(id_or_path)
    if not re.fullmatch(r"[\w-]+", id_or_path):
        return None
    home = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")
    return next(home.glob(f"projects/*/{id_or_path}.jsonl"), None)


def read_times(transcript: Path) -> list[datetime]:
    """The local times of all entries; lines without a valid time are skipped."""
    times = []
    for line in transcript.read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            entry_time = datetime.fromisoformat(json.loads(line)["timestamp"])
        except (ValueError, KeyError, TypeError):
            continue
        times.append(entry_time.astimezone())
    return times


def active_time(times: list[datetime], limit: timedelta) -> timedelta:
    """The sum of all gaps shorter than the limit."""
    gaps = (later - earlier for earlier, later in pairwise(sorted(times)))
    return sum((gap for gap in gaps if gap < limit), timedelta())


def main() -> int:
    """Print start, end and active time of the given chats together."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("chats", nargs="+", help="session ids or transcript paths")
    parser.add_argument("--break", dest="limit", type=int, default=15, help="in minutes")
    options = parser.parse_args()

    all_times = []
    for chat in options.chats:
        transcript = find_transcript(chat)
        times = read_times(transcript) if transcript else []
        if not times:
            print(f"No transcript with times found for {chat}", file=sys.stderr)
            return 1
        print(f"First message: {min(times):%Y-%m-%d %H:%M %Z}  {transcript}")
        all_times += times

    active = active_time(all_times, timedelta(minutes=options.limit))
    minutes = round(active.total_seconds() / 60)
    print(f"Start: {min(all_times):%Y-%m-%d %H:%M %Z}")
    print(f"End: {max(all_times):%Y-%m-%d %H:%M %Z}")
    active_text = f"{minutes // 60} h {minutes % 60:02} min"
    print(f"Active: {active_text}, breaks from {options.limit} min left out")
    return 0


if __name__ == "__main__":
    sys.exit(main())
