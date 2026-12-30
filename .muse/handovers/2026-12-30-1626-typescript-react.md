# TypeScript + React へ実装し直し（v0.3.0）

- 単一HTML（1803行）を Vite + React + TypeScript へ移行。ルート index.html は
  Vite エントリ、実装は src/ 配下（screens/ Home・Play・Recordings・Editor・Settings、
  components/ ui・modals・icons、直下に types・model・builtin・audio・zip・
  asobibaFile・stage・db・utils・context・App・main・styles.css）。
- 全機能・見た目・文言を維持（クラス名・IDも維持）。アイコンは @tabler/icons-react。
  数値入力（PIN）は右揃え・フォーカス中空欄可・喪失時復元の共通ルール対応。
- データ互換: localStorage キー（ponpon-otoba-settings / ponpon-samples-v）、
  IndexedDB（ponpon-otoba、ストア asobiba/recordings）、.asobiba 形式は現行と同一。
  旧版で書き出した .asobiba を新版で読めること、旧形式（kind等なし）の
  IndexedDB レコードが表示されることをヘッドレスChromeで確認済み。
- パッケージは Takumi Guard 経由（.npmrc 維持、READMEに外し方）。
- Pages ワークフローは npm ci → build → dist デプロイに更新。base は相対パス
  （/PonponOtoba/ サブパス対応）。ただしこのコミットは未pushで、公開版は v0.2.0 のまま。
- tools/test.mjs はビルド成果物（dist）を配信して検証する形に更新、全件PASS
  （ホーム/遊ぶ/録音→保存→一覧/編集5タブ/九九ロック/書き出し・読み戻し/
  WAV長/画像スポット透明判定/縦横・デスクトップ描画/バージョン表示）。
  スクリーンショットは shots/ に更新済み（gitignore対象）。
- テスト用に window.__ponpon フック（buildAsobibaFile等）を main.tsx で公開。
- 未確認: 実機のタッチ感・音・マイク録音・共有・PINロック・回転案内・
  画像スポットの実ファイル判定（従来どおり）。push後のPagesデプロイも未実施。
