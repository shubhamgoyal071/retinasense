"""schemas.py — Pydantic request/response models."""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr


# ── Auth ─────────────────────────────────────────────────────

class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "patient"           # "doctor" | "patient"
    specialization: Optional[str] = None
    phone: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    name: str
    id: int


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    specialization: Optional[str]
    phone: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


# ── Patient ───────────────────────────────────────────────────

class PatientCreate(BaseModel):
    name: str
    dob: Optional[str] = None
    gender: Optional[str] = None
    diabetes_type: Optional[str] = None
    contact: Optional[str] = None
    address: Optional[str] = None
    notes: Optional[str] = None


class PatientOut(BaseModel):
    id: int
    doctor_id: int
    name: str
    dob: Optional[str]
    gender: Optional[str]
    diabetes_type: Optional[str]
    contact: Optional[str]
    address: Optional[str]
    notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class PatientWithScans(PatientOut):
    scans: List["ScanOut"] = []


# ── Scan ──────────────────────────────────────────────────────

DR_STAGE_LABELS = {
    0: "No Diabetic Retinopathy",
    1: "Mild DR",
    2: "Moderate DR",
    3: "Severe DR",
    4: "Proliferative DR",
}

DR_STAGE_COLORS = {
    0: "green",
    1: "yellow",
    2: "orange",
    3: "red",
    4: "darkred",
}


class ScanOut(BaseModel):
    id: int
    patient_id: int
    dr_stage: int
    stage_label: str = ""
    stage_color: str = ""
    confidence: float
    image_url: str = ""
    heatmap_url: Optional[str] = None
    report_url: Optional[str] = None
    notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True

    @classmethod
    def from_orm_with_urls(cls, scan, base_url: str = ""):
        obj = cls.model_validate(scan)
        obj.stage_label = DR_STAGE_LABELS.get(scan.dr_stage, "Unknown")
        obj.stage_color = DR_STAGE_COLORS.get(scan.dr_stage, "gray")
        obj.image_url   = f"{base_url}/static/{scan.image_path}" if scan.image_path else ""
        obj.heatmap_url = f"{base_url}/static/{scan.heatmap_path}" if scan.heatmap_path else None
        obj.report_url  = f"{base_url}/api/reports/{scan.id}" if scan.id else None
        return obj


# ── Chat ──────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str
    patient_id: Optional[int] = None   # optional context for EyeBot


class ChatMessageOut(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Appointment ───────────────────────────────────────────────

class AppointmentCreate(BaseModel):
    patient_id: int
    scan_id: Optional[int] = None
    scheduled_at: datetime
    notes: Optional[str] = None


class AppointmentOut(BaseModel):
    id: int
    doctor_id: int
    patient_id: int
    scan_id: Optional[int]
    scheduled_at: datetime
    notes: Optional[str]
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Dashboard Stats ───────────────────────────────────────────

class DoctorStats(BaseModel):
    total_patients: int
    total_scans: int
    scans_today: int
    dr_distribution: dict   # {stage_label: count}


PatientWithScans.model_rebuild()
