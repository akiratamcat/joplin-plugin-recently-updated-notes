# 検証用プロトタイプ（v0.1.0）

- 作成：2026-12-02
- 目的：設計に入る前に、要件の中で実現できるかが不確かな点を、実機で確かめる。
- 結果の書き方：各表の「結果」の列に、「期待通り」か、期待と違った内容を書く。画面のスクリーンショットやログは `evidence/prototype/` に置く（このフォルダは Git に入れない）。

## 確かめること

| ID  | 確かめること                                                                                                           | 関係する要件 | なぜ確かめるか                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | `renderMarkup` で描画した添付画像が、プラグインの画面に表示されるか                                                    | F-8、U-10    | プラグインの画面はふだん `file://` で読み込まれる。そこから `joplin-content://` の画像が表示されるかは、ソースを読むだけでは確定できなかった（調査メモ 3） |
| P2  | Joplin 独自の書き方（数式、Mermaid、チェックボックス、表、コードなど）と HTML 形式のノートが、サムネイルでどう見えるか | F-8、U-10    | 数式や Mermaid は、追加のファイル（`pluginAssets`）を読み込まないと表示されない。どこまで表示するかを決める材料にする                                      |
| P3  | 50 件のサムネイルを描画するのにかかる時間                                                                              | 4 章（性能） | 1 件ずつ描画する方法と、まとめて 1 回で描画する方法（YesYouKan の方法）の、どちらにするかを決める                                                          |
| P4  | エディタの場所に、グリッド表示を出したり閉じたりできるか                                                               | F-9、U-12    | Note History Diff の開け閉めの仕組みが、「カードを選ぶと別のノートが開き、元のエディタに戻る」という使い方でも働くかを確かめる                             |
| P5  | 選んでいないノートの変更や、同期で届いた変更を、プラグインが知ることができるか                                         | F-6          | `joplin.workspace.onNoteChange` が、選んでいるノート以外の変更でも呼ばれるかが分からない。呼ばれないなら、別の方法で変更を知る必要がある                   |
| P6  | カードの縮小表示と、列数の自動調整が思ったとおりに動くか                                                               | F-8          | CSS の `transform: scale()` による縮小と、グリッドの列数の自動調整の見え方を確かめる                                                                       |

## 試作で作るもの

試作は確かめるためのもので、本番の作りや見た目にはこだわらない。試作用のコマンドは、メニュー「ツール」→「[試作] Recently Updated Notes」の中に並べる。

| 作るもの                                  | 内容                                                                                                                                                                                                                                                                                                                         | 確かめる ID        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| パネル「[試作] 最近更新したノート」       | `user_updated_time` の新しい順に、上位 20 件のタイトル、更新日時、ノートブック名を並べる。行をクリックするとノートが開く。変更を知ったきっかけ（どのイベントか）と時刻を、パネルの下に表示する。きっかけは `onNoteChange`、`onNoteSelectionChange`、`onSyncComplete` と、変更履歴（`events`）の定期確認（3 秒ごと）の 4 種類 | P5                 |
| コマンド「[試作] パネルの表示を切り替え」 | パネルの表示 / 非表示を切り替える                                                                                                                                                                                                                                                                                            | —                  |
| コマンド「[試作] グリッドを表示」         | エディタの場所に、上位 50 件のサムネイルをグリッドで出す。画面の上に、描画にかかった時間と、描画の結果に含まれる追加ファイル（`pluginAssets`）の名前を出す。カードをクリックするとノートが開き、元のエディタに戻る。「閉じる」ボタンでも戻る                                                                                 | P1、P2、P3、P4、P6 |
| グリッドの描画方法の切り替え              | グリッドの画面の上のボタンで、「1 件ずつ描画」と「まとめて描画」を切り替えて、描画し直す                                                                                                                                                                                                                                     | P3                 |
| 追加ファイルの読み込みの切り替え          | グリッドの画面の上のボタンで、追加ファイル（`pluginAssets`）を読み込むか読み込まないかを切り替える                                                                                                                                                                                                                           | P2                 |
| コマンド「[試作] テスト用ノートを作る」   | 「RUN 試作」というノートブックを作り、P2 で使うノート（下の表）と、件数を増やすためのノート 50 件を入れる。画像は入れないので、P1 のノートは手で作る                                                                                                                                                                         | P2、P3             |
| コマンド「[試作] 状態をコピー」           | イベントの記録、描画時間、エディタの場所の開け閉めの記録をクリップボードにコピーする。うまくいかなかったときに、その内容を `evidence/prototype/` に貼る                                                                                                                                                                      | すべて             |

エディタの場所の開け閉めは、Note History Diff の `src/editorViewController.ts` をもとにする。

## 準備

### ビルドとインストール

1. リポジトリのフォルダで `npm run dist` を実行する。`publish/io.github.akiratamcat.recently-updated-notes.jpl` ができる。
2. Joplin の「ツール」→「オプション」→「プラグイン」で、歯車のボタン →「ファイルからインストール」を選び、上の `.jpl` を選ぶ。
3. Joplin を再起動する。
4. 「ツール」→「[試作] Recently Updated Notes」に、試作のコマンドが並んでいることを確かめる。パネル「[試作] 最近更新したノート」も表示される。

### テスト用のノート

