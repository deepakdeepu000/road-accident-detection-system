"""
routes/video_stream.py
──────────────────────
GET /api/stream/video/{job_id}
    MJPEG stream served from the disk-based frame buffer.
    Plays at the original video FPS; waits when inference hasn't reached the
    next frame yet (head-start buffer ensures this almost never stalls).

GET /api/stream/video/{job_id}/detections
    Full detection results – accident gallery + per-class totals.
    Frontend calls this once after status == "done".
"""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse, StreamingResponse

from jobs.store import VideoJob, job_store

router = APIRouter()

_BOUNDARY = b"--frame\r\nContent-Type: image/jpeg\r\n\r\n"
_TAIL     = b"\r\n"


# ── MJPEG generator ────────────────────────────────────────────────────────────

async def _mjpeg_frames(job: VideoJob):
    """
    Async generator that yields MJPEG frame boundaries from the pre-processed
    JPEG files on disk.

    Timing
    ──────
    Uses asyncio.sleep(1/fps) to pace playback at the original video frame-rate.
    If the next frame file isn't on disk yet (i.e. inference fell behind despite
    the head-start), the generator waits in short 50 ms polls instead of
    stalling the entire response.
    """
    frame_delay = 1.0 / max(job.fps, 1.0)
    frame_idx   = 0

    while True:
        frame_path = job.frame_path(frame_idx)

        if frame_path.exists():
            # Read and emit
            jpeg = frame_path.read_bytes()
            yield _BOUNDARY + jpeg + _TAIL
            frame_idx += 1
            await asyncio.sleep(frame_delay)

        else:
            # Check whether inference is truly finished
            with job._lock:
                done     = job.status == "done"
                buffered = job.processed_frames

            if done and frame_idx >= buffered:
                # All frames have been played – stream complete
                break
            else:
                # Inference is still running; wait briefly for the next frame
                await asyncio.sleep(0.05)


# ── Routes ─────────────────────────────────────────────────────────────────────

@router.get("/stream/video/{job_id}")
async def stream_video(job_id: str) -> StreamingResponse:
    """
    MJPEG stream for an uploaded video.
    The <img> tag in the frontend renders this as a smooth video playback.
    """
    job = job_store.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")

    return StreamingResponse(
        _mjpeg_frames(job),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma":        "no-cache",
        },
    )


@router.get("/stream/video/{job_id}/detections")
async def get_detections(job_id: str) -> JSONResponse:
    """
    Returns all detection data accumulated during inference:
      - label_counts  – {"car": 123, "person": 45, …}
      - accidents     – list of AccidentFrame objects with base64 thumbnails
      - status        – mirrors the job status
    """
    job = job_store.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")

    with job._lock:
        return JSONResponse(
            {
                "status":       job.status,
                "label_counts": dict(job.label_counts),
                "accidents":    list(job.accidents),
            }
        )
