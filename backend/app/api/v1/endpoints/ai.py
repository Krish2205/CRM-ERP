from typing import Dict, List, Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.inventory import AIPermissionSetting
from app.services.ai_service import ALL_AI_PERMISSIONS, chat_with_assistant
from app.services.inventory_service import get_low_stock_alerts

router = APIRouter()


class ChatMessage(BaseModel):
    role: str
    content: str


class AIChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: Optional[List[ChatMessage]] = []


class AIChatResponse(BaseModel):
    reply: str
    provider: str


@router.post("/chat", response_model=AIChatResponse)
def ai_chat(payload: AIChatRequest, db: Session = Depends(get_db)):
    """Chat with the BOPP ERP & CRM AI Copilot."""
    hist = [{"role": m.role, "content": m.content} for m in (payload.history or [])]
    result = chat_with_assistant(db, payload.message, hist)
    return AIChatResponse(reply=result["reply"], provider=result["provider"])


@router.get("/briefing")
def ai_briefing(db: Session = Depends(get_db)):
    """Proactive daily briefing for the Personal Assistant."""
    from app.main import CRMLead, CRMQuotation, CRMSalesOrder
    alerts = get_low_stock_alerts(db)
    return {
        "low_stock_count": len(alerts),
        "total_leads": db.query(CRMLead).count(),
        "total_quotations": db.query(CRMQuotation).count(),
        "total_sales_orders": db.query(CRMSalesOrder).count(),
    }


@router.get("/permissions")
def get_ai_permissions(db: Session = Depends(get_db)):
    """Return all possible AI Agent permissions and their enabled state."""
    saved = {row.permission_key: bool(row.enabled) for row in db.query(AIPermissionSetting).all()}
    return [
        {**perm, "enabled": saved.get(perm["key"], True)}
        for perm in ALL_AI_PERMISSIONS
    ]


@router.put("/permissions")
def update_ai_permissions(payload: Dict[str, bool], db: Session = Depends(get_db)):
    """Update enabled/disabled state for AI Agent permissions."""
    for key, enabled in payload.items():
        row = db.query(AIPermissionSetting).filter(AIPermissionSetting.permission_key == key).first()
        if not row:
            row = AIPermissionSetting(permission_key=key, enabled=1 if enabled else 0)
            db.add(row)
        else:
            row.enabled = 1 if enabled else 0
    db.commit()
    return {"status": "updated"}
