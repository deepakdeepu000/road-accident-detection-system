import type { AccidentFrame } from "../../types/detection";

function msToTimestamp(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default function AccidentCard({ frame }: { frame: AccidentFrame }) {
  const typeLabel = frame.type
    ? frame.type.replace(/-/g, " ")
    : "accident";

  const confPct = Math.round(frame.confidence * 100);

  return (
    <div className="accident-card">
      <div className="card-thumb">
        <img
          src={`data:image/jpeg;base64,${frame.thumbnail_b64}`}
          alt={`Accident at ${msToTimestamp(frame.timestamp_ms)}`}
          loading="lazy"
        />
        <span className="card-badge">{typeLabel}</span>
      </div>
      <div className="card-body">
        <p className="card-time">{msToTimestamp(frame.timestamp_ms)}</p>
        <div className="card-conf">
          <div className="conf-bar" style={{ width: `${confPct}%` }} />
          <span>{confPct}% conf</span>
        </div>
      </div>
    </div>
  );
}