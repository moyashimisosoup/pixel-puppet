# E29a local delivery catalog (evaluation)
Separate from the browser authoring library and its drafts. Register only a verified selected-for-evaluation bundle from REQUEST_CLI.md. A catalog is a new local directory containing catalog.json and immutable asset-id/revision entries. No auto-registration, remote storage, public listing, GitHub writes or consumer installation.
 
```sh
node tools/delivery-catalog.cjs init deliveries
node tools/delivery-catalog.cjs add deliveries butterfly 1 FULL_REVIEWED_SOURCE_SHA delivery
node tools/delivery-catalog.cjs list deliveries
node tools/delivery-catalog.cjs inspect deliveries butterfly 1
node tools/delivery-catalog.cjs export deliveries butterfly 1 exported-butterfly
node tools/request.cjs verify exported-butterfly
```
Each record binds the asset ID/revision, full source commit (operator-provided, not remotely verified), caller, request/output/manifest hashes, dimensions and motions; rights always pending, scope evaluation-only. Copy the verified payload; never overwrite a registered revision. A revised asset gets a new explicit integer revision. Export verifies the exact selected revision and copies it to a new output directory; no implicit latest revision. list verifies all entries (max 512 per list); corrupt data fails closed. Metadata and file hashes are integrity checks, not signatures or proof of provenance, human approval or publication rights. Use trusted directories; no multi-writer synchronization or filesystem-level immutability. Never put private briefs/assets in a public repo. Production approval/consumer integration/registry sharing remain separate. The catalog deliberately does not alter library/catalog.json or the runtime API.
