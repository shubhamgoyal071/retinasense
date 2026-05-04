"""
main.py — FastAPI application entry point for RetinaSense backend.

Run with:
    uvicorn main:app --reload --port 8000
"""

import os
from contextlib import asynccontextmanager
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from database import engine, Base
import models  # ensure tables are registered
from ml.inference import get_model  # pre-load model on startup
from routers import auth, patients, scans, chat, reports

# ── Create DB tables ──────────────────────────────────────────
Base.metadata.create_all(bind=engine)

# ── Create static/upload directories ─────────────────────────
STATIC_DIR = os.getenv("STATIC_DIR", "static")
for d in [STATIC_DIR, f"{STATIC_DIR}/uploads", f"{STATIC_DIR}/heatmaps"]:
    os.makedirs(d, exist_ok=True)


# ── Lifespan — pre-load ML model once at startup ──────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[Startup] Loading ML model...")
    get_model()
    print("[Startup] Ready ✅")
    yield
    print("[Shutdown] Goodbye.")


# ── App ───────────────────────────────────────────────────────
app = FastAPI(
    title="RetinaSense API",
    description="AI-Powered Diabetic Retinopathy Detection Platform",
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS — allow Next.js frontend ────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Static files (uploaded images, heatmaps) ─────────────────
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# ── Routers ───────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(patients.router)
app.include_router(scans.router)
app.include_router(chat.router)
app.include_router(reports.router)


@app.get("/")
def root():
    return {
        "service": "RetinaSense API",
        "version": "1.0.0",
        "docs":    "/docs",
        "status":  "running",
    }


@app.get("/health")
def health():
    return {"status": "ok"}
