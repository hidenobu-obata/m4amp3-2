/** FastAPI (backend/app/schemas.py) と 1対1 対応する TypeScript 型定義 */

export type BitrateOption = "128k" | "192k" | "320k";

export type QueueItemStatus =
  | "ready"
  | "uploading"
  | "converting"
  | "done"
  | "error";

export interface ConvertedFileResponse {
  success: boolean;
  download_id: string;
  original_filename: string;
  output_filename: string;
  original_size: number;
  output_size: number;
  duration_seconds: number | null;
  bitrate: BitrateOption;
  processing_ms: number;
}

export interface SystemInfoResponse {
  app_name: string;
  python_version: string;
  ffmpeg_available: boolean;
  max_file_size_mb: number;
  supported_bitrates: BitrateOption[];
}

export interface QueueItem {
  id: string;
  file: File;
  status: QueueItemStatus;
  progress: number;
  errorMessage?: string;
  result?: ConvertedFileResponse;
}

export interface ConvertedHistoryItem extends ConvertedFileResponse {
  convertedAt: string;
}
