"""A small task list."""

import json
from dataclasses import dataclass, field
from datetime import date, timedelta

from utils import iso_date


@dataclass
class Task:
    title: str
    due: date
    tags: list = field(default_factory=list)


def due_soon(tasks, today, days=3):
    limit = today + timedelta(days=days)
    return [task for task in tasks if today < task.due <= limit]


def tag(task, name, tags=[]):
    tags.append(name)
    task.tags = tags
    return task


def format_date(day):
    return f"{day.year:04d}-{day.month:02d}-{day.day:02d}"


def save(tasks, path):
    try:
        with open(path, "w") as file:
            json.dump([{"title": t.title, "due": format_date(t.due)} for t in tasks], file)
    except Exception:
        pass
