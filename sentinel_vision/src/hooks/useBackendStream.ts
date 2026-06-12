// src/hooks/useBackendStream.ts
import { useRef, useState, useCallback } from "react";
import type { FrameMeta } from "../types/detection";

const WS_META_URL = "ws://localhost:8000/ws/backend-cam-meta";

export function useBackendStream() {
  const wsRef           = useRef<WebSocket | null>(null);
  const [meta, setMeta] = useState<FrameMeta | null>(null);
  const [fps, setFps]   = useState(0);
  const [active, setActive] = useState(false);
  const fpsCounterRef   = useRef({ frames: 0, last: Date.now() });
  const activeRef       = useRef(false);
  const backoffRef      = useRef(1000);

  const connectWS = useCallback(() => {
    if (!activeRef.current) return;

    const ws = new WebSocket(WS_META_URL);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      try {
        const data: FrameMeta = JSON.parse(evt.data);
        setMeta(data);

        // FPS counter
        const f = fpsCounterRef.current;
        f.frames++;
        const now = Date.now();
        if (now - f.last >= 1000) {
          setFps(f.frames);
          f.frames = 0;
          f.last = now;
        }
      } catch {
        // malformed frame, ignore
      }
    };

    ws.onopen = () => {
      backoffRef.current = 1000;
    };

    ws.onclose = () => {
      if (activeRef.current) {
        setTimeout(() => connectWS(), backoffRef.current);
        backoffRef.current = Math.min(backoffRef.current * 2, 30_000);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }, []);

  const start = useCallback(() => {
    activeRef.current = true;
    setActive(true);
    connectWS();
  }, [connectWS]);

  const stop = useCallback(() => {
    activeRef.current = false;
    wsRef.current?.close();
    setActive(false);
    setMeta(null);
    setFps(0);
    fpsCounterRef.current = { frames: 0, last: Date.now() };
  }, []);

  return { start, stop, meta, fps, active };
}