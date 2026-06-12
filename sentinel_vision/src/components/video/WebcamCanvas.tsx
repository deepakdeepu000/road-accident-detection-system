// src/components/video/WebcamCanvas.tsx

interface Props {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  latencyMs?: number;
}

function LatencyPulse({ latencyMs }: { latencyMs: number }) {
  const cls =
    latencyMs === 0 ? "" :
    latencyMs < 100  ? "" :
    latencyMs < 200  ? "warn" : "alert";

  return (
    <div className="latency-pulse">
      <span className={`pulse-dot ${cls}`} />
      {latencyMs > 0 ? `${latencyMs.toFixed(0)} ms` : "LIVE"}
    </div>
  );
}

export default function WebcamCanvas({ videoRef, canvasRef, latencyMs = 0 }: Props) {
  return (
    <div className="video-container">
      {/* Hidden video feed used for frame capture */}
      <video
        ref={videoRef}
        style={{ display: "none" }}
        muted
        playsInline
      />
      {/* Canvas renders annotated frames returned from the backend */}
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
      />
      <LatencyPulse latencyMs={latencyMs} />
    </div>
  );
}