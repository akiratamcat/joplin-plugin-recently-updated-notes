# Joplin のノートの更新日時（updated_time と user_updated_time）

- 調査日：2026-12-01
- 目的：要件の未決事項 U-2「更新日時にどの値を使うか」を決めるため
- 調べた対象：Joplin のソースコード（`dev` ブランチ）と REST API のドキュメント

## 結論

- 一覧の並び替えと表示には `user_updated_time` を使う。
- 他のパソコンで編集して同期で届いたノートは、`updated_time` と `user_updated_time` のどちらでも検出できる。
- `user_updated_time` を選ぶ理由：ノートの移動など、編集ではない操作では値が変わらないため。Joplin 標準のノート一覧でも、「更新日時」で並べるときにこの値を使っている。

## 調べたこと

### 1. 自分のパソコンでノートを編集したとき

両方の値が同じ現在時刻になる（`packages/lib/BaseModel.ts` の `saveQuery()`）。

```ts
if (options.autoTimestamp && this.hasField('updated_time')) {
    o.updated_time = timeNow;
}
if (options.autoTimestamp && this.hasField('user_updated_time')) {
    o.user_updated_time = timeNow;
}
```

`autoTimestamp` は指定しなければ有効になる。

### 2. 他のパソコンで編集したノートが同期で届いたとき

両方の値とも、**他のパソコンで編集した時刻**が入る。同期で取り込んだ時刻ではない。

- 同期処理は `autoTimestamp: false` で保存するため、日時が現在時刻で上書きされない（`packages/lib/Synchronizer.ts`。※コードそのものではなく要約で確認）。
- `user_updated_time` が空のときだけ、`updated_time` の値で埋める。

  ```ts
  if (!content.user_updated_time) content.user_updated_time = content.updated_time;
  ```

- 同期ファイルには両方の値が書かれる（`packages/lib/models/BaseItem.ts` の `serialize()`）。
- 暗号化（E2EE）を使っている場合、暗号化されずに残るのは `updated_time` だけで、`user_updated_time` は暗号文の中に入る。復号したあとは、どちらの値も使える。

例：別のパソコンで 10:00 に編集し、こちらで 12:00 に同期した場合、一覧での時刻は 10:00 になる。

### 3. `updated_time` だけが変わる操作

| 操作 | 確度 | 根拠 |
| --- | --- | --- |
| ノートを別のノートブックへ移動する | 確認済み | `Note.ts` の `moveToFolder` のコメント：「別のフォルダへ移すときユーザーの日時は更新しない。同期のため `updated_time` は更新する」 |
| ノートの並び順を変える | 要約で確認 | `Note.ts` の `updateNoteOrder_` で `user_updated_time` を元の値のまま保存している |
| ごみ箱へ移す | 不確実 | `Note.ts` の `batchDelete` では `updated_time` と `deleted_time` だけを変えているが、`BaseItem.ts` には「`user_updated_time` も変わりうる」というコメントがあり、食い違っている |

同期でアップロードが必要かどうかは `updated_time` だけで判断している（`BaseItem.ts` の `itemsThatNeedSync()`）。

### 4. Joplin 標準のノート一覧

`Note.ts` の `previews()` は、指定がなければ `user_updated_time` の新しい順に並べる。`fieldToLabel()` では `user_updated_time` に「updated date」という表示名を付けている（並び替えメニューのコードそのものは未確認）。

### 5. REST API ドキュメントでの説明

- `updated_time`：When the note was last updated.
- `user_updated_time`：When the note was last updated. It may differ from updated_time as it can be manually set by the user.

## 確認できなかったこと

- 同期処理（`Synchronizer.ts`）で保存する部分の実際のコード（要約でのみ確認）
- プラグインからノートを書き換えたとき（`joplin.data.put`）に `user_updated_time` も変わるか
- 競合の処理、リソース（添付ファイル）の紐付け、インポートのときの動き

## 参照したソース

- https://raw.githubusercontent.com/laurent22/joplin/dev/packages/lib/BaseModel.ts
- https://raw.githubusercontent.com/laurent22/joplin/dev/packages/lib/Synchronizer.ts
- https://raw.githubusercontent.com/laurent22/joplin/dev/packages/lib/models/BaseItem.ts
- https://raw.githubusercontent.com/laurent22/joplin/dev/packages/lib/models/Note.ts
- https://joplinapp.org/help/api/references/rest_api
