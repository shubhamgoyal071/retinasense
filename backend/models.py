"""models.py — SQLAlchemy ORM table definitions."""

from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, Enum
from sqlalchemy.orm import relationship
import enum

from database import Base


class UserRole(str, enum.Enum):
    doctor = "doctor"
    patient = "patient"
    admin = "admin"


class AppointmentStatus(str, enum.Enum):
    scheduled = "scheduled"
    completed = "completed"
    cancelled = "cancelled"


class User(Base):
    __tablename__ = "users"
    id             = Column(Integer, primary_key=True, index=True)
    name           = Column(String(100), nullable=False)
    email          = Column(String(150), unique=True, index=True, nullable=False)
    hashed_password= Column(String(200), nullable=False)
    role           = Column(String(20), default="patient", nullable=False)
    specialization = Column(String(100), nullable=True)   # doctors only
    phone          = Column(String(20), nullable=True)
    created_at     = Column(DateTime, default=datetime.utcnow)

    # Relationships
    patients       = relationship("Patient", back_populates="doctor",
                                  foreign_keys="Patient.doctor_id")
    chat_messages  = relationship("ChatMessage", back_populates="user")
    appointments_as_doctor = relationship("Appointment", back_populates="doctor",
                                          foreign_keys="Appointment.doctor_id")


class Patient(Base):
    __tablename__ = "patients"
    id             = Column(Integer, primary_key=True, index=True)
    doctor_id      = Column(Integer, ForeignKey("users.id"), nullable=False)
    user_id        = Column(Integer, ForeignKey("users.id"), nullable=True)  # if patient has portal account
    name           = Column(String(100), nullable=False)
    dob            = Column(String(20), nullable=True)
    gender         = Column(String(10), nullable=True)
    diabetes_type  = Column(String(20), nullable=True)
    contact        = Column(String(20), nullable=True)
    address        = Column(Text, nullable=True)
    notes          = Column(Text, nullable=True)
    created_at     = Column(DateTime, default=datetime.utcnow)

    # Relationships
    doctor         = relationship("User", back_populates="patients", foreign_keys=[doctor_id])
    scans          = relationship("Scan", back_populates="patient", order_by="Scan.created_at.desc()")
    appointments   = relationship("Appointment", back_populates="patient")


class Scan(Base):
    __tablename__ = "scans"
    id             = Column(Integer, primary_key=True, index=True)
    patient_id     = Column(Integer, ForeignKey("patients.id"), nullable=False)
    uploaded_by    = Column(Integer, ForeignKey("users.id"), nullable=False)
    image_path     = Column(String(300), nullable=False)
    heatmap_path   = Column(String(300), nullable=True)
    report_path    = Column(String(300), nullable=True)
    dr_stage       = Column(Integer, nullable=False)   # 0–4
    confidence     = Column(Float, nullable=False)
    notes          = Column(Text, nullable=True)
    created_at     = Column(DateTime, default=datetime.utcnow)

    # Relationships
    patient        = relationship("Patient", back_populates="scans")
    appointments   = relationship("Appointment", back_populates="scan")


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    role       = Column(String(20), nullable=False)   # "user" | "assistant"
    content    = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user       = relationship("User", back_populates="chat_messages")


class Appointment(Base):
    __tablename__ = "appointments"
    id           = Column(Integer, primary_key=True, index=True)
    doctor_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    patient_id   = Column(Integer, ForeignKey("patients.id"), nullable=False)
    scan_id      = Column(Integer, ForeignKey("scans.id"), nullable=True)
    scheduled_at = Column(DateTime, nullable=False)
    notes        = Column(Text, nullable=True)
    status       = Column(String(20), default="scheduled")
    created_at   = Column(DateTime, default=datetime.utcnow)

    doctor       = relationship("User", back_populates="appointments_as_doctor",
                                foreign_keys=[doctor_id])
    patient      = relationship("Patient", back_populates="appointments")
    scan         = relationship("Scan", back_populates="appointments")
