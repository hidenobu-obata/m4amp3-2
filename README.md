# BON CRESCENT AUDIO CONVERTER v2.0

**React + TypeScript（フロントエンド）** と **Python 3.14 + FastAPI + FFmpeg（バックエンド）** を組み合わせた、M4A → MP3 一括変換フルスタック Web アプリケーションです。
（※ローカルの Python 3.12 でもそのまま動作し、Render では `Dockerfile` により **Python 3.14** で自動ビルド・公開されます。）

## 主な特徴
- **Python 3.14 完全対応**：`pydub` / `audioop` を使わず、`subprocess` で `ffmpeg` / `ffprobe` を直接呼び出す超軽量構成（依存パッケージは 3 つのみ）
- **宇宙 VFX（Canvas 2D + CSS）**：星空＋ワープ加速、15秒ごとに迫り来る月型巨大いん石、プラズマ雷、七色揺れタイトル、クリック衝撃振動
- **複数ファイル一括キュー＆試聴履歴**：複数 `.m4a` の一括投入、128/192/320 kbps 音質選択、変換後の即時試聴・ダウンロード
- **Render 1サービス完結デプロイ**：マルチステージ `Dockerfile` + `render.yaml` + UptimeRobot 対応 `/health`

## Render へのデプロイ方法（GitHub 連携）
1. このリポジトリ（`github-render` フォルダの中身）を GitHub へプッシュします。
2. Render ダッシュボードで **New → Blueprint**（または **Web Service → Runtime: Docker**）を選び、GitHub リポジトリを連携します。
3. 自動で `node:22-slim`（React/TSビルド）→ `python:3.14-slim`（FastAPI + FFmpeg起動）が実行され公開されます。
