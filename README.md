# enzo-works.site

Vercel本番（`https://www.enzo-works.com`）と連携しているリポジトリです。`main`へのpushで自動デプロイされます。

## とある家

公開URLは `https://www.enzo-works.com/sandbox/toaru-ie/` です。`vercel.json` で既存の制作フォルダ `sandbox/utsuro/dist/` を配信し、旧 `/sandbox/utsuro/` と `/sandbox/utsuro/dist/` のURLは新URLへ恒久転送します。制作フォルダ名はBlenderの素材参照や制作スクリプトとの互換性のため維持しています。

廃屋探索後は全8階層の廊下へ進みます。僧侶を調べて左右の文章を読み、人形の絵に沿う通路の奥まで歩くと次の階層へ進みます。誤答時は夫婦の影の演出とゲームオーバー、再試行は廊下の第一階層からです。8問連続正解で最終玄関・エンディング・クレジットへ接続します。問題文と正誤は `sandbox/utsuro/dist/corridor-choices.js` に集約しています。

## エビフライ定食のGaussian Splatting技術ログ

`/sandbox/lunch-gs/` に、操作できるWebGL2デモと制作ログを掲載しています。トップページのSandboxから移動できます。記事には撮影・画像抽出・カメラ推定・Ref-DGSでの検証・BrushでのWeb用再学習・切り出し・Web表示のフロー図と、使用ツールを記載しています。

`sandbox/lunch-gs/viewer.html` はモデル・描画コード・設定・ライセンスを含む単一HTML（約42MB）。記事を開くだけでは取得せず、「3Dを読み込む」を選ぶと読み込みます。動画比較はありません。制作素材や学習用フォルダは公開対象に含めません。

## カクサンキボウ

`/sandbox/kakusan-kibou/` に歌詞入りMV（v23、1280×720、3分49秒）と技術ログを掲載。各章から本編の該当シーンを再生できます。波の比較用には歌詞を入れる前のv19・v20・v22から同じ4秒間を音声なしで抜粋しました。

## ナニイロシャカイ

`/sandbox/naniiro-shakai/` に技術ログ「一念発起してMVを作った。」と歌詞入りMVを掲載。手動再生のMP4（1280×720、約3分15秒）とポスター、解説用の場面写真6枚を配信します。「面白い技術3選」から同じプレイヤーで該当シーンを再生できます。

## Sandbox一覧

`/sandbox/cabbage-gs/` に「西条の農家さんから頂いた白菜がデカかったのでARで描画してみる」を掲載。動画からのGS再構成、マスク欠損の修正前後、42cmの尺度校正、圧縮、iPhone App Clip / Android WebXRへの配信を記録しています。AR本体は `/sandbox/cabbage-ar/` で、既存URLとQRは維持。記事を開くだけでは3Dモデルを取得しません。iPhoneでの起動・表示はユーザー確認済み、寸法・追跡の定量評価とAndroid実機確認は未実施です。

トップページのSandboxは、サムネイル・カテゴリ・概要・閲覧リンクを常時表示するカード一覧です。PCは3列、タブレットは2列、スマートフォンは1列。MV試作はYouTubeで開きます。市場予測の非公開状態は維持しています。

## 人物Gaussianの技術ログ

`/sandbox/person-gs/` に「人物をスキャンして踊らせる。」を掲載しています。三男の静止撮影の難しさ、次男の多視点スキャンから正面画像によるLHM++推論への切り替え、肩・袖の補正、足裏を基準にした接地IK、UEへの3D GS連番の取り込み、Lumenの背景、近似照明・影・回り込みカメラと合成を記録しています。

`dance-foot-lock.mp4` は音声付きの完成映像（496フレーム / 30fps / 約16.53秒）。`foot-lock-comparison.mp4` は足滑り補正の前後比較です。ユーザー指定により音声を保持し、操作開始時に再生します。自動再生・強制ミュートはありません。PC用とスマートフォン用のワークフローSVG、実際の入力画像、照明・合成の比較、トップページのSandboxカードを含みます。公開対象は記事が参照する画像・SVG・CSSとこの2本の動画のみ。旧版の動画、生の撮影動画、人物GS、モーションデータ、制作プロジェクトは公開対象に含めません。

