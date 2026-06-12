// src/hooks/useWebcamWS.ts
import { useEffect, useRef, useState, useCallback } from "react";
import type { FrameMeta } from "../types/detection";

const WS_URL = "ws://localhost:8000/ws/webcam";
const SEND_INTERVAL_MS = 33; // ~30 fps target

export function useWebcamWS(
  videoRef: React.RefObject<HTMLVideoElement>,
  canvasRef: React.RefObject<HTMLCanvasElement>
) {
  const wsRef           = useRef<WebSocket | null>(null);
  const [meta, setMeta] = useState<FrameMeta | null>(null);
  const [fps, setFps]   = useState(0);
  const [active, setActive]         = useState(false);
  const [accidentCount, setAccidentCount] = useState(0);
  const fpsCounterRef   = useRef({ frames: 0, last: Date.now() });
  const sendIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRef       = useRef(false);
  const backoffRef      = useRef(1000);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, frameRate: 30 },
      });
      if (!videoRef.current) return;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    } catch (err) {
      console.error("Camera access denied:", err);
      return;
    }

    activeRef.current = true;
    setActive(true);
    backoffRef.current = 1000;

    const connectWS = () => {
      if (!activeRef.current) return;

      const ws = new WebSocket(WS_URL);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        backoffRef.current = 1000;

        // Start capturing + sending frames
        const capture = document.createElement("canvas");
        const ctx     = capture.getContext("2d")!;
        sendIntervalRef.current = setInterval(() => {
          if (!videoRef.current || ws.readyState !== WebSocket.OPEN) return;
          capture.width  = videoRef.current.videoWidth  || 1280;
          capture.height = videoRef.current.videoHeight || 720;
          ctx.drawImage(videoRef.current, 0, 0);
          capture.toBlob(
            (blob) => blob && ws.send(blob),
            "image/jpeg",
            0.8
          );
        }, SEND_INTERVAL_MS);
      };

      ws.onmessage = (evt) => {
        try {
          const data: FrameMeta & { frame: string } = JSON.parse(evt.data);
          setMeta(data);

          if (data.accident) {
            setAccidentCount((c) => c + 1);
          }

          // Draw annotated frame on canvas
          if (canvasRef.current && data.frame) {
            const img = new Image();
            img.onload = () => {
              const canvas = canvasRef.current;
              if (!canvas) return;
              canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
            };
            img.src = "data:image/jpeg;base64," + data.frame;
          }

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
          // ignore malformed message
        }
      };

      ws.onclose = () => {
        clearInterval(sendIntervalRef.current!);
        if (activeRef.current) {
          setTimeout(() => connectWS(), backoffRef.current);
          backoffRef.current = Math.min(backoffRef.current * 2, 30_000);
        }
      };

      ws.onerror = () => ws.close();
    };

    connectWS();
  }, [videoRef, canvasRef]);

  const stop = useCallback(() => {
    activeRef.current = false;
    clearInterval(sendIntervalRef.current!);
    wsRef.current?.close();
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    setMeta(null);
    setFps(0);
    fpsCounterRef.current = { frames: 0, last: Date.now() };
  }, [videoRef]);

  // Cleanup on unmount
  useEffect(() => () => { stop(); }, [stop]);

  return { start, stop, meta, fps, active, accidentCount };
}