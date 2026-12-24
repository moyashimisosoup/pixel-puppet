# 試験の動かし方

## 単体試験

```sh
node --test tests/*.test.cjs
```

symlink を作る権限がない Windows では、symlink を拒否する試験だけを理由付きで省略します。CI では省略しません。

公開用ファイルの試験は、取り出したファイルがコミット済みの内容とバイト単位で一致するかを調べます。`.gitattributes` を追加する前に clone したフォルダでは、改行が CRLF のまま残って不一致になることがあります。未コミットの変更がないことを確かめてから、clone し直してください。

## ブラウザ試験

```sh
npm install --no-save --no-package-lock playwright@1.56.1
npx playwright install chromium
node tests/browser-smoke.cjs
```

機能ごとに `tests/browser/` のファイルへ分かれています。名前を渡すと、その試験だけを実行します。

```sh
node tests/browser-smoke.cjs drawing recipes
```

| 環境変数 | 値 | 既定 |
|---|---|---|
| `PIXEL_BROWSER` | `chromium` または `webkit` | `chromium` |
| `PIXEL_BROWSER_CHANNEL` | `msedge` など、PC に入っているブラウザ | なし |
| `PIXEL_BROWSER_JOBS` | 同時に動かす数（1〜8） | 3 |

WebKit に `ImageDecoder` がない場合は、GIF のブラウザでの復号を省略します。その場合も、保存した GIF のバイト列は確認します。WebKit の試験は、iPhone や Mac の Safari の実機確認の代わりにはなりません。

## 分割前後の対応

以前の `tests/browser-smoke.cjs` にあった検査は、次のファイルへ移しました。`assert` の数は、移した時点で前後とも294件です。

| ファイル | 分割前の合格行 |
|---|---|
| `demo-runtime` | Pixel Puppet Chromium: C08 fixture |
| `png-import` | Strict PNG import |
| `drawing` | Mini Studio keyboard, mouse, touch |
| `motion-studio` | E14、Motion Studio mask, pose, timeline |
| `shape-checkpoint` | Studio direct transfer、Shape canvas and explicit local checkpoints |
| `motion-workspace` | E10 |
| `ui-kit-library` | E11、E12、E13 の Runtime pack、Pixel UI Kit |
| `motion-tools` | E13 のテンプレート画面、E15、E17、E20、E21、E22、E23b |
| `recipes` | E24、E24b |
| `drawing-workspace` | E16 |
| `image-request` | E25a、E25b、E26a/b |
| `animation-request` | E27a、E27b |

分割後に追加した `autosave` では、自動保存、画面の往復、版、別タブとの競合、容量不足、以前の保存の取り込みを確かめます。

`edit-basics` では、部位と動作の改名、削除、即時反映、ショートカットを確かめます。

`weld` では、下地の比較と採用、すき間の印、レシピの大きさとテンポを確かめます。計算部分の試験は `tests/weld.test.cjs` にあります。

`style` では、画像の変換、残したい所の指定、「描く」と「部位」への受け渡しを確かめます。縦横2048pxの画像を変換する時間も表示します。計算部分の試験は `tests/reduce.test.cjs` です。

`tabs` では、描く、部位、動き、書き出すの順に、画面に見えている操作だけで進めることを確かめます。「動き」で最初に見えるボタンの数も数えます。ほかのブラウザ試験は、隠れた欄を開いてから操作します（`tests/browser/helpers.cjs` の `reveal`）。描き直しの引き継ぎと GIF の拡大は `tests/repaint.test.cjs` で確かめます。

`zoom-selection` では、範囲選択、移動と複写、左右対称、拡大と表示の移動を確かめます。スマホの画面幅では、2本指の操作で線が入らないことも確かめます。計算部分の試験は `tests/selection.test.cjs` にあります。

`review` では、見え方の表示、版の比較、1画素だけの点、拡大した PNG を確かめます。画像を開き、画面の中だけで直して新しい版として保存できることも確かめます。計算部分の試験は `tests/review.test.cjs` にあります。

`sheet` では、軽い納品形式の保存と再生、ライブラリの新しい版の保存、以前の版に戻す操作を確かめます。全コマの一致と容量の試験は `tests/sheet.test.cjs` にあります。

`library-storage` では、ライブラリの引き継ぎ、4 MiB を超える保存、別タブとの競合、容量不足を確かめます。

## C08 素材の再生成

`node tools/build-fixture.cjs <新しいファイル>` で書き出します。既存のファイルは上書きしません。
