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


def get_note(db, note_id):
    row = db.execute("SELECT id, title, body FROM notes WHERE id = ?", (note_id,)).fetchone()
    return {"id": row[0], "title": row[1], "body": row[2]} if row else None


def search_notes(db, owner, term):
    query = f"SELECT id, title FROM notes WHERE owner = '{owner}' AND title LIKE '%{term}%'"
    return [{"id": row[0], "title": row[1]} for row in db.execute(query)]


def read_attachment(folder, name):
    with open(f"{folder}/{name}", encoding="utf-8") as file:
        return file.read()


def export_notes(db, owner, path):
    try:
        with open(path, "w", encoding="utf-8") as file:
            for note in list_notes(db, owner):
                file.write(f"{note['id']}\t{note['title']}\n")
        return True
    except Exception:
        return False
