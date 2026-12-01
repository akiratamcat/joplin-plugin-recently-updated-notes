# サムネイル用の Markdown の描画方法

- 調査日：2026-12-01
- 目的：要件の未決事項 U-10「サムネイル（F-8）の Markdown をどう描画するか」を決めるため
- 調べた対象：Joplin のソースコード（`dev` ブランチ）、Joplin 公式プラグイン YesYouKan のソースコード

## 結論

- Joplin 3.2 から、プラグインは **`renderMarkup` コマンド**で、Joplin 本体と同じ仕組みで Markdown（と HTML 形式のノート）を HTML に変換できる。描画の部品（markdown-it など）を自分で同梱する必要はない。
- 本体と同じ描画なので、チェックボックス、表、Joplin 独自の書き方（添付ファイルへのリンクなど）も本体と同じ見た目になる。
- ノートに書かれた HTML は、本体と同じ仕組みで無害化される（スクリプトなどは取り除かれる）。
- 添付画像は、Joplin 独自の URL（`joplin-content://note-viewer/...`）で出力される。添付ファイルのフォルダは、この URL での読み出しが許可されている。
- Joplin 公式のカンバン表示プラグイン「YesYouKan」が、カードの中身の描画にこのコマンドを使っている。実際に使われている方法と言える。
- 方針案：**`renderMarkup` を使う**。最低対応バージョン（`app_min_version`）は 3.2 以上になる。

## 調べたこと

### 1. `renderMarkup` コマンド

場所：`packages/lib/commands/renderMarkup.ts`

```ts
execute: async (_context, markupLanguage: MarkupLanguage, markup: string,
                _rendererOptions: Options = null, renderOptions: RenderOptions = null) => {
	const markupToHtml = getMarkupToHtml();
	const html = await markupToHtml.render(markupLanguage, markup, themeStyle(Setting.value('theme')), {
		...renderOptions,
		resources: await attachedResources(markup),
		splitted: true,
	});
	return html;
}
```

- プラグインからの呼び方：`joplin.commands.execute('renderMarkup', markupLanguage, markup, null, renderOptions)`
  - `markupLanguage`：1 = Markdown、2 = HTML（ノートの `markup_language` の値をそのまま渡せる）
- 戻り値：`html`（本文の HTML）、`cssStrings`（CSS）、`pluginAssets`（数式などの表示に要る追加ファイル）。テストコード（`renderMarkup.test.ts`）で確認。

  ```ts
  expect(renderedNote.html).toBe('<div id="rendered-md"><p>hello <strong>strong</strong></p>\n</div>');
  expect(!!renderedNote.pluginAssets).toBe(true);
  expect(!!renderedNote.cssStrings).toBe(true);
  ```

- 配色は、本体で選んでいるテーマ（`Setting.value('theme')`）に合わせる。
- 追加されたバージョン（デスクトップ版の変更履歴）：
  - v3.2.1（2024-11-10）：「Plugins: Added a renderMarkup command to render MD or HTML markup to HTML」
  - v3.2.3（2024-11-18）：「Plugins: Allow specifying render options on renderMarkup command」
  - 3.2 の正式版の紹介記事（2025-01-14）でも、プラグイン向けの新機能として紹介されている。
- 渡せるオプション（`RenderOptions`、`packages/renderer/types.ts`）のうち、サムネイルで使えそうなもの：`bodyOnly`（外側の要素を付けない）、`plainResourceRendering`（添付ファイルを簡素に出す）、`audioPlayerEnabled` / `videoPlayerEnabled` / `pdfViewerEnabled`（音声・動画・PDF の埋め込み表示を止められる）。

### 2. 安全性（HTML の無害化）

- Markdown：描画の規則に `sanitize_html` が入っている（`packages/renderer/MdToHtml.ts`）。Markdown に書かれた HTML は無害化される。
- HTML 形式のノート：`htmlUtils.sanitizeHtml()` で無害化される（`packages/renderer/HtmlToHtml.ts`）。
- 本体の描画は、チェックボックスやリンクに、クリックしたときの処理（`onclick` 属性）を付ける。サムネイルではクリックを受け付けない（要件 F-8）ので、カード全体でクリックを受け止めれば問題にならない見込み。

### 3. 添付画像の表示