## RGB MoCapの技術ログ

`/sandbox/rgb-mocap/` に、GEM-Xの全身推定・VRMへのリターゲット・Spring Boneの二次動作・FBX再読み込み検証を記録しています。トップページのSandboxから移動できます。

元動画はYouTube配信のサムネイルと通常リンクで紹介し、その公開構成の説明をキャラクター動画の上に配置しています。キャラクターのみの無音3方向動画 `character-three-views-silent.mp4` とポスターを掲載しています（1,232フレーム / 30fps、音声ストリームなし）。元映像・音源を含む比較動画・モーションデータは公開対象に含めません。`pipeline.svg` は独自の処理模式図です。実験素材は `RGBMocap/` に保持し、この記事用に書き出した動画・ポスター以外をデプロイへ追加しないでください。

## チャットの運用

- Vercelの `CHATBOT_GEMINI_API_KEY` にGemini APIキーを設定します。`CHATBOT_GEMINI_MODEL` は任意で、未設定時は `gemini-2.5-flash` を使います。
- Google AI Studioで、キーが属するプロジェクトの請求設定・前払い残高を確認してください。HTTP 402（`AI_BILLING_REQUIRED`）は前払い残高などの課金設定の問題で、コードや再デプロイだけでは解消しません。
- Vercelの `/api/chat` 実行ログには、APIキーや質問本文を含めず、AIサービスのHTTPステータスとエラー種別を記録します。
- 送信回数は回答を取得できた場合のみ加算します。失敗した質問は入力欄に残り、再送できます。
- `npm test` でAPIの入力チェック・正常応答・課金エラー・通信失敗などを検証できます。

株価予想の表示は `index.html` の `#ai-market-prediction` に付けた `hidden` で一時停止しています。API利用も停止するため、GitHub Actionsの `AI Prediction Scheduler` を無効化し、`.github/workflows/schedule.yml` の定期実行設定を削除しています。再開する場合は、表示の `hidden` を外し、ワークフローを有効化したうえで必要に応じて定期実行を設定してください。コードと予想データは保持しています。

## ⚠️ hp-service/ ディレクトリについて（重要）

`hp-service/` フォルダは、EnzoWorksのホームページ制作サービス紹介LP＋業種別デモサイト集です。
**このフォルダの「開発用ソース」は別リポジトリ `mkonagai-ezw/website_system` にあります。**

- 新しいデモサイトの追加・仕様検討・デザイン検討は `website_system` 側で行う（spec-writer/designer等のエージェント・Skillsフロー、`docs/specs`・`docs/design`が整備されている）
- `website_system` での作業がまとまったら、変更分（新規デモサイトのフォルダ、ルート`index.html`、`assets/img/`の差分など）を **手動で** この `hp-service/` にコピーしてコミット・pushする
- `hp-service/` を直接編集した場合は、`website_system` 側にも変更を反映し忘れないよう注意する（現状、自動同期の仕組みはない）

`hp-service/` 以外（`ai_predictor.py`・`api/`・`audio/`等）はこのデモサイト集とは無関係な別機能なので、混同しないこと。

## ENZO WORKSちゃんの制作紹介動画

`/sandbox/enzo-works-chan/` に「作ったキャラに、作り方を語らせてみた。」を掲載。制作のきっかけを短い文章で紹介し、キャラクター本人がデザイン・3D化・動き・表情・声を解説する全5章の動画を公開しています。トップページのSandbox先頭に紹介カードを追加しました。

`making-of.mp4` は1920×1080、30fps、約3分3秒の音声・日本語字幕付き完成映像（約55MB）。再生操作をするまで動画を取得しない `preload="none"` を使用し、自動再生・強制ミュートはありません。公開追加物は記事HTML、専用CSS、ポスターJPEG、完成MP4のみ。VRM本体、音声モデル、制作素材、元モーションデータは含めません。