1. 「ツール」→「[試作] テスト用ノートを作る」を選ぶ。「RUN 試作」ノートブックができ、次のノートが入る。

   | ノート                       | 中身                                                                   | 確かめる ID  |
   | ---------------------------- | ---------------------------------------------------------------------- | ------------ |
   | 試作 01 見出しと箇条書き     | 見出し（`#`〜`###`）、箇条書き、番号付きリスト、太字、斜体、取り消し線 | P2           |
   | 試作 02 チェックボックス     | `- [ ]` と `- [x]`                                                     | P2           |
   | 試作 03 表                   | 3 列 × 4 行の表                                                        | P2           |
   | 試作 04 コード               | コードブロック（言語の指定あり・なし）、インラインのコード             | P2           |
   | 試作 05 数式                 | `$...$` と `$$...$$` の数式（KaTeX）                                   | P2           |
   | 試作 06 Mermaid              | Mermaid の図（フローチャート）                                         | P2           |
   | 試作 07 HTML を含む Markdown | Markdown の中の `<div>`、`<span style>`、`<script>`、`onclick` 属性    | P2（安全性） |
   | 試作 08 HTML 形式のノート    | 形式が HTML のノート（`markup_language` = 2）                          | P2           |
   | 試作 09 長いノート           | 1 万行のノート                                                         | P2、P3       |
   | 試作 10 空のノート           | タイトルだけで、本文が空                                               | P2           |
   | 試作 11 リンク               | 外部の URL、別のノートへのリンク                                       | P2           |
   | 試作 件数用 01〜50           | 数行の短いノート                                                       | P3           |

2. 画像のノートを手で作る（P1）。
   - 「RUN 試作」に「試作 12 画像」というノートを作り、PNG か JPEG の画像を 1 枚貼り付ける。
   - もう 1 つ「試作 13 大きい画像」を作り、5 MB くらいの写真を貼り付ける。
   - 最後に「試作 12 画像」を少し編集して、一覧の先頭に来るようにする。

## P1・P2・P6：サムネイルの見え方

### 手順（P1・P2・P6）

1. 「RUN 試作」の、どれかのノートを開く。
2. 「ツール」→「[試作] グリッドを表示」を選ぶ。
3. 次の表のとおりに見え方を確かめる。最初は「追加ファイルを読み込まない」で見て、次に「読み込む」に切り替えて見る。

### 確かめたいこと（P1・P2・P6）

(2026-12-02 15:51:40) v0.1.1 で「[試作] テスト用ノートを作る」を実行してから「RUN 試作」を見て確認した。

| 項目                         | 期待                                                                                                                                                                                                                                                                                                                | 結果（追加ファイルを読み込まない）                              | 結果（読み込む）             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------- |
| 試作 12 画像                 | ノートに貼った画像そのものが、サムネイルの中に縮小されて表示される（P1）。このノートはテスト用ノートのコマンドでは作られないので、「準備」の手順 2 のとおり手で作る。画像が出ず、文字だけ、または壊れた画像の印が出るときは、下の「画像が表示されなかったとき」も試す                                               | OK。 画像を挿入したノートのサムネイルで画像が見えた。           |                              |
| 試作 13 大きい画像           | 5 MB くらいの写真のような大きい画像でも、サムネイルに表示される。このノートがあっても、グリッドが出るまでの時間（画面の上の「描画」「画面への反映」の時間）が、このノートがないときより極端に長くならない。このノートも手で作る（「準備」の手順 2）                                                                 | OK。6MB でもサムネイルで普通に表示された。                      |                              |
| 試作 01 見出しと箇条書き     | 本体のノートの表示と同じ見た目で、縮小されている                                                                                                                                                                                                                                                                    | OK。                                                            |                              |
| 試作 02 チェックボックス     | チェックボックスが表示される。クリックしても反応しない（ノートは変わらない）                                                                                                                                                                                                                                        | OK。                                                            |                              |
| 試作 03 表                   | 表の罫線が表示される                                                                                                                                                                                                                                                                                                | OK。                                                            |                              |
| 試作 04 コード               | コードブロックが枠付きで表示される。色分けはあってもなくてもよい（どちらになるかを記録する）                                                                                                                                                                                                                        | OK。                                                            |                              |
| 試作 05 数式                 | 数式をきれいに表示するには、追加ファイル（KaTeX の CSS）が要る。読み込まないとき：数式が崩れて見えることがある（同じ式が二重に並ぶ、記号の位置や大きさがずれる、など）。どう見えるかを記録する。読み込むとき：本体のノートの表示と同じように、数式としてきれいに表示される。2 つの見え方の違いを記録する            | OK。 追加ファイルの有無のどちらでも式が正しく見えるように思う。 | OK                           |
| 試作 06 Mermaid              | Mermaid の図を描くには、追加ファイル（Mermaid のスクリプト）が要る。読み込まないとき：図にならず、Mermaid のコードの文字が見える。読み込むとき：本体のノートの表示と同じように、フローチャートの図として表示される                                                                                                  | サムネイルは図ではなく mermaid コードが見える。                 | サムネイルに図が表示された。 |
| 試作 07 HTML を含む Markdown | `<script>` は実行されない。`onclick` も動かない。`<div>` や `<span style>` の見た目は、本体のノートの表示と同じ                                                                                                                                                                                                     | OK                                                              |                              |
| 試作 08 HTML 形式のノート    | HTML の中身が、本体のノートの表示と同じように表示される                                                                                                                                                                                                                                                             | OK                                                              |                              |
| 試作 09 長いノート           | 冒頭だけが表示される。カードの外にはみ出さない                                                                                                                                                                                                                                                                      | OK                                                              |                              |
| 試作 10 空のノート           | 何も描かれない、またはエラーにならずに空のカードになる（どうなるかを記録する）                                                                                                                                                                                                                                      | OK                                                              |                              |
| 試作 11 リンク               | リンクが表示される。クリックしてもブラウザや別のノートは開かず、カードのノートが開く                                                                                                                                                                                                                                | OK                                                              |                              |
| 画面上の追加ファイルの一覧   | グリッドの画面の上の 2 行目に「追加ファイル：…」と出る。試作 05（数式）と試作 06（Mermaid）がグリッドに入っているとき、そこに `katex` や `mermaid` を含むファイル名が出る（出ていれば、数式や図の表示に必要なファイルを Joplin が教えてくれている）。「なし」のときは、そう記録する。出ている名前はそのまま書き写す | 出ている。表の欄外に記載。                                      |                              |
| ダークテーマ                 | Joplin をダークテーマにして、グリッドを出し直す。サムネイルの配色もダークになる                                                                                                                                                                                                                                     | OK                                                              |                              |
| 列数の自動調整（P6）         | Joplin のウィンドウの幅を広げたり狭めたりすると、列数が変わる。いちばん狭いと 1 列になる                                                                                                                                                                                                                            | OK                                                              |                              |
| サイドバーの幅（P6）         | サイドバーやノート一覧の幅を変えても、列数が変わる                                                                                                                                                                                                                                                                  | OK                                                              |                              |

