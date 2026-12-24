# Pixel Puppet

APP-ID: APP-039

原画を保持し、ドット単位の部位移動・差分・タイムラインでアニメーションを制作するWebツールとライブラリ。

## 現状
E1独立移植の初期版。App Factory [Issue #54](https://github.com/moyashimisosoup/app-factory/issues/54) によりPublic Repo作成済み。[作成Run](https://github.com/moyashimisosoup/app-factory/actions/runs/48667318749)。
- ブラウザ/Node共通の依存なしコア、固定原画、整数移動、差分操作、保護画素、時間制御、アトラスとJSON。
- C08の既存36コマを操作データで復元する回帰fixture、追加hop。自動骨格生成ではない。
- 原画と動作の比較、再生、コマ送り、JSON編集、PNG/JSON出力の試作。
- 独立RepoのCI結果はActionsで確認。GitHub Pages未公開。APP-039としてSession Deck台帳登録・読戻し済み。

## E2 Mini Runtime（実験）
- [承認済み設計v2.1](docs/DESIGN_V2.md)・[Runtime API](docs/RUNTIME_API.md)・[猫とアイコンの独立デモ](examples/runtime.html)。
- core.js + runtime.js で既存v1素材を読み込み、同じAPIで描画・再生する。正式配布版ではない。
- [PNG厳密取込デモ](examples/import.html)・[PNG仕様と組込手順](docs/PNG_IMPORT.md)。対応形式のみ画素を保持して新規v1素材を作成。
- v2素材・Shortcut Cat実導入・正式配布は後続。

## E3a Mini Studio（実験）
- [Studio](studio/index.html)：新規原画、PNG/JSON原画複製、描画・配色・履歴・PNG/JSON保存。
- [編集仕様](docs/STUDIO.md)。素材の動作・部位・ロックを保持する編集ではなく、明示的な原画の複製。E3b以降で部位編集・v2・動作制作。

## E3b–d Motion Studio（実験）
- [Motion Studio](studio/motion.html)：原画固定・部位選択・接合点・重なり順・下地・姿勢・コマ・再生・保存。
- [v2編集素材仕様](docs/ASSET_V2.md)：既存v1の全フレームを保持して移行。組込はv1へのコンパイルでCore+Runtimeをそのまま使用。
- v2復元、組込v1、シートPNG/JSONを出力。未実装・制約は仕様書参照。

## E3e 制作ワークフロー・E4導入準備（実験）
- 描画から動作制作へ直接転送、前後コマ差分、部位形状、簡単な動作テンプレート。継ぎ目の下地とすき間の表示。
- [連携ガイド](docs/INTEGRATION_GUIDE.md)・`node tools/build-consumer.cjs NEW_OUTPUT_DIR` で固定commit・SHA-256付き独立評価パッケージ。正式配布ではない。

## E4–E6 共通利用（評価）
- [Shortcut Cat固定版受入試験](docs/SHORTCUT_CAT_PILOT.md)（本体変更なし）
- [Pixel UI Kit](examples/ui-kit.html)・[仕様](docs/UI_KIT.md)
- [素材ライブラリ](library/index.html)（合成3素材・権利未確定）・[AI制作CLI](docs/AI_AUTHORING.md)

## 実用化・公開準備（評価）
- 形状専用の描画・消去キャンバス、明示的な端末内チェックポイント（描画／動作別）、共通入口。
- [公開前の確認事項](docs/RELEASE_READINESS.md)・`node tools/stage-web.cjs NEW_OUTPUT_DIR`：許可リスト付き隔離Web評価ビルド。正式公開ではない。

## 開発・検証
Node.js 22以上。単体: `node --test tests/*.test.cjs`。ブラウザ: `npm install --no-save --no-package-lock playwright@1.56.1`、`npx playwright install chromium`、`node tests/browser-smoke.cjs`。詳しくは[試験の動かし方](docs/TESTING.md)。静的HTTPサーバーでindex.htmlを開く（file://ではJSON読み込みが制限され得る）。依存は検収用のみ。外部APIや画像送信なし。

- [独立設計](docs/DESIGN.md)・[ロードマップ](docs/ROADMAP.md)・[移植元と検証](docs/MIGRATION.md)
- [E1設計](docs/E1.md)・[先行技術構想](docs/CONCEPT.md)
- [コア](src/core.js)・[C08例](examples/c08.json)

## ライセンス
プログラムのコードは [MIT ライセンス](LICENSE)で使えます。絵と文書は対象外です。範囲は [ASSETS.md](ASSETS.md) に書いています。

## E9–E13 制作管理と組込み（評価）
- Motion Studioの実画素タイムライン、形状下書き保護、制作セッション保存/復元とJSON持ち運び。
- 自分の素材ライブラリ（分類・タグ・検索・複製・バックアップ・組込用パック）。
- `node tools/runtime-pack.cjs verify PACK` / `node tools/runtime-pack.cjs extract PACK NEW_DIRECTORY`：組込用パックの検証・新規フォルダへの展開。権利は未確認。詳細は [パック導入ガイド](docs/RUNTIME_PACK.md)。
- 部位単位の呼吸風・うなずき・揺れ・反転・足踏みのひな形（原画固定）。

## E14 GIF出力（評価）
- Motion Studioで選択した確定済み動作を原寸GIFとして保存。透明色・ループを保持、時間はGIFの10ms単位に変換（最短20ms）。[仕様](docs/GIF_EXPORT.md)。Runtimeは変更しない。

## E15 動作合成（評価）
- 別部位の確定済み姿勢動作を同時合成、または順次合成。原画・元動作を保持し、既存の整数画素コンパイルで検証。[合成仕様](docs/MOTION_COMPOSITION.md)。

## E16 Drawing Studio 制作セッション（評価）
- 原画・Undo/Redo・ツール・選択色・カーソル・グリッドを別枠で保存/復元、JSON持ち運び。全履歴を検証後に復元。描く画面と動かす画面は[自動保存](docs/AUTOSAVE.md)に対応。同期なし。部位と動作の改名・削除は[編集の仕様](docs/MOTION_EDITING.md)。[仕様](docs/DRAWING_WORKSPACE.md)。

## E17 AI動作提案（ローカル評価）
- Motion Studioの任意パネルで制作情報JSONを出力し、追加動作の提案JSONを検証・コマ確認・再生・明示採用。既存素材と原画を維持し、期限・元素材ハッシュ・重複IDを検査。外部AI接続なし。[仕様](docs/LOCAL_MOTION_PROPOSAL.md)。

## E18a OSS GIF比較（評価）
- 合成GIFのPillow/ImageMagick独立復号・Pillow再符号化比較を実施。画素・透明・時間一致、圧縮効率に改善余地。[再現手順・比較結果](docs/OSS_EVALUATION.md)。外部エディタ本体での操作比較はE18b。

## E19 GIF辞書圧縮（評価）
- 原寸・画素・透過・時間・ループを保ったまま、最大12bitのGIF辞書圧縮に変更。既存Runtime・素材形式・制作画面は変更なし。[仕様](docs/GIF_EXPORT.md)。

## E20 部位連動（評価）
- 親子関係を指定し、選択動作から移動・反転・表示を伝播した新規動作を生成。原画・既存クリップ保持、通常v2姿勢へ変換。[連動仕様](docs/LINKED_MOTION.md)。

## E21 親子設定の保存・再利用（評価）
- 部位連動を素材の編集用v2情報として保持。Undo/Redo・既存保存/復元・ライブラリに対応する形式。設定変更は既存動作に影響せず、生成時のみ適用。[仕様](docs/LINKED_MOTION.md)。

## E22 整数中間コマ（評価）
- 隣接姿勢間の移動を整数画素で補間し、新規動作として生成。等速/加速/減速、総時間・原画・元動作保持。[仕様](docs/INTEGER_TWEEN.md)。

## E23–E24 はじめての動作制作（評価）
1. [Motion Studio](studio/motion.html) の右上の「作品」から「すぐ動かせる猫」を選び、部位を設定済みの練習素材を開きます。
2. 「動き」で、呼吸などの動きを選びます。選んだ動きは作品に追加され、すぐに再生されます。元の原画と動作は残ります。
3. 大きさとテンポをつまみで変えます。コマを選ぶと、部位を絵の上でつかんで動かせます。
4. 「書き出す」で用途を選び、GIF、組込用のファイル、編集データを保存します。
5. 作品は自動で保存されます。続きは「作品」から開きます。

4つのタブの構成は[画面の構成](docs/SCREENS.md)にまとめています。

[動作レシピ仕様](docs/MOTION_RECIPES.md)。試作品であり、Pages・正式配布・実機検収は未完。練習猫の形状は合成例で、任意素材の自動部位分割や美しい動きの保証はない。

## E25a 他アプリからの画像制作依頼（評価）
[依頼元アプリの例](examples/image-request.html) で依頼JSONを発行 → [画像制作依頼](studio/image-request.html) に取込 → 内蔵ひな形または手動AI提案を試写 → 承認 → 結果JSON/PNG/素材JSONを保存 → 依頼元で照合。外部AIへの自動接続なし。[連携契約](docs/IMAGE_REQUEST.md)。

E25b: 「Pixel Puppetへ直接依頼」で別ウィンドウへ依頼を渡し、承認・返却後に依頼元で照合する。対応ブラウザ・信頼済みアプリ間のみ。ファイル経由も維持。

E26a: 画像生成AI用依頼文を作成し、生成されたPNGまたは手持ちPNGを取り込む。依頼寸法・色数に減色変換し試写して返却。透過しきい値・最近傍/面積平均を選べる。AI自動接続なし。

E26b: 同じPNGから2種類の変換を並べ、見た目で選んで試写・承認できる。

E26c: 任意画像の依頼で猫・ねずみ・蝶・葉・毛糸玉・魚・蛾・羽・月の内蔵素材を選択し、指定寸法/色数で試写。外部AI不要のひな形生成。

## E27a 動作制作依頼（評価）
[動作依頼元の例](examples/animation-request.html) → [動作制作依頼](studio/animation-request.html) → 内蔵動作またはMotion Studio保存素材を試写 → 承認・返却 → 依頼元Runtime再生。[契約](docs/ANIMATION_REQUEST.md)。

E27b: 制作依頼をMotion Studioへ渡し、必要動作の一覧を見ながら編集し、制作依頼画面に戻して承認・返却する。編集原本v2は別途保存。

## E28a 実アプリ隔離評価
[何か言う猫の固定版試験](docs/SOMETHING_CAT_PILOT.md)。CI内のみ、依頼→蝶の制作・返却→実際の環境ギミック再生。公開版や原画・会話処理は変更しない。

E28b: [制作依頼CLI](docs/REQUEST_CLI.md)。担当AIが依頼JSONを発行し、候補生成・PNG/GIF試写・ハッシュ検証・明示選択した評価納品フォルダを作成できる。既存ブラウザ経路を維持。

E29a: [評価納品台帳](docs/DELIVERY_CATALOG.md)。選択済み納品物を素材ID・版番号で登録し、固定版を検証・再出力。既存の制作ライブラリとは別のローカル台帳。

E30a: [変身工房](studio/style.html) ([仕様](docs/STYLE_CONVERSION.md))。原画と別姿を6つのドット絵スタイルで比較し、同じパレットの候補を選択、PNG/JSON出力・Motion Studioへ渡す。

E30b: 細線優先2候補と任意の単色背景透過を追加。元の候補を残して比較できる。自動部位認識は未実装。
