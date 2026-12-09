"""FastAPI のリクエスト／レスポンス型定義（TypeScript 側の型と1対1対応）."""

from __future__ import annotations

from pydantic import BaseModel, Field


class ConvertedFileResponse(BaseModel):
    """M4A → MP3 変換成功時のレスポンス."""

    success: bool = True
    download_id: str = Field(..., description="サーバー上で管理する一意なダウンロードID")
    original_filename: str = Field(..., description="元のM4Aファイル名")
    output_filename: str = Field(..., description="ダウンロード時のMP3ファイル名")
    original_size: int = Field(..., ge=0, description="変換前のファイルサイズ（バイト）")
    output_size: int = Field(..., ge=0, description="変換後のMP3サイズ（バイト）")
    duration_seconds: float | None = Field(
        default=None, description="音声の長さ（秒）"
    )
    bitrate: str = Field(..., description="出力MP3のビットレート（例: 192k）")
    processing_ms: int = Field(..., ge=0, description="変換にかかった時間（ミリ秒）")


class SystemInfoResponse(BaseModel):
    """システム稼働情報（教材・デバッグ確認用）."""

    app_name: str
    python_version: str
    ffmpeg_available: bool
    max_file_size_mb: int
    supported_bitrates: list[str]
