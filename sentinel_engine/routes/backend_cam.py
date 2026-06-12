"""
routes/backend_cam.py
─────────────────────
Streams from a physical camera attached to the server (the "end device" mode).

GET /api/stream/backend-cam
    MJPEG stream of annotated frames (consumed by the frontend <img> tag).

WS  /ws/backend-cam-meta
    Pushes detection metadata JSON for each processed frame.
    (The frontend renders the video via the MJPEG <img> and overlays
     detection info from this WebSocket.)

Camera lifecycle
────────────────
Both endpoints call  cam_state.start()  which is idempotent – the camera
and inference threads are created only once.

Two threads run when the camera is active:

  _capture_loop   – reads frames from the device as fast as it can;
                    stores the latest BGR frame in self._raw_frame.

  _inference_loop – wakes on a threading.Event; grabs the latest raw frame,
                    runs YOLO, and stores the annotated JPEG + metadata.
                    If inference is slower than capture the oldest raw frame
                    is simply replaced (always processes the freshest image).

The camera stops automatically when the last WS client disconnects and the
MJPEG stream has also ended.
"""

from __future__ import annotations

import asyncio
import json
import threading
import time
from typing import Optional

import cv2
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse

from config import (
    BACKEND_CAM_INDEX,
    BACKEND_CAM_WIDTH,
    BACKEND_CAM_HEIGHT,
    BACKEND_CAM_FPS,
    STREAM_FPS_CAP,
)
from inference.detector import detector

router = APIRouter()

# ── Camera state ──────────────────────────────────────────────────────────────

class _CameraState:
    """
    Shared state that both the MJPEG route and the meta WebSocket use.
    All attribute mutations are protected by appropriate locks.
    """

    def __init__(self) -> None:
        self._start_lock   = threading.Lock()      # serialise start/stop
        self.active        = False

        # Raw capture
        self._cap:         Optional[cv2.VideoCapture] = None
        self._raw_frame:   Optional[cv2.typing.MatLike] = None
        self._frame_lock   = threading.Lock()
        self._new_frame    = threading.Event()

        # Inference output
        self._latest_jpeg: Optional[bytes] = None
        self._latest_meta: Optional[dict]  = None
        self._result_lock  = threading.Lock()
        self._new_result   = threading.Event()

        # Connected WS clients
        self._ws_clients:  set[WebSocket] = set()
        self._ws_lock      = threading.Lock()

        self._capture_thread:   Optional[threading.Thread] = None
        self._inference_thread: Optional[threading.Thread] = None

        # Reference count: MJPEG stream + each WS client each hold a ref
        self._ref_count = 0
        self._ref_lock  = threading.Lock()

    # ── Public ────────────────────────────────────────────────────────────────

    def start(self) -> None:
        """Idempotently open the camera and start worker threads."""
        with self._start_lock:
            if self.active:
                return

            idx = self._find_camera()
            cap = cv2.VideoCapture(idx)
            if not cap.isOpened():
                raise RuntimeError(
                    f"Cannot open any camera (tried indices 0-9). "
                    "Make sure a camera is connected to the server."
                )
            cap.set(cv2.CAP_PROP_FRAME_WIDTH,  BACKEND_CAM_WIDTH)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, BACKEND_CAM_HEIGHT)
            cap.set(cv2.CAP_PROP_FPS,          BACKEND_CAM_FPS)

            self._cap    = cap
            self.active  = True
            self._new_frame.clear()
            self._new_result.clear()

            self._capture_thread = threading.Thread(
                target=self._capture_loop,
                daemon=True,
                name="backend-cam-capture",
            )
            self._inference_thread = threading.Thread(
                target=self._inference_loop,
                daemon=True,
                name="backend-cam-infer",
            )
            self._capture_thread.start()
            self._inference_thread.start()
            print(f"[backend_cam] Camera {idx} opened "
                  f"({BACKEND_CAM_WIDTH}×{BACKEND_CAM_HEIGHT} @ {BACKEND_CAM_FPS} fps)")

    def stop(self) -> None:
        """Release the camera and stop worker threads."""
        with self._start_lock:
            if not self.active:
                return
            self.active = False
            self._new_frame.set()    # unblock inference thread so it can exit
        if self._cap:
            self._cap.release()
            self._cap = None
        print("[backend_cam] Camera released.")

    def acquire(self) -> None:
        """Increment ref count; starts the camera on first acquire."""
        with self._ref_lock:
            self._ref_count += 1
        self.start()

    def release(self) -> None:
        """Decrement ref count; stops the camera when nothing holds a ref."""
        with self._ref_lock:
            self._ref_count = max(0, self._ref_count - 1)
            should_stop = self._ref_count == 0
        if should_stop:
            self.stop()

    # ── WS client registry ────────────────────────────────────────────────────

    def add_client(self, ws: WebSocket) -> None:
        with self._ws_lock:
            self._ws_clients.add(ws)

    def remove_client(self, ws: WebSocket) -> None:
        with self._ws_lock:
            self._ws_clients.discard(ws)

    # ── Accessors ─────────────────────────────────────────────────────────────

    def latest_jpeg(self) -> Optional[bytes]:
        with self._result_lock:
            return self._latest_jpeg

    def latest_meta(self) -> Optional[dict]:
        with self._result_lock:
            return self._latest_meta

    def wait_new_result(self, timeout: float = 0.1) -> bool:
        """Block until a new result is ready or *timeout* expires."""
        fired = self._new_result.wait(timeout=timeout)
        if fired:
            self._new_result.clear()
        return fired

    # ── Worker threads ────────────────────────────────────────────────────────

    def _find_camera(self) -> int:
        """Scan indices 0-9 for the first working camera device."""
        for idx in range(10):
            cap = cv2.VideoCapture(idx)
            if cap.isOpened():
                cap.release()
                print(f"[backend_cam] Found camera at index {idx}")
                return idx
        return BACKEND_CAM_INDEX   # fallback default

    def _capture_loop(self) -> None:
        """
        Continuously read frames from the device.
        Stores the latest frame for the inference thread to pick up.
        """
        while self.active:
            if self._cap is None:
                break
            ok, frame = self._cap.read()
            if not ok:
                time.sleep(0.01)
                continue
            with self._frame_lock:
                self._raw_frame = frame
            self._new_frame.set()

    def _inference_loop(self) -> None:
        """
        Waits for new frames, runs YOLO, stores JPEG + meta.
        Always grabs the *latest* raw frame so stale frames are skipped when
        inference is slower than capture.
        """
        while self.active:
            got = self._new_frame.wait(timeout=1.0)
            if not got:
                continue
            self._new_frame.clear()

            with self._frame_lock:
                frame = self._raw_frame
            if frame is None:
                continue

            try:
                result = detector.infer(frame)
                with self._result_lock:
                    self._latest_jpeg = result["jpeg_bytes"]
                    self._latest_meta = {
                        "detections":          result["detections"],
                        "accident":            result["accident"],
                        "accident_confidence": result["accident_confidence"],
                        "accident_type":       result["accident_type"],
                        "latency_ms":          result["latency_ms"],
                    }
                self._new_result.set()
            except Exception as exc:
                print(f"[backend_cam] Inference error: {exc}")


