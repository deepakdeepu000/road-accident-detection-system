// src/components/video/VideoPlayer.tsx

interface Props {
  src: string;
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

export default function VideoPlayer({ src, latencyMs = 0 }: Props) {
  return (
    <div className="video-container">
      {/* MJPEG renders natively via <img> */}
      <img
        src={src}
        alt="Detection stream"
        style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
      />
      <LatencyPulse latencyMs={latencyMs} />
    </div>
  );
}