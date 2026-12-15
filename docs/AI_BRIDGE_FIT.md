# AI Bridge fit assessment — APP-039 / PIXEL
2026-12-13 JST. Decision: **local workflow candidate; shared adapter and external AI connection deferred**.
References: [App Factory Issue #64](https://github.com/moyashimisosoup/app-factory/issues/64), [PR #63](https://github.com/moyashimisosoup/app-factory/pull/63) (read at a204b5ba1a6f1167f05c6eeed09097fb4cb578be per current PR description; Experimental; shared boundary comparison in APP-038/040 only), [AI authoring](AI_AUTHORING.md), [v2 format](ASSET_V2.md). Do not copy the Factory module or assume its rights grant; AF-Windows license is not a general license.

## Existing capabilities and gaps
| Bridge concept | PIXEL now | Fit |
|---|---|---|
| Structured input | Drawing CLI and v1/v2 explicit indexed formats, size limits | Reuse, no second drawing language |
| Domain validation | Core compile, layer seal and compile, pixel diff, PNG roundtrip | Keep engine authoritative; JSON Schema can add envelope checks but never replaces pixel validation |
| Prepare / preview | CLI generates separate output, inspect/render/diff; Studio preview | Add a local proposal envelope, not a new renderer |
| Confirmation / commit / receipt | Explicit export/checkpoint, no overwrite in CLI | Add identity and revision checks, show exact diff before acceptance; no automatic AI write |
| Analysis packet | inspect reports size, color count, hash, layers, clips and durations | Local minimal quality report, not user activity or image upload |
| Auth / sync / MCP | No account, server or external API | Not required for local app; defer until actual demand and approval |

## Minimal candidate, not implemented
Proposal envelope version 1: requestId, intent (create-new or propose-motion only), source asset id/revision/originalHash (required for motion), payload (existing authoring format), expected output kind. Treat text and metadata as untrusted data, reject unknown intent and fields. No arbitrary paths, scripts, destructive replace, asset deletion, network URL or privileged operations. New drawing is a separate asset, never mutation of approved source.
Prepare reads a local asset, seals it, and compiles an isolated candidate. Preview shows both images/frames, changed-pixel counts, source hash, clip durations, diagnostics and limitations; validate original pixels/locks/terminal behavior before approval. A later explicit user action accepts that exact proposal only if the current source identity and full revision/content fingerprint still match; changed candidate or stale base requires re-preview. A local receipt reports accepted output hash, original hash and actual export/checkpoint outcome (do not imply disk write from a download click alone). Repeated same ID must not create duplicate committed revisions; unknown or expired ID refused. No persistence of proposal history until a storage/privacy decision.
First synthetic-only acceptance tests: malformed/oversized JSON, reserved fields, stale source, changed payload after preview, duplicate ID, validation refusal, no original mutation, cancel/no write, no external requests, success roundtrip. Compare with CLI outputs rather than reimplementing. Use a small local boundary if needed; only evaluate Factory fixed module once rights and compatibility are established. No AI API, MCP registration, cloud sync, credential change or public release authorized by this assessment.

## E17 implementation boundary
Local propose-motion only is implemented as an evaluation candidate. See LOCAL_MOTION_PROPOSAL.md and tests/proposal.test.cjs. Existing compiler and runtime are reused; no shared adapter import or external connection. create-new remains separate future evaluation. Receipt reports editor acceptance, not file/terminal persistence. Session replay protection is intentionally not a cross-reload ledger.

## E25a local create-new evaluation
Static image request/result file exchange and isolated proposal preview/explicit acceptance implemented in IMAGE_REQUEST.md. Reuses Core compile; separate caller example validates request/output hashes. No shared adapter import, external API, authentication, persistence or live RPC. Manual AI prompt is opt-in copy; built-in presets are deterministic, not AI. Actual app adoption and public deployment remain separate.

## E27a animated creation boundary
Separate animated request/result codec uses existing compiler and runtime, validated exact clips, explicit preview/approval/return and file/popup transport. See ANIMATION_REQUEST.md. No shared adapter or external AI, storage or deployment.

## E28b offline request CLI
Existing request codecs reused for explicit local issue/generate/project/proposal/PNG/verify/select. Candidate and selected-for-evaluation folders distinguished; hash confirmation does not authenticate a person or grant rights. No remote AI tool registration or automated GitHub writes. See REQUEST_CLI.md.
