# Sentinel Engine

FastAPI backend for the Sentinel Vision frontend, powered by **YOLO11m**.
Dependency-managed with [uv](https://docs.astral.sh/uv/).

---

## Quick Start

```bash
# 1 — Add your model weights
cp /path/to/yolo11m.pt models/yolo11m.pt
# (or set MODEL_PATH env var to a different path/filename)

# 2 — Install dependencies
uv sync

# 3 — Start the server
uv run uvicorn main:app --host 0.0.0.0 --port 8000
# or: uv run main.py
```

The server loads the model on startup (10-60s depending on hardware). When
you see **"Server ready."** the API is accepting requests.

> **GPU:** the default `torch` from PyPI is CPU-only. See the comments in
> `pyproject.toml` for adding a CUDA wheel index, then re-run `uv lock`.

---

## API Reference

### Mode 1 — Video Upload (pre-buffered stream)

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/upload` | Upload video file → `{ job_id }` |
| `GET`  | `/api/upload/{job_id}/status` | Poll inference progress |
| `GET`  | `/api/stream/video/{job_id}` | MJPEG stream of annotated video |
| `GET`  | `/api/stream/video/{job_id}/detections` | All accidents + label counts |

**15-second head-start mechanism:** after upload, YOLO inference runs ahead
of the playhead. Status becomes `"done"` once **15 seconds** of frames are
pre-processed and buffered on disk, at which point the frontend starts
playback while inference continues filling the buffer further ahead.

### Mode 2 — Browser Webcam (live WebSocket loop)

| Method | Path | Description |
|--------|------|-------------|
| `WS`   | `/ws/webcam` | Send JPEG blobs → receive annotated frame + metadata JSON |

**Send:** raw JPEG binary blob (~30 fps)
**Receive:**
```json
{
  "detections":          [{"label": "car", "confidence": 0.91, "bbox": [0.1,0.2,0.5,0.7]}],
  "accident":            false,
  "accident_confidence": 0.0,
  "accident_type":       null,
  "latency_ms":          87.4,
  "frame":               "<base64 JPEG>"
}
```

If inference can't keep up with the incoming frame rate, the server drops
stale frames and always processes the latest one.

### Mode 3 — Server Camera (explicit start/stop lifecycle)

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/backend-cam/start` | Open the camera, start capture + inference. Idempotent. |
| `POST` | `/api/backend-cam/stop`  | Stop threads & release the camera. **Always succeeds.** Idempotent. |
| `GET`  | `/api/backend-cam/status` | `{"active": bool, "camera_index": int \| null}` |
| `GET`  | `/api/stream/backend-cam` | MJPEG stream — only emits frames while active |
| `WS`   | `/ws/backend-cam-meta` | Push-only detection metadata while active |

**Lifecycle design:** camera open/close is controlled *only* by the two POST
endpoints — not by whether a stream/WebSocket client is connected. This is
intentional: relying on "client disconnected" to release hardware is
unreliable (browsers/proxies don't always signal `<img>` teardown or
WebSocket close promptly), which previously caused the camera to stay open
after clicking "Stop" in the UI.

Frontend flow:
```
[Start clicked] → POST /api/backend-cam/start
                → on success, open <img src="/api/stream/backend-cam">
                  and WS /ws/backend-cam-meta

[Stop clicked]  → POST /api/backend-cam/stop   (releases camera immediately)
                → close <img> and WS (cosmetic — camera is already released)
```

`POST /api/backend-cam/start` auto-detects available cameras (scans device
indices 0-9) and opens the first one that responds.

---

## Configuration

All settings in `config.py` can be overridden via environment variables —
see the table below. This is how `docker-compose.yml` and the Kubernetes
ConfigMap (`k8s/01-configmap.yaml`) configure the service.

| Env var | Default | Description |
|---|---|---|
| `MODEL_PATH` | `models/yolo11m.pt` | Path to YOLO11m weights |
| `UPLOAD_DIR` | `uploads` | Temp storage for incoming videos |
| `FRAMES_DIR` | `frames` | Per-job JPEG frame cache |
| `HEAD_START_SECONDS` | `15` | Seconds of pre-buffered frames before stream is ready |
| `CONF_THRESHOLD` | `0.25` | YOLO detection confidence cutoff |
| `IOU_THRESHOLD` | `0.45` | NMS IoU threshold |
| `JPEG_QUALITY` | `82` | Output JPEG quality (0-100) |
| `ACCIDENT_CLASS_NAMES` | `accident,crash,collision,incident` | Comma-separated class names treated as accident events |
| `BACKEND_CAM_INDEX` | `0` | Fallback camera index if auto-detect fails |
| `BACKEND_CAM_WIDTH` / `_HEIGHT` / `_FPS` | `1280` / `720` / `30` | Server camera capture settings |
| `STREAM_FPS_CAP` | `30` | Max FPS for all MJPEG streams |
| `WEBCAM_QUEUE_DEPTH` | `2` | Browser-webcam WS frame queue depth |
| `CORS_ALLOW_ORIGINS` | `*` | Comma-separated allowed origins |

---

## Directory Layout

```
sentinel-engine/
├── main.py                  # FastAPI app + lifespan
├── config.py                # All tunables (env-var overridable)
├── pyproject.toml / uv.lock
├── Dockerfile
│
├── inference/
│   └── detector.py          # Thread-safe YOLO singleton
│
├── streaming_jobs/
│   └── jobs.py               # In-memory video-job registry
│
├── routes/
│   ├── upload.py            # Video upload + status polling (Mode 1)
│   ├── video_stream.py      # MJPEG stream + detections endpoint (Mode 1)
│   ├── webcam_ws.py         # Browser webcam WebSocket (Mode 2)
│   └── backend_cam.py        # Server camera: start/stop/status + MJPEG + meta WS (Mode 3)
│
├── models/                  # ← drop yolo11m.pt here (gitignored)
├── uploads/                 # temp video storage (auto-cleaned, gitignored)
└── frames/                  # per-job JPEG frame cache (gitignored)
```

---

## Notes

- **Disk usage:** processed frames are stored as JPEGs under
  `frames/<job_id>/`. A 10-minute 30fps video ≈ 18,000 frames × ~50KB ≈
  900MB. Make sure you have disk headroom for concurrent jobs.

- **Thread safety:** YOLO inference is serialized via a `threading.Lock`
  inside `Detector`. All three modes share one model instance — concurrent
  requests queue behind each other.

- **CORS:** defaults to `allow_origins=["*"]`. Set `CORS_ALLOW_ORIGINS` to
  your frontend's origin in production.