#### 画面上の追加ファイルの一覧

##### 追加ファイルを読み込まない

```text
追加ファイル：highlight.js/atom-one-light.css (text/css), mermaid/mermaid.min.js (application/javascript), mermaid/mermaid_render.js (application/javascript), katex/katex.css (text/css), katex/fonts/KaTeX_AMS-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Caligraphic-Bold.woff2 (application/octet-stream), katex/fonts/KaTeX_Caligraphic-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Fraktur-Bold.woff2 (application/octet-stream), katex/fonts/KaTeX_Fraktur-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Main-Bold.woff2 (application/octet-stream), katex/fonts/KaTeX_Main-BoldItalic.woff2 (application/octet-stream), katex/fonts/KaTeX_Main-Italic.woff2 (application/octet-stream), katex/fonts/KaTeX_Main-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Math-BoldItalic.woff2 (application/octet-stream), katex/fonts/KaTeX_Math-Italic.woff2 (application/octet-stream), katex/fonts/KaTeX_SansSerif-Bold.woff2 (application/octet-stream), katex/fonts/KaTeX_SansSerif-Italic.woff2 (application/octet-stream), katex/fonts/KaTeX_SansSerif-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Script-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Size1-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Size2-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Size3-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Size4-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Typewriter-Regular.woff2 (application/octet-stream)
```

##### 追加ファイルを読み込む

```text
追加ファイル：highlight.js/atom-one-light.css (text/css), mermaid/mermaid.min.js (application/javascript), mermaid/mermaid_render.js (application/javascript), katex/katex.css (text/css), katex/fonts/KaTeX_AMS-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Caligraphic-Bold.woff2 (application/octet-stream), katex/fonts/KaTeX_Caligraphic-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Fraktur-Bold.woff2 (application/octet-stream), katex/fonts/KaTeX_Fraktur-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Main-Bold.woff2 (application/octet-stream), katex/fonts/KaTeX_Main-BoldItalic.woff2 (application/octet-stream), katex/fonts/KaTeX_Main-Italic.woff2 (application/octet-stream), katex/fonts/KaTeX_Main-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Math-BoldItalic.woff2 (application/octet-stream), katex/fonts/KaTeX_Math-Italic.woff2 (application/octet-stream), katex/fonts/KaTeX_SansSerif-Bold.woff2 (application/octet-stream), katex/fonts/KaTeX_SansSerif-Italic.woff2 (application/octet-stream), katex/fonts/KaTeX_SansSerif-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Script-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Size1-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Size2-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Size3-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Size4-Regular.woff2 (application/octet-stream), katex/fonts/KaTeX_Typewriter-Regular.woff2 (application/octet-stream)
highlight.js/atom-one-light.css: already loaded
mermaid/mermaid.min.js: already loaded
mermaid/mermaid_render.js: already loaded
katex/katex.css: already loaded
katex/fonts/KaTeX_AMS-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Caligraphic-Bold.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Caligraphic-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Fraktur-Bold.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Fraktur-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Main-Bold.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Main-BoldItalic.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Main-Italic.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Main-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Math-BoldItalic.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Math-Italic.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_SansSerif-Bold.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_SansSerif-Italic.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_SansSerif-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Script-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Size1-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Size2-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Size3-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Size4-Regular.woff2: skipped (application/octet-stream)
katex/fonts/KaTeX_Typewriter-Regular.woff2: skipped (application/octet-stream)
```

---

### 画像が表示されなかったとき（P1）

次の 2 つを試して、それぞれ「結果」に書く。

| 項目                       | 手順                                                                                                                                                                                            | 結果 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 開発者ツールのエラー       | 「ヘルプ」→「開発者ツールを切り替え」で開発者ツールを開き、Console に画像の読み込みのエラーが出ているかを見る。出ていれば、その文をコピーする                                                   |      |
| プラグイン画面の分離の設定 | 「ツール」→「オプション」→「一般」の「詳細設定を表示」で、`featureFlag.plugins.isolatePluginWebViews`（プラグインの画面を分離する設定）を探す。あれば有効にして再起動し、もう一度グリッドを出す |      |

---

## P3：描画にかかる時間

### 手順（P3）

1. 「ツール」→「[試作] グリッドを表示」を選ぶ。50 件が出ていることを確かめる。
2. 画面の上の「1 件ずつ描画」を押し、表示される時間を記録する。これを 3 回繰り返す。
3. 「まとめて描画」でも、同じように 3 回記録する。
4. 「RUN 試作」以外の、ふだん使っているノートが上位に来た状態でも、同じように記録する（使っているノートで試してよい場合だけ）。

### 確かめたいこと（P3）

(2026-12-02 15:51:55) 表示が遅いという印象はない。
(2026-12-02 15:51:58) 画面に表示されていた：  50 件 / 取得 48 ms / 描画 153 ms（renderMarkup 50 回） / 画面への反映 32 ms

画面の上には、「ノートの取得」「描画」「画面への反映」の 3 つの時間が出る。

| 項目                           | 期待                                                                     | 結果（1 回目 / 2 回目 / 3 回目）       |
| ------------------------------ | ------------------------------------------------------------------------ | -------------------------------------- |
| 1 件ずつ描画（テスト用ノート） | 合計 1 秒以内（目安）                                                    | 期待通り。                             |
| まとめて描画（テスト用ノート） | 1 件ずつより速い                                                         | 期待通り。                             |
| 1 件ずつ描画（ふだんのノート） | 合計 1 秒以内（目安）                                                    | 期待通り。                             |
| まとめて描画（ふだんのノート） | 1 件ずつより速い                                                         | 期待通り。                             |
| 描画中の Joplin の操作         | 描画している間も、ノート一覧のスクロールや、ノートの編集が引っかからない | 描画が速いため操作と重ねる事が難しい。 |

