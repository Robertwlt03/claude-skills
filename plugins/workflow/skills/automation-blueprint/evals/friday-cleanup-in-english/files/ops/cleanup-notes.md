# Friday staging cleanup

Takes about 30 minutes, every Friday afternoon. Skipped twice last month and staging ran out of
disk on Monday.

1. `ssh deploy@staging.internal`
2. `psql -l` and drop every database named `preview_pr_<number>` whose pull request was closed
   more than 7 days ago (check the PR on GitHub first; once I dropped one that was still open).
3. Delete files older than 14 days in `/srv/uploads/test/`.
4. `df -h /` and write down the free space.
5. Post "staging cleanup done, <free space> free" in the #dev channel.
