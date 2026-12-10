# Pixel Puppet（仮称）｜ドット操作エンジン独立構想
2026-12-11 JST / 構想・未採用、別Repo未作成。Shortcut Cat APP-032のC08を最初の回帰試験素材とする。名称も仮。

## 目的
既存の画像編集・描画ツールを再実装するのでなく、確定した小さなドット絵を非破壊で動かす。原画とパレットを保存し、ドット座標・部位・変形・時間を構造化し、同じ入力から同じ出力を得る。

## 先行システム調査（公式文書・公開READMEの一次確認。実機検証・ライセンス精査前）
- Piskel https://github.com/piskelapp/piskel — Webエディタ、フレームとGIF・シート出力。Apache-2.0。描画UIと入出力の再利用候補。
- Pixelorama https://github.com/Orama-Interactive/Pixelorama — MIT、Godot/Web、レイヤー・フレームタグ・オニオンスキン。制作UI参考。
- Aseprite https://aseprite.org/docs/sprite-sheet/ — スプライトシート等の制作・出力形式参考。現行コードは独自ライセンス。LibreSprite https://github.com/LibreSprite/LibreSprite はGPLv2由来。コード流用前に条件確認。
- PixelOver https://docs.pixelover.io/tutorials/bones_animation/ — 原画部位分割、ボーン、IK、ピクセル向け変形。最も近い既存製品の一つ。まず使い勝手を比較。
- ink-and-bones https://github.com/sero-labs/ink-and-bones — 決定論的TypeScriptのパペットエンジン。近接領域の実装候補。ライセンス・成熟度・依存を検証前に採用しない。
- PixelForge https://github.com/KodoRe/pixel-forge — README記載の決定論的JSON生成とアニメーション、MIT表記。小規模プロジェクトにつき実装・保守状況の検証が必要。
独自性は未証明。既存ツールで同じ目的を達成できるか、C08を実際に移植して比較する。

## MVP
- 固定原画（24〜64px目安、RGBA/インデックス色）、グリッド補正と透過は明示確認。承認原画は変更不可、別版を保存。
- 部位マスク：頭、目、耳、尾、胴、脚など。重なり順、原点、接合点、隠れた画素を明示。整数移動、反転、差分描画、フレームごとの局所修正。回転等は将来、ジャギーを人が確認。
- タイムライン：フレーム継続時間・単発/ループ・停止・原画への復帰。オニオンスキンと差分ビュー。動作テンプレートは部位構造に依存し、全キャラに無条件適用しない。
- 画素検証：原画ハッシュ、指定色のみ、範囲外/消失画素/接合部の検査、固定領域一致、同一入力からバイト一致、最終フレーム原画一致（必要な動作のみ）。
- PNG原画・PNGアトラス＋JSONメタデータ、GIF任意、Web再生器。編集用JSONはバージョン管理できる形。AIからは検証可能なJSON操作指示を受けるが無断再生成しない。
- 画面：左原画、中央拡大ピクセル・部位、右操作パラメータ、下タイムライン。全処理ブラウザ内を初期目標。

## 開発順
E0 比較：Piskel/PixelOver/近接ライブラリでC08を再現できるか検証し、既存OSS活用可否を判断。
E1 原画固定＋部位マスク＋整数差分（現在のbuild-c08-assets.cjsを参考に分離設計）。
E2 タイムライン・アトラス/JSON・GIF出力。C08の既存出力を回帰試験にする。
E3 Web編集UI、AI用操作JSON、複数素材・動作ライブラリ。
E4 独立パッケージ/アプリ化、Shortcut Cat・他アプリで再利用。依存・ライセンス・配布・API互換性を確定。
原画とエンジンの著作権・公開条件は分離。既存コードの流用はライセンスを確認してから。
独立採用・App Factory申請・Repo作成は別判断。今は構想を既存Repoに記録するだけ。

## 独立採用
App Factory #54に基づくPublic Repo作成済み。上記の構想時点の記述は歴史的記録。
