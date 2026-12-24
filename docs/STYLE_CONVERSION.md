# 画像からドット絵への変換

`studio/style.html` で PNG か WebP の画像を選び、大きさを決めて変換します。画像は外部へ送りません。変換した絵は「描く」で手直しするか、そのまま動きを付けられます。

## 変換の方法

計算は `src/reduce.js` の `PuppetReduce.convert(sources, options)` です。同じ画像と設定からは、いつも同じ絵ができます。

1. まわりの余白を除き、左右の中央、下端をそろえて配置します。2枚の画像は同じ縮尺と配色で変換します。
2. 見た目の差に合わせて色を選び（OKLab）、見分けにくい色は1つにまとめます。
3. 1画素の範囲で最も多い色を使います。暗い線が一定の割合を占めるときは、線を優先します。
4. マス目を4分の1画素まで動かし、1画素に1色が入りやすい位置を選びます。
5. 目や口のように、1つの色の上にある小さな目立つ形は、囲まなくても残します。80px未満の絵では、細い口や閉じた目は線の曲がりを、小さな丸い目は丸い形を優先して描きます。
   - 左右で対になる小さな形（目、眉、ほほなど）は、同じ形で描きます。目の光は、目が6画素以上あれば1画素で残します。
   - 80px未満の絵では、元の絵でつながっている輪郭が途切れないように、切れ目の画素を線の色で埋めます。
6. 囲んだ所では、目や口などの形ごとに1画素以上を残します。囲めるのは、1枚につき16か所までです。
7. まわりと似た色の離れた画素は、まわりの色に合わせます。輪郭から1画素だけ出た所も整えます。
8. 80px以上の絵では、曲線の段差に中間の色を入れて、なめらかに見せます。縦横にまっすぐな境目と、絵の外側の輪郭には入れません。中間の色も `colors` の数に含めます。
9. 1画素より細いひげや湯気は、線が続いていれば残します。

| 設定 | 値 |
|---|---|
| `width` `height` | 1〜128 |
| `colors` | 1〜15 |
| `margin` | 0〜16。大きさの半分未満 |
| `threshold` | 1〜255。これより薄い画素は透明にします |
| `edge` | `soft`（標準）、`line`（線をはっきり残す） |
| `detail` | `true`（標準）、`false`（小さな形を自動で残さない） |
| `blend` | `null`（標準。`edge` が `soft` で80px以上のときだけ中間の色を使う）、`true`、`false` |
| `keep` | 画像ごとの `[x, y, 幅, 高さ]` の一覧 |

画面では、変換を別の処理（`studio/style-worker.js`）で行います。大きな画像でも、変換中の画面は止まりません。

画面では、初めに96pxを選んでいます。細かさを保つには、96px か 128px が向いています。32px以下では細かい所がつぶれやすいため、残したい所を囲み、「描く」で手直ししてください。変換だけで仕上がることは保証しません。

目が2画素より小さくなる大きさを選ぶと、変換した後に、表情を残せる大きさを知らせます。計算は `PuppetReduce.advise(sources, options)` です。左右で対になる暗く丸い形を目とみなすため、見つからない絵や、目ではない形を目とみなす絵もあります。

以前の8種類の変換も残しています。同じ画像からは、これまでと同じ絵ができます。以下は、その仕様です。

## E30a / paired-pose style conversion (evaluation)
Studio/style.html (lowercase studio/style.html) accepts one or two local PNG/static WebP inputs up to 2048px / 8MiB. WebP preflight bounds RIFF and image headers; browser native decoder validates actual payload. No external calls, background removal, automatic segmentation or motion transfer. Original bytes unchanged. Six explicit profiles: 64/15 area, 32/8 area, 16/4 area, 32/8 nearest, 32/4 handheld and 32/2 monochrome. All retain the input canvas aspect and centered padding; front/rear share one weighted color histogram for matching palette. Fixed tone modes use absolute luminance bins after 15-color quantization. Transparent pixels stay index zero; opaque backgrounds remain opaque. Alpha threshold is adjustable; small features can disappear. Audit reports 4-connected opaque components, isolated opaque pixels, bounds, coverage and used colors, not a beauty score. Native preview and dark background support visual review. Choose a candidate explicitly, export PNG/static v1 per pose, or pass the chosen new raster to Motion Studio via existing draft transfer. Other candidates and poses aren't transferred. No original mutation, automatic approval, persistence or external AI. Existing single-image conversion, Core/Runtime and consumer contracts unchanged. Actual pinned APP-041 source front/rear is read in CI only, no copy of originals into PIXEL or public app changes. Short-lived evaluation artifact for visual review only. Future: part masks, pose alignment, motion mapping and transformation animation. APP-040 PR #40 feedback considered (native size, isolated pixel warnings); no merge or claim of visual quality.

## E30b detail and matte candidates
Adds 64/15 and 32/12 detail-aware modes (eight candidates total). For an area sample, take alpha-weighted darkest fifth only if its luminance is at least 14 below the mean; its histogram weight is four. Heuristic preserves some dark fine lines but may thicken edges and alter texture; no semantic eyes/ear detection. Existing six modes unchanged. Optional boundary-connected flat matte removal compares RGB against average of four opaque corner colors (max channel difference 12/24/40); flood-fill only matching opaque or transparent pixels. Four already-transparent corners are no-op; mismatching/mixed-alpha corners and complete erasure refuse. Enclosed matching pixels may remain; shadows and matching subject edges may be removed, require visual review. Original raster is never mutated. CI actual cat exports two shared-palette 64px candidates, verifies transparent outer row and exact Motion Studio handoff. No automatic motion, adoption or publication.
