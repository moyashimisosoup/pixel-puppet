# Pixel Puppet v2.1 — 承認済み製品設計 (2026-12-11)
APP-039. E1 正本 0c45a19 を維持し、制作からアプリ組込までを短くする軽量ツールキットへ拡張する。旧 DESIGN.md はE1設計の履歴として残す。本書と更新ロードマップが新規開発の基準。
## 原則
- Studio（描く・動かす・使う）、Core（整数画素・検証・コンパイル）、Asset（可搬データ）、Runtime（描画・再生）、Library（権利確認済み素材）を分離。小型Webアプリ・教材・UIを優先。ゲーム全体、3D、物理、複雑な骨格は対象外。
- 依存なし・端末内処理・サーバ不要。Runtime+Core gzip 20KiB以内を初期目標、計測値と区別。8/16/24/32/48/64px推奨、v1最大128x128、透過1色+不透明15色。半透明や色数超過は明示変換候補のみ、黙って変更しない。
- 原画確定後は不変、編集は新revision。PNG原画、手描き、構造化AI制作を扱う。PNGの拡大画像を変換する際は原画とは別候補として承認。描画ツールは鉛筆/消しゴム/塗りつぶし/スポイト/線/矩形/選択/反転/Undo。
## Asset / Core
v1はそのまま読み、全36コマC08回帰を保つ。v2は未実装、version識別と明示的変換。id/revision、原画寸法と正規化RGBA画素のハッシュ、palette、parts、layers、anchors、clips、tags、権利情報。PNG・sheet・previewは派生成果物。透明画素のRGBは0に正規化。未知のversion、任意コード、過剰データ、不正座標を拒否。
Strict Move は既存の衝突拒否を維持。Layer Motion は不変部位画素/接合点/明示z順を用い、初期合成=原画全画素一致を要求。隠れた下地は別の承認済みデータ、推測で穴を埋めない。Pose Variant で部位形状切替。Frame Patchは差分。move/show/hide/variant/flip/palette/order/hold/resetはv2候補、命令ごとの座標系と評価順を仕様化してから実装。フレームは原画基準・絶対姿勢を基本。テンプレートは部位roleを要求し不足を診断する。
## Runtime
Canvas2D・平滑化無効・内部原寸、整数CSS倍率を優先。実デバイス倍率と狭い画面の制約を区別し、任意倍率で物理画素一致は保証しない。再生時間はms、loop/once/終端保持、next指定、pause/resume/seek/stop/destroy。共有RAF、hidden時は経過時間を凍結、動き軽減時は静止。重複動作は初期無視。初期版は予約なし、アプリ側がイベントを選択。E2aはv1専用API、v2やWeb Componentsは後続。
## Studio / UI / AI
描く・動かす・使う。PCキャンバス/ツール/部位/タイムライン、スマホはパネル切替、キーボードとタッチ。E3でPNG原寸取込、部位マスク・接合点・明示レイヤー・Undo/Redo、保存復元。オニオンスキン、出力検査。E5で9-slice（角固定、辺は整数タイルを優先）、アイコン、ボタン/ゲージ/吹き出し/小演出。HTMLの意味・フォーカスを維持しCanvasで操作UIを置換しない。
AIはcreate/inspect/select/animate/validate/diff/render/exportを構造化データで行う。CLIはNode、外部API不要。検査は原画・色・座標・接合・終端・差分・PNG往復・再現性。見た目の良否は人が確認。Libraryは権利・版・タグ・動作roleを持ち非公開素材を公開しない。
## 連携・配布
Shortcut Catを最初の消費側とし、固定commit/リリースと素材を同梱、旧版へ戻せる比較試験。既存アプリ側の変更は担当と調整、公開版の無断変更なし。静的PNG、PNG+JSON、Runtime+Assetの3導入方式。npm/Web Components/GIF/公開配信は後続。Pagesは別承認、Actions sourceとallowlist。正式ライセンスはMIT候補、コードと素材の権利を別確認して承認後のみ付与。
## 先行技術
PixelCraft Engine（小型API）、Ink and Bones（検証・部位）、Kontra.js（時間・解放）、pixel-engine/PixelSkill（構造化描画・自己検査）、PixelForge（JSON、権利要確認）、Piskel/Pixelorama/LibreSprite（UI・出力）、PixelOver（商用比較）。公開資料からの参考候補で、実行比較・固定commit/ライセンス監査未完。第三者コード・素材の転用なし。実測比較では同一素材・時間・RGBA・容量・解放を検証。
## 品質ゲート
既存C08全36コマ、追加異種素材、原画不変、境界時刻、色・サイズ・不正操作、合成初期一致、PNG実ファイル往復、タブ復帰・破棄、容量、消費側統合、実機を区別。テスト・PR・CI・公開・実機は別記録。
