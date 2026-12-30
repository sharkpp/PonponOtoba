# ぽんぽんおとば

背景をタッチすると音が鳴る「あそびば」を作って遊べるウェブアプリです。
TypeScript + React（Vite）で実装しています。データは端末内（IndexedDB）に保存され、サーバーには送られません。

## できること

- ホームであそびばを選んで遊ぶ（サンプル6件入り）
- 編集モードであそびばを作成・編集（基本情報、背景、タッチする場所、音、音の変わり方、縦横の向き）
- 背景は内蔵イラスト／画像ファイル／色だけ、音は内蔵の合成音／音声ファイル／マイクで録った声
- 押したタイミングだけを記録する録音（保存時にWAVを生成、前後の無音はカット）
- ホームへ戻るときと編集モードのロック（なし／九九／PIN）
- あそびばを `.asobiba` ファイル（中身はzip）で書き出し・読み込み

仕様の詳細は [SPEC.md](SPEC.md) を参照してください。

## 開発

パッケージ導入は Takumi Guard 経由です（`.npmrc` の `registry=https://npm.flatt.tech/`）。
外す場合は `.npmrc` を削除してください（その場合は通常の npm レジストリから取得します）。

```sh
npm install
npm run dev     # 開発サーバー
npm run build   # 型チェック + dist/ へビルド
npm test        # ビルド成果物を配信し puppeteer-core + chrome-headless-shell で検証
```

ソースは `src/` 配下です（画面は `src/screens/`、共通部品は `src/components/`、
音声合成・録音・zip入出力・型定義などは `src/` 直下のモジュール）。

アイコンは [Tabler Icons](https://tabler.io/icons)（MITライセンス）を使っています。

## ライセンス

MIT License（[LICENSE](LICENSE)）
