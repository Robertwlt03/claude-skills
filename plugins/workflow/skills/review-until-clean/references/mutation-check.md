# Testing the tests

Green tests prove little when they would stay green with the code broken. So break the new code on
purpose and see whether a test notices.

1. **Save the state**: `git diff` into a file outside the project. New files Git does not track yet
   are not in that diff, so copy them next to it.
2. **Choose the breaks** in lines the change added or edited, 5 to 15 depending on its size, where a
   mistake would hurt: a limit (`<=` to `<`), a constant changed by one, a condition turned around, a
   guard removed, an early return, `+=` to `=`, an argument swapped, an error swallowed.
3. **One at a time**: make the break, run the related tests, put the line back at once. Never two
   breaks together, and never a break in code that talks to a real service or real data.
4. **Read the result.** Tests fail: caught. Tests stay green: a gap. Add the smallest test that fails
   with the break and passes without it, at the exact value the break moved. When the break changes
   nothing anyone could see, say why instead of writing a test.
5. **Compare with the saved state**: apart from the new tests, nothing may differ. A break left
   behind is worse than the gap it was looking for.

Skip it when the change has no logic (texts, styles, a pure move) or when the project has no tests
that can run, and say so. A break only an expensive setup could catch is named as "not cheaply
testable". Report "caught n of m" and the gaps that were closed.
