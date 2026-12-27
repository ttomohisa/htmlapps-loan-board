# Loan Board / 貸出・返却ボード — APP_SPEC

## 1. Product identity

- **Name:** Loan Board / 貸出・返却ボード
- **English helper:** Equipment Checkout & Return
- **Version:** v1.1.2
- **Status:** Stable Release
- **Purpose:** 誰に何を貸していて、何がまだ返ってきていないかを1台の端末で管理する。
- **Primary outcome:** **未返却 0** を明確に確認できること。
- **Primary environment:** 受付などで使う1台のPC / タブレット / スマートフォン。
- **Runtime model:** ブラウザー内処理。ユーザーデータの外部送信なし。
- **Release artifacts:** `dist/index.html`, `dist/index.self-extract.html`, `loan-board.html`.

## 2. Stable v1.0.0 feature set

### Board / outstanding
- Board名
- 未返却件数
- 未返却の貸出先数
- 利用可能 / 全備品
- 貸出先ごとの未返却一覧
- 未返却0の完了状態
- 未返却ボードから返却操作へ移動

### Equipment
- 1備品 = 1 Item
- 備品名 / category / 管理code / note
- 単品登録
- 連番一括登録
- 一括登録preview
- 一括登録は最大500件
- 生成code重複check
- 検索
- active / archived / all filter
- archive / restore
- checked-out Itemはarchive不可

### Borrowers
- 貸出先名 / note
- 登録 / 編集
- Checkout中の新規作成

### Checkout
- Borrower選択
- 複数Item選択
- available Itemのみ候補
- archived Item除外
- double checkout防止
- Checkout Event記録

### Checkout kits (v1.1.0)

- 作成は選択済みの貸出可能備品2〜500点から。最大200セット。同名は登録不可。セットは物品IDと欠損時の表示に使う名前・コードを保持する。
- 選択は既存の個別選択をセットのID全体に置き換える。貸出時にも全IDと状態を再検証する。貸出中・アーカイブ済み・要点検・存在しない備品を含む場合は残りだけ貸さない。
- セット選択中は個別チェックをロックする。選択解除後は個別に選べる。セット削除は備品や操作履歴を変更しない。

### Return
- 現在借りているBorrowerだけ表示
- 全返却
- 部分返却
- 部分返却では選択中の貸出先の未返却備品だけを名前 / category / codeで検索
- 検索は一時的なUI状態。備品IDによる選択を保持し、検索で非表示になった選択数と返却総数を表示
- 検索中とチェック操作中に入力 / 選択controlを作り直さずfocusを保持
- 貸出先変更 / 部分返却cancel / 返却成功 / Undo / reset / restoreで検索と選択を解除
- Return Event記録
- 通常返却は Item を available に戻す。返却する物品のうち要点検を選択したものは needs-inspection へ移す。
- 要点検は未返却に含めず、利用可能にも含めない。明示的な点検済み操作でのみ貸出可能に戻す。要点検のままアーカイブしない。
- 未返却ボードからの即時一括返却は通常返却。要点検は返却欄から物品ごとに選ぶ。

### Undo / History
- 最後の整合するCheckout / ReturnだけUndo
- 元Eventは削除しない
- Undo Eventを追加
- Return Undoで元checkout timestampを復元
- History search
- Checkout / Return / Undo filter
- newest / oldest order

### Persistence / backup
- browser local autosave
- validated startup restore
- corrupt autosaveを空stateで自動上書きしない
- 保存状態 / 最終保存時刻
- JSON backup
- JSON restore
- backup format / schema / IDs / references / loan state validation
- restore前確認
- 10 MiB restore limit
- reset前確認

### CSV
- Outstanding CSV
- Operation History CSV
- Equipment CSV
- UTF-8 BOM
- CRLF
- every cell quoted
- embedded quote escape
- spreadsheet formula injection protection
- CSVは完全復元formatではない

