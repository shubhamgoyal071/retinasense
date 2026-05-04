"""routers/chat.py — EyeBot chatbot endpoint."""

from typing import List, Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
import models, schemas
from auth import get_current_user
from chatbot import get_eyebot_response

router = APIRouter(prefix="/api/chat", tags=["Chat"])


@router.post("/", response_model=schemas.ChatMessageOut)
def send_message(
    payload: schemas.ChatRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    # Get chat history for context (last 10 messages)
    history_rows = (
        db.query(models.ChatMessage)
        .filter(models.ChatMessage.user_id == current_user.id)
        .order_by(models.ChatMessage.created_at.desc())
        .limit(10)
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in reversed(history_rows)]

    # Get patient's DR stage if patient_id provided (for context-aware response)
    dr_stage = None
    if payload.patient_id:
        latest_scan = (
            db.query(models.Scan)
            .filter(models.Scan.patient_id == payload.patient_id)
            .order_by(models.Scan.created_at.desc())
            .first()
        )
        if latest_scan:
            dr_stage = latest_scan.dr_stage

    # Save user message
    user_msg = models.ChatMessage(
        user_id=current_user.id, role="user", content=payload.message
    )
    db.add(user_msg)
    db.commit()

    # Get EyeBot response
    response_text = get_eyebot_response(
        message=payload.message,
        chat_history=history,
        patient_dr_stage=dr_stage,
    )

    # Save assistant message
    assistant_msg = models.ChatMessage(
        user_id=current_user.id, role="assistant", content=response_text
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return assistant_msg


@router.get("/history", response_model=List[schemas.ChatMessageOut])
def get_history(
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return (
        db.query(models.ChatMessage)
        .filter(models.ChatMessage.user_id == current_user.id)
        .order_by(models.ChatMessage.created_at.asc())
        .limit(limit)
        .all()
    )


@router.delete("/history", status_code=204)
def clear_history(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    db.query(models.ChatMessage)\
      .filter(models.ChatMessage.user_id == current_user.id)\
      .delete()
    db.commit()
