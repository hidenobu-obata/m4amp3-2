import type {
  BitrateOption,
  ConvertedFileResponse,
  SystemInfoResponse,
} from "../types/converter";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

export async function fetchSystemInfo(): Promise<SystemInfoResponse> {
  const response = await fetch(`${API_BASE}/api/info`);
  if (!response.ok) {
    throw new Error("サーバー情報の取得に失敗しました");
  }
  return (await response.json()) as SystemInfoResponse;
}

export function convertM4aFile(
  file: File,
  bitrate: BitrateOption,
  onProgress: (progress: number, phase: "uploading" | "converting") => void,
): Promise<ConvertedFileResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/api/convert`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const uploadRatio = event.loaded / event.total;
        const scaled = Math.min(75, Math.round(uploadRatio * 75));
        onProgress(scaled, "uploading");
      }
    };

    xhr.upload.onload = () => {
      onProgress(82, "converting");
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && parsed.success) {
          onProgress(100, "converting");
          resolve(parsed as ConvertedFileResponse);
          return;
        }
        const message =
          typeof parsed.detail === "string"
            ? parsed.detail
            : typeof parsed.error === "string"
              ? parsed.error
              : "変換処理でエラーが発生しました";
        reject(new Error(message));
      } catch {
        reject(new Error(`サーバーエラーが発生しました (HTTP ${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("サーバーに接続できませんでした。起動状態を確認してください"));
    };

    const formData = new FormData();
    formData.append("file", file);
    formData.append("bitrate", bitrate);
    xhr.send(formData);
  });
}

export function getDownloadUrl(downloadId: string, inline = false): string {
  const query = inline ? "?inline=1" : "";
  return `${API_BASE}/api/download/${encodeURIComponent(downloadId)}${query}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || Number.isNaN(seconds)) return "--:--";
  const totalSec = Math.max(0, Math.round(seconds));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