---

## P4：エディタの場所の開け閉め

### 手順と確かめたいこと（P4）

(2026-12-02 15:52:18) v0.1.1 で「[試作] テスト用ノートを作る」を実行してから「RUN 試作」を見て確認した。

| 項目                         | 手順                                                                        | 期待                                                                                   | 結果                                                                                                                                                                                                                                            |
| ---------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 表示できるか                 | ノートを開いて、「[試作] グリッドを表示」を選ぶ                             | エディタの場所がグリッド表示に切り替わる                                               | OK。期待通り。                                                                                                                                                                                                                                  |
| カードで開く                 | グリッドのカードを 1 つクリックする                                         | そのノートが開き、ふつうのエディタに戻る                                               | OK。期待通り。                                                                                                                                                                                                                                  |
| 今のノートのカードを開く     | グリッドを出したときに開いていたノートのカードをクリックする                | そのノートのふつうのエディタに戻る                                                     | OK。期待通り。                                                                                                                                                                                                                                  |
| 閉じる                       | グリッドの「閉じる」を押す                                                  | 元のノートのふつうのエディタに戻る                                                     | OK。期待通り。                                                                                                                                                                                                                                  |
| 表示したまま別のノートを開く | グリッドを出したまま、Joplin のノート一覧で別のノートを選ぶ                 | 選んだノートが、ふつうのエディタで開く                                                 | OK。期待通り。                                                                                                                                                                                                                                  |
| 「エディタの切り替え」ボタン | Joplin のツールバーにある「エディタの切り替え」ボタンを押す                 | グリッド表示が出る。もう一度押すと、ふつうのエディタに戻る                             | OK。期待通り。 但し、Note Historuy Diff プラグインをインストールしていると、エディタ → Note Historuy Diff → Recent Update Notes と表示が循環する。                                                                                              |
| 表示したまま再起動           | グリッドを出したまま Joplin を終了し、もう一度起動する                      | ふつうのエディタで開く（一瞬グリッドが見えるのは制約として許す）                       | OK。期待通り。                                                                                                                                                                                                                                  |
| ノートを選んでいないとき     | 空のノートブックを選んでから、「[試作] グリッドを表示」を選ぶ               | グリッドは出ない。何が起きたか（何も起きない、案内が出る、など）を記録する             | グリッドは表示されない。                                                                                                                                                                                                                        |
| 別ウィンドウ                 | ノートを別ウィンドウで開き、そのウィンドウで「[試作] グリッドを表示」を選ぶ | 「メインウィンドウでだけ使えます」と案内が出て、どちらのウィンドウも変わらない（U-12） | メインウィンドウにグリッドが表示される。（再確認 2026-12-02）メインウィンドウと別ウィンドウで同じノートを表示している場合も、異なるノートを表示している場合も、「グリッド表示はメインウィンドウでだけ使えます（試作）」が表示された。期待通り。 |
| 別ウィンドウの切り替えボタン | 別ウィンドウのツールバーを見る                                              | 「エディタの切り替え」ボタンが出ない                                                   | OK。期待通り。                                                                                                                                                                                                                                  |
| ほかのエディタ系プラグイン   | Note History Diff も入れた状態で、両方の画面を交互に出す                    | どちらも出せて、どちらの「閉じる」でも元のエディタに戻る                               | OK。期待通り。                                                                                                                                                                                                                                  |

---

## P5：変更を知る方法

### 手順と確かめたいこと（P5）

パネル「[試作] 最近更新したノート」を表示しておき、次の操作をする。パネルの下に、変更を知ったきっかけ（イベントの名前）と時刻が出る。`onNoteChange` の行には、変わったのが選んでいるノート（selected note）か、ほかのノート（another note）かも出る。`events polling` は変更履歴の定期確認で、最大 3 秒遅れて出る。

| 項目                       | 手順                                                               | 期待                                                                         | 結果（出たイベント）                                                                                                       |
| -------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 開いているノートの編集     | 開いているノートの本文を編集する                                   | 一覧の先頭にそのノートが来る                                                 | 期待通り。イベントは欄外の「手順と確かめたいこと（P5）の結果の詳細」を参照。                                               |
| 別ウィンドウのノートの編集 | 別ウィンドウで開いた、メインウィンドウとは別のノートを編集する     | 一覧の先頭にそのノートが来る                                                 | 期待通り。イベントは欄外の「手順と確かめたいこと（P5）の結果の詳細」を参照。                                               |
| ノートの作成               | 新しいノートを作る                                                 | 一覧の先頭に新しいノートが来る                                               | 期待通り。イベントは欄外の「手順と確かめたいこと（P5）の結果の詳細」を参照。                                               |
| ノートの削除               | 一覧にあるノートをごみ箱に移す                                     | 一覧から消える                                                               | 期待通り。イベントは欄外の「手順と確かめたいこと（P5）の結果の詳細」を参照。                                               |
| ノートの移動               | 一覧にあるノートを別のノートブックへ移す                           | 順番は変わらず、ノートブック名だけが変わる                                   | 期待通り。イベントは欄外の「手順と確かめたいこと（P5）の結果の詳細」を参照。                                               |
| 同期で届いた変更           | 別のパソコン（またはモバイル版）でノートを編集し、こちらで同期する | 同期のあと、一覧の先頭にそのノートが来る                                     | 期待通り。同期のあと、ノートは一覧の先頭へ移動した。イベントは欄外の「手順と確かめたいこと（P5）の結果の詳細」を参照。     |
| ノートブック名の変更       | 一覧にあるノートのノートブックの名前を変える                       | 一覧のノートブック名が変わる（自動で変わらない場合は、更新ボタンで変わるか） | 期待通り。パネルの一覧のノートブック名は自動で変わった。イベントは欄外の「手順と確かめたいこと（P5）の結果の詳細」を参照。 |
| 更新ボタン                 | パネルの更新ボタンを押す                                           | 一覧を取り直す                                                               | 期待通り。イベントは欄外の「手順と確かめたいこと（P5）の結果の詳細」を参照。                                               |

