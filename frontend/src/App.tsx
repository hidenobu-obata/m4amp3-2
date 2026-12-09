import { useCallback, useEffect, useRef, useState } from "react";
import {
  convertM4aFile,
  fetchSystemInfo,
  getDownloadUrl,
} from "./api/converterApi";
import { ConversionPanel } from "./components/ConversionPanel";
import {
  CosmicBackground,
  type LightningTrigger,
} from "./components/CosmicBackground";
import { HistoryPanel } from "./components/HistoryPanel";
import { InfoModal } from "./components/InfoModal";
import { QueuePanel } from "./components/QueuePanel";
import type {
  BitrateOption,
  ConvertedHistoryItem,
  QueueItem,
  SystemInfoResponse,
} from "./types/converter";

const DEFAULT_MAX_FILE_SIZE_MB = 10;

function createItemId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function triggerDownload(downloadId: string, filename: string): void {
  const link = document.createElement("a");
  link.href = getDownloadUrl(downloadId, false);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function App() {
  const [systemInfo, setSystemInfo] = useState<SystemInfoResponse | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [history, setHistory] = useState<ConvertedHistoryItem[]>([]);
  const [bitrate, setBitrate] = useState<BitrateOption>("192k");

  const [isConverting, setIsConverting] = useState(false);
  const [isBatchCompleted, setIsBatchCompleted] = useState(false);
  const [activeFileName, setActiveFileName] = useState<string | null>(null);
  const [activeProgress, setActiveProgress] = useState(0);
  const [completedInBatchCount, setCompletedInBatchCount] = useState(0);
  const [totalBatchCount, setTotalBatchCount] = useState(0);
  const [errorMessages, setErrorMessages] = useState<string[]>([]);
  const [modalMode, setModalMode] = useState<"architecture" | "faq" | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [lightningTrigger, setLightningTrigger] =
    useState<LightningTrigger | null>(null);
  const lastShockAtRef = useRef(0);
  const shakeTimerRef = useRef<number | null>(null);

  const triggerShockEffect = useCallback((x?: number, y?: number) => {
    const now = Date.now();
    if (now - lastShockAtRef.current < 750) return;
    lastShockAtRef.current = now;

    setLightningTrigger({ id: now, x, y });
    setIsShaking(false);
    window.requestAnimationFrame(() => {
      setIsShaking(true);
    });

    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = window.setTimeout(() => {
      setIsShaking(false);
    }, 440);
  }, []);

  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      if (Math.random() < 0.38) {
        triggerShockEffect(event.clientX, event.clientY);
      }
    };
    window.addEventListener("click", handleGlobalClick);
    return () => {
      window.removeEventListener("click", handleGlobalClick);
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, [triggerShockEffect]);

  const maxFileSizeMb = systemInfo?.max_file_size_mb ?? DEFAULT_MAX_FILE_SIZE_MB;
  const maxFileSizeBytes = maxFileSizeMb * 1024 * 1024;

  useEffect(() => {
    fetchSystemInfo()
      .then(setSystemInfo)
      .catch(() => {});
  }, []);

  const handleAddFiles = (incoming: FileList | File[]) => {
    const files = Array.from(incoming);
    if (files.length === 0) return;

    const newErrors: string[] = [];
    const accepted: QueueItem[] = [];

    for (const file of files) {
      if (!file.name.toLowerCase().endsWith(".m4a")) {
        newErrors.push(
          `「${file.name}」は形式が違います。.m4a ファイルを選択してください`,
        );
        continue;
      }
      if (file.size === 0) {
        newErrors.push(`「${file.name}」は空のファイルのため追加できません`);
        continue;
      }
      if (file.size > maxFileSizeBytes) {
        newErrors.push(
          `「${file.name}」は ${maxFileSizeMb}MB を超えています（${maxFileSizeMb}MB 以内に対応）`,
        );
        continue;
      }
      accepted.push({
        id: createItemId(),
        file,
        status: "ready",
        progress: 0,
      });
    }

    setErrorMessages(newErrors);
    if (accepted.length > 0) {
      setIsBatchCompleted(false);
      setQueue((prev) => [...prev, ...accepted]);
    }
  };

  const handleRemoveItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const handleRetryItem = (id: string) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: "ready", progress: 0, errorMessage: undefined }
          : item,
      ),
    );
  };

  const handleClearQueue = () => {
    setQueue([]);
    setIsBatchCompleted(false);
    setErrorMessages([]);
  };

  const handleStartConvert = async () => {
    const targets = queue.filter(
      (item) => item.status === "ready" || item.status === "error",
    );
    if (targets.length === 0 || isConverting) return;

    setIsConverting(true);
    triggerShockEffect(window.innerWidth / 2, window.innerHeight * 0.42);
    setIsBatchCompleted(false);
    setErrorMessages([]);
    setTotalBatchCount(targets.length);
    setCompletedInBatchCount(0);

    const batchErrors: string[] = [];
    let successCount = 0;

    for (let i = 0; i < targets.length; i += 1) {
      const current = targets[i];
      setActiveFileName(current.file.name);
      setActiveProgress(5);

      setQueue((prev) =>
        prev.map((item) =>
          item.id === current.id
            ? { ...item, status: "uploading", progress: 5, errorMessage: undefined }
            : item,
        ),
      );

      try {
        const result = await convertM4aFile(
          current.file,
          bitrate,
          (progress, phase) => {
            setActiveProgress(progress);
            setQueue((prev) =>
              prev.map((item) =>
                item.id === current.id
                  ? { ...item, status: phase, progress }
                  : item,
              ),
            );
          },
        );

        successCount += 1;
        setQueue((prev) =>
          prev.map((item) =>
            item.id === current.id
              ? { ...item, status: "done", progress: 100, result }
              : item,
          ),
        );

        const historyEntry: ConvertedHistoryItem = {
          ...result,
          convertedAt: new Date().toLocaleTimeString("ja-JP", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        setHistory((prev) => [historyEntry, ...prev]);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "変換中にエラーが発生しました";
        batchErrors.push(`${current.file.name}: ${message}`);
        setQueue((prev) =>
          prev.map((item) =>
            item.id === current.id
              ? { ...item, status: "error", progress: 0, errorMessage: message }
              : item,
          ),
        );
      } finally {
        setCompletedInBatchCount(i + 1);
      }
    }

    setIsConverting(false);
    setActiveFileName(null);
    setActiveProgress(0);
    setErrorMessages(batchErrors);

    if (successCount > 0 && batchErrors.length === 0) {
      setIsBatchCompleted(true);
    }
  };

  const handleDownloadLatestBatch = () => {
    const doneItems = queue.filter((item) => item.status === "done" && item.result);
    doneItems.forEach((item, index) => {
      if (!item.result) return;
      const { download_id, output_filename } = item.result;
      window.setTimeout(() => {
        triggerDownload(download_id, output_filename);
      }, index * 250);
    });
  };

  const handleDownloadAllHistory = () => {
    history.forEach((item, index) => {
      window.setTimeout(() => {
        triggerDownload(item.download_id, item.output_filename);
      }, index * 250);
    });
  };

  return (
    <>
      <CosmicBackground
        isWarping={isConverting}
        lightningTrigger={lightningTrigger}
      />
      {isShaking && <div className="shock-flash-overlay" aria-hidden="true" />}

      <div className={`main-wrapper ${isShaking ? "shock-shake" : ""}`}>
        <header className="cosmic-header">
          <p className="sub-title">M4A TO MP3 QUANTUM TRANSCODER</p>
          <h1 className="rainbow-sway-title">BON CRESCENT AUDIO CONVERTER</h1>
          <div className="telemetry-bar">
            <span className="telemetry-pill">REACT + TYPESCRIPT</span>
            <span className="telemetry-pill">
              FASTAPI • PYTHON {systemInfo?.python_version ?? "3.14"}
            </span>
            <span
              className={`telemetry-pill ${
                systemInfo?.ffmpeg_available === false ? "warn" : "ok"
              }`}
            >
              {systemInfo?.ffmpeg_available === false
                ? "FFMPEG OFFLINE"
                : "FFMPEG DIRECT ENGINE"}
            </span>
          </div>
        </header>

        <main className="grid-container">
          <QueuePanel
            queue={queue}
            isConverting={isConverting}
            onRemoveItem={handleRemoveItem}
            onRetryItem={handleRetryItem}
            onClearQueue={handleClearQueue}
          />

          <ConversionPanel
            queue={queue}
            bitrate={bitrate}
            maxFileSizeMb={maxFileSizeMb}
            isConverting={isConverting}
            isBatchCompleted={isBatchCompleted}
            activeFileName={activeFileName}
            activeProgress={activeProgress}
            completedInBatchCount={completedInBatchCount}
            totalBatchCount={totalBatchCount}
            errorMessages={errorMessages}
            onBitrateChange={setBitrate}
            onAddFiles={handleAddFiles}
            onStartConvert={handleStartConvert}
            onDownloadLatestBatch={handleDownloadLatestBatch}
            onReset={handleClearQueue}
          />

          <HistoryPanel
            history={history}
            onDownloadItem={(item) =>
              triggerDownload(item.download_id, item.output_filename)
            }
            onDownloadAll={handleDownloadAllHistory}
          />
        </main>

        <footer className="cosmic-footer">
          <p className="footer-links">
            <button
              type="button"
              className="footer-link-btn"
              onClick={() => setModalMode("architecture")}
            >
              Architecture
            </button>
            <span>|</span>
            <button
              type="button"
              className="footer-link-btn"
              onClick={() => setModalMode("faq")}
            >
              FAQ
            </button>
            <span>|</span>
            <a href="/docs" target="_blank" rel="noreferrer">
              FastAPI Docs
            </a>
          </p>
          <p className="copy">
            © 2026 BON CRESCENT:FANTASY CRESCENT | Ad Astra
          </p>
        </footer>
      </div>

      <InfoModal
        mode={modalMode}
        pythonVersion={systemInfo?.python_version ?? "3.14"}
        onClose={() => setModalMode(null)}
      />
    </>
  );
}

export default App;
