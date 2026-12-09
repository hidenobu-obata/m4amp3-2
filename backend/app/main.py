"""BON CRESCENT AUDIO CONVERTER - FastAPI メインアプリケーション."""

from __future__ import annotations

import asyncio
import mimetypes
import sys
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import quote

# Windows 環境で .js が text/plain と誤判定され、React (ES Modules) が
# ブラウザにブロックされる問題を防ぐため明示的に MIME タイプを登録する
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

from .config import (
    ALLOWED_BITRATES,
    ALLOWED_EXTENSIONS,
    CORS_ORIGINS,
    DEFAULT_BITRATE,
    FRONTEND_DIST_DIR,
    MAX_FILE_SIZE_BYTES,
    MAX_FILE_SIZE_MB,
    UPLOAD_DIR,
)
from .converter import (
    AudioConversionError,
    AudioValidationError,
    cleanup_old_files,
    convert_m4a_to_mp3,
    is_ffmpeg_available,
    sanitize_stem,
)
from .schemas import ConvertedFileResponse, SystemInfoResponse

_DISPLAY_NAME_MAP: dict[str, str] = {}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """起動時に保存フォルダを作成し、古い一時ファイルを掃除する."""
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    cleanup_old_files(UPLOAD_DIR)
    yield


app = FastAPI(
    title="BON CRESCENT AUDIO CONVERTER API",
    description="Python 3.14 + FastAPI + FFmpeg による M4A → MP3 音声変換API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", response_class=PlainTextResponse, tags=["System"])
async def health_check() -> str:
    """UptimeRobot / Render 用の超軽量死活監視ルート."""
    return "OK"


@app.get("/api/info", response_model=SystemInfoResponse, tags=["System"])
async def system_info() -> SystemInfoResponse:
    """サーバーのPythonバージョンや制限設定を返す."""
    return SystemInfoResponse(
        app_name="BON CRESCENT AUDIO CONVERTER",
        python_version=f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
        ffmpeg_available=is_ffmpeg_available(),
        max_file_size_mb=MAX_FILE_SIZE_MB,
        supported_bitrates=sorted(ALLOWED_BITRATES),
    )


@app.post("/api/convert", response_model=ConvertedFileResponse, tags=["Converter"])
async def convert_file(
    file: UploadFile = File(..., description="変換する .m4a 音声ファイル"),
    bitrate: str = Form(DEFAULT_BITRATE, description="出力ビットレート（128k / 192k / 320k）"),
) -> ConvertedFileResponse:
    """M4Aファイルを検証し、FFmpegでMP3へ変換する."""
    cleanup_old_files(UPLOAD_DIR)

    original_filename = (file.filename or "").strip()
    if not original_filename:
        raise HTTPException(status_code=400, detail="m4aファイルを選択してください")

    suffix = Path(original_filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="形式が違うファイルです。m4aファイルを選択ください",
        )

    if bitrate not in ALLOWED_BITRATES:
        raise HTTPException(
            status_code=400,
            detail=f"ビットレートは {', '.join(sorted(ALLOWED_BITRATES))} から選択してください",
        )

    content = await file.read(MAX_FILE_SIZE_BYTES + 1)
    await file.close()

    if len(content) == 0:
        raise HTTPException(status_code=400, detail="空のファイルは変換できません")
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=400,
            detail=f"{MAX_FILE_SIZE_MB}MB以内のm4aファイルしか対応できません",
        )

    file_id = uuid.uuid4().hex
    safe_stem = sanitize_stem(original_filename)
    download_id = f"{file_id}.mp3"
    output_display_name = f"{safe_stem}.mp3"

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    input_path = UPLOAD_DIR / f"{file_id}.m4a"
    output_path = UPLOAD_DIR / download_id

    started_at = time.perf_counter()
    try:
        input_path.write_bytes(content)
        probe = await asyncio.to_thread(
            convert_m4a_to_mp3,
            input_path,
            output_path,
            bitrate,
        )
    except AudioValidationError as exc:
        output_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except AudioConversionError as exc:
        output_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except Exception as exc:
        output_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="システムエラーが発生しました") from exc
    finally:
        input_path.unlink(missing_ok=True)

    processing_ms = int((time.perf_counter() - started_at) * 1000)
    output_size = output_path.stat().st_size
    _DISPLAY_NAME_MAP[download_id] = output_display_name

    return ConvertedFileResponse(
        success=True,
        download_id=download_id,
        original_filename=Path(original_filename.replace("\\", "/")).name,
        output_filename=output_display_name,
        original_size=len(content),
        output_size=output_size,
        duration_seconds=probe.duration_seconds,
        bitrate=bitrate,
        processing_ms=processing_ms,
    )


@app.get("/api/download/{download_id}", tags=["Converter"])
async def download_file(
    download_id: str,
    inline: bool = Query(False, description="true の場合はブラウザ内試聴用に返す"),
) -> FileResponse:
    """変換済みMP3ファイルをダウンロード（または試聴用に配信）する."""
    if not (
        len(download_id) == 36
        and download_id.endswith(".mp3")
        and all(c in "0123456789abcdef" for c in download_id[:-4])
    ):
        raise HTTPException(status_code=400, detail="不正なダウンロードIDです")

    upload_root = UPLOAD_DIR.resolve()
    target_path = (upload_root / download_id).resolve()

    if not target_path.is_relative_to(upload_root) or not target_path.is_file():
        raise HTTPException(status_code=404, detail="ファイルが見つかりません（有効期限切れの可能性があります）")

    display_name = _DISPLAY_NAME_MAP.get(download_id, download_id)
    disposition_type = "inline" if inline else "attachment"
    encoded_name = quote(display_name)

    return FileResponse(
        path=target_path,
        media_type="audio/mpeg",
        headers={
            "Content-Disposition": (
                f"{disposition_type}; filename=\"converted.mp3\"; "
                f"filename*=UTF-8''{encoded_name}"
            )
        },
    )


# 本番環境（Render / Docker）ではビルド済みReactを配信
if FRONTEND_DIST_DIR.is_dir():
    assets_dir = FRONTEND_DIST_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str) -> FileResponse:
        """SPA配信（静的ファイルがあれば返し、それ以外は index.html）."""
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        dist_root = FRONTEND_DIST_DIR.resolve()
        candidate = (dist_root / full_path).resolve()
        if full_path and candidate.is_relative_to(dist_root) and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(dist_root / "index.html")
