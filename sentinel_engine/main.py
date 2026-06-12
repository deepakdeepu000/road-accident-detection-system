"""
main.py – Accident Detection Backend
─────────────────────────────────────
Run with:
    uvicorn main:app --host 0.0.0.0 --port 8000

Or for development with auto-reload (slower startup because model reloads):
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""

from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from inference.detector import detector
from routes.upload       import router as upload_router
from routes.video_stream import router as stream_router
from routes.webcam_ws    import router as webcam_router
from routes.backend_cam  import router as backend_cam_router, cam_state


# ── Lifespan ───────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Startup ──
    print("=" * 60)
    print("  Accident Detection Backend")
    print("=" * 60)
    detector.load()          # blocks until YOLO weights are loaded + warmed up
    print("[startup] Server ready.\n")
    yield
    # ── Shutdown ──
    print("[shutdown] Stopping camera (if active)…")
    cam_state.stop()
    print("[shutdown] Done.")


# ── Application ────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Accident Detection API",
    description=(
        "YOLO11m-powered accident detection backend.\n\n"
        "Supports three input modes:\n"
        "1. **Video upload** – upload a file, poll progress, stream annotated MJPEG\n"
        "2. **Browser webcam** – bidirectional WebSocket (send JPEG, receive annotated frame + metadata)\n"
        "3. **Server camera** – MJPEG stream + metadata WebSocket from a physical device on the server"
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Allow the Vite dev server and any production origin to connect.
# Restrict `allow_origins` to your domain in production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ────────────────────────────────────────────────────────────────────

app.include_router(upload_router,      prefix="/api", tags=["upload"])
app.include_router(stream_router,      prefix="/api", tags=["stream"])
app.include_router(webcam_router,                     tags=["webcam"])
app.include_router(backend_cam_router,                tags=["backend-cam"])


# ── Health check ───────────────────────────────────────────────────────────────

@app.get("/health", tags=["health"])
def health():
    return {
        "status": "ok",
        "model":  str(detector._model is not None),
        "camera": cam_state.active,
    }


# ── Entry point ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=False,
        log_level="info",
    )
