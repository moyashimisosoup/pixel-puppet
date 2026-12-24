# E8 release and consumer readiness — decision draft
2026-12-13 JST. Review baseline `910529d30d464097f200409c53c31c6c72400829` ([main CI 49030771046](https://github.com/moyashimisosoup/pixel-puppet/actions/runs/49030771046)). This is a decision aid, not a grant, release or deployment approval. Recheck the actual candidate commit and diff before acting.

## Rights inventory
The existing stage-web allowlist contains 26 payload files and one generated manifest. The allowlist is an internal rehearsal scope, not a published distribution license.
| Group | Paths or origin | Decision still required |
|---|---|---|
| Runtime | src/core.js, src/runtime.js; core migrated from Shortcut Cat experimental PR #7 d075a343a08ed600899386f44222403de956469f | Confirm rights and chosen code license or limited cross-repo use |
| Authoring and UI | src/demo.js, png.js, draft.js, layers.js, checkpoint.js, shape-draft.js, pixel-ui.js, pixel-ui.css; studio/index.html, studio/studio.css, studio/studio.js, studio/motion.html, studio/motion.js | Confirm project-authored code rights and any third-party notices; code license only after approval |
| Entrypoints and demos | index.html, examples/runtime.html, examples/import.html, examples/ui-kit.html, examples/ui-kit.js, library/index.html, library/library.js | Review embedded data, inline examples and dependencies as well as code |
| C08 | examples/c08.json, derived from existing Shortcut Cat art and 36 legacy frames; see MIGRATION.md | Separate permission for public example display/download and cross-app distribution; do not infer from public repository |
| Synthetic samples | library/catalog.json and library/{spark,heart,chest}.puppet.json; catalog reports pending license | Owner confirms publication, asset license and redistribution scope separately |
| Generated stage-manifest.json | Generated at clean commit, hashes/bytes | Verify against approved allowlist; not a license |
The source records no third-party code transfer, but this review is not an exhaustive provenance or legal audit. Tests, tooling, development dependencies, and docs outside the web allowlist need their own scope if a repository-wide license is proposed. Do not accidentally license assets with a broad root license. A possible option is code-only MIT with explicit asset exclusions and a separate asset permission/notice; another is narrow owner-approved internal use with no public redistribution grant. No choice is made here.

## Release gates
1. Owner confirms code scope, C08 scope, synthetic samples scope and rights provenance/third-party notices. If any sample is not cleared, make a separate no-C08/no-sample edition with all references replaced or removed; simply dropping JSON breaks existing demo and studio links.
2. Review the exact staged paths and generated manifest at candidate commit. Keep current 26-file allowlist as the rehearsal, do not replace with whole-repo export.
3. Owner separately approves Pages publication. Follow App Factory [Pages standard](https://github.com/moyashimisosoup/app-factory/blob/main/docs/PAGES_ACTIONS_DEFAULT.md): source GitHub Actions, approved workflow, least privilege, readback, deploy run, actual URL and file verification. No config/credential changes before approval.
4. Physical iPhone Safari and PC: import strict PNG, draw and undo, add layer and anchor, edit shape, transfer, checkpoint save/restore/clear, export v2/v1/sheet and reimport, narrow viewport scroll, reduced motion and keyboard. Preserve downloaded files as recovery; no actual private assets in public CI.

## Shortcut Cat isolated trial
Read current main `c70a2f34e69f8fc24cee2a72d78031256bd313d3` and open experiment PR #7 head `ea76564b366e69d314898d5c65f55a37612cf8aa`. Keep PR #7 intact; it is historical E1, not the adoption vehicle. Consumer main currently renders `catImage` as a semantic span with C08 CSS classes and PNG fallback; `playPracticeMotion` uses `catMotionToken` and a timeout. Coordinate before any consumer write; formal cross-repo rights remain pending.
- After rights and coordination, pin Core/Runtime and C08 asset hashes in a fresh draft branch from latest consumer main. Never load from latest CDN. Preserve legacy PNG/CSS as default/rollback until trial passes.
- Candidate adapter owns one player per cat mount; destroy before DOM replacement and on non-persisted pagehide. Keep app state/tokens authoritative. Avoid async late mounts after rerender using a generation guard. Original span role/label and footprint remain; canvas decorative. On load/validation failure show existing PNG path.
- Compare all six clips and existing CSS frame durations, correct/incorrect/rapid Enter and virtual input, view switch, repeated render/no orphan canvas, reduced motion including live changes, game view, 390px, persistence and offline service worker/cache upgrade. Do not change learning logic. Verify physical device before enabling by default; no main/Pages change here.
- Reuse existing consumer CI (36/36 raster parity) as baseline. The new runtime live motion preference work is PR #8 and must pass independently before pinning. This document does not assert actual consumer integration.

## E14–E17 delta to E8 historical inventory
Current evaluation allowlist adds src/gif.js and src/proposal.js (28 payload paths plus generated manifest); modified editor files also require review. E8 baseline counts above remain historical. Re-run stage-web at the exact approved release candidate. No publication approval or license granted.

## E20 delta
Add src/rig.js to the internal rehearsal allowlist (29 payload paths); no rights or deployment approval. Verify all exact paths at candidate commit.

## E25 delta
Internal rehearsal allowlist adds src/image-request.js, src/image-link.js, studio/image-request.html, studio/image-request.js, examples/image-request.html (34 payload paths). Review exact current candidate before publication; local only, no external AI contract or rights grant.

## E26a delta
Add src/pixelize.js to internal rehearsal allowlist (35 payload paths). Browser-native PNG decode of user-selected bounded files only; no new third-party code or service. Publication rights/approval unchanged.

## E26c delta
Add src/image-stamps.js to internal rehearsal allowlist (36 payload paths). Original synthetic 12px icon patterns; separately review asset display and redistribution scope before publication. No license granted.

## E27a delta
Add src/animation-request.js, src/animation-stamps.js, studio/animation-request.html, studio/animation-request.js, examples/animation-request.html to internal rehearsal allowlist (41 payload paths). No deployment/rights grant.

## E30a delta
Add src/style-convert.js, studio/style.html and studio/style.js to the internal rehearsal allowlist (44 payload paths). Cat pose files are not bundled. No rights or deployment grant.

## Code license decision (2026-12-24)
The owner chose MIT for program code only. Artwork, including pixel data embedded in source files, and docs/ are excluded (LICENSE, ASSETS.md). The rights inventory above stays open for artwork. No publication or deployment approval.
