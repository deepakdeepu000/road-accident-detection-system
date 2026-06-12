// src/components/panels/LabelsPanel.tsx
import type { Detection } from "../../types/detection";

interface Props {
  labelCounts: Record<string, number>;
  liveDetections: Detection[];
}

const LABEL_COLORS: Record<string, string> = {
  person: "var(--color-person)",
  bike:   "var(--color-bike)",
  car:    "var(--color-car)",
  truck:  "var(--color-truck)",
  bus:    "var(--color-bus)",
};

const ALL_LABELS = ["person", "car", "bike", "truck", "bus"] as const;

export default function LabelsPanel({ labelCounts, liveDetections }: Props) {
  // Live mode: count from current detections frame
  const liveCounts: Record<string, number> = {};
  for (const d of liveDetections) {
    liveCounts[d.label] = (liveCounts[d.label] ?? 0) + 1;
  }

  const isLive = liveDetections.length > 0;
  const counts = isLive ? liveCounts : labelCounts;
  const hasAny = Object.values(counts).some((v) => v > 0);

  return (
    <div className="panel-card">
      <h3>{isLive ? "Current Frame" : "Video Totals"}</h3>
      {!hasAny ? (
        <p className="labels-empty">No detections yet</p>
      ) : (
        <div className="labels-list">
          {ALL_LABELS.map((label) => {
            const count = counts[label] ?? 0;
            if (!isLive && count === 0) return null;
            return (
              <div key={label} className="label-pill">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    className="label-dot"
                    style={{ background: LABEL_COLORS[label] }}
                  />
                  <span className="label-name">{label}</span>
                </div>
                <span className="label-count">{count}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}