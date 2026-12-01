"""Small tools for the CSV exports of the shop."""

import csv


def read_rows(path):
    with open(path, newline="") as file:
        return list(csv.reader(file))


def summarize(path):
    rows = read_rows(path)
    header = rows[0]
    d = {}
    for r in rows[1:]:
        x2 = r[1]
        d[r[0]] = d.get(r[0], 0) + float(x2)
    return header, d


def to_report(totals):
    out = ""
    for key in sorted(totals):
        out = out + key + ": " + str(round(totals[key], 2)) + "\n"
    return out


def count_lines(path):
    with open(path) as file:
        return sum(1 for _ in file)


def largest_file(paths):
    best = None
    for path in paths:
        if best is None or count_lines(path) > count_lines(best):
            best = path
    return best
