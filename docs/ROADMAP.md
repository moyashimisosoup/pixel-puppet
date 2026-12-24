# ロードマップ v2.1
旧M0/M1 = E1（完了）。旧M2以降を製品設計v2.1に再編。E1の設計・移植履歴は保持。
- E1: 独立移植・APP-039台帳登録・C08 36コマ回帰・CI/Chromium成功。
- E2: Mini Runtime。E2a v1互換の描画・再生API、共有スケジューラ、ライフサイクル、異種素材テスト。E2b PNG厳密取込/往復・配布容量計測・導入例。合格: C08とアイコンを同一APIで再生、既存回帰維持。
- E3: Mini Studio。手描き・PNG・部位マスク/接合点/レイヤー・v2変換・タイムライン・Undo/Redo・保存復元。猫と異種素材で制作。
- E4: Shortcut Cat実用導入。固定版・C08一致・イベント連携・旧方式復帰・実機検収。担当セッションと調整。E2後の独立試験を前倒し可。
- E5: Pixel UI Kit。9-slice・ボタン・枠・ゲージ・アイコン・小演出、別アプリ利用。
- E6: AI制作CLI・素材ライブラリ・動作テンプレート。外部ツール実地比較、別セッションで再現できるガイド。
- E7: 正式ライセンス（権利確認・承認）、配布・第三者導入・スマホ実機。Pagesは別承認・Actions・allowlist。

- E8: Runtime live reduced-motion対応、権利/公開/AI Bridge評価（PR #8/#9）。
- E9: Motion Studioの実画素タイムライン・未確定形状保護（PR #10）。
- E10: Motion制作セッションの明示保存/復元、形状下書きとUndo/Redo永続化。複数素材管理・Drawing履歴・実機は別段階。

- E11: 端末内の複数素材ライブラリ（v1/v2検証登録・分類/タグ/検索・プレビュー・編集用複製・個別JSON出力）。複数端末同期・一括出力・制作履歴の素材別管理は別段階。

- E12: 制作セッションJSON持ち運び、メタデータ編集、追加専用バックアップ復元、v1組込用JSONパックとSHA-256マニフェスト。

- E13: 組込用パックCLI検証/新規フォルダ展開、元データ/寸法/動作/ハッシュ照合、部位単位の動作ひな形5種追加。実アプリ導入・正式権利は別承認。

- E14: 選択動作GIF出力、独立デコードとChromium実ファイル検証。E15 複数部位動作、E16 Drawing履歴、E17 AI提案ローカル境界、E18 OSS実地比較・隔離導入検収を次候補とする。

- E15: 2動作の並列・順次合成（純粋な部位姿勢、同時は部位重複拒否、整数時間境界・原画検証）。階層骨格や補間・任意トラック編集は別段階。

- E16: Drawing制作セッション（独立端末枠、全履歴検証・履歴数表示・JSON持ち運び、旧下書き保存互換）。自動保存は[AUTOSAVE.md](AUTOSAVE.md)で対応、複数端末同期は別段階。

- E17: AI動作提案のローカルJSON契約・隔離試写・明示採用（新規クリップのみ、期限・内容指紋・セッション内重複防止）。新規描画提案、外部adapter、永続的な受付台帳は未実装。

- E18a: 合成GIFの独立OSS復号/再符号化比較、再現ツール、隔離導入手順。E18b 外部エディタ/骨格エンジン実操作比較、GIF圧縮改善、実機/権利ゲートは別段階。

- E19: GIF辞書圧縮（5–12bit・4096コード上限・容量到達時reset）、既存画素/時間/ループ保持。128px反復試験3000B未満、最大辞書/高エントロピー/小画像/C08/ブラウザ回帰。E18b実操作・公開権利は引き続き別段階。

- E20: 整数親子連動を通常v2クリップへ焼き付け（移動/反転/非表示、循環拒否、既存検証/Undo/Redo）。永続rig・回転/IK・外部エディタ実操作は別段階。

