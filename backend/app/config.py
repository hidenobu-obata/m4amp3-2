"""アプリケーション設定（環境変数で上書き可能）."""

from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
FRONTEND_DIST_DIR = Path(os.getenv("FRONTEND_DIST_DIR", str(BASE_DIR / "static_dist")))

# 1ファイルあたりの最大サイズ（デフォルト 10MB）
MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", "10"))
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024

# 一時ファイルの自動削除までの時間（デフォルト 24時間）
FILE_RETENTION_SECONDS = int(os.getenv("FILE_RETENTION_SECONDS", str(24 * 60 * 60)))

# 許可する入力拡張子と出力ビットレート
ALLOWED_EXTENSIONS = frozenset({".m4a"})
ALLOWED_BITRATES = frozenset({"128k", "192k", "320k"})
DEFAULT_BITRATE = "192k"

# FFmpeg / FFprobe コマンド（環境変数でパス指定も可能）
FFMPEG_BIN = os.getenv("FFMPEG_BIN", "ffmpeg")
FFPROBE_BIN = os.getenv("FFPROBE_BIN", "ffprobe")

# CORS（開発時のViteサーバーなどを許可）
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000",
    ).split(",")
    if origin.strip()
]
