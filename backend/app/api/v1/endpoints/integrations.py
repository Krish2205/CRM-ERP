import base64
import hashlib
import hmac
import ipaddress
import json
import secrets
import socket
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

import httpx
from cryptography.fernet import Fernet
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field, HttpUrl
from sqlalchemy.orm import Session

from app.core.access_control import get_user_permission_codes
from app.core.config import settings
from app.core.security import get_current_user
from app.db.session import SessionLocal, get_db
from app.models.integration import ApiCredential, WebhookDelivery, WebhookSubscription
from app.models.user import User


router = APIRouter()


class ApiCredentialRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    scopes: List[str] = Field(min_length=1)
    expires_in_days: Optional[int] = Field(default=None, ge=1, le=365)


class WebhookRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    url: HttpUrl
    event_types: List[str] = Field(min_length=1, max_length=100)


class EventRequest(BaseModel):
    payload: Dict[str, Any]
    event_id: Optional[str] = Field(default=None, max_length=80)


class WebhookActiveRequest(BaseModel):
    is_active: bool


def _fernet() -> Fernet:
    key = base64.urlsafe_b64encode(hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest())
    return Fernet(key)


def _safe_webhook_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise HTTPException(status_code=422, detail="Webhook URLs must use HTTPS and cannot include credentials")
    host = parsed.hostname.lower().rstrip(".")
    if host == "localhost" or host.endswith(".localhost") or host.endswith(".local"):
        raise HTTPException(status_code=422, detail="Webhook host must be publicly routable")
    try:
        addresses = {item[4][0] for item in socket.getaddrinfo(host, parsed.port or 443, type=socket.SOCK_STREAM)}
    except socket.gaierror:
        raise HTTPException(status_code=422, detail="Webhook host could not be resolved")
    if not addresses or any(not ipaddress.ip_address(address).is_global for address in addresses):
        raise HTTPException(status_code=422, detail="Webhook host must resolve only to public IP addresses")


def _credential_json(credential: ApiCredential) -> dict:
    return {
        "id": credential.id, "name": credential.name, "prefix": credential.prefix,
        "scopes": credential.scopes or [], "is_active": credential.is_active,
        "expires_at": credential.expires_at.isoformat() if credential.expires_at else None,
        "last_used_at": credential.last_used_at.isoformat() if credential.last_used_at else None,
        "created_at": credential.created_at.isoformat() if credential.created_at else None,
    }