#### 手順と確かめたいこと（P5）の結果の詳細

##### 開いているノートの編集

```text
取得 17 ms · events の定期確認：動いている
変更を知ったきっかけ（新しい順）
16:28:51.090 events polling: 1 note change(s), 0 notebook change(s)
16:28:48.917 onNoteChange update (selected note) b131aad4
16:27:31.667 onSyncComplete
16:27:12.086 events polling: 1 note change(s), 0 notebook change(s)
16:27:11.993 onNoteChange update (selected note) b131aad4
16:27:10.857 onNoteChange update (selected note) b131aad4
16:27:09.087 events polling: 1 note change(s), 0 notebook change(s)
16:27:08.912 onNoteChange update (selected note) b131aad4
16:27:08.630 onSyncComplete
16:27:07.767 onNoteChange update (selected note) b131aad4
16:26:51.233 onNoteSelectionChange
16:26:51.089 events polling: 2 note change(s), 0 notebook change(s)
16:26:49.904 onNoteSelectionChange
16:26:49.593 onNoteSelectionChange
16:26:49.235 onNoteSelectionChange
```

##### 別ウィンドウのノートの編集

```text
取得 33 ms · events の定期確認：動いている
変更を知ったきっかけ（新しい順）
16:29:26.494 onNoteSelectionChange
16:29:24.084 events polling: 1 note change(s), 0 notebook change(s)
16:29:23.393 onNoteChange update (selected note) 75bcf226
16:29:21.616 onNoteChange update (selected note) 75bcf226
16:29:18.289 onNoteSelectionChange
16:29:17.652 onNoteSelectionChange
16:29:15.672 onNoteSelectionChange
16:29:15.032 onNoteSelectionChange
16:29:08.563 onSyncComplete
16:28:51.090 events polling: 1 note change(s), 0 notebook change(s)
16:28:48.917 onNoteChange update (selected note) b131aad4
16:27:31.667 onSyncComplete
16:27:12.086 events polling: 1 note change(s), 0 notebook change(s)
16:27:11.993 onNoteChange update (selected note) b131aad4
16:27:10.857 onNoteChange update (selected note) b131aad4
```

##### ノートの作成

```text
取得 11 ms · events の定期確認：動いている
変更を知ったきっかけ（新しい順）
16:29:54.091 events polling: 1 note change(s), 0 notebook change(s)
16:29:51.609 onNoteChange create (selected note) 1e943fe3
16:29:51.392 onNoteSelectionChange
16:29:46.212 onNoteSelectionChange
16:29:45.097 onNoteSelectionChange
16:29:42.894 onSyncComplete
16:29:26.494 onNoteSelectionChange
16:29:24.084 events polling: 1 note change(s), 0 notebook change(s)
16:29:23.393 onNoteChange update (selected note) 75bcf226
16:29:21.616 onNoteChange update (selected note) 75bcf226
16:29:18.289 onNoteSelectionChange
16:29:17.652 onNoteSelectionChange
16:29:15.672 onNoteSelectionChange
16:29:15.032 onNoteSelectionChange
16:29:08.563 onSyncComplete
```

##### ノートの削除

```text
取得 11 ms · events の定期確認：動いている
変更を知ったきっかけ（新しい順）
16:30:45.087 events polling: 1 note change(s), 0 notebook change(s)
16:30:43.979 onNoteSelectionChange
16:30:39.882 onNoteSelectionChange
16:30:39.083 events polling: 1 note change(s), 0 notebook change(s)
16:30:37.901 onNoteSelectionChange
16:30:37.835 onNoteChange update (selected note) a1659157
16:30:36.081 events polling: 1 note change(s), 0 notebook change(s)
16:30:34.985 onNoteSelectionChange
16:30:31.631 onNoteSelectionChange
16:30:30.090 events polling: 1 note change(s), 0 notebook change(s)
16:30:29.494 onNoteSelectionChange
16:30:29.089 onNoteSelectionChange
16:30:28.677 onNoteSelectionChange
16:30:18.081 events polling: 1 note change(s), 0 notebook change(s)
16:30:16.995 onNoteChange update (selected note) 1e943fe3
```

##### ノートの移動

```text
取得 10 ms · events の定期確認：動いている
変更を知ったきっかけ（新しい順）
16:31:15.095 events polling: 1 note change(s), 0 notebook change(s)
16:31:14.510 onNoteSelectionChange
16:31:09.455 onNoteSelectionChange
16:31:03.814 onSyncComplete
16:30:45.087 events polling: 1 note change(s), 0 notebook change(s)
16:30:43.979 onNoteSelectionChange
16:30:39.882 onNoteSelectionChange
16:30:39.083 events polling: 1 note change(s), 0 notebook change(s)
16:30:37.901 onNoteSelectionChange
16:30:37.835 onNoteChange update (selected note) a1659157
16:30:36.081 events polling: 1 note change(s), 0 notebook change(s)
16:30:34.985 onNoteSelectionChange
16:30:31.631 onNoteSelectionChange
16:30:30.090 events polling: 1 note change(s), 0 notebook change(s)
16:30:29.494 onNoteSelectionChange
```

##### 同期で届いた変更

