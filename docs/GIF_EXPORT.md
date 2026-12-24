# GIF animation export (E14 evaluation)
Motion Studio → 使う → 選択動作のGIF. A pending shape draft must be saved/discarded first. Export uses the existing v2 compiler then v1 validator; no mutation. Native 1..128px, up to 256 frames per clip. GIF89a global 16-entry table preserves all indexed colors, index 0 transparent, full-canvas images, disposal restore-background. Infinite repeat extension only for loop=true; non-loop plays once (viewer behavior may vary). No scaling or palette quantization. E14 used literal LZW; E19 uses a per-frame bounded dictionary with variable 5–12-bit codes, clearing at capacity. No GIF importer.
GIF stores centiseconds, not arbitrary milliseconds. Cumulative target rounds to nearest 10ms, with a 20ms minimum per frame to reduce common decoder clamping. Source and encoded total are reported; individual durations and total may differ, especially repeated 16ms frames. JSON remains exact timing source. Some viewers may apply additional timing policies. Use PNG/JSON or Runtime for exact ms scheduling.
Tests: independent GIF block/LZW reader checks palette, transparency flag/disposal, index pixels, C08 all clips, loop and duration, large block boundaries and invalid input. Browser smoke downloads real GIF and uses Chromium ImageDecoder to compare decoded RGBA and delays. Physical Safari/iOS remains a later gate. E19 adds dictionary width/reset and deterministic compression tests.
No runtime module change, external code, external service, Pages or rights grant.

## E18a independent format comparison
See OSS_EVALUATION.md for actual Pillow/ImageMagick synthetic decode tests and size results. Large repetitive 128px trial: 34823 bytes vs Pillow 1991 bytes, both exact decoded pixels. Prioritize dictionary compression without changing representation or timing; no Runtime change or dependency import.

## E19 dictionary compression
Full-frame indexed raster and timing are unchanged; only the compressed image data changes. Per-frame dictionary uses integer prefix/suffix keys, at most 4078 learned codes, resets at capacity, and emits the terminal code at the decoder's current width. Tests exercise tiny inputs, code-width boundaries, 12-bit saturation/reset, high entropy, all C08 clips, and the fixed 128px E18a repetitive fixture (<3000 bytes, vs 34823 bytes before). No global palette reduction, cropping, frame merging, lossy quantization or production dependency. Independent external decoder reproduction uses the same E18a tools.

## 拡大して保存する

「書き出す」では、GIF と選んだコマの PNG を、原寸から16倍までの整数倍で保存できます。長い辺が1024px を超える大きさは選べません。
