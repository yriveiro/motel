# julianarchila/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/julianarchila/motel
- created 2026-07-15 · last push 2026-07-15
- unique commits vs upstream `3118621`: **1**
- changes to port: **1** · removed from the working catalog: **0**
- areas: `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Detect AI calls from GenAI semantic convention attributes

- **diff-id:** `9c687151a1` · **area:** `store` · **upstream check:** gap (14% of added lines already in upstream tree)
- **commits (1):**
  - `3e7f8c65112a96fdc2f4c1530e0644601d48f6f9` · 2026-07-15 · Support GenAI semantic convention calls · [diff](https://github.com/julianarchila/motel/commit/3e7f8c65112a96fdc2f4c1530e0644601d48f6f9)
- **implements:** Adds `genAiOperation` (`gen_ai.operation.name`), `genAiConversationId` (`gen_ai.conversation.id`) and `genAiToolName` (`gen_ai.tool.name`) to `AI_ATTR_MAP` in `src/domain.ts`, then widens the AI-call SQL in `src/services/TelemetryStore.ts`: `buildAiWhereClauses` accepts a span as an AI call when it has a `gen_ai.operation.name` attribute (limited to `execute_tool` unless the span lacks `ai.operationId`, so AI SDK spans are not double-counted), matches the `operation` and `sessionId` filters against either the `ai.*` keys or their `gen_ai.*` counterparts via `EXISTS` subqueries on `span_attributes`, counts `execute_tool` children as tool calls, and `getAiCall` resolves spans by `gen_ai.operation.name` while falling back to `gen_ai.conversation.id` / `gen_ai.tool.name` for session and tool name. `src/telemetry.test.ts` adds a GenAI `execute_tool` fixture, keeps a legacy `ai.toolCall` sibling, and adds tests for GenAI detection via `sessionId` and `getAiCall`.
- **solves:** Motel's AI call list, stats, detail and tool-call counting only recognized Vercel AI SDK `ai.*` spans, so calls instrumented with the OpenTelemetry GenAI semantic conventions (`gen_ai.*`, emitted by non-AI-SDK frameworks) were invisible in `/api/ai/calls` and the AI pages. Enables cross-vendor AI observability without a separate ingest path.
- **candidates:** `genai-semconv` `ai-call-detection` `ai-session-filter` `tool-call-count` `ai-calls-query`
- **labels:** `query/ai-semconv`
- **Overlap:** [`ai-call-detection`](../overlaps.md#ai-call-detection) — also implemented in [phall1](./phall1.md)
- **port-risk:** low — applies to `src/services/TelemetryStore.ts` and `src/telemetry.test.ts`; current `main` (0.2.8) differs from the patch base (0.2.6) only in unrelated severity/`COLLATE NOCASE` hunks and one test hunk at line 667, so the AI-query and fixture regions are untouched.
