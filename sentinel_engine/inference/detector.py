"""
inference/detector.py
─────────────────────
Thread-safe YOLO11m wrapper.

One global `detector` singleton is created here.
Call  detector.load()  once at startup, then call  detector.infer(frame)
from any thread – a threading.Lock ensures only one inference runs at a time
(YOLO models are not thread-safe on shared state).
"""

from __future__ import annotations

import threading
import time
from typing import TYPE_CHECKING

import cv2
import numpy as np

from config import (
    MODEL_PATH,
    CONF_THRESHOLD,
    IOU_THRESHOLD,
    JPEG_QUALITY,
    ACCIDENT_CLASS_NAMES,
)

if TYPE_CHECKING:
    from ultralytics import YOLO as YOLOType


class Detector:
    """Lazy-loaded, thread-safe YOLO detector."""

    def __init__(self) -> None:
        self._model: YOLOType | None = None
        self._lock = threading.Lock()

    # ── Public API ─────────────────────────────────────────────────────────

    def load(self) -> None:
        """Load model from disk and warm it up.  Call once at startup."""
        from ultralytics import YOLO  # type: ignore[import]

        if not MODEL_PATH.exists():
            raise FileNotFoundError(
                f"Model weights not found at '{MODEL_PATH.resolve()}'.\n"
                "Copy your trained YOLO11m .pt file there before starting the server."
            )

        print(f"[Detector] Loading model from {MODEL_PATH} …")
        self._model = YOLO(str(MODEL_PATH))

        # Warm-up pass so the first real inference isn't slow
        dummy = np.zeros((640, 640, 3), dtype=np.uint8)
        with self._lock:
            self._model(dummy, verbose=False)

        names = list(self._model.names.values())
        print(f"[Detector] Ready. {len(names)} classes: {names}")

    def infer(self, frame: np.ndarray) -> dict:
        """
        Run inference on a BGR frame.

        Returns
        -------
        dict with keys:
          detections       – list of {"label", "confidence", "bbox":[x1,y1,x2,y2] normalised}
          accident         – bool
          accident_confidence – float
          accident_type    – str | None
          latency_ms       – float
          jpeg_bytes       – annotated frame encoded as JPEG bytes
        """
        if self._model is None:
            raise RuntimeError("Model not loaded – call detector.load() first.")

        t0 = time.perf_counter()
        with self._lock:
            results = self._model(
                frame,
                conf=CONF_THRESHOLD,
                iou=IOU_THRESHOLD,
                verbose=False,
            )[0]
        latency_ms = round((time.perf_counter() - t0) * 1000, 1)

        h, w = frame.shape[:2]
        detections: list[dict] = []
        accident = False
        accident_confidence = 0.0
        accident_type: str | None = None

        for box in results.boxes:
            cls_idx = int(box.cls[0])
            label    = results.names[cls_idx]
            conf     = float(box.conf[0])
            x1, y1, x2, y2 = box.xyxy[0].tolist()

            if label.lower() in ACCIDENT_CLASS_NAMES:
                accident = True
                if conf > accident_confidence:
                    accident_confidence = conf
                    accident_type       = label
            else:
                detections.append(
                    {
                        "label":      label.lower(),
                        "confidence": round(conf, 4),
                        "bbox":       [x1 / w, y1 / h, x2 / w, y2 / h],
                    }
                )

        # Draw bounding boxes using ultralytics' built-in renderer
        annotated_bgr: np.ndarray = results.plot()

        # Encode to JPEG
        ok, buf = cv2.imencode(
            ".jpg",
            annotated_bgr,
            [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY],
        )
        jpeg_bytes = bytes(buf) if ok else b""

        return {
            "detections":          detections,
            "accident":            accident,
            "accident_confidence": round(accident_confidence, 4),
            "accident_type":       accident_type,
            "latency_ms":          latency_ms,
            "jpeg_bytes":          jpeg_bytes,
        }


# ── Singleton ──────────────────────────────────────────────────────────────────
detector = Detector()
