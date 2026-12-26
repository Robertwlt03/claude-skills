# The brief of a ticket session

A fresh session knows nothing. Write out:

- ticket key and link, the decisions from the comments, the acceptance criteria, what is not part;
- the files to read first and the command that proves the work;
- the details from the user's prompt and these rules, in full:

1. Build the smallest change that meets the criteria, with a test for every new guard and branch.
   Before you build a guard or an allowlist, read the code that consumes the input and list every
   name and value it accepts. A new refusal leaves a trace someone can find.
   A new worktree has no ignored files such as `vendor/` or `.env`: install what the tests need
   and run them once before you change anything.
2. Write it so a colleague can read it without studying it: small steps, a named helper per step,
   a loop instead of nested calls. The clearer form wins over the dense one.
3. Then review it in rounds with fresh reviewer sessions that only report, question each finding,
   fix the real ones, and stop at the first clean round, at most after five.
4. Then break the new code on purpose in 5 to 15 places, one at a time, put each back at once, and
   add a test for every break nobody noticed.
5. Then stop and report: what changed, test results, the rounds, "caught n of m", commit proposal,
   test plan (cases, expected results, what to deploy), new texts for users, open questions, and
   each decision the brief did not settle.
6. Never commit, stage, push or upload, never write to the tracker or the code host, never use a
   shared or live system.
7. When you need a file outside the brief or one of another session, stop and report first.
