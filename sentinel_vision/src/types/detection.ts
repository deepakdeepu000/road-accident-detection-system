// src/types/detection.ts

export type DetectionLabel = "person" | "bike" | "car" | "truck" | "bus";

export interface Detection {
  label: DetectionLabel;
  confidence: number;
  /** Normalized [x1, y1, x2, y2] in 0–1 range */
  bbox: [number, number, number, number];
}

export interface FrameMeta {
  detections: Detection[];
  accident: boolean;
  accident_confidence: number;
  accident_type: string | null;
  latency_ms: number;
}

export interface AccidentFrame {
  frame_index: number;
  timestamp_ms: number;
  confidence: number;
  type: string;
  thumbnail_b64: string;
}

export interface JobStatus {
  job_id: string;
  status: "processing" | "done" | "error";
  processed_frames: number;
  total_frames: number;
  buffer_size: number;
  accidents_found: number;
}

export interface DetectionResults {
  label_counts: Record<string, number>;
  accidents: AccidentFrame[];
  status: "processing" | "done" | "error";
}

export type StreamMode =
  | "idle"
  | "uploading"
  | "processing"
  | "streaming-video"
  | "webcam-live"
  | "backend-cam";

export const LABEL_COLORS: Record<DetectionLabel, string> = {
  person: "#FB923C",
  bike:   "#22D3EE",
  car:    "#4ADE80",
  truck:  "#C084FC",
  bus:    "#F87171",
};