# ── Module-level singleton ─────────────────────────────────────────────────────
cam_state = _CameraState()

_FRAME_INTERVAL = 1.0 / STREAM_FPS_CAP
_BOUNDARY       = b"--frame\r\nContent-Type: image/jpeg\r\n\r\n"
_TAIL           = b"\r\n"


# ── MJPEG stream ───────────────────────────────────────────────────────────────

async def _mjpeg_gen():
    """Async generator that yields MJPEG boundaries from the camera pipeline."""
    cam_state.acquire()
    try:
        while cam_state.active:
            jpeg = cam_state.latest_jpeg()
            if jpeg:
                yield _BOUNDARY + jpeg + _TAIL
            await asyncio.sleep(_FRAME_INTERVAL)
    finally:
        cam_state.release()


@router.get("/api/stream/backend-cam")
async def stream_backend_cam() -> StreamingResponse:
    """
    MJPEG stream from the server's camera.
    The frontend <img> tag renders this directly.
    """
    return StreamingResponse(
        _mjpeg_gen(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma":        "no-cache",
            "X-Accel-Buffering": "no",   # disable nginx buffering if behind proxy
        },
    )


# ── Metadata WebSocket ─────────────────────────────────────────────────────────

@router.websocket("/ws/backend-cam-meta")
async def backend_cam_meta(ws: WebSocket) -> None:
    """
    Pushes detection metadata JSON for each frame processed by the backend
    camera pipeline.  The frontend uses this for the metrics panel and
    accident alerts while the MJPEG <img> shows the annotated video.
    """
    await ws.accept()
    cam_state.acquire()
    cam_state.add_client(ws)

    try:
        while cam_state.active:
            # Wait (non-blocking) for a new inference result
            got = await asyncio.get_event_loop().run_in_executor(
                None, cam_state.wait_new_result, 0.1
            )
            if not got:
                continue

            meta = cam_state.latest_meta()
            if meta is None:
                continue

            try:
                await ws.send_text(json.dumps(meta))
            except Exception:
                break   # client disconnected mid-send

    except WebSocketDisconnect:
        pass
    except Exception as exc:
        print(f"[backend_cam_meta] WS error: {exc}")
    finally:
        cam_state.remove_client(ws)
        cam_state.release()
        try:
            await ws.close()
        except Exception:
            pass
