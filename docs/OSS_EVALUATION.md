# E18a — OSS interoperability and comparison (evaluation)
2026-12-13 JST. Baseline main 4b780bed288c07aa21dda8750f1894eb8906a448; core.js Git blob 8951d5d9867c6188b2ed391d109be63465fdf9c3 and gif.js blob a4041b10b2582e0a126a684d9320fb4a9f59810b. Both source copies were checked with git hash-object against the connector readback before actual execution. Node 22.16.0, Python Pillow 12.3.0, ImageMagick 7.1.2-1 Q16-HDRI x86_64. Synthetic input only; no external package install, no third-party code incorporated, no consumer writes.

## Actual independent GIF experiment
Three generated indexed fixtures, 3 distinct frames each, opaque black distinct from transparent black, disappearing pixels, mixed colors and variable duration. Source durations 17/34/103ms; exported 20/30/100ms. Pillow decoded all dimensions/frames/RGBA/durations and loop metadata (two infinite, one once); ImageMagick coalesced RGBA and delays independently. Normalize RGB only where alpha=0. Both passed 9/9 frames (50,112 spatial pixels per decoder). Pillow independently encoded the same indexed frames with transparency=0, disposal=2, optimize=False and matching delays/loop; decoded parity also passed. Size is measured, not a general benchmark.
| Case | Pixel Puppet bytes | Pillow bytes | Parity |
|---|---:|---:|---|
| 8x8 loop | 282 | 238 | PASS |
| 128x128 once | 34823 | 1991 | PASS |
| 16x16 loop | 687 | 350 | PASS |
The large synthetic fixture has highly repetitive raster data; 17.49x byte difference exposes the deliberate literal-only LZW inefficiency. Optimize the independent authoring encoder later with bounded dictionary and code-width tests; do not change Runtime or sacrifice exact pixels/timing. No third-party encoder imported. No claim about all GIFs, viewer playback policy, or editor usability.

Reproduce from fixed reviewed checkout using already available Node 22+, Pillow and ImageMagick 7 (no automatic installation):
```sh
node tools/oss-gif-fixtures.cjs NEW_DIRECTORY
python tools/compare-oss-gif.py NEW_DIRECTORY
```
Use a fresh directory each run; neither tool overwrites existing outputs. Optional external tool trial, not a browser dependency. Normal CI tests deterministic fixture generation without third-party tools; CI does not imply the Python/ImageMagick comparison ran there.

## Editor/engine comparison (official docs review, not hands-on)
- [Piskel](https://github.com/piskelapp/piskel) Apache-2.0: web frame-based editing/export and onion skin; strong UI reference. No evidence of Pixel Puppet-style source-hash acceptance gate in reviewed README. Do not import code merely because license is permissive.
- [Pixelorama](https://github.com/Orama-Interactive/Pixelorama) MIT: Godot, frame/layer timeline, tags, indexed mode and non-destructive effects; reference for more efficient manual authoring. Not a drop-in small JS Runtime.
- [LibreSprite](https://github.com/LibreSprite/LibreSprite) GPLv2-derived: editing/animation and sprite-sheet workflow reference. No code reuse until exact licensing and distribution decision.
- [ink-and-bones](https://github.com/sero-labs/ink-and-bones) MIT: deterministic TypeScript skeleton/IK/cloth and renderer-agnostic playback, candidate for later isolated comparison of whole-body motion; dependencies, actual size, raster constraints and license scope not verified by execution.
- [Pillow GIF options](https://pillow.readthedocs.io/en/stable/handbook/image-file-formats.html#gif), [ImageMagick coalescing](https://usage.imagemagick.org/anim_basics/): proven independent format tools in this trial, not new dependencies.
The four editor/engine programs were not installed in the available execution container; GitHub git transport could not resolve host. No browser editor interaction or C08 import/re-export in these programs was performed. Keep E18b open. Do not infer absence of a feature from documentation silence. Check exact licenses/versions and rights before code reuse.

## E18b isolated editor/engine acceptance plan
Use the same synthetic fixtures, then only rights-cleared C08 if authorized. Record exact installed version/commit, import and frame-edit operations, export format, frame pixel/alpha/delay parity against v1 compiler, loop semantics, sheet layout and edit time/operations from observed trial (no guessed productivity numbers). Compare motion combination, layers, anchors, exact original restoration, runtime gzip/CPU and teardown on identical cases where supported. Piskel/Pixelorama/LibreSprite are editing references, ink-and-bones is a candidate for hierarchical poses, not an automatic adoption. Evaluate new dependencies, rights and reproducibility separately.

## E20 hierarchy design review
Reviewed PixelOver scene/bone hierarchy and Godot Skeleton2D local transform documentation alongside ink-and-bones README. See LINKED_MOTION.md for the independent authoring-only integer bake design. This is a concept comparison, not a completed external tool trial; E18b remains open.
