"""
routes/webcam_ws.py
───────────────────
WS /ws/webcam

Browser-side live webcam inference loop:

  Frontend  ──JPEG blob──►  Backend  (every ~33 ms, i.e. ~30 fps)
  Frontend  ◄──JSON────────  Backend  (annotated frame + detection metadata)

Frame dropping
──────────────
YOLO inference is ~50–200 ms on a typical CPU; the frontend sends at 30 fps.
We maintain a small queue (WEBCAM_QUEUE_DEPTH).  When the queue is full the
oldest unprocessed blob is silently dropped so the pipeline always works on
the *most recent* frame rather than falling further and further behind.

JSON response schema (matches frontend FrameMeta + frame field)
────────────────────────────────────────────────────────────────
{
  "detections":          [{"label","confidence","bbox":[x1,y1,x2,y2]}, …],
  "accident":            bool,
  "accident_confidence": float,
  "accident_type":       str | null,
  "latency_ms":          float,
  "frame":               "<base64-encoded annotated JPEG>"
}
"""

from __future__ import annotations

import asyncio
import base64
import json
import time
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from config import WEBCAM_QUEUE_DEPTH
from inference.detector import detector

router = APIRouter()

# Single-worker executor keeps YOLO calls sequential (models aren't thread-safe).
_infer_pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="webcam_infer")


@router.websocket("/ws/webcam")
async def webcam_ws(ws: WebSocket) -> None:
    await ws.accept()
    loop  = asyncio.get_event_loop()
    queue: asyncio.Queue[bytes] = asyncio.Queue(maxsize=WEBCAM_QUEUE_DEPTH)

    async def _receive() -> None:
        """Continuously read blobs from the WebSocket into the queue."""
        while True:
            blob = await ws.receive_bytes()
            if queue.full():
                # Discard the stale front item so we always queue the newest blob
                try:
                    queue.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            await queue.put(blob)

    async def _infer_and_send() -> None:
        """
        Pull the latest blob, run YOLO in the thread pool, send annotated
        frame + metadata back over the same WebSocket connection.
        """
        while True:
            blob = await queue.get()

            # Decode JPEG → OpenCV BGR
            arr   = np.frombuffer(blob, np.uint8)
            frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            if frame is None:
                continue

            # Run inference off the event loop (thread-pool, non-blocking)
            result = await loop.run_in_executor(_infer_pool, detector.infer, frame)

            frame_b64 = base64.b64encode(result["jpeg_bytes"]).decode()

            payload = {
                "detections":          result["detections"],
                "accident":            result["accident"],
                "accident_confidence": result["accident_confidence"],
                "accident_type":       result["accident_type"],
                "latency_ms":          result["latency_ms"],
                "frame":               frame_b64,
            }
            await ws.send_text(json.dumps(payload))

    # Run both coroutines concurrently; any error / disconnect cancels both.
    try:
        await asyncio.gather(_receive(), _infer_and_send())
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        print(f"[webcam_ws] Connection closed: {exc}")
        try:
            await ws.close()
        except Exception:
            pass
