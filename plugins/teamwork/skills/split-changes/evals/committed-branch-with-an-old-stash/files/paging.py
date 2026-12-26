"""Paging of the list."""

LIMIT = 10


def pages(count):
    """Number of pages for a count of rows."""
    return -(-count // LIMIT)


SIZE = 1
