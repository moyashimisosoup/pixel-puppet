# E28b offline request CLI (evaluation)
Node 22+, existing Core/Layers/image/animation contracts. No dependency installation, network, external AI, GitHub writes or consumer deployment. CLI can be run in a cloud CI/Codex checkout; authoring and selection are distinct.
 
## Example: butterfly delivery
Create request-spec.json (requestId optional; otherwise random UUID):
```json
{"caller":"example-app","width":16,"height":16,"maxColors":4,"brief":"小さな蝶","motions":[{"name":"flutter","loop":true}]}
```
```sh
node tools/request.cjs list
node tools/request.cjs issue animation request-spec.json request.json
node tools/request.cjs generate request.json butterfly candidate
node tools/request.cjs verify candidate
# Review original.png and clip-flutter.gif. Copy the exact outputHash from verify.
node tools/request.cjs select candidate sha256:REPLACE_WITH_EXACT_OUTPUT_HASH delivery
node tools/request.cjs verify delivery
```
Image spec instead uses kind (custom/spark/heart) rather than motions. generate selects an explicit compatible template, not natural-language AI. For manually produced content: project REQUEST ASSET NEW_DIR (validated v1/v2; static original or requested motion subset), proposal REQUEST PROPOSAL NEW_DIR (image proposal JSON), png REQUEST PNG nearest|area ALPHA NEW_DIR (image only, strict existing decoder <=128px/2MiB; larger PNG browser route unchanged). Existing tools/puppet.cjs remains the lower-level authoring CLI.
 
## Bundle contract
request.json, result.json, asset.puppet.json, original.png, clip-NAME.gif for each animation clip, manifest.json. Canonical request-bound result verification, byte lengths/SHA256 for exact files; verify reconstructs canonical JSON/GIF, independently decodes PNG and compares RGBA, rejects extra/missing files and symlinks. All outputs in a new directory, no implicit overwrite. select creates a separate evaluation bundle, requires matching outputHash and verified candidate, includes selection.json. Original candidate remains unchanged. Selection is an explicit local operation, not proof of human identity, visual review, license, approval authority or remote delivery. Hashes are integrity checks, not signatures; do not trust arbitrary bundles or untrusted directories. Runtime JSON is the actual source for playback; GIF time rounding follows existing encoder. No durable receipt or auto-commit. Pin reviewed source revision and handle actual consumer PR separately.

For immutable local evaluation revision tracking after selection, see DELIVERY_CATALOG.md. Do not treat a selected bundle as authorization to publish.
