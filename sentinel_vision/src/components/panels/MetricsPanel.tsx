// src/components/panels/MetricsPanel.tsx
import type { StreamMode } from "../../types/detection";    
interface Props {
  fps: number;
  accidents: number;
  latencyMs: number;
  mode: StreamMode;
}

interface MetricProps {
  value: string | number;
  label: string;
  alert?: boolean;
}

function Metric({ value, label, alert }: MetricProps) {
  return (
    <div className="metric-item">
      <div className={`metric-value ${alert ? "metric-value--alert" : ""}`}>{value}</div>
      <div className="metric-label">{label}</div>
    </div>
  );
}

export default function MetricsPanel({ fps, accidents, latencyMs, mode }: Props) {
  const isLive = mode === "webcam-live" || mode === "backend-cam";

  return (
    <div className="panel-card">
      <h3>Metrics</h3>
      <div className="metrics-grid">
        <Metric
          value={isLive ? fps : "—"}
          label="FPS"
        />
        <Metric
          value={accidents}
          label="Accidents"
          alert={accidents > 0}
        />
        <Metric
          value={isLive && latencyMs > 0 ? `${latencyMs.toFixed(0)}` : "—"}
          label="Latency ms"
        />
      </div>
    </div>
  );
}