```text
取得 12 ms · events の定期確認：動いている
変更を知ったきっかけ（新しい順）
16:54:08.524 events polling: 1 note change(s), 0 notebook change(s)
16:54:07.196 onSyncComplete
16:52:55.086 onSyncComplete
16:52:42.175 onSyncComplete
16:52:40.466 events polling: 1 note change(s), 0 notebook change(s)
16:52:40.173 onNoteChange update (selected note) b131aad4
16:52:37.690 onNoteChange update (selected note) b131aad4
16:52:16.923 onSyncComplete
16:51:58.471 events polling: 1 note change(s), 0 notebook change(s)
16:51:57.811 onNoteChange update (selected note) b131aad4
16:51:50.993 onNoteSelectionChange
16:51:15.707 onSyncComplete
16:50:54.988 onNoteSelectionChange
16:50:54.939 onNoteSelectionChange
16:50:30.789 onSyncComplete
```

##### ノートブック名の変更

```text
取得 12 ms · events の定期確認：動いている
変更を知ったきっかけ（新しい順）
16:54:08.524 events polling: 1 note change(s), 0 notebook change(s)
16:54:07.196 onSyncComplete
16:52:55.086 onSyncComplete
16:52:42.175 onSyncComplete
16:52:40.466 events polling: 1 note change(s), 0 notebook change(s)
16:52:40.173 onNoteChange update (selected note) b131aad4
16:52:37.690 onNoteChange update (selected note) b131aad4
16:52:16.923 onSyncComplete
16:51:58.471 events polling: 1 note change(s), 0 notebook change(s)
16:51:57.811 onNoteChange update (selected note) b131aad4
16:51:50.993 onNoteSelectionChange
16:51:15.707 onSyncComplete
16:50:54.988 onNoteSelectionChange
16:50:54.939 onNoteSelectionChange
16:50:30.789 onSyncComplete
```

##### 更新ボタン

```text
取得 11 ms · events の定期確認：動いている
変更を知ったきっかけ（新しい順）
16:33:00.765 refresh button
16:32:50.421 onSyncComplete
16:32:30.749 onNoteSelectionChange
16:32:30.580 onNoteSelectionChange
16:31:34.119 onSyncComplete
16:31:15.095 events polling: 1 note change(s), 0 notebook change(s)
16:31:14.510 onNoteSelectionChange
16:31:09.455 onNoteSelectionChange
16:31:03.814 onSyncComplete
16:30:45.087 events polling: 1 note change(s), 0 notebook change(s)
16:30:43.979 onNoteSelectionChange
16:30:39.882 onNoteSelectionChange
16:30:39.083 events polling: 1 note change(s), 0 notebook change(s)
16:30:37.901 onNoteSelectionChange
16:30:37.835 onNoteChange update (selected note) a1659157
```

## 試作のあとで決めること

| 試作の結果 | 決めること                                                                                                                                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1         | 画像をサムネイルに表示するか。表示できないなら、代わりの方法（画像をデータとして渡す、画像は出さない）を選ぶ                                                                                                                                                                                            |
| P2         | 追加ファイルを読み込むか（数式や Mermaid を表示するか）。本文の冒頭をどこで切るか                                                                                                                                                                                                                       |
| P3         | 1 件ずつ描画するか、まとめて描画するか。描画した結果を覚えておくか                                                                                                                                                                                                                                      |
| P4         | エディタの場所の開け閉めの仕組みを、Note History Diff からどこまで流用するか。「エディタの切り替え」ボタンで、エディタ → Note History Diff → グリッドと表示が回ることを受け入れるか（Joplin 本体の仕様。すべてのノートで有効なエディタビューを持つプラグインが複数あると起きる）                        |
| P5         | 自動更新（F-6）に使う仕組み（イベント、定期的な確認、同期の完了の通知など）。ノートブック名の変更を知る方法（試作では、ノートブックの変更を知らせるイベントは届かず、変更履歴の定期確認でも見つからなかった。一覧のノートブック名が変わったのは、同期の完了や選択の変更で一覧を取り直したついでだった） |
| P6         | カードの大きさの目安                                                                                                                                                                                                                                                                                    |

---

## v0.1.1 での変更（2026-12-02）

確認を始める前に軽く操作したところで見つかった点と、見た目の要望を直した。

| 内容                                                       | 変更                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| グリッドを表示すると、Note History Diff の差分が表示された | 原因：Note History Diff もこの試作も、すべてのノートでエディタビューを「有効」にしている。ビューを指定せずに `showEditorPlugin` を実行すると、有効なビューのうち先に見つかったほうが表示される。また `toggleEditorPlugin` は、表示中のビューを隠して次の有効なビューを表示する（Joplin 本体のソースで確認）。対処：表示と非表示を、このビューの ID を指定した `showEditorPlugin(ビューID, true / false)` で行うようにした |
| パネル：縦のスクロールバー                                 | パネルの中身が収まらないときに、縦にスクロールできるようにした                                                                                                                                                                                                                                                                                                                                                            |
| パネル：項目の境の線                                       | 項目の間に薄い灰色の線を引いた。日付が変わる境は、少し濃い灰色の太めの線にした                                                                                                                                                                                                                                                                                                                                            |
| グリッド：表示中のノート                                   | いま表示しているノートのカードを、文字色（ライトテーマでは濃い色）の太い枠で囲むようにした                                                                                                                                                                                                                                                                                                                                |
| ビューの準備ができる前の表示                               | ビューの準備（`onSetup`）の前に「[試作] グリッドを表示」が選ばれたときは、ビュー ID のない `showEditorPlugin` にならないよう、表示せずに案内を出すようにした（Note History Diff 1.2.1 の修正にならった）                                                                                                                                                                                                                  |

### v0.1.1 で確かめること

(2026-12-02 15:53:13) v0.1.1 で「[試作] テスト用ノートを作る」を実行してから「RUN 試作」を見て確認した。