### UI / language
- Japanese / English
- 言語ボタンは日本語UIで切替先 `EN`、英語UIで `JA` を表示し、`aria-label` / `title` はそれぞれ `英語に切り替え` / `Switch to Japanese`。
- JA→EN→JAでも貸出状態・一部返却の検索・備品IDによる選択を保持。
- PCでは操作ナビの右に従来の盾付き「完全ローカル処理」を置き、スマートフォンは補足表示と情報フッターを省く。
- desktop / tablet / smartphone
- operation navigation
- 320px minimum layout target
- sticky header anchor offset
- visible focus
- mobile touch targets
- long-content wrapping
- mobile dialog containment
- reduced-motion

## 3. Core workflow

```text
備品を登録
↓
貸出先を選ぶ
↓
備品を貸し出す
↓
未返却ボードで確認
↓
全返却 / 部分返却
↓
未返却 0
```

v1.0.0は、同じ受付端末で短期貸出を記録する用途を対象とする。

## 4. Data model

### Board
- id
- name
- createdAt
- updatedAt

### Item
- itemId
- name
- category
- code
- note
- status: `available | checked-out | needs-inspection`
- currentBorrowerId
- currentCheckoutAt
- archived
- createdAt
- updatedAt

### Borrower
- borrowerId
- name
- note
- archived
- createdAt
- updatedAt

### Checkout kit

- kitId, name
- members: itemId, saved name and code for missing references

### Event
- eventId
- type: `checkout | return | undo | inspection-cleared`
- borrowerId
- itemIds
- timestamp
- note
- return: itemSnapshots / inspectionItemIds
- inspection-cleared: 1 itemId and null borrowerId
- undo: relatedEventId / reversedType

Historyは削除せず、Undoもeventとして残す。

## 5. Operational invariants

- checked-out Itemを二重貸出しない。
- archived Itemを貸し出さない。
- checked-out Itemをarchiveしない。
- Return時にBorrower一致を再検証する。
- Outstanding boardはactive + checked-out Itemだけを表示する。
- 復元されたBorrowerがarchivedでも未返却Itemを持つ間はOutstanding / Returnに表示する。新たなCheckout候補には含めず、貸出先の archive flag は変更しない。
- 検索結果0件は未返却0の完了状態と区別する。
- Undoは履歴の最後にある現在stateと整合するCheckout / Returnだけ。点検済みの記録自体は取り消さず、返却時の点検状態と整合しない返却Undoは実行しない。
- archived ItemをUndoでchecked-outへ戻さない。
- EventからItem / Borrowerを追跡できる状態を維持する。

## 6. Persistence

Autosaveは `localStorage` を使用する。

- key: `APP_CONFIG.slug + ':state:v1'`
- debounce save
- pagehide時にpending saveをflush
- load時にformat / schema / appSlug / references / stateをvalidation
- schema 1 はキットなし・点検待ちなしとして読み込む。書き込みはschema 2。古いアプリが要点検を見落とさないように旧版への読み込みは不可。
- load error時は既存storageを自動上書きしない

Autosaveはcloud syncではない。

ブラウザーのsite data削除、private browsing、`file://` のstorage behaviorなどで利用できなくなる場合があるため、重要な運用ではJSON backupを併用する。

## 7. JSON backup

JSON backupはLoan Board全体の復元format。

含む:
- Board
- Items
- Borrowers
- Events
- archive state
- current checkout state, inspection state and checkout kits

Restore:
- 10 MiB limit
- format / schema / appSlug validation
- data structure / duplicate IDs / references validation
- replacement confirmation
- UI selections clear
- restored stateをautosave

CSVはbackup replacementではない。

## 8. CSV export

### Outstanding
1 checked-out Item = 1 row.

### History
1 Event × 1 Item = 1 row.

### Equipment
1 Item = 1 row. archived Itemも含む。

Common:
- UTF-8 BOM
- CRLF
- all fields quoted
- embedded quotes escaped
- formula-triggering user input protected
- Board名 / kind / timestampをfilenameに含む

## 9. Privacy / runtime

- Runtime CDN: none
- Runtime API: none
- analytics: none
- telemetry: none
- external font: none
- user-data upload: none
- third-party runtime dependencies: none
- CSP: `connect-src 'none'`
- direct local opening target

GitHub Pages版では最初のHTML配信は発生するが、Loan Boardへ入力したユーザーデータはアプリから外部送信しない。

## 10. Intended use

