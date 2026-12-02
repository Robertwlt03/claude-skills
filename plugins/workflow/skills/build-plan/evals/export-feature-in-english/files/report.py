import json
from collections import defaultdict


def load_entries(path):
    """Reads a list of entries {"project": str, "date": "YYYY-MM-DD", "hours": float}."""
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def summarize(entries):
    totals = defaultdict(float)
    for entry in entries:
        totals[entry["project"]] += entry["hours"]
    return dict(totals)