| 項目                                               | 手順                                                            | 期待                                                       | 結果           |
| -------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------- | -------------- |
| Note History Diff と一緒に入れたときのグリッド表示 | Note History Diff を入れたまま、「[試作] グリッドを表示」を選ぶ | グリッドが表示される（差分は表示されない）                 | OK。期待通り。 |
| グリッドを閉じる                                   | グリッドの「閉じる」を押す                                      | 元のノートのふつうのエディタに戻る（差分は表示されない）   | OK。期待通り。 |
| パネルのスクロール                                 | パネルの高さを狭くする                                          | 縦のスクロールバーが出て、最後の項目まで見られる           | OK。期待通り。 |
| パネルの線                                         | パネルを見る                                                    | 項目の間に薄い灰色の線、日付が変わる境に濃い灰色の線がある | OK。期待通り。 |
| グリッドの表示中のノート                           | グリッドを表示する                                              | 表示していたノートのカードが、太い枠で囲まれている         | OK。期待通り。 |

### Note History Diff 側の課題（参考）

Note History Diff は、履歴の画面を閉じるときに `toggleEditorPlugin` を使っている。この試作のように、すべてのノートで有効になるエディタビューを持つプラグインと一緒に入れると、Note History Diff の「閉じる」でこの試作のグリッドが表示される可能性がある。Note History Diff も、ビューの ID を指定した `showEditorPlugin(ビューID, false)` で閉じるようにしたほうがよい。

---

## v0.1.2 での変更（2026-12-02）

確認のあとの見た目の要望を直した。

| 内容                       | 変更                                                                                                                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| グリッド：カードの下の文字 | ノート名、更新日時、ノートブック名の文字を大きくした（ノート名は Joplin の文字の大きさの 1.2 倍、更新日時とノートブック名はその 0.9 倍）                                                                               |
| グリッド：サムネイルの中身 | サムネイルの大きさは変えずに、中身を大きく見せるようにした。ノートを描く幅を、カードの幅の 2.5 倍から 2 倍に狭め、縮小の割合を 40 % から 50 % にした。中身の文字は 1.25 倍の大きさに見え、1 行に入る文字数は少なくなる |

### v0.1.2 で確かめること

| 項目             | 手順                                     | 期待                                                                                                              | 結果 |
| ---------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---- |
| カードの下の文字 | グリッドを表示する                       | ノート名、更新日時、ノートブック名が読みやすい大きさになっている。カードの外にはみ出さず、長い名前は「…」で切れる | OK   |
| サムネイルの中身 | グリッドを表示する                       | サムネイルの枠の大きさは前と同じで、中身の文字や画像が前より大きく見える                                          | OK   |
| 表や長い行       | 試作 03 表、試作 04 コードのカードを見る | 右端が切れても、見た目として困らない                                                                              | OK   |

## v0.1.3 での変更（2026-12-02）

| 内容                           | 変更                                                                                                                                                                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 更新日時の表示形式             | グリッドのカードとパネルの一覧の更新日時を、Joplin の「日付の形式」「時刻の形式」の設定（`dateFormat`、`timeFormat`）に従って表示するようにした（F-4）。Note History Diff の `src/ui/dateFormat.ts` をそのまま使う。設定は描画のたびに読み直す |
| グリッド：マウスを乗せたカード | カードが少し浮き上がって影が付き、枠が文字色になり、カードの下の部分の背景色が Joplin のマウスオーバーの色になるようにした                                                                                                                     |

### v0.1.3 で確かめること

| 項目                 | 手順                                                                                                            | 期待                                                                                             | 結果 |
| -------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---- |
| グリッドの更新日時   | グリッドを表示する                                                                                              | 更新日時が、Joplin の「ツール」→「オプション」→「一般」の日付と時刻の形式で表示される            | OK   |
| パネルの更新日時     | パネルを見る                                                                                                    | パネルの一覧の更新日時も、同じ形式で表示される                                                   | OK   |
| 形式を変えたとき     | Joplin の日付の形式（または時刻の形式）を別のものに変えてから、グリッドの「描画し直す」とパネルの「更新」を押す | 変えた形式で表示される                                                                           | OK   |
| マウスを乗せたカード | グリッドのカードにマウスを乗せる                                                                                | どのカードにマウスが乗っているかが、すぐ分かる。表示中のノートのカード（太い枠）とも見分けられる | OK   |
| ダークテーマ         | ダークテーマで、カードにマウスを乗せる                                                                          | ライトテーマと同じように分かりやすい                                                             | OK   |

## v0.1.4 での変更（2026-12-02）

| 内容                     | 変更                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| グリッドの見た目の設定   | Joplin の設定画面に「Recently Updated Notes」の項目を作り、「詳細設定を表示」の中に、グリッドの見た目の設定を 13 個置いた（カードの最小の幅、カードの間隔、サムネイルの高さ・縮小率・上下の余白・左右の余白・描く行数・描く文字数、ノート名の文字の大きさ、更新日時とノートブック名の文字の大きさ・濃さ、カードの下の文字の行の間隔・まわりの余白）。各項目の説明に初期値と範囲を書いた。グリッドを表示している間に設定を変えると、描画し直す |
| カードの下の文字の大きさ | ノート名と、更新日時・ノートブック名の大きさを、それぞれ px で決めるようにした（初期値は 14 px と 13 px。Joplin の文字の大きさが標準の 12 px のときの v0.1.3 とほぼ同じ見た目）。Joplin のズームには追従しない。設定「カードの下の文字の行の高さ」は「行の間隔」に名前を変えた。カードの下の余白は、上 6 px・左右と下 8 px から、まわりすべて 8 px にした                                                                                     |

### v0.1.4 で確かめること

| 項目           | 手順                                                       | 期待                                                                                                 | 結果 |
| -------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---- |
| 設定の場所     | 「ツール」→「オプション」→「Recently Updated Notes」を開く | ふだんは設定が見えず、「詳細設定を表示」を押すと 13 個の設定が出る。各項目の説明に初期値が書いてある | OK   |
| 初期値の見た目 | 設定を変えずにグリッドを表示する                           | v0.1.3 と同じ見た目になる                                                                            | OK   |
| 設定を変える   | 各設定を変えて、グリッドを見る                             | 変えた設定が、グリッドに反映される                                                                   | OK   |
| 表示中に変える | グリッドを表示したまま設定を変える                         | グリッドが描画し直されて、変えた設定になる                                                           | OK   |
| 範囲の外の値   | 範囲より大きい値や小さい値を入れる                         | 範囲の端の値として扱われ、表示が崩れない                                                             | OK   |

