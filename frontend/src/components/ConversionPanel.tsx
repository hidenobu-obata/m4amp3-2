import { useRef, useState } from "react";
import type { DragEvent, ChangeEvent } from "react";
import type { BitrateOption, QueueItem } from "../types/converter";

interface ConversionPanelProps {
  queue: QueueItem[];
  bitrate: BitrateOption;
  maxFileSizeMb: number;
  isConverting: boolean;
  isBatchCompleted: boolean;
  activeFileName: string | null;
  activeProgress: number;
  completedInBatchCount: number;
  totalBatchCount: number;
  errorMessages: string[];
  onBitrateChange: (bitrate: BitrateOption) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onStartConvert: () => void;
  onDownloadLatestBatch: () => void;
  onReset: () => void;
}

const BITRATES: { value: BitrateOption; label: string; hint: string }[] = [
  { value: "128k", label: "128 kbps", hint: "軽量" },
  { value: "192k", label: "192 kbps", hint: "標準" },
  { value: "320k", label: "320 kbps", hint: "高音質" },
];

export function ConversionPanel({
  queue,
  bitrate,
  maxFileSizeMb,
  isConverting,
  isBatchCompleted,
  activeFileName,
  activeProgress,
  completedInBatchCount,
  totalBatchCount,
  errorMessages,
  onBitrateChange,
  onAddFiles,
  onStartConvert,
  onDownloadLatestBatch,
  onReset,
}: ConversionPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const pendingCount = queue.filter(
    (item) => item.status === "ready" || item.status === "error",
  ).length;
  const doneItems = queue.filter((item) => item.status === "done");

  const handleDragEnterOrOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isConverting) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (!isConverting && event.dataTransfer.files.length > 0) {
      onAddFiles(event.dataTransfer.files);
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onAddFiles(event.target.files);
      event.target.value = "";
    }
  };

  return (
    <section
      className={`main-panel ${isBatchCompleted ? "success-mode" : ""} ${
        isConverting ? "warping-mode" : ""
      }`}
      aria-label="メイン変換パネル"
    >
      <div className="panel-tag">CONVERSION PANEL</div>

      {isConverting ? (
        <div className="view-state loading-state">
          <div className="cosmic-spinner">
            <div className="double-bounce1" />
            <div className="double-bounce2" />
          </div>
          <p className="loading-text">WARPING DATA...</p>
          <p className="loading-sub">
            {activeFileName ? `変換中: ${activeFileName}` : "FFmpeg エンジン起動中..."}
          </p>
          <div className="batch-progress-wrapper">
            <div className="batch-progress-header">
              <span>
                FILE {Math.min(completedInBatchCount + 1, totalBatchCount)} / {totalBatchCount}
              </span>
              <span>{activeProgress}%</span>
            </div>
            <div className="progress-track large">
              <div
                className="progress-fill fill-converting"
                style={{ width: `${activeProgress}%` }}
              />
            </div>
          </div>
        </div>
      ) : isBatchCompleted ? (
        <div className="view-state success-state">
          <div className="success-orb">✓</div>
          <h2>変換完了しました！</h2>
          <p className="success-sub">
            {doneItems.length} 件の MP3 ファイル生成に成功しました。
            右側の履歴パネルから個別試聴・保存も可能です。
          </p>

          <button
            type="button"
            className="btn-cosmic-main btn-success"
            onClick={onDownloadLatestBatch}
          >
            {doneItems.length > 1
              ? `DOWNLOAD ALL (${doneItems.length} MP3)`
              : "DOWNLOAD MP3"}
          </button>

          <button
            type="button"
            className="btn-cosmic-sub full-width reset-btn"
            onClick={onReset}
          >
            CLEAR &amp; START NEW
          </button>
        </div>
      ) : (
        <div className="view-state">
          <div className="flow-box">
            <div
              className={`drop-zone ${isDragging ? "highlight" : ""}`}
              onDragEnter={handleDragEnterOrOver}
              onDragOver={handleDragEnterOrOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <p className="zone-title">SOURCE FILES (.M4A)</p>
              <div className="cosmic-icon source-icon">
                <span className="file-format-text">.M4A</span>
              </div>
              <button
                type="button"
                className="btn-cosmic-sub"
                onClick={() => fileInputRef.current?.click()}
              >
                Select M4A Files
              </button>
              <p className="drop-text">
                複数ファイルをまとめてドラッグ＆ドロップ（最大 {maxFileSizeMb}MB / ファイル）
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".m4a,audio/mp4,audio/x-m4a"
                multiple
                style={{ display: "none" }}
                onChange={handleInputChange}
              />
            </div>

            <div className="cosmic-arrow-container" aria-hidden="true">
              <div className="cosmic-arrow">➔</div>
            </div>

            <div className="dest-zone">
              <p className="zone-title">DESTINATION (.MP3)</p>
              <div className="cosmic-icon dest-icon">
                <span className="file-format-text">.MP3</span>
              </div>
              <p className="dest-badge">{bitrate.toUpperCase()} / LAME</p>
              <p className="drop-text">FFmpeg 高速ダイレクト変換</p>
            </div>
          </div>

          <div className="bitrate-selector" role="group" aria-label="出力音質設定">
            <span className="bitrate-label">AUDIO QUALITY:</span>
            <div className="bitrate-pills">
              {BITRATES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`bitrate-pill ${bitrate === option.value ? "active" : ""}`}
                  onClick={() => onBitrateChange(option.value)}
                >
                  <span>{option.label}</span>
                  <small>{option.hint}</small>
                </button>
              ))}
            </div>
          </div>

          {queue.length > 0 && (
            <div className="file-info">
              <p className="ready-text">
                {pendingCount > 0
                  ? `READY TO CONVERT (${pendingCount} FILE${pendingCount > 1 ? "S" : ""})`
                  : "ALL QUEUED FILES CONVERTED"}
              </p>
              <div className="selected-box">
                {queue.length === 1
                  ? queue[0].file.name
                  : `${queue[0].file.name} ほか ${queue.length - 1} 件がキューに登録済み`}
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn-cosmic-main"
            disabled={pendingCount === 0}
            onClick={onStartConvert}
          >
            {pendingCount > 1
              ? `CONVERT ${pendingCount} FILES TO MP3`
              : "CONVERT TO MP3"}
          </button>
        </div>
      )}

      {errorMessages.length > 0 && (
        <div className="cosmic-error" role="alert">
          {errorMessages.map((msg, idx) => (
            <div key={`${msg}-${idx}`}>⚠ {msg}</div>
          ))}
        </div>
      )}
    </section>
  );
}
