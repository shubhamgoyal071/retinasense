"""routers/scans.py — Scan upload, ML inference, Grad-CAM, and listing."""

import os
import uuid
from datetime import datetime, date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from database import get_db
import models, schemas
from auth import get_current_user
from ml.inference import predict
from ml.gradcam import generate_gradcam

STATIC_DIR = os.getenv("STATIC_DIR", "static")
UPLOAD_DIR = os.path.join(STATIC_DIR, "uploads")
HEATMAP_DIR = os.path.join(STATIC_DIR, "heatmaps")
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(HEATMAP_DIR, exist_ok=True)

router = APIRouter(prefix="/api/scans", tags=["Scans"])


def save_file(content: bytes, directory: str, suffix: str = ".png") -> str:
    filename = f"{uuid.uuid4().hex}{suffix}"
    path = os.path.join(directory, filename)
    with open(path, "wb") as f:
        f.write(content)
    return os.path.relpath(path, STATIC_DIR)


@router.post("/upload", status_code=201)
async def upload_scan(
    patient_id: int = Form(...),
    notes: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Upload a retinal fundus image and get an AI diagnosis."""
    # Validate patient access
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(404, "Patient not found")
    if current_user.role == "doctor" and patient.doctor_id != current_user.id:
        raise HTTPException(403, "Access denied")

    # Validate file type
    if not file.content_type.startswith("image/"):
        raise HTTPException(400, "Only image files are accepted")

    image_bytes = await file.read()

    # ── Run ML Inference ──────────────────────────────────────
    try:
        result = predict(image_bytes)
    except Exception as e:
        raise HTTPException(500, f"Model inference failed: {str(e)}")

    # ── Save original image ───────────────────────────────────
    suffix = "." + (file.filename.rsplit(".", 1)[-1] if "." in file.filename else "png")
    image_rel_path = save_file(image_bytes, UPLOAD_DIR, suffix)

    # ── Generate Grad-CAM heatmap ─────────────────────────────
    heatmap_rel_path = None
    try:
        heatmap_bytes = generate_gradcam(image_bytes, target_class=result["stage"])
        heatmap_rel_path = save_file(heatmap_bytes, HEATMAP_DIR, ".png")
    except Exception:
        pass  # heatmap is optional

    # ── Save scan to DB ───────────────────────────────────────
    scan = models.Scan(
        patient_id   = patient_id,
        uploaded_by  = current_user.id,
        image_path   = image_rel_path,
        heatmap_path = heatmap_rel_path,
        dr_stage     = result["stage"],
        confidence   = result["confidence"],
        notes        = notes,
    )
    db.add(scan)
    db.commit()
    db.refresh(scan)

    return {
        "scan_id":       scan.id,
        "stage":         result["stage"],
        "label":         result["label"],
        "confidence":    result["confidence"],
        "description":   result["description"],
        "probabilities": result["probabilities"],
        "image_url":     f"/static/{image_rel_path}",
        "heatmap_url":   f"/static/{heatmap_rel_path}" if heatmap_rel_path else None,
        "report_url":    f"/api/reports/{scan.id}",
        "created_at":    scan.created_at.isoformat(),
    }


@router.get("/patient/{patient_id}", response_model=List[schemas.ScanOut])
def get_patient_scans(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(404, "Patient not found")
    return db.query(models.Scan).filter(models.Scan.patient_id == patient_id)\
             .order_by(models.Scan.created_at.desc()).all()


@router.get("/recent", response_model=List[schemas.ScanOut])
def get_recent_scans(
    limit: int = 10,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Return the most recent scans uploaded by the current doctor."""
    return db.query(models.Scan)\
             .filter(models.Scan.uploaded_by == current_user.id)\
             .order_by(models.Scan.created_at.desc())\
             .limit(limit).all()


@router.get("/{scan_id}")
def get_scan(
    scan_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    scan = db.query(models.Scan).filter(models.Scan.id == scan_id).first()
    if not scan:
        raise HTTPException(404, "Scan not found")
    return {
        "scan_id":     scan.id,
        "patient_id":  scan.patient_id,
        "stage":       scan.dr_stage,
        "label":       schemas.DR_STAGE_LABELS.get(scan.dr_stage, "Unknown"),
        "confidence":  scan.confidence,
        "image_url":   f"/static/{scan.image_path}",
        "heatmap_url": f"/static/{scan.heatmap_path}" if scan.heatmap_path else None,
        "report_url":  f"/api/reports/{scan.id}",
        "notes":       scan.notes,
        "created_at":  scan.created_at.isoformat(),
    }
