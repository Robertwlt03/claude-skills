"""Notes that members keep for themselves, stored in SQLite."""

import sqlite3

SCHEMA = (
    "CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, owner TEXT, title TEXT, body TEXT)"
)


def connect(path=":memory:"):
    db = sqlite3.connect(path)
    db.execute(SCHEMA)
    return db


def add_note(db, owner, title, body):
    cursor = db.execute(
        "INSERT INTO notes (owner, title, body) VALUES (?, ?, ?)", (owner, title, body)
    )
    db.commit()
    return cursor.lastrowid


def list_notes(db, owner):
    rows = db.execute("SELECT id, title FROM notes WHERE owner = ? ORDER BY id", (owner,))
    return [{"id": row[0], "title": row[1]} for row in rows]


def delete_note(db, owner, note_id):
    db.execute("DELETE FROM notes WHERE id = ? AND owner = ?", (note_id, owner))
    db.commit()
