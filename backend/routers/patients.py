"""routers/patients.py — Patient CRUD for doctors."""

from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
import models, schemas
from auth import get_current_user, require_doctor

router = APIRouter(prefix="/api/patients", tags=["Patients"])


@router.post("/", response_model=schemas.PatientOut, status_code=201)
def create_patient(
    payload: schemas.PatientCreate,
    db: Session = Depends(get_db),
    doctor: models.User = Depends(require_doctor),
):
    patient = models.Patient(doctor_id=doctor.id, **payload.model_dump())
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


@router.get("/", response_model=List[schemas.PatientOut])
def list_patients(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if current_user.role == "doctor":
        return db.query(models.Patient).filter(models.Patient.doctor_id == current_user.id).all()
    raise HTTPException(403, "Access denied")


@router.get("/search", response_model=List[schemas.PatientOut])
def search_patients(
    q: str,
    db: Session = Depends(get_db),
    doctor: models.User = Depends(require_doctor),
):
    return (db.query(models.Patient)
              .filter(models.Patient.doctor_id == doctor.id,
                      models.Patient.name.ilike(f"%{q}%"))
              .all())


@router.get("/me", response_model=schemas.PatientOut)
def get_my_patient(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if current_user.role != "patient":
        raise HTTPException(400, "Only patients can access this endpoint")
    
    patient = db.query(models.Patient).filter(models.Patient.user_id == current_user.id).first()
    if not patient:
        # For the demo, auto-create a patient record linked to the first available doctor
        doctor = db.query(models.User).filter(models.User.role == "doctor").first()
        doctor_id = doctor.id if doctor else current_user.id
        
        patient = models.Patient(
            doctor_id=doctor_id,
            user_id=current_user.id,
            name=current_user.name,
            contact=current_user.phone
        )
        db.add(patient)
        db.commit()
        db.refresh(patient)
    return patient


@router.get("/{patient_id}", response_model=schemas.PatientWithScans)
def get_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(404, "Patient not found")
    if current_user.role == "doctor" and patient.doctor_id != current_user.id:
        raise HTTPException(403, "Access denied")
    return patient


@router.put("/{patient_id}", response_model=schemas.PatientOut)
def update_patient(
    patient_id: int,
    payload: schemas.PatientCreate,
    db: Session = Depends(get_db),
    doctor: models.User = Depends(require_doctor),
):
    patient = db.query(models.Patient).filter(
        models.Patient.id == patient_id,
        models.Patient.doctor_id == doctor.id,
    ).first()
    if not patient:
        raise HTTPException(404, "Patient not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(patient, k, v)
    db.commit()
    db.refresh(patient)
    return patient


@router.delete("/{patient_id}", status_code=204)
def delete_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    doctor: models.User = Depends(require_doctor),
):
    patient = db.query(models.Patient).filter(
        models.Patient.id == patient_id,
        models.Patient.doctor_id == doctor.id,
    ).first()
    if not patient:
        raise HTTPException(404, "Patient not found")
    db.delete(patient)
    db.commit()
