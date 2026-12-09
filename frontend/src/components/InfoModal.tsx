interface InfoModalProps {
  mode: "architecture" | "faq" | null;
  pythonVersion: string;
  onClose: () => void;
}

export function InfoModal({ mode, pythonVersion, onClose }: InfoModalProps) {
  if (!mode) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>
            {mode === "architecture"
              ? "SYSTEM ARCHITECTURE"
              : "FREQUENTLY ASKED QUESTIONS"}
          </h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            ×
          </button>
        </div>

        {mode === "architecture" ? (
          <div className="modal-body">
            <p>
              本アプリは <strong>React + TypeScript</strong> と{" "}
              <strong>Python {pythonVersion} (FastAPI)</strong> を API
              で結合したフルスタック構成です。
            </p>
            <ul className="modal-list">
              <li>
                <strong>Frontend:</strong> React 19 + TypeScript + Vite（厳格な型定義でキュー管理・進捗表示・宇宙VFX）
              </li>
              <li>
                <strong>Backend:</strong> FastAPI + Pydantic（TypeScript と型を揃えた自動ドキュメント付き API）
              </li>
              <li>
                <strong>Audio Engine:</strong> FFmpeg / FFprobe を Python 標準の{" "}
                <code>subprocess</code> で直接実行（旧 <code>pydub</code> /{" "}
                <code>audioop</code> 非依存のため Python 3.12〜3.14+ 完全対応）
              </li>
              <li>
                <strong>Deploy:</strong> マルチステージ Dockerfile により Render 上で 1 サービス完結稼働
              </li>
            </ul>
          </div>
        ) : (
          <div className="modal-body">
            <ul className="modal-list">
              <li>
                <strong>Q. 複数のファイルを一度に変換できますか？</strong>
                <br />
                A. はい。複数の .m4a ファイルをまとめて選択・ドロップすると順番に安全変換されます。
              </li>
              <li>
                <strong>Q. アップロードした音声はどうなりますか？</strong>
                <br />
                A. 元の .m4a は変換直後に即削除され、変換後の .mp3 も 24 時間後に自動削除されます。
              </li>
              <li>
                <strong>Q. 1ファイルの容量制限は？</strong>
                <br />
                A. サーバー負荷を抑えるため、1ファイルあたり最大 10MB まで対応しています。
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
