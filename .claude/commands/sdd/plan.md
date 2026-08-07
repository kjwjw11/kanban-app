---
argument-hint: [tech-stack]
description: Design the technology stack and generate a detailed implementation plan (plan.md) for spec-driven development
model: opus
---

## Arguments
$1 — the technology stack to use, if the user wants to specify one (optional; Korean or English supported)

## Instructions
1. **Read `docs/{current_branch}/spec.md`**: Determine `{current_branch}` from the current git branch (e.g. `git branch --show-current`) and read the spec to understand the feature requirements. If the spec doesn't exist yet, tell the user to run `/sdd:spec` first and stop.
2. **Determine the technology stack**:
   - If the user provided a stack in `$1`, use it as-is.
   - Otherwise, analyze the existing project structure (package.json, config files, existing source layout, etc.) and choose a stack that fits the spec's requirements and the project's current conventions.
3. **Generate `docs/{current_branch}/plan.md`** with the following sections, in this exact order:
   - **Original Tech Stack Request** — the user's `$1` input verbatim, or a note that none was provided
   - **Technology Stack** — languages, frameworks, and libraries to be used
   - **Architecture Overview** — high-level system design
   - **Data Models** — database schema and data structures
   - **API Design** — endpoints, requests/responses, if applicable
   - **Component Structure** — component hierarchy, if applicable
   - **State Management** — how data flows through the system
   - **Security Considerations** — authentication, authorization, data protection
   - **Testing Strategy** — unit, integration, and E2E testing approach
   - **Deployment Plan** — build process and environment configuration
   - **Dependencies** — packages and their versions

## Report
1. Summarize the rationale behind the technology choices and the key architectural decisions.
2. Guide the user to run `/sdd:tasks` as the next step.

## Quality
- Technically feasible and consistent with the spec
- Detailed enough to implement from, and follows best practices
