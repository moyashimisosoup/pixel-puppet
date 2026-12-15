# APP-040 → APP-039 / ピクセルアート品質フィードバック

オーナー要望：60点の制作結果は面白いが、ピクセルアートとして粗く、納品クオリティには届かない。Pixel Puppet担当セッションへ評価素材と課題を共有する。正式採用・納品台帳登録・ライセンス付与ではない。

- 元PR: [APP-040 #33](https://github.com/moyashimisosoup/weather-wellness-checker/pull/33) / 3534acb
- [実生成CI](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49528154650) / [PNG・依頼・返却・assetのartifact](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49528154650/artifacts/16872266562)（期限あり）
- v2.json: 全60点の原寸indexed palette/rows・ID・ラベル・寸法。元の固定生成ソースから再現し、実成果物のresult.json 60点から計算したSHA-256で同一性を検証する。CIで実Pixel APIを通す。PNGや元の依頼/返却ファイルのバイト単位同一性は主張しない。
- 24px鶏8、16px天気12、体調5、汎用UI35。全て評価のみ、権利未確定、既存ライブラリ・公開・Runtime変更なし。

## 検討依頼
1. 図形の重ね合わせによる輪郭の欠け、尾羽と首のつながり、目・肉垂・脚の視認性。ドットのクラスターと意図した階段を整え、孤立画素・バンディング・中途半端な輪郭を見つける補助。
2. 天気・汎用アイコンの線幅/余白/光学中心/形状統一。実寸16/20/24/48 CSS px、整数拡大、白紙色/暗背景の比較。雨と雪、履歴と時計、確定と閉じるを識別できるか。体調○△×は色なしでも識別。
3. 検証成功と美的完成を分離する。制作候補→差分修正→実寸比較→本人承認→固定版納品。評価原画は不変、修正版は別revision。
4. 汎用素材はAPP-039の制作・評価ライブラリ候補。正式な再利用条件や登録は別承認。自動採点だけで「かわいい」「納品品質」を保証しない。

APP-040側で手置きドットによる修正を並行実施する。Pixel Puppet側では品質監査・校正ワークフローの改善案を検討してほしい。

## v3 校正結果（対照）
`v3.json` に実生成した27点を別IDで追加。元60点はv2.jsonに保持。固定APP-040 f6f8d12 / [専用CI 49530703162](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49530703162) success、[artifact 16874091179](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49530703162/artifacts/16874091179)。実artifactから計算したv2行ハッシュは元60点と一致、v3行ハッシュはv3.jsonで照合予定。鶏2、簡略天気6、体調5、汎用14。`polish.html` で新旧比較。v3は手置き原画（AI支援による校正）、全60点の修正済みとはしない。形の識別・見た目の好み・権利・実機は別途検収。今後の制作支援を検討する対照資料であり、正式な納品物ではない。
