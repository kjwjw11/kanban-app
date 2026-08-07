---
argument-hint: [requirements]
description: Analyze requirements and generate a detailed specification document (spec.md) for spec-driven development
model: opus
---

## Arguments
$1 — the feature or project requirements to analyze (Korean or English supported)

## Instructions
1. **Analyze**: Carefully analyze the requirements provided in `$1`. Go beyond the literal text — identify implicit needs, edge cases, and ambiguities, and either flag them for clarification or note the reasonable assumption made.
2. **Generate `docs/{current_branch}/spec.md`**:
   - Determine `{current_branch}` from the current git branch (e.g. `git branch --show-current`).
   - Create the `docs/{current_branch}/` directory if it doesn't already exist.
   - Write `spec.md` with the following sections, in this exact order:
     - **Original Requirements** — the user's input verbatim, unedited
     - **Overview** — a brief summary of what is being built and why
     - **Goals** — clear, specific objectives this spec aims to achieve
     - **User Stories** — scenarios written from the user's/end-user's perspective
     - **Functional Requirements** — concrete behaviors and features the system must implement
     - **Non-Functional Requirements** — performance, security, accessibility, and other quality attributes
     - **Constraints & Assumptions** — known limitations, dependencies, and assumptions made during analysis
     - **Success Criteria** — measurable conditions that define when this spec is satisfied

## Report
1. Present a concise summary of the key points captured in the spec.
2. Guide the user to run `/sdd:plan [tech-stack]` as the next step.

## Quality
- Clear, unambiguous, and complete
- Testable and measurable
- Consistent with the user's original requirements
