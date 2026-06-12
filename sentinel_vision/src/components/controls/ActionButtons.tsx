// src/components/controls/ActionButtons.tsx
import { useRef } from "react";
import type { StreamMode } from "../../types/detection";

interface Props {
  onUploadVideo: (file: File) => void;
  onStartWebcam: () => void;
  onBackendCam:  () => void;
  onStop:        () => void;
  activeMode:    StreamMode;
}

export default function ActionButtons({
  onUploadVideo,
  onStartWebcam,
  onBackendCam,
  onStop,
  activeMode,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isIdle = activeMode === "idle";
  const isActive = !isIdle;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadVideo(file);
      // Reset so the same file can be re-selected
      e.target.value = "";
    }
  };

  return (
    <div className="action-bar">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      <button
        className={`btn btn-primary ${activeMode === "uploading" || activeMode === "processing" || activeMode === "streaming-video" ? "btn-active" : ""}`}
        onClick={() => fileInputRef.current?.click()}
        disabled={isActive && activeMode !== "streaming-video"}
        title="Upload a video file for detection"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
          <path d="M7 1V9M4 4L7 1L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M2 11H12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
        Upload Video
      </button>

      <button
        className={`btn btn-secondary ${activeMode === "webcam-live" ? "btn-active" : ""}`}
        onClick={onStartWebcam}
        disabled={isActive && activeMode !== "webcam-live"}
        title="Stream from your browser webcam"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
          <circle cx="7" cy="7" r="3" stroke="currentColor" strokeWidth="1.5"/>
          <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2"/>
        </svg>
        Live Webcam
      </button>

      <button
        className={`btn btn-secondary ${activeMode === "backend-cam" ? "btn-active" : ""}`}
        onClick={onBackendCam}
        disabled={isActive && activeMode !== "backend-cam"}
        title="Stream from the server's camera (test mode)"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
          <rect x="1" y="3" width="10" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
          <path d="M11 5.5L13 4V10L11 8.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
        </svg>
        Server Camera
      </button>

      {isActive && (
        <button
          className="btn btn-danger"
          onClick={onStop}
          title="Stop the current stream"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
            <rect x="3" y="3" width="8" height="8" rx="1" fill="currentColor"/>
          </svg>
          Stop
        </button>
      )}
    </div>
  );
}