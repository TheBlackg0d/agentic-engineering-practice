---
description: Commit staged changes, push the current branch, and open a pull request
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git commit:*), Bash(git push:*), Bash(git branch:*), Bash(gh pr create:*)
---

Commit the currently staged changes, push them, and open a pull request. Follow these steps in order:

1. Run `git status` to show what will be committed.
2. Run `git diff --staged` to review the staged changes. If nothing is staged, stop and tell me.
3. Write a commit message in Conventional Commits format (`type(scope): summary`, e.g. `feat(tasks): add due date filter`), based only on what is staged. Add a short body explaining why, if the change is not obvious.
4. Run `git commit` with that message.
5. Get the current branch name with `git branch --show-current`, then run `git push origin <branch>`. If the branch is `main`, stop before pushing and ask me to create a feature branch first.
6. Run `gh pr create --fill` to open the pull request. This uses the commit message as the PR title and body.

When done, show me the commit hash and the PR URL.
