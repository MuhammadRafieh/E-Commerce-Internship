# Architecture Decision Records

Short records of decisions that are not obvious from the code. Each answers:
what was decided, what was rejected, and what it costs.

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](docs/adr/0001-monorepo-layout.md) | Four-workspace monorepo layout | Accepted |
| [0002](docs/adr/0002-local-retrieval-before-llm.md) | Local retrieval stays the source of truth for the assistant | Accepted |
| [0003](docs/adr/0003-single-tenant.md) | Single-tenant deployment, with tenancy scaffolding | Accepted |
| [0004](docs/adr/0004-role-from-database.md) | Authorisation reads the database, not the token | Accepted |

## Format

Keep it to roughly a page:

```markdown
# ADR NNNN: Title

**Status** Accepted | Superseded by ADR NNNN
**Date** YYYY-MM-DD

## Context
What forced a decision.

## Decision
What was chosen.

## Rejected
What else was considered, and why it lost.

## Consequences
What this makes easy, what it makes hard, what it costs.
```

An ADR is not a design document. It records *why*, so that the reasoning
survives the person who made it leaving the project.