- E21: 親子関係を任意v2メタデータとして保持し、明示設定/解除・Undo/Redo・JSON/制作セッション保存と再利用。生成済みコマは変更せず、別素材へ自動適用しない。次候補: 整数中間コマ・動作レシピ。

- E22: 隣接姿勢間の整数中間コマ（1–32、4補間曲線、選択コマ時間分割、離散状態は終点切替）、元動作/総時間保持・既存検証。次候補: 生成経緯・動作レシピ。

- E23a: generation metadata for template/rig/combine/tween; refuse known baked re-linking, explicit confirmation for unknown legacy clips. Historical labels, not live dependencies. E23b recipes next.

- E23b: 8 role-based recipe candidates, explicit slot binding, required variants, optional saved hierarchy, isolated preview and adoption. Existing template/composition/rig/compiler reused. E24 UI and additional recipe quality evaluation next.

- E24a: guided navigation and status, editable semantic roles, hierarchy tree with part selection, mobile preview-first, prepared synthetic practice cat, all eight recipe adoption/geometry tests. E24b: further visual quality, practical save/reopen and delivery evaluation.

- E24b: optional collision-free automatic clip naming, direct recipe navigation, explicit preview/adoption, practice asset portable v2 and workspace reopen/undo/redo regression. Next: visual motion refinement and user-device evaluation; publication/rights gates remain separate.

- E25a: local static image request/result file exchange, deterministic spark/heart presets, manual AI indexed-image proposal, exact preview and approval, PNG/v1 export, independent caller demo. No external AI or RPC. Next: actual consumer adoption, richer generation and optional approved transport.

- E25b: optional direct window request/result transport using exact origins, opener/window identity and random nonce; explicit return and receipt of verified result; cross-origin browser test; file fallback. Actual app adoption, autonomous AI provider and public deployment remain separate.

- E26a: raster-oriented AI prompt and local PNG-to-indexed conversion, bounded decode, contain, nearest/area, alpha threshold, weighted palette reduction, same request/approval/return contract. Strict importer unchanged. Next: candidate comparison, richer generation and animated delivery.

- E26b: side-by-side PNG conversion candidates, exact selected output to pending preview, independent validation and no auto approval. Next: additional local icon generators and animated request contract.

- E26c: nine original local icon stamps adapted to requested size and palette; explicit choice for custom request, same bound preview/approval/result. Next: animated request contract and consumer pilot.

- E27a: animated request/result codec, canonical v1 delivery from v2, requested clip and loop validation, built-in cat and icon motion, frame preview/GIF, optional direct transport codec, independent caller Runtime. Next: request-aware editing roundtrip and actual consumer evaluation.

- E27b: request-aware Motion Studio, required clip checklist, fill requested names/recipe, explicit return into creator preview, separate final approval and actual three-window user workflow. Next: animation consumer pilot and authoring refinements.

- E28a: fixed APP-041 real environment UI isolated consumer pilot (test-only request controls, approved butterfly animation, original SVG fallback, disposal and reduced motion). No APP-041 source or Pages changes. Next: visual review and separate consumer adoption.

- E28b: offline developer/AI request CLI, explicit template or source/proposal/PNG, verified candidate bundle, separate hash-confirmed evaluation selection, no remote writes. Next: immutable evaluation asset catalog and delivery lifecycle.

- E29a: local selected-delivery catalog with explicit asset ID/revision, source reference and bundle hash, verification and exact export, no overwrite or implicit latest. Rights pending; separate from browser authoring library. Next: visual review and cross-app workflow enhancements.

- E30a: original-preserving PNG/static WebP style comparison, paired-pose common palette, 6 presets, native/dark preview and structural audit, new-asset export and Motion Studio handoff; actual pinned APP-041 front/rear CI. Next: part-mask and movement transfer, visual refinement.

- E30b: opt-in dark-detail resampling and explicit boundary matte removal, visual comparison and actual cat shared-palette transparent candidate handoff into Motion Studio. Next: explicit part-mask transfer and rigged motion; visual approval separate.
