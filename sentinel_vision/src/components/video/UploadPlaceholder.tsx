// src/components/video/UploadPlaceholder.tsx
import { useEffect, useState } from "react";

interface Props {
  processed: number;
  total: number;
  status?: "uploading" | "processing" | "streaming" | "idle";
}

const MESSAGES = [
  "Uploading your video…",
  "Running YOLO11m inference on frames…",
  "Detecting vehicles and pedestrians…",
  "Analyzing collision patterns…",
  "Almost ready — building stream buffer…",
];

export default function UploadPlaceholder({ processed, total, status }: Props) {
  const [msgIdx, setMsgIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const t1 = setInterval(() => setMsgIdx((i) => (i + 1) % MESSAGES.length), 8000);
    const t2 = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, []);

  const progress = total > 0 ? Math.min((processed / total) * 100, 100) : 0;

  return (
    <div className="upload-placeholder">
      <div className="pulse-ring" />
      <p className="placeholder-message">
        {status === "uploading" ? "Uploading your video…" : MESSAGES[msgIdx]}
      </p>
      <div className="progress-bar-track">
        <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
      </div>
      {total > 0 ? (
        <p className="progress-label">
          {processed.toLocaleString()} / {total.toLocaleString()} frames
          &nbsp;·&nbsp;{elapsed}s elapsed
        </p>
      ) : (
        <p className="progress-label">{elapsed}s elapsed</p>
      )}
    </div>
  );
}