## v0.1.5 での変更（2026-12-02）

| 内容               | 変更                                                                                                                                                                                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 最大表示件数の設定 | 設定画面の「Recently Updated Notes」の基本の設定（詳細設定ではない）に「最大表示件数」を置いた。パネルの一覧とグリッドの両方に当てはまる。初期値 20 件、5〜50 件。これまでは、パネル 20 件、グリッド 50 件に固定していた。設定を変えると、パネルとグリッド（表示中のとき）を取り直す |

### v0.1.5 で確かめること

| 項目           | 手順                                                       | 期待                                                                               | 結果 |
| -------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---- |
| 設定の場所     | 「ツール」→「オプション」→「Recently Updated Notes」を開く | 「詳細設定を表示」を押さなくても「最大表示件数」が見える。説明に初期値が書いてある | OK   |
| パネルの件数   | 最大表示件数を変える                                       | パネルの一覧の件数が、設定した数になる                                             | OK   |
| グリッドの件数 | グリッドを表示したまま最大表示件数を変える                 | グリッドのカードの数が、設定した数になる                                           | OK   |

## v0.1.6 での変更（2026-12-02）

| 内容                       | 変更                                                                                                                                                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 日数での絞り込み（U-23）   | 設定画面の基本の設定に「絞り込み方」（新しい順に最大表示件数まで / 更新日時が指定した日数以内）と「日数」（初期値 7 日、1〜365 日）を置いた。日数で絞るときも、最大表示件数を超えない。「○日以内」は、いまから「日数 × 24 時間」以内とした |
| 処理量                     | ノートは更新日時の新しい順に 100 件ずつ読み、日数より古いノートが出たところで読むのをやめる                                                                                                                                                |
| 件数で切れたときの表示     | 条件に合うノートが最大表示件数より多いときは、パネルの一覧の下と、グリッドの画面の上に「ほかにもあります」と出す                                                                                                                           |
| 条件に合うノートがないとき | パネルは「○日以内に更新したノートはありません」、グリッドは「表示するノートがありません」と出す                                                                                                                                            |
| 時間がたったとき           | 日数で絞っているときは、パネルを 1 分ごとに取り直す（ノートの変更がなくても、古くなったノートが外れるように）。グリッドは、表示し直したときと「描画し直す」で取り直す                                                                      |

### v0.1.6 で確かめること

| 項目                   | 手順                                                                                                          | 期待                                                                                       | 結果                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| 設定の場所             | 「ツール」→「オプション」→「Recently Updated Notes」を開く                                                    | 「詳細設定を表示」を押さなくても「絞り込み方」と「日数」が見える。説明に初期値が書いてある | OK                                                                      |
| 日数で絞る             | 絞り込み方を「日数以内」、日数を 1 にする                                                                     | パネルとグリッドに、24 時間以内に更新したノートだけが出る                                  | OK                                                                      |
| 件数の上限             | 日数を大きくして（例：365）、条件に合うノートが最大表示件数より多くなるようにする                             | 最大表示件数までしか出ず、「ほかにもあります」と出る                                       | OK。 但し、そのメッセージを表示する行はフォントが小さすぎて読みづらい。 |
| 条件に合うノートがない | 1 日以内に更新したノートがない状態で、日数を 1 にする（または、テスト用に古いノートだけのプロファイルで試す） | 「1 日以内に更新したノートはありません」と出る。エラーにならない                           | 条件が厳しくていますぐにはテストできない。                              |
| 新しい順に戻す         | 絞り込み方を「新しい順」に戻す                                                                                | 最大表示件数まで、新しい順に出る                                                           | OK                                                                      |
| 表示の速さ             | 日数を 365 にして、グリッドを表示する                                                                         | 件数で絞ったときと同じくらいの速さで出る                                                   | OK                                                                      |

## v0.1.7 での変更（2026-12-02）

| 内容                     | 変更                                                                                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| グリッドの見た目の初期値 | 要件 F-7 の表に合わせて、次の初期値を変えた。カードの最小の幅 220 → 300 px、サムネイルの高さ 180 → 240 px、サムネイルの縮小率 50 → 70 %、更新日時とノートブック名の濃さ 80 → 85 %、カードの下の文字の行の間隔 140 → 160 % |

### v0.1.7 で確かめること

| 項目   | 手順                     | 期待                                                                                                        | 結果 |
| ------ | ------------------------ | ----------------------------------------------------------------------------------------------------------- | ---- |
| 初期値 | 設定画面の詳細設定を見る | 上の 5 項目の説明に、新しい初期値が書いてある。設定画面で一度も変えていない項目は、新しい初期値になっている | OK   |
| 見た目 | グリッドを表示する       | 新しい初期値の見た目になる                                                                                  | OK   |

## v0.1.8 での変更（2026-12-02）

| 内容                       | 変更                                                                                                                                                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 「ほかにもあります」の文字 | v0.1.6 の確認で、文字が小さすぎて読みづらいと分かった。パネルでは、薄く小さい文字（更新日時の行と同じ）をやめて、ふつうの大きさにし、長いときは折り返すようにした。グリッドでは、小さい情報の行から外して別の行にし、ノート名と同じ大きさ（設定「ノート名の文字の大きさ」）にした |

### v0.1.8 で確かめること

| 項目                           | 手順                                                                   | 期待                                                             | 結果 |
| ------------------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------- | ---- |
| パネルの「ほかにもあります」   | 日数を大きくして、条件に合うノートが最大表示件数より多くなるようにする | パネルの一覧の下の「ほかにもあります」が、読みやすい大きさで出る |  OK  |
| グリッドの「ほかにもあります」 | 同じ状態でグリッドを表示する                                           | グリッドの上の「ほかにもあります」が、読みやすい大きさで出る     |  OK  |
