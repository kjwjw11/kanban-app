---
argument-hint: [--all]
description: Implement the tasks from tasks.md, working group by group (or all at once with --all) for spec-driven development
model: opus
---

## Arguments
`--all` — optional flag; when present, implement all tasks in one pass instead of pausing for approval between groups

## Instructions
1. **Read `docs/{current_branch}/tasks.md`**: Determine `{current_branch}` from the current git branch (e.g. `git branch --show-current`) and read it to understand the task list and its order. If it doesn't exist yet, tell the user to run `/sdd:tasks` first and stop.
2. **Read `docs/{current_branch}/spec.md` and `docs/{current_branch}/plan.md`**: Reference both to confirm requirements and technical decisions while implementing.
3. **Implementation strategy**:
   - If `--all` is present: implement every task across all groups in sequence.
   - If `--all` is absent: implement one task group at a time, then stop and wait for the user's approval before moving to the next group.
4. **For each task**:
   - Mark it in progress.
   - Implement the functionality with clean code that follows the project's existing patterns and conventions.
   - Verify it works (run relevant tests/build/lint, or manually exercise the behavior).
   - Mark it complete.

## Report
1. What was implemented, mapped back to task IDs.
2. Files created or modified.
3. How to test — manual testing steps, test commands, expected results, and edge cases to check.
4. Next steps (only when `--all` was not used): which group is next and how to continue.

## Quality
- Matches the behavior specified in spec.md and the decisions in plan.md
- No task is marked complete without being verified to work
