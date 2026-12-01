"""A small task list."""

from dataclasses import dataclass, field
from datetime import date


@dataclass
class Task:
    title: str
    due: date
    tags: list = field(default_factory=list)
