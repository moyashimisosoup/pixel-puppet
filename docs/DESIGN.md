# Pixel Puppet｜独立アプリ設計 v1.0
2026-12-11 JST。独立開発採用・Public Repo作成希望。作成元Issueと追加承認は別管理。アプリ名・slugは Pixel Puppet / pixel-puppet を推奨。

## 目的
承認したドット絵を再生成せず、原画＋部位＋整数画素操作＋時間で動かすWeb制作ツールと再利用可能なライブラリ。既存の描画エディタとの連携を優先し、ゲーム・教材・マスコット向けの小型画像を扱う。

## 出発点と移行
Shortcut Cat APP-032 の公開実験PR #7、固定HEAD d075a343a08ed600899386f44222403de956469f を初期移植元とする。
- experiments/pixel-puppet/core.js：依存なしのブラウザ/Node共通コア。
- c08.json：承認原画と差分、6動作36コマの既存画素一致、追加hop。比較素材であり自動骨格生成の証明ではない。
- index.html、demo.js：原画・動作比較、コマ送り、再生、JSON編集・保存、PNG/JSON書出し。原画変更拒否。
- tests/pixel-puppet.test.cjs、tests/browser-smoke.cjs の関連部分：新Repo向けにパスと独立実行条件を調整。旧ビルダー依存を回帰fixtureに分離し、既存原画・36コマの一致を保持。
- 元のShortcut Catは削除・変更しない。独立Repoで検証後、必要ならバージョン固定のライブラリを取り込む。二重開発を避ける。
根拠：https://github.com/moyashimisosoup/shortcut-cat/pull/7 、https://github.com/moyashimisosoup/shortcut-cat/actions/runs/48637112084 。旧Repoの43件CIは全体件数であり、独立Repoでは再計測する。

## 対象と構成
静的Web、PC優先・スマートフォンでも閲覧と基本編集。サーバーやアカウントなし。Canvasの最近傍表示、依存なしコア、JSONスキーマを分離。ファイルを外部送信しない。AI連携は自然言語を構造化操作にするための入出力契約を先行し、外部APIは任意・別承認。原画・パレット・フレーム・操作・素材の権利情報は版管理する。

## データ契約
v1：width/height（1〜128）、palette（透過0番・最大16色）、rows、parts（原画座標マスク）、locked（保護座標）、clips（loop/returnToBase、ms、ops）。patch・moveを検証、フレームは原画から再計算。サイズ/色/座標/重複/衝突/保護/終端を拒否条件とする。原画は不変版、別版作成を明示。連続部位変換・レイヤー合成・隠れた画素・回転は未実装のためE2で仕様化。変更履歴と比較、Undo/Redoは後続。出力はPNG、均一セルアトラス、Aseprite風JSON（完全互換未検証）、将来GIF。タイムラインは時刻・単発・ループ・停止・復帰を管理。

## 画面
左：原画と部位レイヤー、中央：グリッド・選択・差分・実寸、右：移動量・原点・保護・検査、下：フレーム・時間・再生。現在のJSON編集試作から、視覚編集へ移る。狭い画面はパネル切替、44px程度の操作領域、動き軽減対応。原画の取り込みや変更、保存・出力は明示操作。

## 先行技術
PixelOver（ボーン・変形）、Piskel（Web描画・出力、Apache-2.0）、Pixelorama（MIT）、Aseprite/LibreSprite（シート出力・ライセンス差）、Ink and Bones、PixelForgeを比較。詳細は旧Repo docs/PIXEL_PUPPET_CONCEPT.md と E1文書。実際の外部ツール移植・ライセンス・成熟度・互換性は未検証。新規コードに外部実装を無断取り込まない。公開RepoとOSSライセンスは別。正式ライセンスは権利確認・本人決定まで保留し、既存素材の権利を勝手に変更しない。

## マイルストーンと検収
- M0：App Factory申請→対象Issue・owner・Publicの個別作成承認→作成Run/実在/可視性確認→初期化・台帳登録。
- M1：E1移植、C08全36コマ一致、汎用図形、無変更原画、異常入力拒否、再生時刻、atlas座標、CIとブラウザ検収。独立テスト件数を記録。
- M2：PNG取込、パレット確認、部位マスク、整数移動、アンカーと重なり順、保護、Undo/Redo。異なる素材2種類で確認。
- M3：フレーム・タイムライン、差分/オニオンスキン、保存復元、PNG/JSON/GIF出力、互換検証。
- M4：自然言語→検証可能な操作JSON、テンプレート、ゲーム連携。原画は勝手に変更しない。
- M5：公開配信、スマホ実機、ライブラリAPI/配布。GitHub Pagesは別途承認、Source=GitHub Actions標準、ランタイムallowlist、CI/配信/実URLを区別。
Webのみ初期対象、Windowsインストーラは未計画。

## 管理
正式APP-ID: APP-039（2026-12-11、Session Deck台帳登録済み）。新RepoのREADME/AGENTS.md/docs/ROADMAP.md/docs/DESIGN.mdを正本とする。公開ファイルに個人情報・認証情報・非公開資料を含めない。App Factory Issue #54、作成Run 48667318749でPublic Repo作成を確認。初期移植は本Repoで検証する。Pages公開は未承認・未実施。
