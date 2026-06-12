"""
Central configuration for the Accident Detection Backend.
Edit the values here – no need to touch route files.
"""

from pathlib import Path

# ── Paths ─────────────────────────────────────────────────────────────────────
# Drop your trained YOLO11m weights as  models/yolo11m.pt  (or change this path).
MODEL_PATH   = Path("models/yolo11m.pt")
UPLOAD_DIR   = Path("uploads")          # temp storage for incoming video files
FRAMES_DIR   = Path("frames")           # per-job JPEG frame cache on disk

UPLOAD_DIR.mkdir(exist_ok=True)
FRAMES_DIR.mkdir(exist_ok=True)

# ── Inference ─────────────────────────────────────────────────────────────────
CONF_THRESHOLD        = 0.25    # YOLO confidence cutoff
IOU_THRESHOLD         = 0.45    # NMS IoU threshold
JPEG_QUALITY          = 82      # annotated frame JPEG quality (0-100)

# Class names your model uses for *accident* events.
# Any detection whose label (lowercased) is in this set is treated as an accident.
ACCIDENT_CLASS_NAMES  = {"accident", "crash", "collision", "incident"}

# ── Video-upload head-start ────────────────────────────────────────────────────
# How many seconds of frames must be pre-processed before the status flips to
# "done" and the frontend can start the MJPEG stream.  Gives smooth playback
# even on slower hardware because the inference pipeline is always this many
# seconds ahead of the playhead.
HEAD_START_SECONDS    = 15

# ── Server-side camera ────────────────────────────────────────────────────────
# Index of the camera OpenCV should open on the server (0 = default webcam).
# The backend auto-scans 0-9 and picks the first one that opens; this is only
# the fallback if none respond.
BACKEND_CAM_INDEX     = 0
BACKEND_CAM_WIDTH     = 1280
BACKEND_CAM_HEIGHT    = 720
BACKEND_CAM_FPS       = 30

# ── Streaming ─────────────────────────────────────────────────────────────────
# Target frame-rate cap for all MJPEG streams (frames/second).
STREAM_FPS_CAP        = 30

# Webcam WS: send interval the frontend uses (~30 fps = 33 ms).
# We keep a small receive queue; extra frames are dropped to avoid pile-up.
WEBCAM_QUEUE_DEPTH    = 2
