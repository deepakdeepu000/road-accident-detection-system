// src/hooks/useVideoUpload.ts
import { useState, useRef, useCallback } from "react";
import type { AccidentFrame} from "../types/detection";

const API = "http://localhost:8000";

export function useVideoUpload() {
  const [jobId, setJobId]           = useState<string | null>(null);
  const [status, setStatus]         = useState<"idle"|"uploading"|"processing"|"streaming">("idle");
  const [processedFrames, setProcessedFrames] = useState(0);
  const [totalFrames, setTotalFrames]         = useState(0);
  const [accidents, setAccidents]             = useState<AccidentFrame[]>([]);
  const [labelCounts, setLabelCounts]         = useState<Record<string, number>>({});
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const upload = useCallback(async (file: File) => {
    setStatus("uploading");
    setProcessedFrames(0);
    setTotalFrames(0);
    setAccidents([]);
    setLabelCounts({});

    const fd = new FormData();
    fd.append("file", file);

    try {
      const res  = await fetch(`${API}/api/upload`, { method: "POST", body: fd });
      const data = await res.json();
      setJobId(data.job_id);
      setStatus("processing");

      // Poll for status
      pollRef.current = setInterval(async () => {
        try {
          const sr = await fetch(`${API}/api/upload/${data.job_id}/status`);
          const s  = await sr.json();
          setProcessedFrames(s.processed_frames ?? 0);
          setTotalFrames(s.total_frames ?? 0);

          if (s.status === "done") {
            clearInterval(pollRef.current!);
            // Fetch full detection data
            const dr = await fetch(`${API}/api/stream/video/${data.job_id}/detections`);
            const d  = await dr.json();
            setAccidents(d.accidents ?? []);
            setLabelCounts(d.label_counts ?? {});
            setStatus("streaming");
          } else if (s.status === "error") {
            clearInterval(pollRef.current!);
            setStatus("idle");
          }
        } catch {
          // polling error — keep trying
        }
      }, 2000);
    } catch {
      setStatus("idle");
    }
  }, []);

  const reset = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    setJobId(null);
    setStatus("idle");
    setProcessedFrames(0);
    setTotalFrames(0);
    setAccidents([]);
    setLabelCounts({});
  }, []);

  return {
    upload,
    reset,
    jobId,
    status,
    processedFrames,
    totalFrames,
    accidents,
    labelCounts,
  };
}