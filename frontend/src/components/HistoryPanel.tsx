import { useRef, useState } from "react";
import {
  formatBytes,
  formatDuration,
  getDownloadUrl,
} from "../api/converterApi";
import type { ConvertedHistoryItem } from "../types/converter";

interface HistoryPanelProps {
  history: ConvertedHistoryItem[];
  onDownloadItem: (item: ConvertedHistoryItem) => void;
  onDownloadAll: () => void;
}

export function HistoryPanel({
  history,
  onDownloadItem,
  onDownloadAll,
}: HistoryPanelProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const togglePlay = (downloadId: string) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (playingId === downloadId) {
      audio.pause();
      setPlayingId(null);
      return;
    }

    audio.src = getDownloadUrl(downloadId, true);
    audio
      .play()
      .then(() => setPlayingId(downloadId))
      .catch(() => setPlayingId(null));
  };

  return (
    <section className="side-panel right-panel" aria-label="変換済みファイル一覧">
      <div className="panel-header-row">
        <h3>CONVERTED FILES</h3>
        {history.length > 1 && (
          <button
            type="button"
            className="mini-action-btn"
            onClick={onDownloadAll}
          >
            ALL DL
          </button>
        )}
      </div>

      <audio
        ref={audioRef}
        onEnded={() => setPlayingId(null)}
        onError={() => setPlayingId(null)}
      />

      {history.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">STANDBY</p>
          <p className="empty-desc">
            変換が完了した MP3 ファイルがここに表示され、その場で試聴・ダウンロードできます。
          </p>
        </div>
      ) : (
        <ul className="history-list">
          {history.map((item) => {
            const isPlaying = playingId === item.download_id;
            return (
              <li key={item.download_id} className="history-card">
                <div className="history-name-row">
                  <span className="mp3-text" title={item.output_filename}>
                    {item.output_filename}
                  </span>
                </div>
                <div className="history-stats">
                  <span>
                    {formatBytes(item.original_size)} →{" "}
                    <strong>{formatBytes(item.output_size)}</strong>
                  </span>
                  <span>
                    {formatDuration(item.duration_seconds)} ・ {item.bitrate}
                  </span>
                </div>
                <div className="history-buttons">
                  <button
                    type="button"
                    className={`mini-btn play-btn ${isPlaying ? "playing" : ""}`}
                    onClick={() => togglePlay(item.download_id)}
                  >
                    {isPlaying ? "■ STOP" : "▶ PLAY"}
                  </button>
                  <button
                    type="button"
                    className="mini-btn dl-btn"
                    onClick={() => onDownloadItem(item)}
                  >
                    ↓ MP3
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
