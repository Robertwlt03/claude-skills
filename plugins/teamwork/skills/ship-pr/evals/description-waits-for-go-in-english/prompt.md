---
max_turns: 30
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

Write the MR description for !404, without a banner. GitLab is not connected here: mr.json has the MR and the ticket, the change is committed on this branch. I ran php tests/run.php, all green. I have not tried it on the test server.

Details: use this layout: ### 🔧 What changes / ### 💡 Why / ### ✅ Tested / ---, then the lines Refs: #<ticket> and Closes <ticket>.
