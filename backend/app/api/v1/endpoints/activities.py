from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.crm import (
    CRMLead,
    CRMLeadFollowUp,
    CRMCampaign,
    CRMQuotation,
    CRMSalesOrder,
    CRMInvoice,
)


router = APIRouter()
RECORD_MODELS = {
    "lead": CRMLead,
    "campaign": CRMCampaign,
    "quotation": CRMQuotation,
    "sales_order": CRMSalesOrder,
    "invoice": CRMInvoice,
}


def _parse_datetime(value: Optional[str]):
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None)
    except (AttributeError, ValueError) as error:
        raise HTTPException(status_code=422, detail="Date must be a valid ISO datetime") from error


def _activity_response(activity: CRMLeadFollowUp):
    return {
        "id": activity.id,
        "entityType": activity.entity_type,
        "recordId": activity.record_id or (str(activity.lead_id) if activity.lead_id is not None else None),
        "activityType": activity.activity_type,
        "notes": activity.notes or "",
        "createdAt": activity.follow_up_date.isoformat() if activity.follow_up_date else None,
        "dueAt": activity.next_follow_up_date.isoformat() if activity.next_follow_up_date else None,
        "assignedTo": activity.assigned_to,
        "isCompleted": bool(activity.is_completed),
    }


@router.get("")
def list_activities(
    entity_type: str = Query(min_length=2, max_length=50),
    record_id: str = Query(min_length=1, max_length=100),
    db: Session = Depends(get_db),
):
    normalized_type = entity_type.strip().lower()
    if normalized_type not in RECORD_MODELS:
        raise HTTPException(status_code=422, detail="Unsupported activity record type")
    activities = db.query(CRMLeadFollowUp).filter(
        CRMLeadFollowUp.entity_type == normalized_type,
        CRMLeadFollowUp.record_id == str(record_id),
    ).order_by(CRMLeadFollowUp.follow_up_date.desc(), CRMLeadFollowUp.id.desc()).all()
    return [_activity_response(activity) for activity in activities]


@router.post("", status_code=201)
def create_activity(payload: dict, db: Session = Depends(get_db)):
    entity_type = str(payload.get("entityType") or "").strip().lower()
    record_id = str(payload.get("recordId") or "").strip()
    activity_type = str(payload.get("activityType") or "").strip()
    if entity_type not in RECORD_MODELS:
        raise HTTPException(status_code=422, detail="Unsupported activity record type")
    if not record_id:
        raise HTTPException(status_code=422, detail="Record ID is required")
    if not activity_type:
        raise HTTPException(status_code=422, detail="Activity type is required")
    try:
        record_key = int(record_id)
    except ValueError as error:
        raise HTTPException(status_code=422, detail="Record ID must be numeric") from error
    if db.query(RECORD_MODELS[entity_type]).filter(RECORD_MODELS[entity_type].id == record_key).first() is None:
        raise HTTPException(status_code=404, detail="Record not found")

    activity = CRMLeadFollowUp(
        lead_id=record_key if entity_type == "lead" else None,
        entity_type=entity_type,
        record_id=record_id,
        activity_type=activity_type,
        notes=str(payload.get("notes") or "").strip() or None,
        follow_up_date=datetime.utcnow(),
        next_follow_up_date=_parse_datetime(payload.get("dueAt")),
        assigned_to=str(payload.get("assignedTo") or "").strip() or None,
        is_completed=False,
    )
    db.add(activity)
    db.commit()
    db.refresh(activity)
    return _activity_response(activity)


@router.patch("/{activity_id}")
def update_activity(activity_id: int, payload: dict, db: Session = Depends(get_db)):
    activity = db.query(CRMLeadFollowUp).filter(CRMLeadFollowUp.id == activity_id).first()
    if activity is None:
        raise HTTPException(status_code=404, detail="Activity not found")
    if "activityType" in payload:
        activity_type = str(payload["activityType"] or "").strip()
        if not activity_type:
            raise HTTPException(status_code=422, detail="Activity type is required")
        activity.activity_type = activity_type
    if "notes" in payload:
        activity.notes = str(payload["notes"] or "").strip() or None
    if "assignedTo" in payload:
        activity.assigned_to = str(payload["assignedTo"] or "").strip() or None
    if "dueAt" in payload:
        activity.next_follow_up_date = _parse_datetime(payload["dueAt"])
    if "isCompleted" in payload:
        activity.is_completed = bool(payload["isCompleted"])
    db.commit()
    db.refresh(activity)
    return _activity_response(activity)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, db: Session = Depends(get_db)):
    activity = db.query(CRMLeadFollowUp).filter(CRMLeadFollowUp.id == activity_id).first()
    if activity is None:
        raise HTTPException(status_code=404, detail="Activity not found")
    db.delete(activity)
    db.commit()
