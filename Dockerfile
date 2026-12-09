# =========================================================
# Stage 1: React + TypeScript フロントエンドの本番ビルド
# =========================================================
FROM node:22-slim AS frontend-builder

WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# =========================================================
# Stage 2: Python 3.14 + FastAPI + FFmpeg 本番ランタイム
# =========================================================
FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# FFmpeg / FFprobe をインストール（pydub 不要で Python 3.14 完全対応）
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 最小限の Python 依存パッケージをインストール
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# バックエンドコードとビルド済みフロントエンドを配置
COPY backend/app ./app
COPY --from=frontend-builder /frontend/dist ./static_dist

RUN mkdir -p /app/uploads

# Render が割り当てる $PORT（ローカル時は 8000）で起動
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