適する用途:
- 学園祭 / 学校行事
- 地域イベント
- 撮影 / 映像制作
- 舞台 / ライブ / 展示
- 社内イベント / 研修
- 部活 / サークル

v1.0.0で対象外:
- 複数端末の同期
- cloud共有
- 予約
- 期限 / overdue通知
- 請求 / 決済
- 大規模な在庫管理
- QR / barcode scan

## 11. Release requirements

- current `htmlapps-template` header structure
- user-provided Loan Board SVG used for favicon and header icon
- Japanese / English
- PC / smartphone
- 320px minimum layout target
- standalone / self-extract / root HTML generation
- `connect-src 'none'`
- no external runtime script / stylesheet / module / frame URL
- favicon and header icon identical
- Cloudflare PR Preview HTTP 200
- README Japanese / English
- release screenshots
- CHANGELOG
- `RELEASE_CHECKLIST.md`

## 12. Versioning

Semantic Versioning.

**v1.0.0** freezes the first stable Loan Board data model and user workflow described in this specification.

## v1.0.3 icon consistency

- The canonical icon background and matching green details use `#16624f`.
- Background corner radii are exactly 25% of their corresponding width and height; existing bounds, padding, and foreground artwork are preserved.
- Header, favicon, and self-extract loader inherit the canonical `assets/favicon.svg`.

## Modal scrolling audit

Native modal dialogs lock background page scrolling while open. Existing Help and editing/confirmation shells, workflow state and local-processing shield are preserved.

Item and borrower editors keep their header and actions outside the shrinkable fields scroller on short screens. Their existing form validation and save/cancel semantics are unchanged.

## v1.1.0 ledger and shared shell

- A fresh or all-archived board links directly to equipment registration; equipment without checkout history links to the first checkout; a completed loan session shows all returned. Each shortcut focuses its target field.
- Board name and three live counts share one row on desktop; borrower-grouped outstanding rows retain full and partial return actions. Six section anchors, file picker and native editing/confirmation controls remain usable at 320px.
- The header has a single localized app title, the canonical icon, EN/JA, and Help, without a version badge. On short touch landscapes as well as narrow phones, omit the privacy label and informational footer; desktop keeps them.
- At the end of Help, a native disclosure lists version, MIT license including the complete text, and UTC date/time from the build manifest. Escape, backdrop, and close button all dismiss Help and return focus to its opener.
- Restore and reset replace the saved envelope with one write, before changing the active board. On failure, preserve current data, selections, and the old stored value. Older asynchronous file reads cannot replace a later file or a reset. Schema-1 saves and JSON can be imported from the existing key. Schema 2 adds kit and inspection data. CSV preserves the existing columns and appends an inspection marker to the history report.
- See [release workflow](docs/RELEASING.md) for the tag, release, and Pages conditions.

## 保存版のアプリ情報

- ヘッダーにはアプリ名、言語切替、ヘルプを置く。バージョン、本体ライセンス、GitHubリンクはPCのフッターに置き、幅820px以下ではこのフッターを隠す。編集や保存に使う操作は引き続き表示する。
- ヘルプの末尾には、最初は閉じた「アプリ情報」を置く。版、生成日時（UTC）、本体ライセンスの原文、ソースコードの入手先をオフラインで参照できるようにする。
- バージョン情報のコピーには公開情報だけを含める。入力内容とファイル名を除き、クリップボードが使えない場合は手動でコピーできるようにする。
- 配布する依存物を変更するときは著作権表示、原文、変更表示、ソース提供条件を確認する。`src/app-info.json` の同梱文書とハッシュを確認し、`scripts/expand-app-info.ps1` でビルド時に組み込む。
- 保存したHTMLをネットワークのない状態で開き、日英の切り替え、狭い幅での操作、ライセンスの末尾、キーボード操作、ヘルプを閉じた後のフォーカスを確認する。

## v1.1.1 — 操作要件

見出しの階層を画面の構成に合わせ、見出し間を順に移動できるようにしました。バックアップを復元するときに、ファイル選択欄の用途が支援技術でもわかるようにしました。

## v1.1.2 — 操作要件

別のタブで貸出データが変更された場合は、自動保存や復元・初期化による上書きを止めます。この画面の編集内容は警告欄からJSONで保存できます。
