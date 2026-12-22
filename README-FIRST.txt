Loan Board / 貸出・返却ボード
============================

From the release ZIP, extract the files and open dist/index.html in your browser.
From a repository checkout, open loan-board.html at the root. If you downloaded just
the versioned HTML release asset, open that file directly. No installation is required.
Choose Add equipment to register the items you lend, then use Checkout and Return.
Work stays in this browser. Use Data > Save JSON backup before changing devices or clearing site data.
CSV files are reports, not backups. Full instructions: README.md (English), README.ja.md (日本語).

配布ZIPは展開して dist/index.html を開いてください。リポジトリから使う場合は
直下の loan-board.html、ReleaseからHTMLだけを取得した場合はそのファイルを開きます。
最初に「備品を登録」から貸出品を登録します。
データはこのブラウザー内に保存されます。端末を替える前やサイトデータを消す前には、
「データ」からJSONバックアップを保存してください。CSVからボードを復元することはできません。

Development: edit src/index.template.html; build both standalone files with build-standalone.bat
or build-standalone.ps1. Release and Pages verification (online):
https://github.com/ttomohisa/htmlapps-loan-board/blob/main/docs/RELEASING.md
