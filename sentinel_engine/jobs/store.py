"""
jobs/store.py
─────────────
In-memory registry of video-processing jobs.

Each VideoJob tracks:
  • YOLO inference progress on an uploaded video
  • A disk-based frame cache (one JPEG per processed frame)
  • Accumulated accident snapshots and label counts

Thread-safety
─────────────
All mutations go through VideoJob._lock so background inference threads and
async FastAPI handlers can share a job safely.
"""

from __future__ import annotations

import threading
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

from config import FRAMES_DIR


@dataclass
class VideoJob:
    job_id:           str            = field(default_factory=lambda: str(uuid.uuid4()))
    status:           str            = "processing"   # processing | done | error
    total_frames:     int            = 0
    processed_frames: int            = 0
    fps:              float          = 30.0
    frame_dir:        Optional[Path] = None           # set after job is registered
    accidents:        list           = field(default_factory=list)
    label_counts:     dict           = field(default_factory=dict)
    error:            Optional[str]  = None
    _lock:            threading.Lock = field(default_factory=threading.Lock, repr=False)

    def frame_path(self, idx: int) -> Path:
        """Return the final path for frame *idx* (0-based)."""
        return self.frame_dir / f"{idx:07d}.jpg"          # type: ignore[operator]

    def tmp_frame_path(self, idx: int) -> Path:
        """Temporary path written before atomic rename."""
        return self.frame_dir / f"{idx:07d}.jpg.tmp"      # type: ignore[operator]


class JobStore:
    def __init__(self) -> None:
        self._jobs: dict[str, VideoJob] = {}
        self._lock = threading.Lock()

    def create(self) -> VideoJob:
        job = VideoJob()
        job.frame_dir = FRAMES_DIR / job.job_id
        job.frame_dir.mkdir(parents=True, exist_ok=True)
        with self._lock:
            self._jobs[job.job_id] = job
        return job

    def get(self, job_id: str) -> Optional[VideoJob]:
        return self._jobs.get(job_id)

    def delete(self, job_id: str) -> None:
        with self._lock:
            job = self._jobs.pop(job_id, None)
        if job and job.frame_dir and job.frame_dir.exists():
            import shutil
            shutil.rmtree(job.frame_dir, ignore_errors=True)


# ── Singleton ──────────────────────────────────────────────────────────────────
job_store = JobStore()