- `renderMarkup` は、添付ファイルの URL を次の形で出力する。コードのコメントに理由が書かれている。

  ```ts
  // In the desktop app, resources accessed with file:// URLs can't be displayed in certain places (e.g. the note
  // viewer and plugin WebViews). ...
  const protocol = shim.isElectron() ? 'joplin-content://note-viewer/' : 'file://';
  ```

- `joplin-content://` で読める場所は許可制。起動時に、添付ファイルのフォルダ（`resourceDir`）、キャッシュのフォルダ、アプリ本体のフォルダが許可される（`packages/app-desktop/app.ts`）。プラグインのフォルダも、プラグインを読み込んだときに許可される。
- プラグインの画面（WebView）は iframe で、ふだんは `file://` で読み込まれる。設定 `featureFlag.plugins.isolatePluginWebViews` が有効なときは `joplin-content://plugin-webview/` で読み込まれる（`packages/app-desktop/services/plugins/UserWebview.tsx`）。WebView の HTML には CSP（読み込みを制限する設定）が書かれていない。
- **未確認**：ふだんの `file://` で読み込まれた WebView から、`joplin-content://note-viewer/` の画像が実際に表示されるか。コードのコメントと YesYouKan の実績から表示できる見込みだが、試作で確かめる必要がある。

### 4. YesYouKan での使い方（Joplin 公式プラグイン）

リポジトリ：https://github.com/joplin/plugin-yesyoukan （`app_min_version` は 3.4.2）

```ts
(markup, option) => joplin.commands.execute('renderMarkup', 1, markup, null, option),
```

- 性能のために、**全カードの本文を区切りの文字列でつないで 1 回で描画し、あとで分割**している（`src/utils/processRenderedCards.ts`）。カードごとに呼ぶと遅いためと思われる。
- つなぐと行番号がずれるので、チェックボックスの処理を直している。また、コードブロックが区切りの文字列を飲み込まないように、バッククォートを置き換えてから描画している。
- このプラグインでも、最大 50 件を描画するので、同じ工夫が参考になる。

## 設計で考えること

- **本文の切り出し**：長いノートは冒頭だけを渡す（要件 4 章）。単純に文字数で切ると、コードブロックや表の途中で切れて表示が崩れることがある。切り方は設計で決める。
- **呼び出しの回数**：YesYouKan のように 1 回にまとめるか、1 件ずつ描画して結果を覚えておく（`user_updated_time` が変わったものだけ描画し直す）か。自動更新（F-6）が多く起きるので、後者のほうが向いている可能性がある。
- **CSS と追加ファイル**：`cssStrings` を WebView に入れる必要がある。数式（KaTeX）や Mermaid などは、`pluginAssets` の追加ファイルを読み込まないと表示されない。サムネイルでどこまで表示するか（読み込むか、コードのまま見せるか）を決める。
- **縮小のしかた**：CSS の `transform: scale()` などで縮小し、カードの外にはみ出した部分は隠す。
- **重さ**：画像が多いノートや大きい画像の読み込みで重くならないか、試作で確かめる。

## 確認できなかったこと

- `file://` で読み込まれた WebView で、`joplin-content://note-viewer/` の画像が表示されるか（上の 3）
- `pluginAssets` の追加ファイルを、プラグインの WebView にどう読み込めばよいか
- 50 件を描画したときにかかる時間

いずれも、試作（プロトタイプ）で確かめるのがよい。

## 参照したソース

- https://github.com/laurent22/joplin/blob/dev/packages/lib/commands/renderMarkup.ts
- https://github.com/laurent22/joplin/blob/dev/packages/lib/commands/renderMarkup.test.ts
- https://github.com/laurent22/joplin/blob/dev/packages/renderer/types.ts
- https://github.com/laurent22/joplin/blob/dev/packages/renderer/MdToHtml.ts
- https://github.com/laurent22/joplin/blob/dev/packages/renderer/HtmlToHtml.ts
- https://github.com/laurent22/joplin/blob/dev/packages/app-desktop/utils/customProtocols/handleCustomProtocols.ts
- https://github.com/laurent22/joplin/blob/dev/packages/app-desktop/app.ts
- https://github.com/laurent22/joplin/blob/dev/packages/app-desktop/services/plugins/UserWebview.tsx
- https://github.com/laurent22/joplin/blob/dev/readme/about/changelog/desktop.md
- https://github.com/laurent22/joplin/blob/dev/readme/news/20250114-release-3-2.md
- https://github.com/joplin/plugin-yesyoukan （`src/messageHandlers.ts`、`src/utils/processRenderedCards.ts`）
