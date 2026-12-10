# 初期移植
作成元 App Factory #54 / Run 48667318749。移植元 Shortcut Cat PR #7 固定HEAD d075a343a08ed600899386f44222403de956469f。設計は ea76564b366e69d314898d5c65f55a37612cf8aa。
既存公開E1のコア・C08 JSON・HTML/JSを移植。パスを独立Repo用に変更。旧C08生成コードは tests/fixtures/legacy-c08.cjs に回帰専用で固定（実行時書込み部分を除去）。tools/build-fixture.cjs は既存36コマの再構築に使用。既存の43件はShortcut Cat全体の数。独立CIで測り直す。旧Repoの実験PRは履歴として残し、今後の正本を独立Repoに移す。既存Shortcut Cat公開版は変更しない。
画像資産は既存公開C08由来。正式なライセンス付与や第三者コード追加は行っていない。Pages未設定・未公開。部位マスク編集、PNG取込、レイヤー合成、GIF、外部ツール互換、実機は次期。
