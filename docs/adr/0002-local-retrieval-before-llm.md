# ADR 0002: Local retrieval stays the source of truth

**Status:** Accepted
**Date:** 2026-10-13

## Context

The shopping assistant answers natural-language questions like *"something for
my dad under 2000"*. A language model can answer such questions fluently. It can
also confidently describe a product this store does not sell, at a price it
invented, and the UI will render those links.

The original design had no model at all: BM25 over the catalogue plus templated
responses. It could not hallucinate, because every fact in a reply came from a
database row. Its cost was repetitive, predictable phrasing.

## Decision

Retrieval is local and authoritative. A language model may rephrase the
result, and in `select` mode may choose which of the retrieved products to
show — but it does not decide **what exists**.

```
Local engine  → which products exist. Cannot be overridden by the model.
Groq (opt.)   → how the answer reads. May only describe rows it was given.
```

Three modes, set by `GROQ_ASSISTANT_MODE`:

| Mode | Who answers | Who picks products | API calls |
| --- | --- | --- | --- |
| `phrase` (default) | model rewords local results | local BM25 | only for product questions |
| `select` | model writes reply | model, from a ranked pool of 12 | product questions |
| `api` | model only | model, from the whole catalogue | every message |

## Rejected

**Replace retrieval with a raw model call.** Simplest to build and the most
fluent output. Rejected: it destroys the guarantee that the assistant cannot
invent a product or a price. That guarantee is the reason a shopper can trust
the reply enough to spend money on it.

**Fine-tuning or embeddings.** Better ranking. Deferred — BM25 over 11 products
already reaches 11/11 in `npm run test:ai`, so there is no measurable gain to
justify the added moving part.

## Consequences

**Benefit: hallucination is structurally prevented.** Product ids returned by the
model are validated against the candidate pool before display, so an invented id
is discarded rather than rendered. In `phrase` and `select` modes, product facts
come only from the database.

**Cost: one request per message in `api` mode.** Even `"thanks"` costs a call,
so rate limits bite far harder than in the other modes. Mitigated by a single
retry with backoff, and a fallback to the local engine reported as
`source: local-fallback`.

**Cost: the guarantee is weaker in `api` mode.** There, the model also writes the
reply, so "the catalogue is exhaustive" is a prompt instruction rather than an
architectural property. Id validation still applies, but prose could describe a
product the store does not carry.

**Cost: not fully free.** Local retrieval is real code — intent parsing, BM25,
scope gating — that a pure-model design would not need. `phrase` mode exists
precisely because that code was built first and remains the safer default.