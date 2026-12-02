import argparse

from report import load_entries, summarize


def main(argv=None):
    parser = argparse.ArgumentParser(description="Summarize time entries per project.")
    parser.add_argument("path", help="JSON file with time entries")
    args = parser.parse_args(argv)
    for project, hours in summarize(load_entries(args.path)).items():
        print(f"{project}: {hours:.1f} h")


if __name__ == "__main__":
    main()
