# ライセンスの範囲

プログラムのコードは [MIT ライセンス](LICENSE)で使えます。絵と文書は対象外で、使える条件はまだ決まっていません。

## MIT ライセンスの対象

`src/`、`studio/`、`library/`、`examples/`、`evaluation/`、`tools/`、`tests/` と `index.html` にあるプログラムのコード（JavaScript、HTML、CSS、Python）が対象です。

`src/core.js` と `src/runtime.js` をほかのアプリに入れるときは、`LICENSE` も一緒に入れてください。

## 対象外

絵のデータは、コードのファイルに書かれているものも対象外です。主な場所は次のとおりです。

| 絵 | 場所 |
|---|---|
| C08 の猫 | `examples/c08.json`、`tests/fixtures/legacy-c08.cjs` |
| サンプル素材3種 | `library/spark.puppet.json`、`library/heart.puppet.json`、`library/chest.puppet.json` |
| 内蔵の図柄9種 | `src/image-stamps.js` の `stamps` |
| 練習猫 | `src/rig.js` の `practice` |
| 見本用の小さな絵 | `examples/runtime.html`、`examples/ui-kit.js`、`tools/build-consumer.cjs` |

`docs/` の文書と画像も対象外です。

## 自分で作った絵

Pixel Puppet で自分が描いた絵や動きに、このライセンスはかかりません。書き出した JSON の `rights` は絵の権利の欄で、`unverified`（未確認）のままです。
