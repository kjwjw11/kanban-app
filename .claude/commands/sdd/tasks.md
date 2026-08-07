---
argument-hint: [focus-area]
description: Break down the plan into an actionable, dependency-ordered task list (tasks.md) for spec-driven development
model: opus
---

## Arguments
$1 — an optional focus area or constraint to emphasize when breaking down tasks (optional; Korean or English supported)

## Instructions
1. **Read `docs/{current_branch}/spec.md` and `docs/{current_branch}/plan.md`**: Determine `{current_branch}` from the current git branch (e.g. `git branch --show-current`) and read both documents to fully understand the requirements and the implementation plan. If either doesn't exist yet, tell the user to run `/sdd:spec` and/or `/sdd:plan` first and stop.
2. **Generate `docs/{current_branch}/tasks.md`**:
   - Organize tasks into logical **Task Groups** (e.g. by feature area, layer, or milestone).
   - Number each task **T-001**, **T-002**, etc., sequentially across the whole document.
   - For each task, include:
     - **Purpose** — why this task exists and what it accomplishes
     - **Required (Yes/No)** — whether the task is essential to satisfy the spec, or optional/nice-to-have
   - Keep each task atomic and independently testable/verifiable.
   - Order tasks within and across groups so that dependencies are respected (a task never precedes work it depends on).

## Report
1. Report the total number of tasks, the number of groups, a summary of each task (ID, description, purpose, required status), and the complexity (Low/Medium/High) of each group.
2. Guide the user to run `/sdd:implement [--all]` as the next step.

## Quality
- Covers every aspect of the spec and plan
- Written clearly with a realistic, achievable scope
