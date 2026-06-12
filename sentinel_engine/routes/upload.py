"""
routes/upload.py
────────────────
POST /api/upload          – Accept a video file, kick off background YOLO inference.
GET  /api/upload/{id}/status  – Poll progress; transitions to "done" once HEAD_START_SECONDS
                                of frames are buffered (inference keeps running ahead).

Head-start design
─────────────────
After upload the backend immediately starts running YOLO on every frame in a
daemon thread.  Processed frames are written to disk as numbered JPEGs.

The job status changes to "done" as soon as HEAD_START_SECONDS worth of frames
are ready on disk – the frontend can start the MJPEG stream at that point.
Meanwhile inference continues filling the buffer further.  This guarantees
the stream is always inference-ahead of the playhead by at least HEAD_START_SECONDS,
giving smooth, stutter-free playback even if the model occasionally slows down.
"""

from __future__ import annotations

import base64
import threading
from pathlib import Path

import cv2
from fastapi import APIRouter, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from config import UPLOAD_DIR, HEAD_START_SECONDS
from inference.detector import detector
from jobs.store import VideoJob, job_store

router = APIRouter()


# ── Background processing ──────────────────────────────────────────────────────

def _process_video(job: VideoJob, video_path: Path) -> None:
    """
    Daemon thread: reads every frame from *video_path*, runs YOLO, writes
    annotated JPEG to disk, and accumulates statistics on the job.

    Transitions job.status from "processing" → "done" once HEAD_START_SECONDS
    of frames are buffered.  Continues inference after that point so the
    buffer stays well ahead of the stream playhead.
    """
    cap = cv2.VideoCapture(str(video_path))
    try:
        fps   = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        with job._lock:
            job.fps          = fps
            job.total_frames = total

        head_start_frames = max(1, int(fps * HEAD_START_SECONDS))
        frame_idx = 0

        while True:
            ok, bgr = cap.read()
            if not ok:
                break

            # ── Run inference ──────────────────────────────────────────
            result = detector.infer(bgr)

            # ── Write JPEG atomically (tmp → rename) ───────────────────
            tmp   = job.tmp_frame_path(frame_idx)
            final = job.frame_path(frame_idx)
            tmp.write_bytes(result["jpeg_bytes"])
            tmp.rename(final)

            # ── Update job state ───────────────────────────────────────
            with job._lock:
                job.processed_frames = frame_idx + 1

                for det in result["detections"]:
                    lbl = det["label"]
                    job.label_counts[lbl] = job.label_counts.get(lbl, 0) + 1

                if result["accident"]:
                    job.accidents.append(
                        {
                            "frame_index":   frame_idx,
                            "timestamp_ms":  int((frame_idx / fps) * 1000),
                            "confidence":    result["accident_confidence"],
                            "type":          result["accident_type"] or "accident",
                            "thumbnail_b64": base64.b64encode(result["jpeg_bytes"]).decode(),
                        }
                    )

                # ── Flip to "done" once head-start is satisfied ────────
                if job.status == "processing" and (frame_idx + 1) >= head_start_frames:
                    job.status = "done"

            frame_idx += 1

        # Guarantee "done" even for videos shorter than HEAD_START_SECONDS
        with job._lock:
            job.status = "done"

    except Exception as exc:
        with job._lock:
            job.status = "error"
            job.error  = str(exc)
        print(f"[upload] Job {job.job_id} failed: {exc}")

    finally:
        cap.release()
        # Clean up the raw upload – processed frames live in frames/<job_id>/
        try:
            video_path.unlink(missing_ok=True)
        except Exception:
            pass
        print(f"[upload] Job {job.job_id} processing complete "
              f"({job.processed_frames}/{job.total_frames} frames, "
              f"{len(job.accidents)} accidents).")


# ── Routes ─────────────────────────────────────────────────────────────────────

@router.post("/upload")
async def upload_video(file: UploadFile) -> JSONResponse:
    """
    Accepts a video file, saves it to disk, starts background inference,
    and returns a job_id immediately.
    """
    job       = job_store.create()
    safe_name = Path(file.filename or "upload.mp4").name
    save_path = UPLOAD_DIR / f"{job.job_id}_{safe_name}"

    content = await file.read()
    save_path.write_bytes(content)

    t = threading.Thread(
        target=_process_video,
        args=(job, save_path),
        daemon=True,
        name=f"infer-{job.job_id[:8]}",
    )
    t.start()

    print(f"[upload] Job {job.job_id} started for '{safe_name}' "
          f"({len(content) / 1_048_576:.1f} MB)")
    return JSONResponse({"job_id": job.job_id})


@router.get("/upload/{job_id}/status")
async def get_job_status(job_id: str) -> JSONResponse:
    """
    Returns current job progress.  Frontend polls this every 2 s until
    status == "done", then fetches the stream + detections.
    """
    job = job_store.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")

    with job._lock:
        payload = {
            "job_id":          job_id,
            "status":          job.status,
            "processed_frames": job.processed_frames,
            "total_frames":    job.total_frames,
            "buffer_size":     job.processed_frames,   # frames ready on disk
            "accidents_found": len(job.accidents),
        }
        if job.error:
            payload["error"] = job.error

    return JSONResponse(payload)
