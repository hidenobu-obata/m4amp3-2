import { formatBytes } from "../api/converterApi";
import type { QueueItem } from "../types/converter";

interface QueuePanelProps {
  queue: QueueItem[];
  isConverting: boolean;
  onRemoveItem: (id: string) => void;
  onRetryItem: (id: string) => void;
  onClearQueue: () => void;
}

const STATUS_LABELS: Record<QueueItem["status"], string> = {
  ready: "READY",
  uploading: "UPLOADING",
  converting: "WARPING",
  done: "DONE",
  error: "ERROR",
};

export function QueuePanel({
  queue,
  isConverting,
  onRemoveItem,
  onRetryItem,
  onClearQueue,
}: QueuePanelProps) {
  const doneCount = queue.filter((item) => item.status === "done").length;

  return (
    <section className="side-panel left-panel" aria-label="変換キュー">
      <div className="panel-header-row">
        <h3>CONVERSION QUEUE</h3>
        <span className="counter-pill">
          {doneCount}/{queue.length}
        </span>
      </div>

      {queue.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">NO FILES IN ORBIT</p>
          <p className="empty-desc">
            複数の .m4a ファイルをまとめてドロップすると、ここにリアルタイムの変換キューが表示されます。
          </p>
        </div>
      ) : (
        <>
          <ul className="queue-list">
            {queue.map((item) => (
              <li key={item.id} className={`queue-item status-${item.status}`}>
                <div className="queue-item-top">
                  <span className="queue-filename" title={item.file.name}>
                    {item.file.name}
                  </span>
                  <div className="queue-actions">
                    <span className={`status-badge badge-${item.status}`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                    {!isConverting && item.status === "error" && (
                      <button
                        type="button"
                        className="icon-btn retry-btn"
                        title="再変換の待機状態に戻す"
                        onClick={() => onRetryItem(item.id)}
                      >
                        ↻
                      </button>
                    )}
                    {!isConverting && (
                      <button
                        type="button"
                        className="icon-btn remove-btn"
                        title="キューから削除"
                        onClick={() => onRemoveItem(item.id)}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>

                <div className="queue-meta">
                  <span>{formatBytes(item.file.size)}</span>
                  <span>
                    {item.status === "uploading" || item.status === "converting"
                      ? `${item.progress}%`
                      : item.status === "done"
                        ? "100%"
                        : ""}
                  </span>
                </div>

                <div className="progress-track">
                  <div
                    className={`progress-fill fill-${item.status}`}
                    style={{
                      width: `${item.status === "done" ? 100 : item.progress}%`,
                    }}
                  />
                </div>

                {item.errorMessage && (
                  <p className="queue-error-text">{item.errorMessage}</p>
                )}
              </li>
            ))}
          </ul>

          {!isConverting && (
            <button
              type="button"
              className="btn-cosmic-ghost full-width"
              onClick={onClearQueue}
            >
              CLEAR QUEUE
            </button>
          )}
        </>
      )}
    </section>
  );
}
