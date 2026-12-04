# Recently Updated Notes

Find and reopen the notes you updated recently in [Joplin](https://joplinapp.org/), in a list or as thumbnails.

Get back to the note you were just writing, or the one you touched up yesterday, without going through your notebooks. A panel in the sidebar lists your recently updated notes, and a grid in the editor area shows the start of each note as a thumbnail.

日本語：[このページの後半](#日本語)（[README.ja.md](README.ja.md) と同じ内容）

![The list in the panel and the grid in the editor area](docs/images/screen-capture-light-theme.png)

<details>
<summary>More screenshots: dark theme, Japanese user interface</summary>

![The dark theme](docs/images/screen-capture-dark-theme.png)

![The Japanese user interface](docs/images/screen-capture-light-theme-Japanese.png)

</details>

## Features

- **List in a panel**: your recently updated notes, newest first. Each row shows the note title, when it was updated and its notebook. Click a row to open the note.
  - The note open now has a highlighted background.
  - A darker line marks where the day changes.
  - Hover over a notebook name to see its full path, such as "Work > Project A > Minutes".
- **Grid**: the start of each note drawn as a thumbnail on a card, the same way Joplin draws the note. Images, tables, math and Mermaid diagrams look as they do in the note. Click a card to open the note. The number of columns follows the width of the editor area.
- **Updates by itself**: the list and the grid are refreshed when you edit, create, delete or move a note, when a sync finishes, and when you rename a notebook. Relative dates such as "5 minutes ago" are refreshed as time passes.
- **Which notes to show**: the newest notes up to a maximum number (5 to 200, 20 by default), or the notes updated within a number of days. To-dos can be shown or hidden.
- **Dates**: relative ("5 minutes ago", "yesterday") or a date and time. Dates and times follow your Joplin date and time formats.
- **Adjustable look**: the font sizes of the panel, and the card size, thumbnail scale, font sizes and colors of the grid, under "Show Advanced Settings" in the plugin's settings. Colors can be Joplin's theme colors such as `var(--joplin-color)`, so they fit both light and dark themes.
- **Read only**: the plugin never changes your notes.
- The user interface is translated with gettext and follows Joplin's display language. Supported languages (11): English, Japanese, Chinese (Simplified and Traditional), Korean, German, French, Spanish, Italian, Portuguese (Brazil) and Russian.

## Installation

Open Joplin's plugin screen (Tools → Options → Plugins on Windows and Linux, Joplin → Settings → Plugins on macOS), search for **Recently Updated Notes**, and install it.

You can also download the `.jpl` file from [GitHub Releases](https://github.com/akiratamcat/joplin-plugin-recently-updated-notes/releases) and install it with "Install from file" on the plugin screen.

Requirements: Joplin 3.7 or later, desktop (Windows, macOS, Linux). Mobile is not supported.

## Usage

### Panel

Choose **View > Toggle the recently updated notes panel** to show or hide the panel. The same item is in **Tools > Recently Updated Notes**. Like Joplin's other panels, you can move it by changing the application layout.

### Grid

1. Open a note.
2. Click the grid button (four squares) in the note toolbar, or choose **Tools > Recently Updated Notes > Show recently updated notes as a grid**.
3. The grid replaces the note editor.
4. Click a card to close the grid and open that note. Clicking **Close**, or opening another note, also returns to the editor.

Joplin's "Toggle editors" button in the note toolbar also switches between the editor and the grid.

Both commands can be given keyboard shortcuts in Joplin's keyboard shortcut settings.

### Good to know

- "Updated" means when you last edited the note. A sync alone does not change it.
- Notes in the trash, conflict notes and notes that are not decrypted yet are not shown.
- The grid is shown where Joplin puts the note editor, so it can be used only while a note is selected. With an empty notebook selected, a message tells you to select a note first. The grid works in the main window only.
- If another plugin has an editor view for every note (such as Note History Diff), the "Toggle editors" button cycles through those views one by one. This is how Joplin works.
- Thumbnails are for looking only: links and checkboxes in them cannot be used.
- If you do not want the grid button, turn off "Show the grid button on the note toolbar" in the settings. The button goes away when Joplin starts again.
- Drawn thumbnails are kept in memory (up to 200) until Joplin closes, so notes that did not change are not drawn again.

## Reporting problems

Please use the [Issues](https://github.com/akiratamcat/joplin-plugin-recently-updated-notes/issues) page for bugs, questions and requests. English or Japanese is fine.

## License

Recently Updated Notes is released under the [MIT License](LICENSE). The plugin package contains no third-party software.

## AI-assisted development

This plugin is developed with extensive use of generative AI (Anthropic's Claude).
A large share of the specification, source code, tests, documentation, and
translations was produced with Claude. The maintainer reviews each output step by
step, decides what to adopt, and makes corrections as needed. The maintainer is
responsible for the final content. If you find a problem, please report it on the
Issues page.

---

## 日本語

<!-- The Japanese half below is generated from README.ja.md by npm run readme. Edit README.ja.md, not this part. -->
<!-- ja:start -->

[Joplin](https://joplinapp.org/) で最近更新したノートを、一覧やサムネイルで見つけて開けるプラグインです。

さっきまで書いていたノート、昨日少し直したノートに、ノートブックをたどらずに戻れます。サイドバーのパネルには最近更新したノートの一覧を、エディタの場所にはノートの冒頭をサムネイルにしたグリッドを表示します。

![パネルの一覧と、エディタの場所のグリッド（日本語の表示）](docs/images/screen-capture-light-theme-Japanese.png)

<details>
<summary>ほかの画面：英語の表示、暗いテーマ</summary>

![英語の表示（明るいテーマ）](docs/images/screen-capture-light-theme.png)

![暗いテーマ](docs/images/screen-capture-dark-theme.png)

</details>

### 機能

- **パネルの一覧**：最近更新したノートを、新しい順に並べます。各行には、ノート名、更新日時、ノートブック名が出ます。行をクリックすると、そのノートを開きます。
  - 今開いているノートの行は、背景の色で分かります。
  - 日付が変わるところには、少し濃い線を引きます。
  - ノートブック名にマウスを重ねると、「仕事 > 案件A > 議事録」のようなフルパスが出ます。
- **グリッド**：ノートの冒頭を、Joplin と同じ描き方でサムネイルにしてカードに並べます。画像、表、数式、Mermaid の図も、ノートで見るのと同じように描かれます。カードをクリックすると、そのノートを開きます。列の数は、エディタの場所の幅に合わせて変わります。
- **自動で更新**：ノートを編集、作成、削除、移動したとき、同期が終わったとき、ノートブックの名前を変えたときに、一覧とグリッドを取り直します。「5 分前」のような相対表示も、時間がたつと更新します。
- **表示するノートの選び方**：新しい順に最大表示件数まで（5〜200 件、初期値は 20 件）か、指定した日数以内に更新したノートかを選べます。To-Do を出すかどうかも選べます。
- **日時**：相対表示（「5 分前」「昨日」）か、日付と時刻かを選べます。日付と時刻は、Joplin の「日付の形式」「時刻の形式」に従います。
- **見た目の設定**：パネルの文字の大きさ、グリッドのカードの大きさ、サムネイルの縮小率、文字の大きさ、色などを、設定の「詳細設定を表示」で変えられます。色は `var(--joplin-color)` のような Joplin のテーマの色で書けるので、明るいテーマでも暗いテーマでもなじみます。
- **読み取り専用**：ノートを書き換えることはありません。
- 画面の文言は gettext で翻訳しており、Joplin の表示言語に従います。対応している言語（11）：英語、日本語、中国語（簡体字・繁体字）、韓国語、ドイツ語、フランス語、スペイン語、イタリア語、ポルトガル語（ブラジル）、ロシア語。

### インストール

Joplin のプラグインの画面（Windows と Linux は「ツール」→「オプション」→「プラグイン」、macOS は「Joplin」→「設定」→「プラグイン」）で **Recently Updated Notes** を検索して、インストールします。

[GitHub Releases](https://github.com/akiratamcat/joplin-plugin-recently-updated-notes/releases) から `.jpl` ファイルをダウンロードし、プラグインの画面の「ファイルからインストール」で入れることもできます。

動作環境：Joplin 3.7 以降のデスクトップ版（Windows、macOS、Linux）。モバイル版には対応していません。

### 使い方

#### パネル

「表示」→「最近更新したノートのパネルを切り替え」で、パネルを出したり隠したりします。「ツール」→「Recently Updated Notes」にも同じ項目があります。パネルは、Joplin のほかのパネルと同じように、表示の配置を変えて好きな場所に置けます。

#### グリッド

1. ノートを 1 つ開きます。
2. ノートのツールバーのグリッドのボタン（4 つの四角）を押すか、「ツール」→「Recently Updated Notes」→「最近更新したノートをグリッドで表示」を選びます。
3. ノートのエディタの場所に、グリッドが表示されます。
4. カードをクリックすると、グリッドを閉じてそのノートを開きます。「閉じる」を押すか、別のノートを開いても、エディタに戻ります。

ノートのツールバーにある Joplin の「エディターの切り替え」ボタンでも、エディタとグリッドを切り替えられます。

どちらのコマンドにも、Joplin の「キーボードショートカット」の設定でキーを割り当てられます。

#### 知っておくとよいこと

- 「更新日時」は、ノートを最後に編集した日時です。同期しただけでは変わりません。
- ごみ箱のノート、競合したノート、まだ復号されていないノートは出しません。
- グリッドは、Joplin がノートのエディタを置く場所に表示するので、ノートを 1 つ選んでいるときだけ使えます。空のノートブックを選んでいるときは、案内が出ます。また、メインウィンドウでだけ使えます。
- すべてのノートで使えるエディタの表示を持つほかのプラグイン（Note History Diff など）も入れていると、「エディターの切り替え」ボタンを押すたびに、それらの表示が順番に回ります。これは Joplin 本体の動きです。
- サムネイルは見るためのものです。中のリンクやチェックボックスは操作できません。
- グリッドのボタンが要らないときは、設定の「ノートのツールバーにグリッドのボタンを表示する」をオフにします。Joplin を再起動すると、ボタンがなくなります。
- 描いたサムネイルは、Joplin を終了するまでメモリーに最大 200 件覚えておき、変わっていないノートは描き直しません。

### 問題の報告

不具合、質問、要望は [Issues](https://github.com/akiratamcat/joplin-plugin-recently-updated-notes/issues) にお寄せください。日本語でも英語でもかまいません。

### ライセンス

Recently Updated Notes は [MIT ライセンス](LICENSE)で公開しています。プラグインのパッケージに、サードパーティのソフトウェアは入っていません。

### 生成 AI の利用について

本プラグインは、生成 AI（Anthropic の Claude）を全面的に用いて開発しています。
仕様書、ソースコード、テスト、ドキュメント、翻訳のかなりの部分を Claude で作成しました。
作者が Claude の出力を逐次確認し、採用するかどうかの判断と修正を行っており、
最終的な内容の責任は作者が負います。問題を見つけた場合は Issue でお知らせください。

<!-- ja:end -->
