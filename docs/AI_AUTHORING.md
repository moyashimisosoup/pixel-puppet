# AI authoring and verification (E6 evaluation)
Node 22+, no external API or package install. Run from a pinned checkout.
```sh
node tools/puppet.cjs create drawing.json asset.json
node tools/puppet.cjs inspect asset.json
node tools/puppet.cjs render asset.json preview.png
node tools/puppet.cjs import preview.png check.json
node tools/puppet.cjs migrate asset.json example editable.json
node tools/puppet.cjs compile editable.json runtime.json
node tools/puppet.cjs validate runtime.json
```
Example drawing.json:
```json
{"width":8,"height":8,"palette":["#00000000","#34493fff"],"ops":[{"type":"rect","args":[1,1,6,6,1]},{"type":"paint","args":[3,3,1]}]}
```
Commands paint(x,y,color), line(x0,y0,x1,y1,color), rect(same,outline), fill(x,y,color), flip("x"|"y"). All integer, explicit palette indices, transparent 0. Max 4096 operations, 128px canvas, 15 opaque colors. Use explicit v2 layer/variant data from ASSET_V2.md; validate after each edit; CLI template V2 LAYER KIND NAME OUT applies bob/sway/blink, compile ASSET OUT makes v1; render ASSET PNG CLIP FRAME checks actual frame; diff A B OUT requires identical palette/dimensions and emits indexed patch for original rasters. PNG render uses native resolution and normalized RGBA. Existing outputs are never overwritten; no arbitrary code execution from JSON. Inspect reports dimensions, colors, opaque count, normalized original hash, layers, clips and durations. Validate v2 verifies original hash when present. Compare render with intended artwork visually; structural pass is not aesthetic approval. No automatic rig or generative AI API. CLI output and sample rights are evaluation-only until authorized; do not place private assets into public repository.
