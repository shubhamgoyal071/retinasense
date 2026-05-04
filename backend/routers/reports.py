"""routers/reports.py — PDF report generation and dashboard stats."""

import os
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from datetime import date

from database import get_db
import models, schemas
from auth import get_current_user, require_doctor
from pdf_report import generate_report_pdf

STATIC_DIR = os.getenv("STATIC_DIR", "static")
router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.get("/{scan_id}")
def download_report(
    scan_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    """Generate and return a PDF clinical report for a scan."""
    scan = db.query(models.Scan).filter(models.Scan.id == scan_id).first()
    if not scan:
        raise HTTPException(404, "Scan not found")

    patient = db.query(models.Patient).filter(models.Patient.id == scan.patient_id).first()
    doctor  = db.query(models.User).filter(models.User.id == patient.doctor_id).first() if patient else None

    if not patient or not doctor:
        raise HTTPException(404, "Associated records not found")

    # Access check
    if current_user.role == "doctor" and doctor.id != current_user.id:
        raise HTTPException(403, "Access denied")

    pdf_bytes = generate_report_pdf(scan, patient, doctor, STATIC_DIR)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="RS-{scan.id:05d}-report.pdf"',
        },
    )


@router.get("/dashboard/stats", response_model=schemas.DoctorStats)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    doctor: models.User = Depends(require_doctor),
):
    """Return aggregate statistics for the doctor's dashboard."""
    patient_ids = [
        p.id for p in db.query(models.Patient.id)
                         .filter(models.Patient.doctor_id == doctor.id).all()
    ]
    total_patients = len(patient_ids)

    scans = db.query(models.Scan)\
              .filter(models.Scan.patient_id.in_(patient_ids)).all() if patient_ids else []
    total_scans = len(scans)

    today = date.today()
    scans_today = sum(1 for s in scans if s.created_at.date() == today)

    dr_dist: dict = {}
    for s in scans:
        label = schemas.DR_STAGE_LABELS.get(s.dr_stage, "Unknown")
        dr_dist[label] = dr_dist.get(label, 0) + 1

    return schemas.DoctorStats(
        total_patients=total_patients,
        total_scans=total_scans,
        scans_today=scans_today,
        dr_distribution=dr_dist,
    )