@router.get("/credentials")
def list_credentials(db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    credentials = db.query(ApiCredential).filter(ApiCredential.user_id == user_id).order_by(ApiCredential.created_at.desc()).all()
    return [_credential_json(item) for item in credentials]


@router.post("/credentials", status_code=status.HTTP_201_CREATED)
def create_credential(payload: ApiCredentialRequest, db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=401, detail="Inactive or missing user")
    available = get_user_permission_codes(db, user)
    scopes = sorted(set(payload.scopes))
    if not scopes or any(scope not in available for scope in scopes):
        raise HTTPException(status_code=422, detail="Credential scopes must be permissions currently granted to you")
    raw_secret = "crm_live_" + secrets.token_urlsafe(36)
    credential = ApiCredential(
        user_id=user_id, name=payload.name.strip(), prefix=raw_secret[:18],
        token_hash=hashlib.sha256(raw_secret.encode("utf-8")).hexdigest(), scopes=scopes,
        expires_at=datetime.utcnow() + timedelta(days=payload.expires_in_days) if payload.expires_in_days else None,
    )
    db.add(credential)
    db.commit()
    db.refresh(credential)
    return {**_credential_json(credential), "secret": raw_secret}


@router.delete("/credentials/{credential_id}")
def revoke_credential(credential_id: int, db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    credential = db.query(ApiCredential).filter(ApiCredential.id == credential_id, ApiCredential.user_id == user_id).first()
    if not credential:
        raise HTTPException(status_code=404, detail="API credential not found")
    credential.is_active = False
    db.commit()
    return {"id": credential.id, "is_active": False}


@router.get("/webhooks")
def list_webhooks(db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    items = db.query(WebhookSubscription).filter(WebhookSubscription.user_id == user_id).order_by(WebhookSubscription.created_at.desc()).all()
    return [{"id": item.id, "name": item.name, "url": item.url, "event_types": item.event_types or [], "is_active": item.is_active, "created_at": item.created_at.isoformat()} for item in items]


@router.post("/webhooks", status_code=status.HTTP_201_CREATED)
def create_webhook(payload: WebhookRequest, db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    _safe_webhook_url(str(payload.url))
    event_types = sorted({value.strip() for value in payload.event_types if value.strip()})
    if not event_types:
        raise HTTPException(status_code=422, detail="Provide at least one event type")
    secret = secrets.token_urlsafe(32)
    subscription = WebhookSubscription(
        user_id=user_id, name=payload.name.strip(), url=str(payload.url), event_types=event_types,
        secret_encrypted=_fernet().encrypt(secret.encode("utf-8")).decode("ascii"),
    )
    db.add(subscription)
    db.commit()
    db.refresh(subscription)
    return {"id": subscription.id, "name": subscription.name, "url": subscription.url, "event_types": event_types, "is_active": subscription.is_active, "secret": secret}


@router.patch("/webhooks/{subscription_id}")
def update_webhook(subscription_id: int, payload: WebhookActiveRequest, db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    subscription = db.query(WebhookSubscription).filter(WebhookSubscription.id == subscription_id, WebhookSubscription.user_id == user_id).first()
    if not subscription:
        raise HTTPException(status_code=404, detail="Webhook subscription not found")
    subscription.is_active = payload.is_active
    db.commit()
    return {"id": subscription.id, "is_active": subscription.is_active}


def _delivery_json(item: WebhookDelivery) -> dict:
    return {"id": item.id, "subscription_id": item.subscription_id, "event_type": item.event_type,
            "event_id": item.event_id, "status": item.status, "attempt_count": item.attempt_count,
            "response_status": item.response_status, "response_body": item.response_body,
            "last_error": item.last_error, "created_at": item.created_at.isoformat() if item.created_at else None,
            "delivered_at": item.delivered_at.isoformat() if item.delivered_at else None}


def _deliver(delivery_id: int) -> None:
    db = SessionLocal()
    try:
        delivery = db.query(WebhookDelivery).filter(WebhookDelivery.id == delivery_id).first()
        if not delivery:
            return
        subscription = db.query(WebhookSubscription).filter(WebhookSubscription.id == delivery.subscription_id, WebhookSubscription.is_active.is_(True)).first()
        if not subscription:
            delivery.status = "failed"
            delivery.last_error = "Webhook subscription is inactive or missing"
            db.commit()
            return
        delivery.status = "sending"
        delivery.attempt_count += 1
        db.commit()
        body = json.dumps({"id": delivery.event_id, "type": delivery.event_type, "created_at": delivery.created_at.isoformat(), "data": delivery.payload}, separators=(",", ":"), default=str)
        secret = _fernet().decrypt(subscription.secret_encrypted.encode("ascii"))
        signature = hmac.new(secret, body.encode("utf-8"), hashlib.sha256).hexdigest()
        try:
            _safe_webhook_url(subscription.url)
            with httpx.Client(timeout=8, follow_redirects=False) as client:
                response = client.post(subscription.url, content=body, headers={"Content-Type": "application/json", "X-CRM-Event": delivery.event_type, "X-CRM-Event-ID": delivery.event_id, "X-CRM-Signature": f"sha256={signature}"})
            delivery.response_status = response.status_code
            delivery.response_body = response.text[:4000]
            delivery.status = "delivered" if response.is_success else "failed"
            delivery.last_error = None if response.is_success else f"Endpoint returned HTTP {response.status_code}"
            delivery.delivered_at = datetime.utcnow() if response.is_success else None
        except Exception as error:
            delivery.status = "failed"
            delivery.last_error = str(error)[:1000]
        db.commit()
    finally:
        db.close()


def emit_webhook_event(db: Session, event_type: str, payload: Dict[str, Any], background_tasks: BackgroundTasks, event_id: Optional[str] = None, owner_user_id: Optional[int] = None) -> List[int]:
    event_id = event_id or secrets.token_urlsafe(18)
    query = db.query(WebhookSubscription).filter(WebhookSubscription.is_active.is_(True))
    if owner_user_id is not None:
        query = query.filter(WebhookSubscription.user_id == owner_user_id)
    subscriptions = query.all()
    delivery_ids = []
    for subscription in subscriptions:
        if event_type not in (subscription.event_types or []):
            continue
        existing = db.query(WebhookDelivery.id).filter(
            WebhookDelivery.subscription_id == subscription.id,
            WebhookDelivery.event_type == event_type,
            WebhookDelivery.event_id == event_id,
        ).first()
        if existing:
            continue
        delivery = WebhookDelivery(subscription_id=subscription.id, event_type=event_type, event_id=event_id, payload=payload, status="queued")
        db.add(delivery)
        db.flush()
        delivery_ids.append(delivery.id)
    db.commit()
    for delivery_id in delivery_ids:
        background_tasks.add_task(_deliver, delivery_id)
    return delivery_ids


@router.post("/events/{event_type}/dispatch", status_code=status.HTTP_202_ACCEPTED)
def dispatch_event(event_type: str, payload: EventRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    event_id = payload.event_id or secrets.token_urlsafe(18)
    ids = emit_webhook_event(db, event_type, payload.payload, background_tasks, event_id, user_id)
    return {"event_type": event_type, "event_id": event_id, "queued_deliveries": ids}


@router.get("/deliveries")
def list_deliveries(limit: int = 100, db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    limit = max(1, min(limit, 500))
    items = db.query(WebhookDelivery).join(WebhookSubscription).filter(WebhookSubscription.user_id == user_id).order_by(WebhookDelivery.created_at.desc()).limit(limit).all()
    return [_delivery_json(item) for item in items]


@router.post("/deliveries/{delivery_id}/retry", status_code=status.HTTP_202_ACCEPTED)
def retry_delivery(delivery_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    delivery = db.query(WebhookDelivery).join(WebhookSubscription).filter(WebhookDelivery.id == delivery_id, WebhookSubscription.user_id == user_id).first()
    if not delivery:
        raise HTTPException(status_code=404, detail="Webhook delivery not found")
    if delivery.status == "delivered":
        raise HTTPException(status_code=409, detail="Delivered events cannot be retried")
    delivery.status = "queued"
    delivery.last_error = None
    db.commit()
    background_tasks.add_task(_deliver, delivery.id)
    return {"id": delivery.id, "status": "queued"}
