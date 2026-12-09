"""FFmpeg / FFprobe 直接呼び出しによる音声変換エンジン.

pydub（Python 3.13 で廃止された audioop に依存）を使わず、
標準ライブラリの subprocess で FFmpeg を直接実行することで、
Python 3.12〜3.14+ での長期的な安定動作と省メモリ変換を実現しています。
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

from .config import FFMPEG_BIN, FFPROBE_BIN, FILE_RETENTION_SECONDS, UPLOAD_DIR


class AudioValidationError(Exception):
    """破損ファイルや非音声ファイルなど、ユーザー入力に起因するエラー."""


class AudioConversionError(Exception):
    """FFmpeg 実行時のシステムエラー."""


@dataclass(frozen=True)
class ProbeResult:
    """ffprobe で取得した音声メタデータ."""

    duration_seconds: float | None
    has_audio_stream: bool


def is_ffmpeg_available() -> bool:
    """システムに ffmpeg がインストールされているか確認する."""
    return shutil.which(FFMPEG_BIN) is not None


def sanitize_stem(filename: str) -> str:
    """ファイル名から危険な文字やパス区切りを取り除き、安全なベース名を返す."""
    base_name = Path(filename.replace("\\", "/")).name
    stem = Path(base_name).stem
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', "_", stem).strip(" .")
    return cleaned[:100] or "converted_audio"


def probe_audio(input_path: Path) -> ProbeResult:
    """ffprobe を使って音声ファイルの整合性と再生時間を検証する."""
    cmd = [
        FFPROBE_BIN,
        "-v",
        "error",
        "-show_entries",
        "format=duration:stream=codec_type",
        "-of",
        "json",
        str(input_path),
    ]
    try:
        completed = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
    except FileNotFoundError as exc:
        raise AudioConversionError("FFprobe がサーバーに見つかりません") from exc
    except subprocess.TimeoutExpired as exc:
        raise AudioValidationError("ファイルの解析がタイムアウトしました") from exc

    if completed.returncode != 0:
        raise AudioValidationError("このファイルは破損しているか、対応していない音声データです")

    try:
        data = json.loads(completed.stdout or "{}")
    except json.JSONDecodeError as exc:
        raise AudioValidationError("音声情報の読み取りに失敗しました") from exc

    streams = data.get("streams", [])
    has_audio = any(stream.get("codec_type") == "audio" for stream in streams)
    if not has_audio:
        raise AudioValidationError("音声トラックが含まれていないファイルです")

    duration_raw = data.get("format", {}).get("duration")
    duration: float | None = None
    if duration_raw is not None:
        try:
            duration = round(float(duration_raw), 2)
        except (TypeError, ValueError):
            duration = None

    return ProbeResult(duration_seconds=duration, has_audio_stream=True)


def convert_m4a_to_mp3(
    input_path: Path,
    output_path: Path,
    bitrate: str = "192k",
) -> ProbeResult:
    """FFmpeg を直接呼び出して M4A を MP3 へ変換する."""
    probe = probe_audio(input_path)

    cmd = [
        FFMPEG_BIN,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(input_path),
        "-vn",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        bitrate,
        str(output_path),
    ]
    try:
        completed = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=120,
            check=False,
        )
    except FileNotFoundError as exc:
        raise AudioConversionError("FFmpeg がサーバーに見つかりません") from exc
    except subprocess.TimeoutExpired as exc:
        raise AudioConversionError("変換処理がタイムアウトしました") from exc

    if completed.returncode != 0 or not output_path.exists():
        detail = (completed.stderr or "").strip()
        raise AudioConversionError(f"MP3変換に失敗しました: {detail or '不明なエラー'}")

    return probe


def cleanup_old_files(directory: Path = UPLOAD_DIR) -> int:
    """保持期間（デフォルト24時間）を過ぎた一時ファイルを削除し、削除件数を返す."""
    if not directory.exists():
        return 0

    now = time.time()
    deleted_count = 0
    for item in directory.iterdir():
        if not item.is_file():
            continue
        try:
            if (now - item.stat().st_mtime) > FILE_RETENTION_SECONDS:
                item.unlink(missing_ok=True)
                deleted_count += 1
        except OSError:
            continue
    return deleted_count
