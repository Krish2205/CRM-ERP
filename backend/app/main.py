import os
import re
import jwt
import datetime
from typing import List, Optional
from io import BytesIO
import json
import traceback
from uuid import uuid4
from xml.sax.saxutils import escape as xml_escape
import base64
import hashlib
import time
from pathlib import Path
from urllib.parse import urlparse


from fastapi import FastAPI, Request, Depends, HTTPException, status, Query, Body, UploadFile, File, BackgroundTasks
from fastapi.exceptions import RequestValidationError
from fastapi.encoders import jsonable_encoder
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from sqlalchemy import create_engine, Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, event, func, or_, and_, inspect, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session, relationship
from sqlalchemy.exc import IntegrityError
from werkzeug.security import generate_password_hash, check_password_hash

# ReportLab for PDF generation
from reportlab.lib.pagesizes import A4

# ReportLab for PDF generation
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER

# Existing ERP Imports
from app.core.config import settings
from app.core.security import decode_token_payload, get_current_user
from app.core.access_control import (
    get_user_permission_codes,
    has_permission,
    route_permission_from_request,
    seed_rbac_defaults,
)
from app.db.session import engine as erp_engine, SessionLocal as ERPSessionLocal
from app.db import model_registry  # noqa: F401
from app.db.base import Base as ERPBase
from app.api.v1.endpoints.api import api_router
from app.services.custom_field_service import replace_custom_field_values
from app.api.v1.endpoints.workflows import enforce_lead_stage_transition, get_pipeline_by_id
from app.models import (
    Material, BOMHeader, User as ERPUser, BOMSimple,
    CRMUser, CRMCampaign, CRMLead, CRMCompanyProfile, CRMQuotation, CRMQuotationItem, CRMQuotationVersion, CRMInvoice, CRMLeadFollowUp,
    CRMSalesOrder, CRMSalesOrderItem,
    GlobalCharacteristic, MaterialCharacteristicValue,
    SuperBOM, SuperBOMComponent
)
from app.models.integration import ApiCredential
from app.api.v1.endpoints.integrations import emit_webhook_event

# ==============================================================================
# ERROR HANDLING HELPERS
# ==============================================================================

def _status_code_to_error_code(status_code: int) -> str:
    mapping = {
        400: "bad_request",
        401: "unauthorized",
        403: "forbidden",
        404: "not_found",
        405: "method_not_allowed",
        409: "conflict",
        422: "validation_error",
        429: "rate_limited",
        500: "internal_server_error",
        502: "bad_gateway",
        503: "service_unavailable",
        504: "gateway_timeout",
    }
    return mapping.get(status_code, f"http_{status_code}")


def _default_message_for_status(status_code: int) -> str:
    if status_code == 400:
        return "Request could not be processed."
    if status_code == 401:
        return "Authentication required."
    if status_code == 403:
        return "You do not have permission to perform this action."
    if status_code == 404:
        return "Requested resource was not found."
    if status_code == 422:
        return "Validation failed for one or more fields."
    if status_code >= 500:
        return "Unexpected server error. Please try again."
    return "Request failed."


def _extract_message(detail, fallback: str) -> str:
    if detail is None:
        return fallback
    if isinstance(detail, str):
        detail_text = detail.strip()
        return detail_text or fallback
    if isinstance(detail, dict):
        if detail.get("message"):
            return str(detail.get("message"))
        if detail.get("detail"):
            return str(detail.get("detail"))
    if isinstance(detail, list):
        if not detail:
            return fallback
        first = detail[0]
        if isinstance(first, dict):
            msg = first.get("msg")
            if msg:
                return str(msg)
        return fallback
    return str(detail)


def _build_error_payload(
    request: Request,
    status_code: int,
    message: str,
    *,
    details=None,
    code: Optional[str] = None,
):
    request_id = getattr(request.state, "request_id", None)
    payload = {
        "success": False,
        "message": message,
        # Keep top-level detail for backward compatibility with existing UI code.
        "detail": details if details is not None else message,
        "error": {
            "code": code or _status_code_to_error_code(status_code),
            "message": message,
            "status_code": status_code,
            "path": request.url.path,
            "request_id": request_id,
            "timestamp": datetime.datetime.now(datetime.timezone.utc)
            .replace(microsecond=0)
            .isoformat()
            .replace("+00:00", "Z"),
        },
    }
    if details is not None:
        payload["error"]["details"] = details
    return payload


def _error_response(
    request: Request,
    status_code: int,
    message: str,
    *,
    details=None,
    code: Optional[str] = None,
    headers: Optional[dict] = None,
):
    return JSONResponse(
        status_code=status_code,
        content=jsonable_encoder(_build_error_payload(
            request=request,
            status_code=status_code,
            message=message,
            details=details,
            code=code,
        ), custom_encoder={Exception: str}),
        headers=headers or {},
    )


# ==============================================================================
# 1. INITIALIZATION & CONFIGURATION
# ==============================================================================

app = FastAPI(
    title="BOPP Integrated ERP & CRM System",
    description="Unified Backend for Manufacturing ERP and CRM",
    version="3.0.0"
)

BACKEND_ROOT = Path(__file__).resolve().parent.parent
DATA_ROOT = Path(os.getenv("APP_DATA_DIR", str(BACKEND_ROOT))).resolve()
UPLOADS_ROOT = DATA_ROOT / "uploads"
COMPANY_LOGO_DIR = UPLOADS_ROOT / "company-logos"
ERROR_LOG_FILE = DATA_ROOT / "error_debug.log"
MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024
ALLOWED_LOGO_MIME_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
}

DATA_ROOT.mkdir(parents=True, exist_ok=True)
UPLOADS_ROOT.mkdir(parents=True, exist_ok=True)
COMPANY_LOGO_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_ROOT)), name="uploads")

# CORS configuration
# Merge origins from appp.py and settings.ALLOWED_ORIGINS
allowed_origins = [
    "http://localhost:5173", "http://localhost:5174", "http://localhost:3000",
    "http://127.0.0.1:5173", "http://127.0.0.1:5174"
]
if settings.ALLOWED_ORIGINS:
    for origin in settings.ALLOWED_ORIGINS.split(","):
        if origin not in allowed_origins:
            allowed_origins.append(origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def request_context_middleware(request: Request, call_next):
    started = time.perf_counter()
    request.state.request_id = request.headers.get("X-Request-ID") or str(uuid4())
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.request_id
    response.headers["Server-Timing"] = f"app;dur={(time.perf_counter() - started) * 1000:.2f}"
    return response


@app.middleware("http")
async def error_logging_middleware(request: Request, call_next):
    try:
        return await call_next(request)
    except Exception:
        try:
            with open(ERROR_LOG_FILE, "a", encoding="utf-8", errors="replace") as f:
                request_id = getattr(request.state, "request_id", "n/a")
                f.write(
                    f"\n[{datetime.datetime.utcnow()}] "
                    f"[request_id={request_id}] Error processing {request.method} {request.url}\n"
                )
                f.write(traceback.format_exc())
                f.write("-" * 80 + "\n")
        except Exception:
            # Never let logging failures hide the real API exception.
            pass
        raise


@app.middleware("http")
async def rbac_middleware(request: Request, call_next):
    path = request.url.path
    method = request.method.upper()
    forced_password_change_exempt_paths = {
        "/api/v1/auth/password/change-first-login",
        "/api/v1/auth/me",
    }

    public_exact = {
        "/",
        "/openapi.json",
        "/api/v1/auth/login",
        "/api/v1/auth/register",
        "/login",
    }
    public_prefixes = ("/docs", "/redoc", "/api/v1/auth/sso/")
    if method == "OPTIONS" or path in public_exact or any(path.startswith(p) for p in public_prefixes):
        return await call_next(request)

    required_permission = route_permission_from_request(path, method)
    if not required_permission:
        return await call_next(request)

    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return _error_response(
            request=request,
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Missing bearer token",
        )

    token = auth_header.split(" ", 1)[1].strip()
    db = ERPSessionLocal()
    try:
        credential_scopes = None
        if token.startswith("crm_live_"):
            digest = hashlib.sha256(token.encode("utf-8")).hexdigest()
            credential = db.query(ApiCredential).filter(
                ApiCredential.token_hash == digest,
                ApiCredential.is_active.is_(True),
            ).first()
            if credential is None or (credential.expires_at and credential.expires_at <= datetime.datetime.utcnow()):
                return _error_response(request=request, status_code=status.HTTP_401_UNAUTHORIZED, message="Invalid API credential")
            user_id = credential.user_id
            credential_scopes = set(credential.scopes or [])
            credential.last_used_at = datetime.datetime.utcnow()
            db.commit()
        else:
            try:
                payload = decode_token_payload(token)
                user_id = int(payload.get("sub"))
            except Exception:
                return _error_response(
                    request=request,
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    message="Invalid token",
                )

        user = db.query(ERPUser).filter(ERPUser.id == user_id, ERPUser.is_active == True).first()
        if not user:
            return _error_response(
                request=request,
                status_code=status.HTTP_401_UNAUTHORIZED,
                message="User not found or inactive",
            )

        if getattr(user, "force_password_change", False) and path not in forced_password_change_exempt_paths:
            return _error_response(
                request=request,
                status_code=status.HTTP_403_FORBIDDEN,
                message="First login password change required.",
            )

        permission_codes = get_user_permission_codes(db, user)
        if credential_scopes is not None:
            permission_codes &= credential_scopes
        if not has_permission(permission_codes, required_permission):
            return _error_response(
                request=request,
                status_code=status.HTTP_403_FORBIDDEN,
                message=f"Missing permission: {required_permission}",
            )
    finally:
        db.close()

    return await call_next(request)


@app.exception_handler(HTTPException)
async def fastapi_http_exception_handler(request: Request, exc: HTTPException):
    status_code = int(exc.status_code)
    message = _extract_message(exc.detail, _default_message_for_status(status_code))
    return _error_response(
        request=request,
        status_code=status_code,
        message=message,
        details=exc.detail,
        headers=exc.headers,
    )


@app.exception_handler(StarletteHTTPException)
async def starlette_http_exception_handler(request: Request, exc: StarletteHTTPException):
    status_code = int(exc.status_code)
    message = _extract_message(exc.detail, _default_message_for_status(status_code))
    return _error_response(
        request=request,
        status_code=status_code,
        message=message,
        details=exc.detail,
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    details = exc.errors()
    return _error_response(
        request=request,
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        message="Validation failed for one or more fields.",
        details=details,
        code="validation_error",
    )


@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError):
    return _error_response(
        request=request,
        status_code=status.HTTP_409_CONFLICT,
        message="Operation blocked: this record is linked to other data. Remove or reassign dependencies, then try again.",
        code="conflict",
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    try:
        with open(ERROR_LOG_FILE, "a", encoding="utf-8", errors="replace") as f:
            request_id = getattr(request.state, "request_id", "n/a")
            f.write(
                f"\n[{datetime.datetime.utcnow()}] "
                f"[request_id={request_id}] Unhandled exception {request.method} {request.url}\n"
            )
            f.write(traceback.format_exc())
            f.write("-" * 80 + "\n")
    except Exception:
        pass

    return _error_response(
        request=request,
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        message="Unexpected server error. Please contact support if it persists.",
        code="internal_server_error",
    )

# ==============================================================================
# 2. DATABASE CONFIGURATION (Consolidated)
# ==============================================================================
# The system is now fully unified using bopp_erp.db as the single source of truth.

def get_db():
    """Shared database session for both CRM and ERP operations"""
    db = ERPSessionLocal()
    try:
        yield db
    finally:
        db.close()

# Aliases for backward compatibility in existing CRM endpoints
get_crm_db = get_db
CRMBase = ERPBase
crm_engine = erp_engine

# ==============================================================================
# 3. HELPER FUNCTIONS
# ==============================================================================

def generate_crm_quote_number(db: Session):
    year = datetime.datetime.utcnow().year
    count = db.query(CRMQuotation).count() + 1
    return f"QT-{year}-{str(count).zfill(4)}"

def generate_crm_invoice_number(db: Session):
    year = datetime.datetime.utcnow().year
    prefix = f"INV-{year}-"
    rows = db.query(CRMInvoice.invoice_number).filter(
        CRMInvoice.invoice_number.like(f"{prefix}%")
    ).all()

    max_seq = 0
    for (invoice_number,) in rows:
        if not invoice_number or not str(invoice_number).startswith(prefix):
            continue
        suffix = str(invoice_number)[len(prefix):]
        if suffix.isdigit():
            max_seq = max(max_seq, int(suffix))

    return f"{prefix}{str(max_seq + 1).zfill(4)}"

def generate_crm_sales_order_number(db: Session):
    year = datetime.datetime.utcnow().year
    prefix = f"SO-{year}-"
    rows = db.query(CRMSalesOrder.sales_order_number).filter(
        CRMSalesOrder.sales_order_number.like(f"{prefix}%")
    ).all()

    max_seq = 0
    for (so_number,) in rows:
        if not so_number or not str(so_number).startswith(prefix):
            continue
        suffix = str(so_number)[len(prefix):]
        if suffix.isdigit():
            max_seq = max(max_seq, int(suffix))

    return f"{prefix}{str(max_seq + 1).zfill(4)}"

def generate_crm_bom_number(db: Session):
    year = datetime.datetime.utcnow().year
    count = db.query(BOMHeader).count() + 1
    return f"BOM-{year}-{str(count).zfill(4)}"

PREVIEW_META_KEYS = [
    "previewClientName",
    "previewClientPhone",
    "previewGstTerm",
    "previewShippingTerm",
    "previewPaymentTerm",
    "previewDeliveryTerm",
    "previewClosingNote",
    "previewForCompany",
    "previewFooterCompany",
    "previewFooterAddress",
    "previewFooterContact",
]

def _parse_preview_meta(raw_meta) -> dict:
    if not raw_meta:
        return {}
    if isinstance(raw_meta, dict):
        return raw_meta
    if isinstance(raw_meta, str):
        try:
            parsed = json.loads(raw_meta)
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            return {}
    return {}

def _extract_preview_meta_from_payload(payload: dict, existing_meta: Optional[dict] = None) -> dict:
    merged = dict(existing_meta or {})

    preview_meta = payload.get("previewMeta")
    if isinstance(preview_meta, dict):
        merged.update(preview_meta)

    for key in PREVIEW_META_KEYS:
        if key in payload:
            merged[key] = payload.get(key)

    return merged


def ensure_user_security_columns():
    inspector = inspect(erp_engine)
    try:
        user_columns = {column["name"] for column in inspector.get_columns("users")}
    except Exception:
        return

    migration_statements = []
    if "force_password_change" not in user_columns:
        migration_statements.append(
            "ALTER TABLE users ADD COLUMN force_password_change BOOLEAN NOT NULL DEFAULT 0"
        )
    if "last_password_changed_at" not in user_columns:
        migration_statements.append(
            "ALTER TABLE users ADD COLUMN last_password_changed_at DATETIME"
        )

    if not migration_statements:
        return

    with erp_engine.begin() as conn:
        for statement in migration_statements:
            conn.execute(text(statement))

def ensure_lead_campaign_column():
    inspector = inspect(erp_engine)
    try:
        lead_columns = {column["name"] for column in inspector.get_columns("leads")}
    except Exception:
        return

    if "campaign_id" in lead_columns:
        return

    with erp_engine.begin() as conn:
        conn.execute(text("ALTER TABLE leads ADD COLUMN campaign_id INTEGER"))


def ensure_lead_workflow_column():
    inspector = inspect(erp_engine)
    lead_columns = {column["name"] for column in inspector.get_columns("leads")}
    lead_indexes = {index["name"] for index in inspector.get_indexes("leads")}

    with erp_engine.begin() as conn:
        if "workflow_pipeline_id" not in lead_columns:
            conn.execute(text(
                "ALTER TABLE leads ADD COLUMN workflow_pipeline_id INTEGER "
                "REFERENCES crm_workflow_pipelines(id) ON DELETE SET NULL"
            ))
        if "ix_leads_workflow_pipeline_id" not in lead_indexes:
            conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_leads_workflow_pipeline_id "
                "ON leads (workflow_pipeline_id)"
            ))


def ensure_shared_activity_columns():
    inspector = inspect(erp_engine)
    columns = {column["name"] for column in inspector.get_columns("lead_follow_ups")}
    indexes = {index["name"] for index in inspector.get_indexes("lead_follow_ups")}
    additions = {
        "entity_type": "VARCHAR(50) NOT NULL DEFAULT 'lead'",
        "record_id": "VARCHAR(100)",
        "assigned_to": "VARCHAR(100)",
        "is_completed": "BOOLEAN NOT NULL DEFAULT 0",
    }
    with erp_engine.begin() as conn:
        for name, definition in additions.items():
            if name not in columns:
                conn.execute(text(f"ALTER TABLE lead_follow_ups ADD COLUMN {name} {definition}"))
        if "record_id" not in columns:
            conn.execute(text(
                "UPDATE lead_follow_ups SET record_id = CAST(lead_id AS VARCHAR(100)) "
                "WHERE lead_id IS NOT NULL"
            ))
        for name in ("entity_type", "record_id"):
            index_name = f"ix_lead_follow_ups_{name}"
            if index_name not in indexes:
                conn.execute(text(f"CREATE INDEX IF NOT EXISTS {index_name} ON lead_follow_ups ({name})"))


def ensure_bom_item_characteristic_optional_column():
    inspector = inspect(erp_engine)
    try:
        bom_item_columns = {column["name"] for column in inspector.get_columns("bom_items")}
    except Exception:
        return

    if "characteristic_is_optional" in bom_item_columns:
        return

    with erp_engine.begin() as conn:
        conn.execute(
            text(
                "ALTER TABLE bom_items ADD COLUMN characteristic_is_optional BOOLEAN NOT NULL DEFAULT 0"
            )
        )

def ensure_quotation_preview_meta_column():
    inspector = inspect(erp_engine)
    try:
        quotation_columns = {column["name"] for column in inspector.get_columns("quotations")}
    except Exception:
        return

    if "preview_meta" in quotation_columns:
        return

    with erp_engine.begin() as conn:
        conn.execute(text("ALTER TABLE quotations ADD COLUMN preview_meta TEXT"))

def ensure_quotation_version_columns():
    inspector = inspect(erp_engine)
    try:
        quotation_columns = {column["name"] for column in inspector.get_columns("quotations")}
    except Exception:
        return

    migration_statements = []
    if "version_number" not in quotation_columns:
        migration_statements.append("ALTER TABLE quotations ADD COLUMN version_number INTEGER DEFAULT 1")
    
    if not migration_statements:
        return

    with erp_engine.begin() as conn:
        for statement in migration_statements:
            conn.execute(text(statement))

def ensure_quotation_name_column():
    inspector = inspect(erp_engine)
    try:
        quotation_columns = {column["name"] for column in inspector.get_columns("quotations")}
        version_columns = {column["name"] for column in inspector.get_columns("quotation_versions")}
    except Exception:
        return

    with erp_engine.begin() as conn:
        if "name" not in quotation_columns:
            conn.execute(text("ALTER TABLE quotations ADD COLUMN name VARCHAR(150)"))
        if "name" not in version_columns:
            conn.execute(text("ALTER TABLE quotation_versions ADD COLUMN name VARCHAR(150)"))

def ensure_invoice_sales_order_column():
    inspector = inspect(erp_engine)
    try:
        invoice_columns = {column["name"] for column in inspector.get_columns("invoices")}
    except Exception:
        return

    if "sales_order_id" in invoice_columns:
        return

    with erp_engine.begin() as conn:
        conn.execute(text("ALTER TABLE invoices ADD COLUMN sales_order_id INTEGER"))

def seed_existing_quotations_versions(db: Session):
    from app.models.crm import CRMQuotation, CRMQuotationVersion
    import json
    
    quotes = db.query(CRMQuotation).all()
    for q in quotes:
        version_exists = db.query(CRMQuotationVersion).filter(CRMQuotationVersion.quotation_id == q.id).first()
        if not version_exists:
            # Create v1 snapshot
            items_list = []
            for item in q.items:
                items_list.append({
                    "name": item.name,
                    "description": item.description,
                    "quantity": item.quantity,
                    "price": item.price,
                    "total": item.total,
                    "material_id": item.material_id,
                    "bom_id": item.bom_id,
                    "bom_type": item.bom_type,
                    "characteristic_selections": json.loads(item.characteristic_selections) if item.characteristic_selections else {},
                    "matched_variant_code": item.matched_variant_code
                })
            
            if not q.name:
                q.name = "Enterprise Proposal"
            
            v = CRMQuotationVersion(
                quotation_id=q.id,
                version_number=1,
                version_label="v1",
                status=q.status or "Draft",
                reference_number=q.reference_number,
                shipping_address=q.shipping_address,
                contact_person=q.contact_person,
                subtotal=q.subtotal or 0,
                tax=q.tax or 0,
                discount=q.discount or 0,
                total=q.total or 0,
                valid_from=q.valid_from,
                valid_to=q.valid_to,
                notes=q.notes,
                preview_meta=q.preview_meta,
                name=q.name,
                items_data=json.dumps(items_list),
                created_by=None,
                created_at=q.created_at or datetime.datetime.utcnow(),
                changes_summary="Initial migration version"
            )
            db.add(v)
    db.commit()

def generate_changes_summary(old_v, new_data, db: Session) -> str:
    import json
    changes = []
    
    # Compare simple fields
    fields_to_compare = [
        ("status", "Status"),
        ("name", "Quotation Name"),
        ("reference_number", "Reference Number"),
        ("shipping_address", "Shipping Address"),
        ("contact_person", "Contact Person"),
        ("subtotal", "Subtotal"),
        ("tax", "Tax (%)"),
        ("discount", "Discount"),
        ("total", "Total"),
        ("valid_from", "Valid From"),
        ("valid_to", "Valid To"),
        ("notes", "Notes")
    ]
    
    for field_key, field_name in fields_to_compare:
        old_val = getattr(old_v, field_key, None)
        new_val = new_data.get(field_key)
        
        # Normalize types for comparison (e.g. float vs int)
        if isinstance(old_val, float) or isinstance(new_val, float):
            try:
                if float(old_val or 0) != float(new_val or 0):
                    changes.append(f"Updated {field_name} from {old_val} to {new_val}")
            except:
                pass
        else:
            if old_val != new_val and (old_val or new_val):
                changes.append(f"Updated {field_name} from '{old_val or ''}' to '{new_val or ''}'")
                
    # Compare items
    try:
        old_items = json.loads(old_v.items_data) if old_v.items_data else []
    except:
        old_items = []
        
    new_items = new_data.get("items", [])
    
    # Simple item count or item change check
    old_names = [i.get("name") for i in old_items]
    new_names = [i.get("name") for i in new_items]
    
    # Items added
    for name in new_names:
        if name not in old_names:
            changes.append(f"Added item: '{name}'")
            
    # Items removed
    for name in old_names:
        if name not in new_names:
            changes.append(f"Removed item: '{name}'")
            
    # Items changed
    for i, new_item in enumerate(new_items):
        if i < len(old_items):
            old_item = old_items[i]
            if old_item.get("name") == new_item.get("name"):
                old_qty = old_item.get("quantity")
                new_qty = new_item.get("quantity")
                old_price = old_item.get("price")
                new_price = new_item.get("price")
                
                item_changes = []
                if old_qty != new_qty:
                    item_changes.append(f"quantity from {old_qty} to {new_qty}")
                if old_price != new_price:
                    item_changes.append(f"price from {old_price} to {new_price}")
                
                if item_changes:
                    changes.append(f"Updated item '{new_item.get('name')}': {', '.join(item_changes)}")
                    
    if not changes:
        return "No changes recorded"
    return "; ".join(changes)

def ensure_default_company_profile(db: Session):
    profiles = db.query(CRMCompanyProfile).order_by(CRMCompanyProfile.id.asc()).all()
    if not profiles:
        db.add(CRMCompanyProfile(
            name="Default Company",
            address="Set your company address from Admin > Configuration > Company Profiles",
            phone="",
            email="",
            website="",
            logo_url="",
            is_active=True,
            is_default=True,
        ))
        db.commit()
        return

    default_profiles = [p for p in profiles if p.is_default]
    if default_profiles:
        return

    profiles[0].is_default = True
    db.commit()

def get_global_company_profile(db: Session) -> Optional[CRMCompanyProfile]:
    profile = db.query(CRMCompanyProfile).filter(CRMCompanyProfile.is_default == True).first()  # noqa: E712
    if profile:
        return profile
    return db.query(CRMCompanyProfile).order_by(CRMCompanyProfile.id.asc()).first()

def _is_http_url(value: str) -> bool:
    lower = value.lower()
    return lower.startswith("http://") or lower.startswith("https://")

def _normalize_logo_storage_url(logo_url: Optional[str]) -> str:
    if not logo_url or not isinstance(logo_url, str):
        return ""

    raw = logo_url.strip()
    if not raw:
        return ""
    if raw.startswith("data:image"):
        return raw
    if _is_http_url(raw):
        parsed_path = urlparse(raw).path
        if parsed_path.startswith("/uploads/company-logos/"):
            return parsed_path
        return raw
    return raw

def _resolve_logo_file_path(logo_url: Optional[str]) -> Optional[Path]:
    raw = _normalize_logo_storage_url(logo_url)
    if not raw:
        return None

    if raw.startswith("data:image"):
        return None

    path_part = urlparse(raw).path if _is_http_url(raw) else raw
    normalized = path_part.replace("\\", "/")
    if not normalized.startswith("/uploads/company-logos/"):
        return None

    filename = os.path.basename(normalized)
    if not filename:
        return None

    file_path = (COMPANY_LOGO_DIR / filename).resolve()
    try:
        file_path.relative_to(COMPANY_LOGO_DIR.resolve())
    except ValueError:
        return None

    return file_path

def _delete_logo_file_if_local(logo_url: Optional[str]):
    file_path = _resolve_logo_file_path(logo_url)
    if not file_path:
        return
    try:
        if file_path.exists():
            file_path.unlink()
    except Exception:
        # Never fail profile updates because cleanup could not complete.
        pass

def _to_public_asset_url(request: Request, asset_url: Optional[str]) -> Optional[str]:
    if not asset_url or not isinstance(asset_url, str):
        return asset_url

    raw = asset_url.strip()
    if not raw:
        return ""
    if _is_http_url(raw) or raw.startswith("data:image"):
        return raw
    if raw.startswith("/"):
        return f"{str(request.base_url).rstrip('/')}{raw}"
    return raw

def build_logo_image(logo_url: Optional[str], max_size: float = 0.85 * inch):
    if not logo_url or not isinstance(logo_url, str):
        return None

    try:
        raw = logo_url.strip()
        if raw.startswith("data:image"):
            _, b64 = raw.split(",", 1)
            image_bytes = base64.b64decode(b64)
            image = Image(BytesIO(image_bytes))
        else:
            file_path = _resolve_logo_file_path(raw)
            if not file_path or not file_path.exists():
                return None
            image = Image(str(file_path))
        image._restrictSize(max_size, max_size)
        image.hAlign = "RIGHT"
        return image
    except Exception:
        return None

# ==============================================================================
# 5. CRM ENDPOINTS (FastAPI Conversion)
# ==============================================================================

# Legacy Login Endpoint (for CRM)
@app.post("/login")
def crm_login(data: dict = Body(...), db: Session = Depends(get_crm_db)):
    email = data.get("email")
    password = data.get("password")
    user = db.query(CRMUser).filter(CRMUser.email == email).first()
    if user and check_password_hash(user.password, password):
        token = jwt.encode(
            {
                "sub": str(user.id),
                "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=1)
            },
            settings.SECRET_KEY, # Use common secret
            algorithm="HS256"
        )
        return {"token": token}
    raise HTTPException(status_code=401, detail="Invalid credentials")

# Campaigns
@app.get("/api/campaigns")
def get_campaigns(db: Session = Depends(get_crm_db)):
    campaigns = db.query(CRMCampaign).all()
    return [{
        "id": c.id, "name": c.name, "startDate": c.start_date, "endDate": c.end_date,
        "description": c.description, "campaignOwner": c.campaign_owner,
        "type": c.type, "status": c.status, "budgetedCost": c.budgeted_cost,
        "actualCost": c.actual_cost, "expectedRevenue": c.expected_revenue,
        "is_active": c.is_active,
        "leads": [{
            "id": l.id,
            "name": l.name,
            "company": l.company,
            "leadStatus": l.lead_status
        } for l in db.query(CRMLead).filter(CRMLead.campaign_id == c.id).all()]
    } for c in campaigns]


@app.post("/api/campaigns")
def add_campaign(data: dict = Body(...), db: Session = Depends(get_crm_db)):
    c = CRMCampaign(
        name=data.get("name"), start_date=data.get("startDate"), end_date=data.get("endDate"),
        description=data.get("description"), campaign_owner=data.get("campaignOwner"),
        type=data.get("type"), status=data.get("status"), 
        budgeted_cost=data.get("budgetedCost", 0), actual_cost=data.get("actualCost", 0),
        expected_revenue=data.get("expectedRevenue", 0)
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return {"message": "Campaign added", "id": c.id}

@app.put("/api/campaigns/{id}")
def update_campaign(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    c = db.query(CRMCampaign).get(id)
    if not c: raise HTTPException(404, "Campaign not found")
    for k, v in data.items():
        # Map camelCase to snake_case if needed
        key = k
        if k == "startDate": key = "start_date"
        elif k == "endDate": key = "end_date"
        elif k == "campaignOwner": key = "campaign_owner"
        elif k == "budgetedCost": key = "budgeted_cost"
        elif k == "actualCost": key = "actual_cost"
        elif k == "expectedRevenue": key = "expected_revenue"
        if hasattr(c, key): setattr(c, key, v)
    db.commit()
    return {"message": "Campaign updated"}

@app.delete("/api/campaigns/{id}")
def delete_campaign(id: int, permanent: bool = False, db: Session = Depends(get_crm_db)):
    c = db.query(CRMCampaign).get(id)
    if not c: raise HTTPException(404, "Campaign not found")

    linked_quotes = db.query(CRMQuotation).filter(CRMQuotation.campaign_id == id).count()
    linked_leads = db.query(CRMLead).filter(CRMLead.campaign_id == id).count()
    if linked_quotes > 0 or linked_leads > 0:
        links = []
        if linked_quotes > 0:
            links.append(f"{linked_quotes} quotation(s)")
        if linked_leads > 0:
            links.append(f"{linked_leads} lead(s)")
        raise HTTPException(
            409,
            f"Delete blocked: this campaign is linked to {', '.join(links)}. Reassign or remove those links before deleting."
        )

    if permanent:
        db.delete(c)
    else:
        c.is_active = False
    db.commit()
    return {"message": "Campaign " + ("deleted permanently" if permanent else "soft deleted")}

@app.patch("/api/campaigns/{id}/restore")
def restore_campaign(id: int, db: Session = Depends(get_crm_db)):
    c = db.query(CRMCampaign).get(id)
    if not c: raise HTTPException(404, "Campaign not found")
    c.is_active = True
    db.commit()
    return {"message": "Campaign restored"}

# Global Company Profile
@app.get("/api/company-profile")
def get_company_profile(request: Request, db: Session = Depends(get_crm_db)):
    profile = get_global_company_profile(db)
    if not profile:
        raise HTTPException(404, "Company profile not found")
    return {
        "id": profile.id,
        "name": profile.name,
        "address": profile.address,
        "phone": profile.phone,
        "email": profile.email,
        "website": profile.website,
        "logoUrl": _to_public_asset_url(request, profile.logo_url),
        "createdAt": profile.created_at.isoformat() if profile.created_at else None,
        "updatedAt": profile.updated_at.isoformat() if profile.updated_at else None,
    }

@app.post("/api/company-profile/logo")
async def upload_company_logo(
    request: Request,
    logo: UploadFile = File(...),
    db: Session = Depends(get_crm_db),
):
    content_type = (logo.content_type or "").lower().strip()
    ext = ALLOWED_LOGO_MIME_TYPES.get(content_type)
    if not ext:
        raise HTTPException(400, "Only PNG or JPEG logo files are supported.")

    file_bytes = await logo.read(MAX_LOGO_SIZE_BYTES + 1)
    if not file_bytes:
        raise HTTPException(400, "Uploaded logo file is empty.")
    if len(file_bytes) > MAX_LOGO_SIZE_BYTES:
        raise HTTPException(400, "Logo file is too large. Keep it under 2 MB.")

    profile = get_global_company_profile(db)
    if not profile:
        profile = CRMCompanyProfile(
            name="Default Company",
            is_active=True,
            is_default=True,
        )
        db.add(profile)
        db.flush()

    filename = f"company-logo-{uuid4().hex}{ext}"
    file_path = COMPANY_LOGO_DIR / filename
    with open(file_path, "wb") as f:
        f.write(file_bytes)

    _delete_logo_file_if_local(profile.logo_url)

    stored_path = f"/uploads/company-logos/{filename}"
    profile.logo_url = stored_path
    profile.is_active = True
    profile.is_default = True
    db.query(CRMCompanyProfile).filter(CRMCompanyProfile.id != profile.id).update({"is_default": False})
    db.commit()

    return {
        "message": "Logo uploaded successfully",
        "logoUrl": _to_public_asset_url(request, stored_path),
    }

@app.put("/api/company-profile")
def update_company_profile(data: dict = Body(...), db: Session = Depends(get_crm_db)):
    profile = get_global_company_profile(db)
    if not profile:
        profile = CRMCompanyProfile(
            name="Default Company",
            is_active=True,
            is_default=True,
        )
        db.add(profile)
        db.flush()

    if "name" in data:
        name = str(data.get("name") or "").strip()
        if not name:
            raise HTTPException(400, "Company name is required")
        profile.name = name

    if "address" in data: profile.address = data.get("address")
    if "phone" in data: profile.phone = data.get("phone")
    if "email" in data: profile.email = data.get("email")
    if "website" in data: profile.website = data.get("website")
    if "logoUrl" in data:
        new_logo_url = _normalize_logo_storage_url(data.get("logoUrl"))
        existing_logo_url = _normalize_logo_storage_url(profile.logo_url)
        if new_logo_url != existing_logo_url:
            _delete_logo_file_if_local(profile.logo_url)
        profile.logo_url = new_logo_url

    profile.is_active = True
    profile.is_default = True
    db.query(CRMCompanyProfile).filter(CRMCompanyProfile.id != profile.id).update({"is_default": False})
    db.commit()
    return {"message": "Company profile updated", "id": profile.id}

# Leads
@app.get("/api/leads")
def get_leads(db: Session = Depends(get_crm_db)):
    leads = db.query(CRMLead).order_by(CRMLead.created_at.desc()).all()
    return [{
        "id": l.id, "name": l.name, "jobTitle": l.job_title, "company": l.company,
        "companyAddress": l.company_address, "pincode": l.pincode,
        "email": l.email, "phone": l.phone, "leadStatus": l.lead_status,
        "leadSource": l.lead_source, "campaignId": l.campaign_id,
        "pipelineId": l.workflow_pipeline_id,
        "campaignName": (db.query(CRMCampaign).get(l.campaign_id).name if l.campaign_id else None),
        "type": l.type, "assignedTo": l.assigned_to,
        "description": l.description, "createdAt": l.created_at.isoformat(),
        "updatedAt": l.updated_at.isoformat(), "is_active": l.is_active
    } for l in leads]

@app.post("/api/leads")
def add_lead(background_tasks: BackgroundTasks, data: dict = Body(...), db: Session = Depends(get_crm_db), current_user_id: int = Depends(get_current_user)):
    campaign_id = None
    campaign_raw = data.get("campaignId")
    if campaign_raw not in (None, ""):
        try:
            campaign_id = int(campaign_raw)
        except Exception:
            campaign_id = None

    pipeline_id = data.get("pipelineId")
    try:
        pipeline_id = int(pipeline_id) if pipeline_id not in (None, "") else None
    except (TypeError, ValueError) as error:
        raise HTTPException(422, "Invalid pipeline ID") from error
    pipeline = get_pipeline_by_id(db, pipeline_id, "lead")
    l = CRMLead(
        name=data["name"], job_title=data.get("jobTitle"), company=data.get("company"),
        company_address=data.get("companyAddress"), pincode=data.get("pincode"),
        email=data.get("email"), phone=data.get("phone"), lead_status=data.get("leadStatus", "New"),
        lead_source=data.get("leadSource"), campaign_id=campaign_id,
        workflow_pipeline_id=pipeline.id if pipeline else None,
        type=data.get("type"), assigned_to=data.get("assignedTo"),
        description=data.get("description")
    )
    db.add(l)
    db.flush()
    enforce_lead_stage_transition(db, l, None)
    replace_custom_field_values(db, "lead", str(l.id), data.get("customFields", {}))
    db.commit()
    emit_webhook_event(db, "leads.created", {"id": l.id, "name": l.name, "email": l.email, "company": l.company, "leadStatus": l.lead_status}, background_tasks, owner_user_id=current_user_id)
    return {"message": "Lead added", "id": l.id}

@app.put("/api/leads/{id}")
def update_lead(id: int, background_tasks: BackgroundTasks, data: dict = Body(...), db: Session = Depends(get_crm_db), current_user_id: int = Depends(get_current_user)):
    l = db.query(CRMLead).get(id)
    if not l: raise HTTPException(404, "Lead not found")
    previous_stage = l.lead_status
    previous_pipeline_id = l.workflow_pipeline_id
    for k, v in data.items():
        key = k
        if k == "jobTitle": key = "job_title"
        elif k == "leadStatus": key = "lead_status"
        elif k == "leadSource": key = "lead_source"
        elif k == "campaignId":
            key = "campaign_id"
            if v in (None, ""):
                v = None
            else:
                try:
                    v = int(v)
                except Exception:
                    v = None
        elif k == "pipelineId":
            key = "workflow_pipeline_id"
            if v in (None, ""):
                v = None
            else:
                try:
                    v = int(v)
                except (TypeError, ValueError) as error:
                    raise HTTPException(422, "Invalid pipeline ID") from error
        elif k == "assignedTo": key = "assigned_to"
        elif k == "companyAddress": key = "company_address"
        if hasattr(l, key): setattr(l, key, v)
    enforce_lead_stage_transition(db, l, None if l.workflow_pipeline_id != previous_pipeline_id else previous_stage)
    if "customFields" in data:
        replace_custom_field_values(db, "lead", str(l.id), data.get("customFields") or {})
    db.commit()
    emit_webhook_event(db, "leads.updated", {"id": l.id, "name": l.name, "email": l.email, "company": l.company, "leadStatus": l.lead_status}, background_tasks, owner_user_id=current_user_id)
    return {"message": "Lead updated"}

@app.delete("/api/leads/{id}")
def delete_lead(id: int, background_tasks: BackgroundTasks, permanent: bool = False, db: Session = Depends(get_crm_db), current_user_id: int = Depends(get_current_user)):
    l = db.query(CRMLead).get(id)
    if not l:
        raise HTTPException(404, "Lead not found")

    linked_quotes = db.query(CRMQuotation).filter(CRMQuotation.lead_id == id).count()
    if linked_quotes > 0:
        raise HTTPException(
            409,
            f"Delete blocked: this lead is linked to {linked_quotes} quotation(s). Remove or reassign those quotations before deleting."
        )

    deleted_payload = {"id": l.id, "name": l.name, "email": l.email, "company": l.company}
    if permanent:
        db.delete(l)
    else:
        l.is_active = False
    db.commit()
    emit_webhook_event(db, "leads.deleted", deleted_payload, background_tasks, owner_user_id=current_user_id)
    return {"message": "Lead " + ("deleted permanently" if permanent else "soft deleted")}

# Lead Follow-ups
@app.get("/api/leads/{id}/followups")
def get_lead_followups(id: int, db: Session = Depends(get_crm_db)):
    lead = db.query(CRMLead).get(id)
    if not lead:
        raise HTTPException(404, "Lead not found")
    follow_ups = db.query(CRMLeadFollowUp).filter(CRMLeadFollowUp.lead_id == id).order_by(CRMLeadFollowUp.follow_up_date.desc()).all()
    return [{
        "id": f.id,
        "leadId": f.lead_id,
        "activityType": f.activity_type,
        "followUpDate": f.follow_up_date.isoformat() if f.follow_up_date else None,
        "notes": f.notes,
        "nextFollowUpDate": f.next_follow_up_date.isoformat() if f.next_follow_up_date else None,
        "createdAt": f.created_at.isoformat() if f.created_at else None
    } for f in follow_ups]

@app.post("/api/leads/{id}/followups")
def add_lead_followup(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    lead = db.query(CRMLead).get(id)
    if not lead:
        raise HTTPException(404, "Lead not found")
    
    # Parse dates if provided, else default to utcnow
    fu_date = None
    if data.get("followUpDate"):
        try:
            fu_date = datetime.datetime.fromisoformat(data["followUpDate"].replace("Z", "+00:00"))
        except Exception:
            fu_date = datetime.datetime.utcnow()
    else:
        fu_date = datetime.datetime.utcnow()
        
    next_fu_date = None
    if data.get("nextFollowUpDate"):
        try:
            next_fu_date = datetime.datetime.fromisoformat(data["nextFollowUpDate"].replace("Z", "+00:00"))
        except Exception:
            pass

    f = CRMLeadFollowUp(
        lead_id=id,
        entity_type="lead",
        record_id=str(id),
        activity_type=data.get("activityType", "Call"),
        follow_up_date=fu_date,
        notes=data.get("notes"),
        next_follow_up_date=next_fu_date
    )
    db.add(f)
    db.commit()
    return {"message": "Follow-up added", "id": f.id}

@app.delete("/api/leads/followups/{followup_id}")
def delete_lead_followup(followup_id: int, db: Session = Depends(get_crm_db)):
    f = db.query(CRMLeadFollowUp).get(followup_id)
    if not f:
        raise HTTPException(404, "Follow-up activity not found")
    db.delete(f)
    db.commit()
    return {"message": "Follow-up activity deleted"}

@app.get("/api/tasks/upcoming")
def get_upcoming_tasks(db: Session = Depends(get_crm_db)):
    """Fetch all incomplete record activities with reminders."""
    follow_ups = db.query(CRMLeadFollowUp).filter(
        CRMLeadFollowUp.next_follow_up_date.isnot(None),
        CRMLeadFollowUp.is_completed.is_(False),
    ).order_by(CRMLeadFollowUp.next_follow_up_date.asc()).all()
    result = []
    for activity in follow_ups:
        lead_name = activity.lead.name if activity.lead else ""
        company = activity.lead.company if activity.lead else ""
        record_label = lead_name or "Record"
        if activity.entity_type == "campaign":
            record = db.query(CRMCampaign).get(int(activity.record_id or 0))
            record_label = record.name if record else "Campaign"
        elif activity.entity_type == "quotation":
            record = db.query(CRMQuotation).get(int(activity.record_id or 0))
            record_label = record.quote_number if record else "Quotation"
        elif activity.entity_type == "sales_order":
            record = db.query(CRMSalesOrder).get(int(activity.record_id or 0))
            record_label = record.sales_order_number if record else "Sales order"
        elif activity.entity_type == "invoice":
            record = db.query(CRMInvoice).get(int(activity.record_id or 0))
            record_label = record.invoice_number if record else "Invoice"
        result.append({
            "id": activity.id,
            "leadId": activity.lead_id,
            "entityType": activity.entity_type,
            "recordId": activity.record_id,
            "recordLabel": record_label,
            "leadName": lead_name or record_label,
            "leadCompany": company,
            "activityType": activity.activity_type,
            "assignedTo": activity.assigned_to,
            "isCompleted": bool(activity.is_completed),
            "notes": activity.notes,
            "nextFollowUpDate": activity.next_follow_up_date.isoformat() if activity.next_follow_up_date else None,
            "createdAt": activity.created_at.isoformat() if activity.created_at else None,
        })
    return result

# Quotations
@app.get("/api/quotations")
def get_quotations(db: Session = Depends(get_crm_db)):
    quotes = db.query(CRMQuotation).order_by(CRMQuotation.created_at.desc()).all()
    res = []
    for q in quotes:
        lead = db.query(CRMLead).get(q.lead_id)
        camp = db.query(CRMCampaign).get(q.campaign_id) if q.campaign_id else None
        res.append({
            "id": q.id, "quoteNumber": q.quote_number, "lead": lead.name if lead else None,
            "campaign": camp.name if camp else None, "status": q.status,
            "referenceNumber": q.reference_number, "name": q.name or "Enterprise Proposal",
            "total": q.total, "createdAt": q.created_at.isoformat(), "is_active": q.is_active
        })
    return res

@app.get("/api/quotations/{id}")
def get_single_quote(id: int, request: Request, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quote not found")
    lead = db.query(CRMLead).get(q.lead_id)
    camp = db.query(CRMCampaign).get(q.campaign_id) if q.campaign_id else None
    company_profile = get_global_company_profile(db)
    preview_meta = _parse_preview_meta(q.preview_meta)
    return {
        "id": q.id, "quoteNumber": q.quote_number, "leadId": q.lead_id,
        "leadName": lead.name if lead else None, "campaignId": q.campaign_id,
        "companyProfile": {
            "id": company_profile.id,
            "name": company_profile.name,
            "address": company_profile.address,
            "phone": company_profile.phone,
            "email": company_profile.email,
            "website": company_profile.website,
            "logoUrl": _to_public_asset_url(request, company_profile.logo_url),
            "is_default": company_profile.is_default,
        } if company_profile else None,
        "campaignName": camp.name if camp else None, "status": q.status,
        "subtotal": q.subtotal, "tax": q.tax, "discount": q.discount, "total": q.total,
        "validFrom": q.valid_from, "validTo": q.valid_to, "notes": q.notes, "createdAt": q.created_at.isoformat(),
        "referenceNumber": q.reference_number, "name": q.name or "Enterprise Proposal",
        "shippingAddress": q.shipping_address, "contactPerson": q.contact_person,
        "previewMeta": preview_meta,
        **{key: preview_meta.get(key) for key in PREVIEW_META_KEYS},
        "versionNumber": q.version_number or 1,
        "versionLabel": f"v{q.version_number or 1}",
        "isCurrent": True,
        "items": [{
            "id": i.id, "name": i.name, "description": i.description,
            "quantity": i.quantity, "price": i.price, "total": i.total,
            "material_id": i.material_id, "bom_id": i.bom_id,
            "bom_type": i.bom_type,
            "characteristic_selections": json.loads(i.characteristic_selections) if i.characteristic_selections else {},
            "matched_variant_code": i.matched_variant_code
        } for i in q.items]
    }

@app.post("/api/quotations")
def create_quote(
    data: dict = Body(...),
    db: Session = Depends(get_crm_db),
    current_user_id: int = Depends(get_current_user)
):
    # Validate Lead ID
    lead_id_raw = data.get("leadId")
    if not lead_id_raw or str(lead_id_raw).strip() == "":
        raise HTTPException(400, "Lead is required")
    
    try:
        lead_id = int(lead_id_raw)
    except (ValueError, TypeError):
        raise HTTPException(400, f"Invalid Lead ID: {lead_id_raw}")

    # Process Campaign ID (Optional)
    campaign_id = None
    camp_id_raw = data.get("campaignId")
    if camp_id_raw and str(camp_id_raw).strip() != "":
        try:
            campaign_id = int(camp_id_raw)
        except (ValueError, TypeError):
            pass # Ignore invalid campaign ID
            
    q = CRMQuotation(
        quote_number=generate_crm_quote_number(db) + "-01",
        lead_id=lead_id,
        campaign_id=campaign_id,
        status="Draft", 
        name=data.get("name", "Enterprise Proposal"),
        valid_from=data.get("validFrom") if (data.get("validFrom") and str(data.get("validFrom")).strip() != "") else None,
        valid_to=data.get("validTo") if (data.get("validTo") and str(data.get("validTo")).strip() != "") else None,
        notes=data.get("notes") if data.get("notes") else None,
        reference_number=data.get("referenceNumber"),
        shipping_address=data.get("shippingAddress"),
        contact_person=data.get("contactPerson"),
        preview_meta=None,
        version_number=1
    )
    preview_meta = _extract_preview_meta_from_payload(data)
    if preview_meta:
        q.preview_meta = json.dumps(preview_meta)
    subtotal = 0
    for item in data.get("items", []):
        qty = float(item.get("quantity", 0))
        price = float(item.get("price", 0))
        lt = qty * price
        subtotal += lt
        
        # Extract BOM ID and Material ID, handling potential prefixes from frontend
        raw_bom_id = item.get("bom_id")
        clean_bom_id = None
        bom_type = None
        if isinstance(raw_bom_id, str):
            if str(raw_bom_id).strip() != "":
                if raw_bom_id.startswith("hdr_"): 
                    clean_bom_id = int(raw_bom_id.replace("hdr_", ""))
                    bom_type = "standard"
                elif raw_bom_id.startswith("smp_"): 
                    clean_bom_id = int(raw_bom_id.replace("smp_", ""))
                    bom_type = "hierarchical"
                elif raw_bom_id.startswith("sup_"):
                    clean_bom_id = int(raw_bom_id.replace("sup_", ""))
                    bom_type = "super"
                else:
                    try: clean_bom_id = int(raw_bom_id)
                    except: pass
        elif isinstance(raw_bom_id, int):
            clean_bom_id = raw_bom_id
            bom_type = item.get("bom_type", "standard")

        q.items.append(CRMQuotationItem(
            name=item.get("name", "Unnamed Item"), 
            description=item.get("description", ""),
            quantity=int(float(item.get("quantity", 1))), 
            price=float(item.get("price", 0)), 
            total=float(lt),
            material_id=int(item["material_id"]) if (item.get("material_id") and str(item["material_id"]).strip() != "") else None,
            bom_id=clean_bom_id,
            bom_type=bom_type,
            characteristic_selections=json.dumps(item.get("characteristic_selections", {})) if item.get("characteristic_selections") else None,
            matched_variant_code=item.get("matched_variant_code")
        ))
    tax_p = float(data.get("tax", 0))
    tax_a = (subtotal * tax_p) / 100
    disc = float(data.get("discount", 0))
    q.subtotal, q.tax, q.discount, q.total = subtotal, tax_p, disc, (subtotal + tax_a - disc)
    db.add(q)
    db.flush()
    replace_custom_field_values(db, "quotation", str(q.id), data.get("customFields", {}))
    
    # Save v1 version record
    items_list = []
    for item in q.items:
        items_list.append({
            "name": item.name,
            "description": item.description,
            "quantity": item.quantity,
            "price": item.price,
            "total": item.total,
            "material_id": item.material_id,
            "bom_id": item.bom_id,
            "bom_type": item.bom_type,
            "characteristic_selections": json.loads(item.characteristic_selections) if item.characteristic_selections else {},
            "matched_variant_code": item.matched_variant_code
        })
        
    v1 = CRMQuotationVersion(
        quotation_id=q.id,
        version_number=1,
        version_label="v1",
        status=q.status or "Draft",
        reference_number=q.reference_number,
        shipping_address=q.shipping_address,
        contact_person=q.contact_person,
        subtotal=q.subtotal or 0,
        tax=q.tax or 0,
        discount=q.discount or 0,
        total=q.total or 0,
        valid_from=q.valid_from,
        valid_to=q.valid_to,
        notes=q.notes,
        preview_meta=q.preview_meta,
        name=q.name,
        items_data=json.dumps(items_list),
        created_by=current_user_id,
        changes_summary="Initial Version"
    )
    db.add(v1)
    db.commit()
    return {"message": "Quotation created", "id": q.id, "quoteNumber": q.quote_number, "version": "v1"}

@app.put("/api/quotations/{id}")
def update_quote(
    id: int,
    data: dict = Body(...),
    db: Session = Depends(get_crm_db),
    current_user_id: int = Depends(get_current_user)
):
    print("DEBUG DATA RECEIVED:", data)
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quote not found")
    
    # Calculate next version number
    max_v = db.query(func.max(CRMQuotationVersion.version_number)).filter(CRMQuotationVersion.quotation_id == id).scalar() or 0
    next_v = max_v + 1
    
    # Retrieve previous version to generate changes summary / comparison
    latest_v = db.query(CRMQuotationVersion).filter(
        CRMQuotationVersion.quotation_id == id,
        CRMQuotationVersion.version_number == q.version_number
    ).first()

    # Determine if items/components changed
    items_changed = False
    if not latest_v:
        items_changed = True
    elif "items" in data:
        try:
            old_items = json.loads(latest_v.items_data) if latest_v.items_data else []
        except:
            old_items = []
        
        new_items_compare = []
        for item in data["items"]:
            raw_bom_id = item.get("bom_id") or item.get("bomId")
            clean_bom_id = None
            bom_type = None
            if isinstance(raw_bom_id, str):
                if str(raw_bom_id).strip() != "":
                    if raw_bom_id.startswith("hdr_"): 
                        clean_bom_id = int(raw_bom_id.replace("hdr_", ""))
                        bom_type = "standard"
                    elif raw_bom_id.startswith("smp_"): 
                        clean_bom_id = int(raw_bom_id.replace("smp_", ""))
                        bom_type = "hierarchical"
                    elif raw_bom_id.startswith("sup_"):
                        clean_bom_id = int(raw_bom_id.replace("sup_", ""))
                        bom_type = "super"
                    else:
                        try: clean_bom_id = int(raw_bom_id)
                        except: pass
            elif isinstance(raw_bom_id, int):
                clean_bom_id = raw_bom_id
                bom_type = item.get("bom_type") or item.get("bomType") or "standard"

            new_items_compare.append({
                "name": item.get("name", "Unnamed Item"),
                "description": item.get("description", ""),
                "quantity": int(float(item.get("quantity", 1))),
                "price": float(item.get("price", 0)),
                "material_id": int(item["material_id"]) if (item.get("material_id") and str(item["material_id"]).strip() != "") else None,
                "bom_id": clean_bom_id,
                "bom_type": bom_type,
                "characteristic_selections": item.get("characteristic_selections") or {},
                "matched_variant_code": item.get("matched_variant_code")
            })

        if len(old_items) != len(new_items_compare):
            items_changed = True
        else:
            for old_i, new_i in zip(old_items, new_items_compare):
                old_char = old_i.get("characteristic_selections") or {}
                new_char = new_i.get("characteristic_selections") or {}
                if (old_i.get("name") != new_i.get("name") or
                    old_i.get("description") != new_i.get("description") or
                    old_i.get("quantity") != new_i.get("quantity") or
                    old_i.get("price") != new_i.get("price") or
                    old_i.get("material_id") != new_i.get("material_id") or
                    old_i.get("bom_id") != new_i.get("bom_id") or
                    old_i.get("bom_type") != new_i.get("bom_type") or
                    old_char != new_char or
                    old_i.get("matched_variant_code") != new_i.get("matched_variant_code")):
                    items_changed = True
                    break
    
    # Validate Lead ID
    lead_id_raw = data.get("leadId")
    if not lead_id_raw or str(lead_id_raw).strip() == "":
        raise HTTPException(400, "Lead is required")
    
    try:
        q.lead_id = int(lead_id_raw)
    except (ValueError, TypeError):
        raise HTTPException(400, f"Invalid Lead ID: {lead_id_raw}")

    # Process Campaign ID (Optional)
    campaign_id = None
    camp_id_raw = data.get("campaignId")
    if camp_id_raw and str(camp_id_raw).strip() != "":
        try:
            campaign_id = int(camp_id_raw)
        except (ValueError, TypeError):
            pass 
        q.campaign_id = campaign_id
    else:
        q.campaign_id = None

    q.valid_from = data.get("validFrom") if (data.get("validFrom") and str(data.get("validFrom")).strip() != "") else None
    q.valid_to = data.get("validTo") if (data.get("validTo") and str(data.get("validTo")).strip() != "") else None
    q.notes = data.get("notes") if data.get("notes") else None
    
    # Update Industrial Fields
    if "referenceNumber" in data: q.reference_number = data["referenceNumber"]
    if "shippingAddress" in data: q.shipping_address = data["shippingAddress"]
    if "contactPerson" in data: q.contact_person = data["contactPerson"]

    incoming_preview_meta = _extract_preview_meta_from_payload(data, _parse_preview_meta(q.preview_meta))
    if "previewMeta" in data or any(key in data for key in PREVIEW_META_KEYS):
        q.preview_meta = json.dumps(incoming_preview_meta) if incoming_preview_meta else None
    
    if "status" in data: q.status = data["status"]
    if "name" in data: q.name = data["name"]
    if "tax" in data: q.tax = float(data["tax"])
    if "discount" in data: q.discount = float(data["discount"])
    
    target_version = q.version_number
    if items_changed:
        target_version = next_v
        q.version_number = target_version
        
        # Update quote number with new version suffix
        if q.quote_number:
            parts = q.quote_number.split("-")
            if len(parts) >= 4:
                base_number = "-".join(parts[:3])
            else:
                base_number = "-".join(parts)
        else:
            base_number = ""
        q.quote_number = f"{base_number}-{str(target_version).zfill(2)}"
    
    if "items" in data:
        # Clear existing items and re-add
        for item in q.items: db.delete(item)
        q.items = []
        subtotal = 0
        for item in data["items"]:
            qty = float(item.get("quantity", 0))
            price = float(item.get("price", 0))
            lt = qty * price
            subtotal += lt
            
            raw_bom_id = item.get("bom_id")
            clean_bom_id = None
            bom_type = None
            if isinstance(raw_bom_id, str):
                if str(raw_bom_id).strip() != "":
                    if raw_bom_id.startswith("hdr_"): 
                        clean_bom_id = int(raw_bom_id.replace("hdr_", ""))
                        bom_type = "standard"
                    elif raw_bom_id.startswith("smp_"): 
                        clean_bom_id = int(raw_bom_id.replace("smp_", ""))
                        bom_type = "hierarchical"
                    elif raw_bom_id.startswith("sup_"):
                        clean_bom_id = int(raw_bom_id.replace("sup_", ""))
                        bom_type = "super"
                    else:
                        try: clean_bom_id = int(raw_bom_id)
                        except: pass
            elif isinstance(raw_bom_id, int):
                clean_bom_id = raw_bom_id
                bom_type = item.get("bom_type", "standard")

            q.items.append(CRMQuotationItem(
                name=item.get("name", "Unnamed Item"), 
                description=item.get("description", ""),
                quantity=int(float(item.get("quantity", 1))), 
                price=float(item.get("price", 0)), 
                total=float(lt),
                material_id=int(item["material_id"]) if (item.get("material_id") and str(item["material_id"]).strip() != "") else None,
                bom_id=clean_bom_id,
                bom_type=bom_type,
                characteristic_selections=json.dumps(item.get("characteristic_selections", {})) if item.get("characteristic_selections") else None,
                matched_variant_code=item.get("matched_variant_code")
            ))
        q.subtotal = subtotal
        tax_a = (subtotal * q.tax) / 100
        q.total = subtotal + tax_a - q.discount

    if "customFields" in data:
        replace_custom_field_values(db, "quotation", str(q.id), data.get("customFields") or {})
        
    db.flush()  # Flush so q.items and other fields are populated
    
    # Save/update version record
    items_list = []
    for item in q.items:
        items_list.append({
            "name": item.name,
            "description": item.description,
            "quantity": item.quantity,
            "price": item.price,
            "total": item.total,
            "material_id": item.material_id,
            "bom_id": item.bom_id,
            "bom_type": item.bom_type,
            "characteristic_selections": json.loads(item.characteristic_selections) if item.characteristic_selections else {},
            "matched_variant_code": item.matched_variant_code
        })

    if items_changed:
        changes_summary = "Updated details"
        if latest_v:
            new_data_for_compare = {
                "status": q.status,
                "name": q.name,
                "reference_number": q.reference_number,
                "shipping_address": q.shipping_address,
                "contact_person": q.contact_person,
                "subtotal": q.subtotal,
                "tax": q.tax,
                "discount": q.discount,
                "total": q.total,
                "valid_from": q.valid_from,
                "valid_to": q.valid_to,
                "notes": q.notes,
                "items": items_list
            }
            changes_summary = generate_changes_summary(latest_v, new_data_for_compare, db)

        new_v_record = CRMQuotationVersion(
            quotation_id=q.id,
            version_number=target_version,
            version_label=f"v{target_version}",
            status=q.status or "Draft",
            name=q.name,
            reference_number=q.reference_number,
            shipping_address=q.shipping_address,
            contact_person=q.contact_person,
            subtotal=q.subtotal or 0,
            tax=q.tax or 0,
            discount=q.discount or 0,
            total=q.total or 0,
            valid_from=q.valid_from,
            valid_to=q.valid_to,
            notes=q.notes,
            preview_meta=q.preview_meta,
            items_data=json.dumps(items_list),
            created_by=current_user_id,
            changes_summary=changes_summary
        )
        db.add(new_v_record)
    else:
        if latest_v:
            latest_v.status = q.status or "Draft"
            latest_v.name = q.name
            latest_v.reference_number = q.reference_number
            latest_v.shipping_address = q.shipping_address
            latest_v.contact_person = q.contact_person
            latest_v.subtotal = q.subtotal or 0
            latest_v.tax = q.tax or 0
            latest_v.discount = q.discount or 0
            latest_v.total = q.total or 0
            latest_v.valid_from = q.valid_from
            latest_v.valid_to = q.valid_to
            latest_v.notes = q.notes
            latest_v.preview_meta = q.preview_meta
            latest_v.items_data = json.dumps(items_list)

    db.commit()
    return {"message": "Quotation updated", "version": f"v{q.version_number}"}

@app.delete("/api/quotations/{id}")
def delete_quotation(id: int, permanent: bool = False, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quotation not found")

    linked_invoice = db.query(CRMInvoice).filter(CRMInvoice.quotation_id == q.id).first()
    if linked_invoice:
        raise HTTPException(
            409,
            f"Delete blocked: this quotation is linked to invoice '{linked_invoice.invoice_number}'. Remove the linked invoice first."
        )

    if permanent:
        db.delete(q)
    else:
        q.is_active = False
    db.commit()
    return {"message": "Quotation " + ("deleted permanently" if permanent else "soft deleted")}

@app.patch("/api/quotations/{id}/restore")
def restore_quotation(id: int, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quotation not found")
    q.is_active = True
    db.commit()
    return {"message": "Quotation restored"}

@app.patch("/api/quotations/{id}/status")
def update_quotation_status(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quotation not found")
    if "status" in data:
        q.status = data["status"]
        db.commit()
    return {"message": "Status updated"}

# Versions API
@app.get("/api/quotations/{id}/versions")
def get_quotation_versions(id: int, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q:
        raise HTTPException(404, "Quotation not found")
    versions = db.query(CRMQuotationVersion).filter(
        CRMQuotationVersion.quotation_id == id
    ).order_by(CRMQuotationVersion.version_number.desc()).all()
    
    result = []
    for v in versions:
        creator_name = "System"
        if v.creator:
            creator_name = v.creator.full_name or v.creator.email
        
        is_current = (v.version_number == q.version_number)
        result.append({
            "id": v.id,
            "versionNumber": v.version_number,
            "versionLabel": v.version_label,
            "status": "Current" if is_current else "Archived",
            "createdAt": v.created_at.isoformat(),
            "createdBy": creator_name,
            "changesSummary": v.changes_summary or "",
            "total": v.total
        })
    return result

@app.get("/api/quotations/{id}/versions/{version_number}")
def get_specific_version(id: int, version_number: int, request: Request, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q:
        raise HTTPException(404, "Quotation not found")
    
    v = db.query(CRMQuotationVersion).filter(
        CRMQuotationVersion.quotation_id == id,
        CRMQuotationVersion.version_number == version_number
    ).first()
    if not v:
        raise HTTPException(404, f"Version {version_number} not found for this quotation")
    
    lead = db.query(CRMLead).get(q.lead_id)
    camp = db.query(CRMCampaign).get(q.campaign_id) if q.campaign_id else None
    company_profile = get_global_company_profile(db)
    
    # Load items from JSON snapshot
    items = json.loads(v.items_data) if v.items_data else []
    
    preview_meta = _parse_preview_meta(v.preview_meta)
    
    return {
        "id": q.id,
        "quoteNumber": q.quote_number,
        "leadId": q.lead_id,
        "leadName": lead.name if lead else None,
        "campaignId": q.campaign_id,
        "companyProfile": {
            "id": company_profile.id,
            "name": company_profile.name,
            "address": company_profile.address,
            "phone": company_profile.phone,
            "email": company_profile.email,
            "website": company_profile.website,
            "logoUrl": _to_public_asset_url(request, company_profile.logo_url),
            "is_default": company_profile.is_default,
        } if company_profile else None,
        "campaignName": camp.name if camp else None,
        "status": v.status,
        "subtotal": v.subtotal,
        "tax": v.tax,
        "discount": v.discount,
        "total": v.total,
        "validFrom": v.valid_from,
        "validTo": v.valid_to,
        "notes": v.notes,
        "createdAt": v.created_at.isoformat(),
        "referenceNumber": v.reference_number,
        "name": v.name or "Enterprise Proposal",
        "shippingAddress": v.shipping_address,
        "contactPerson": v.contact_person,
        "previewMeta": preview_meta,
        **{key: preview_meta.get(key) for key in PREVIEW_META_KEYS},
        "items": items,
        "versionNumber": v.version_number,
        "versionLabel": v.version_label,
        "isCurrent": (v.version_number == q.version_number)
    }

@app.post("/api/quotations/{id}/versions/{version_number}/restore")
def restore_version(
    id: int,
    version_number: int,
    db: Session = Depends(get_crm_db),
    current_user_id: int = Depends(get_current_user)
):
    q = db.query(CRMQuotation).get(id)
    if not q:
        raise HTTPException(404, "Quotation not found")
    
    v = db.query(CRMQuotationVersion).filter(
        CRMQuotationVersion.quotation_id == id,
        CRMQuotationVersion.version_number == version_number
    ).first()
    if not v:
        raise HTTPException(404, f"Version {version_number} not found for this quotation")
    
    # Calculate next version number
    max_v = db.query(func.max(CRMQuotationVersion.version_number)).filter(CRMQuotationVersion.quotation_id == id).scalar() or 0
    next_v = max_v + 1
    
    # Restore parent quote fields
    q.status = v.status
    q.name = v.name
    q.reference_number = v.reference_number
    q.shipping_address = v.shipping_address
    q.contact_person = v.contact_person
    q.subtotal = v.subtotal
    q.tax = v.tax
    q.discount = v.discount
    q.total = v.total
    q.valid_from = v.valid_from
    q.valid_to = v.valid_to
    q.notes = v.notes
    q.preview_meta = v.preview_meta
    q.version_number = next_v
    
    # Update quote number with new version suffix
    if q.quote_number:
        parts = q.quote_number.split("-")
        if len(parts) >= 4:
            base_number = "-".join(parts[:3])
        else:
            base_number = "-".join(parts)
    else:
        base_number = ""
    q.quote_number = f"{base_number}-{str(next_v).zfill(2)}"
    
    # Delete current items and restore from snapshot
    for item in q.items:
        db.delete(item)
    q.items = []
    
    items_list = json.loads(v.items_data) if v.items_data else []
    for item in items_list:
        q.items.append(CRMQuotationItem(
            name=item.get("name", "Unnamed Item"), 
            description=item.get("description", ""),
            quantity=int(item.get("quantity", 1)), 
            price=float(item.get("price", 0)), 
            total=float(item.get("total", 0)),
            material_id=item.get("material_id"),
            bom_id=item.get("bom_id"),
            bom_type=item.get("bom_type"),
            characteristic_selections=json.dumps(item.get("characteristic_selections", {})) if item.get("characteristic_selections") else None,
            matched_variant_code=item.get("matched_variant_code")
        ))
        
    # Save restored version in CRMQuotationVersion
    restored_v = CRMQuotationVersion(
        quotation_id=q.id,
        version_number=next_v,
        version_label=f"v{next_v}",
        status=q.status or "Draft",
        name=q.name,
        reference_number=q.reference_number,
        shipping_address=q.shipping_address,
        contact_person=q.contact_person,
        subtotal=q.subtotal or 0,
        tax=q.tax or 0,
        discount=q.discount or 0,
        total=q.total or 0,
        valid_from=q.valid_from,
        valid_to=q.valid_to,
        notes=q.notes,
        preview_meta=q.preview_meta,
        items_data=v.items_data,
        created_by=current_user_id,
        changes_summary=f"Restored from version {v.version_label}"
    )
    db.add(restored_v)
    db.commit()
    return {"message": f"Restored quotation to version {v.version_label} (new version is {restored_v.version_label})"}

@app.delete("/api/quotations/{id}/versions/{version_number}")
def delete_quotation_version(
    id: int,
    version_number: int,
    db: Session = Depends(get_crm_db),
    current_user_id: int = Depends(get_current_user)
):
    q = db.query(CRMQuotation).get(id)
    if not q:
        raise HTTPException(404, "Quotation not found")
    
    v = db.query(CRMQuotationVersion).filter(
        CRMQuotationVersion.quotation_id == id,
        CRMQuotationVersion.version_number == version_number
    ).first()
    if not v:
        raise HTTPException(404, f"Version {version_number} not found for this quotation")
    
    if q.version_number == version_number:
        raise HTTPException(400, "Cannot delete the current active version of the quotation.")
    
    db.delete(v)
    db.commit()
    return {"message": f"Version {version_number} deleted successfully"}

# PDF Generator (converted from Flask send_file)
@app.get("/api/quotations/{id}/pdf")
def get_quote_pdf(id: int, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quote not found")
    lead = db.query(CRMLead).get(q.lead_id)
    preview_meta = _parse_preview_meta(q.preview_meta)
    company_profile = get_global_company_profile(db)
    
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.5*inch, bottomMargin=0.5*inch, leftMargin=0.75*inch, rightMargin=0.75*inch)
    elements = []
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=24, textColor=colors.HexColor('#1e40af'), spaceAfter=30)
    header_style = ParagraphStyle('Header', parent=styles['Heading2'], fontSize=14, textColor=colors.HexColor('#334155'), spaceAfter=12)
    
    # Main Document Header
    preview_for_company = str(preview_meta.get("previewForCompany") or "").replace("For,", "").strip()
    header_company_name = (
        preview_meta.get("previewFooterCompany")
        or preview_for_company
        or (company_profile.name if company_profile else None)
        or "YOUR COMPANY NAME"
    )
    header_company_address = (
        preview_meta.get("previewFooterAddress")
        or (company_profile.address if company_profile else None)
        or "Set company address in Admin > Configuration > Company Profiles"
    )
    header_contact_line = (
        preview_meta.get("previewFooterContact")
        or " | ".join([v for v in [
            company_profile.phone if company_profile else None,
            company_profile.email if company_profile else None,
            company_profile.website if company_profile else None
        ] if v]) 
        or ""
    )
    logo_img = build_logo_image(company_profile.logo_url if company_profile else None)
    header_text = [
        Paragraph(xml_escape(str(header_company_name)), title_style),
        Paragraph(xml_escape(str(header_company_address)), styles['Normal']),
    ]
    if header_contact_line:
        header_text.append(Paragraph(xml_escape(str(header_contact_line)), styles['Normal']))

    if logo_img:
        header_table = Table([[header_text, logo_img]], colWidths=[(A4[0] - 1.5 * inch) - 1.2 * inch, 1.2 * inch])
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
        ]))
        elements.append(header_table)
    else:
        elements.extend(header_text)
    elements.append(Spacer(1, 0.4*inch))
    
    # Grid for Top Section (Client Info and Commercial Terms)
    col_width = (A4[0] - 1.5*inch) / 2
    
    # Left Column: Client Data
    client_paras = [Paragraph("CLIENT INFORMATION", header_style)]
    preview_client_name = preview_meta.get("previewClientName")
    preview_client_phone = preview_meta.get("previewClientPhone")
    client_name = preview_client_name or (lead.company if lead and lead.company else (lead.name if lead else ""))
    client_phone = preview_client_phone or (lead.phone if lead else None)
    client_address = q.shipping_address or (lead.company_address if lead else None)

    if lead:
        client_paras.append(Paragraph(f"<b>To:</b> {xml_escape(str(lead.name))}", styles['Normal']))
        if client_name: client_paras.append(Paragraph(f"<b>Company:</b> {xml_escape(str(client_name))}", styles['Normal']))
        if q.contact_person: client_paras.append(Paragraph(f"<b>Attn:</b> {xml_escape(str(q.contact_person))}", styles['Normal']))
        if lead.email: client_paras.append(Paragraph(f"<b>Email:</b> {xml_escape(str(lead.email))}", styles['Normal']))
        if client_phone: client_paras.append(Paragraph(f"<b>Phone:</b> {xml_escape(str(client_phone))}", styles['Normal']))
        if client_address: client_paras.append(Paragraph(f"<b>Address:</b> {xml_escape(str(client_address))}", styles['Normal']))
    
    # Right Column: Quote Meta & Terms
    terms_paras = [Paragraph("QUOTATION DETAILS", header_style)]
    terms_paras.append(Paragraph(f"<b>Quote #:</b> {q.quote_number}", styles['Normal']))
    terms_paras.append(Paragraph(f"<b>Date:</b> {q.created_at.strftime('%B %d, %Y')}", styles['Normal']))
    if q.reference_number: terms_paras.append(Paragraph(f"<b>Ref:</b> {q.reference_number}", styles['Normal']))
    if q.valid_from: terms_paras.append(Paragraph(f"<b>Valid From:</b> {q.valid_from}", styles['Normal']))
    if q.valid_to: terms_paras.append(Paragraph(f"<b>Valid To:</b> {q.valid_to}", styles['Normal']))
    terms_paras.append(Paragraph(f"<b>GST:</b> {q.tax}% {xml_escape(str(preview_meta.get('previewGstTerm') or 'will be levied extra on the above price.'))}", styles['Normal']))
    terms_paras.append(Paragraph(f"<b>Shipping:</b> {xml_escape(str(preview_meta.get('previewShippingTerm') or 'Transport cost included.'))}", styles['Normal']))
    terms_paras.append(Paragraph(f"<b>Payment:</b> {xml_escape(str(preview_meta.get('previewPaymentTerm') or '100% advance payment against confirmed order.'))}", styles['Normal']))
    terms_paras.append(Paragraph(f"<b>Delivery:</b> {xml_escape(str(preview_meta.get('previewDeliveryTerm') or ((f'On or before {q.valid_to}') if q.valid_to else '30-35 days after artwork confirmation.')))}", styles['Normal']))

    # Layout Top Section as a Table
    top_table = Table([[client_paras, terms_paras]], colWidths=[col_width, col_width])
    top_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('LEFTPADDING', (0,0), (-1,-1), 0),
        ('RIGHTPADDING', (0,0), (-1,-1), 0),
    ]))
    elements.append(top_table)
    elements.append(Spacer(1, 0.4*inch))

    # Line Items Table
    table_data = [["Item", "Description", "Qty", "Price", "Total"]]
    for item in q.items:
        table_data.append([
            Paragraph(item.name, styles['Normal']), 
            Paragraph(item.description or "-", styles['Normal']), 
            str(item.quantity), 
            f"INR {item.price:,.2f}", 
            f"INR {item.total:,.2f}"
        ])
    
    # Empty rows for padding
    for _ in range(3): table_data.append(["", "", "", "", ""])

    # Summary rows
    table_data.append(["", "", "", "Subtotal:", f"INR {q.subtotal:,.2f}"])
    tax_amt = (q.subtotal * q.tax) / 100
    table_data.append(["", "", "", f"Tax ({q.tax}%):", f"INR {tax_amt:,.2f}"])
    table_data.append(["", "", "", "TOTAL AMOUNT:", f"INR {q.total:,.2f}"])
    
    item_table = Table(table_data, colWidths=[1.8*inch, 2.2*inch, 0.6*inch, 1.2*inch, 1.2*inch], repeatRows=1)
    item_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 10),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('GRID', (0, 0), (-1, -4), 0.5, colors.HexColor('#cbd5e1')),
        ('ALIGN', (2, 0), (-1, -1), 'RIGHT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        # Styling summary rows
        ('FONTNAME', (3, -3), (-1, -1), 'Helvetica-Bold'),
        ('LINEABOVE', (3, -1), (-1, -1), 1, colors.black),
    ]))
    elements.append(item_table)
    
    if q.notes:
        elements.append(Spacer(1, 0.4*inch))
        elements.append(Paragraph("TERMS & SPECIAL NOTES", header_style))
        elements.append(Paragraph(xml_escape(str(q.notes)), styles['Normal']))

    preview_closing_note = preview_meta.get("previewClosingNote")
    if preview_closing_note:
        elements.append(Spacer(1, 0.2*inch))
        elements.append(Paragraph(xml_escape(str(preview_closing_note)), styles['Normal']))

    doc.build(elements)
    pdf_out = buffer.getvalue()
    buffer.close()
    return StreamingResponse(BytesIO(pdf_out), media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=Quote_{q.quote_number}.pdf"})

@app.post("/api/quotations/{id}/convert")
def convert_to_invoice(id: int, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q:
        raise HTTPException(404, "Quote not found")

    quote_status = str(q.status or "").strip().lower()
    if quote_status not in {"accepted", "approved"}:
        raise HTTPException(400, "Only accepted quotes can be converted")

    # Idempotent behavior: if already converted, return existing invoice instead of failing.
    existing_invoice = db.query(CRMInvoice).filter(
        CRMInvoice.quotation_id == q.id
    ).order_by(CRMInvoice.created_at.desc()).first()
    if existing_invoice:
        return {
            "message": "Invoice already exists for this quotation",
            "invoiceNumber": existing_invoice.invoice_number,
            "invoiceId": existing_invoice.id,
            "alreadyExists": True
        }

    # Create invoice with retry-safe number generation.
    for _ in range(3):
        inv = CRMInvoice(
            invoice_number=generate_crm_invoice_number(db),
            quotation_id=q.id,
            total=q.total
        )
        db.add(inv)
        try:
            db.commit()
            db.refresh(inv)
            return {
                "message": "Converted to invoice",
                "invoiceNumber": inv.invoice_number,
                "invoiceId": inv.id,
                "alreadyExists": False
            }
        except IntegrityError:
            db.rollback()
            continue

    raise HTTPException(500, "Could not generate a unique invoice number. Please retry.")

# Sales Orders
@app.get("/api/sales-orders")
def get_sales_orders(db: Session = Depends(get_crm_db)):
    orders = db.query(CRMSalesOrder).order_by(CRMSalesOrder.created_at.desc()).all()
    res = []
    for o in orders:
        lead = db.query(CRMLead).get(o.lead_id)
        q = db.query(CRMQuotation).get(o.quotation_id) if o.quotation_id else None
        res.append({
            "id": o.id,
            "salesOrderNumber": o.sales_order_number,
            "quoteNumber": q.quote_number if q else None,
            "quotationId": o.quotation_id,
            "leadName": lead.name if lead else None,
            "leadId": o.lead_id,
            "orderType": o.order_type,
            "purchaseOrderNumber": o.purchase_order_number,
            "purchaseOrderDate": o.purchase_order_date,
            "requestedDeliveryDate": o.requested_delivery_date,
            "paymentTerms": o.payment_terms,
            "incoterms": o.incoterms,
            "salesOrganization": o.sales_organization,
            "distributionChannel": o.distribution_channel,
            "division": o.division,
            "status": o.status,
            "total": o.total,
            "createdAt": o.created_at.isoformat()
        })
    return res

@app.get("/api/sales-orders/{id}")
def get_single_sales_order(id: int, request: Request, db: Session = Depends(get_crm_db)):
    o = db.query(CRMSalesOrder).get(id)
    if not o:
        raise HTTPException(404, "Sales order not found")
    lead = db.query(CRMLead).get(o.lead_id)
    q = db.query(CRMQuotation).get(o.quotation_id) if o.quotation_id else None
    company_profile = get_global_company_profile(db)
    
    return {
        "id": o.id,
        "salesOrderNumber": o.sales_order_number,
        "quotationId": o.quotation_id,
        "quoteNumber": q.quote_number if q else None,
        "leadId": o.lead_id,
        "leadName": lead.name if lead else None,
        "companyProfile": {
            "id": company_profile.id,
            "name": company_profile.name,
            "address": company_profile.address,
            "phone": company_profile.phone,
            "email": company_profile.email,
            "website": company_profile.website,
            "logoUrl": _to_public_asset_url(request, company_profile.logo_url),
        } if company_profile else None,
        "orderType": o.order_type,
        "purchaseOrderNumber": o.purchase_order_number,
        "purchaseOrderDate": o.purchase_order_date,
        "requestedDeliveryDate": o.requested_delivery_date,
        "paymentTerms": o.payment_terms,
        "incoterms": o.incoterms,
        "salesOrganization": o.sales_organization,
        "distributionChannel": o.distribution_channel,
        "division": o.division,
        "status": o.status,
        "shippingAddress": o.shipping_address,
        "contactPerson": o.contact_person,
        "subtotal": o.subtotal,
        "tax": o.tax,
        "discount": o.discount,
        "total": o.total,
        "notes": o.notes,
        "createdAt": o.created_at.isoformat(),
        "items": [{
            "id": i.id,
            "itemNumber": i.item_number,
            "name": i.name,
            "description": i.description,
            "quantity": i.quantity,
            "uom": i.uom,
            "price": i.price,
            "total": i.total,
            "material_id": i.material_id,
            "bom_id": i.bom_id,
            "bom_type": i.bom_type,
            "plant": i.plant,
            "shippingPoint": i.shipping_point,
            "characteristic_selections": json.loads(i.characteristic_selections) if i.characteristic_selections else {},
            "matched_variant_code": i.matched_variant_code
        } for i in o.items]
    }

@app.post("/api/sales-orders")
def create_sales_order(data: dict = Body(...), db: Session = Depends(get_crm_db)):
    lead_id_raw = data.get("leadId")
    if not lead_id_raw:
        raise HTTPException(400, "Lead is required")
    
    lead_id = int(lead_id_raw)
    so = CRMSalesOrder(
        sales_order_number=generate_crm_sales_order_number(db),
        quotation_id=data.get("quotationId"),
        lead_id=lead_id,
        order_type=data.get("orderType", "OR"),
        purchase_order_number=data.get("purchaseOrderNumber"),
        purchase_order_date=data.get("purchaseOrderDate"),
        requested_delivery_date=data.get("requestedDeliveryDate"),
        payment_terms=data.get("paymentTerms"),
        incoterms=data.get("incoterms"),
        sales_organization=data.get("salesOrganization", "SO01"),
        distribution_channel=data.get("distributionChannel", "WH"),
        division=data.get("division", "01"),
        status=data.get("status", "Open"),
        shipping_address=data.get("shippingAddress"),
        contact_person=data.get("contactPerson"),
        notes=data.get("notes"),
        subtotal=0,
        tax=float(data.get("tax", 0)),
        discount=float(data.get("discount", 0)),
        total=0
    )
    
    subtotal = 0
    for idx, item in enumerate(data.get("items", [])):
        qty = int(float(item.get("quantity", 1)))
        price = float(item.get("price", 0))
        lt = qty * price
        subtotal += lt
        
        so.items.append(CRMSalesOrderItem(
            item_number=(idx + 1) * 10,
            name=item.get("name", "Unnamed Item"),
            description=item.get("description", ""),
            quantity=qty,
            uom=item.get("uom", "PC"),
            price=price,
            total=lt,
            material_id=item.get("material_id") or item.get("materialId"),
            bom_id=item.get("bom_id") or item.get("bomId"),
            bom_type=item.get("bom_type") or item.get("bomType"),
            plant=item.get("plant", "PL01"),
            shipping_point=item.get("shippingPoint", "SP01"),
            characteristic_selections=json.dumps(item.get("characteristic_selections", {})) if item.get("characteristic_selections") else None,
            matched_variant_code=item.get("matched_variant_code")
        ))
        
    so.subtotal = subtotal
    tax_amt = (subtotal * so.tax) / 100
    so.total = subtotal + tax_amt - so.discount
    
    db.add(so)
    db.commit()
    db.refresh(so)

    try:
        from app.services.inventory_service import reserve_for_sales_order
        mat_reqs = {}
        for it in so.items:
            if it.material_id:
                mat_reqs[it.material_id] = mat_reqs.get(it.material_id, 0.0) + float(it.quantity or 0)
        if mat_reqs:
            reserve_for_sales_order(db, so.id, mat_reqs)
            db.commit()
    except Exception:
        pass

    return {"message": "Sales Order created", "id": so.id, "salesOrderNumber": so.sales_order_number}

@app.post("/api/quotations/{id}/convert-to-so")
def convert_quote_to_so(id: int, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q:
        raise HTTPException(404, "Quote not found")
        
    quote_status = str(q.status or "").strip().lower()
    if quote_status not in {"accepted", "approved"}:
        raise HTTPException(400, "Only accepted quotations can be converted to Sales Orders")
        
    existing_so = db.query(CRMSalesOrder).filter(CRMSalesOrder.quotation_id == q.id).first()
    if existing_so:
        return {
            "message": "Sales Order already exists for this quotation",
            "salesOrderNumber": existing_so.sales_order_number,
            "salesOrderId": existing_so.id,
            "alreadyExists": True
        }
        
    # Create SO
    so = CRMSalesOrder(
        sales_order_number=generate_crm_sales_order_number(db),
        quotation_id=q.id,
        lead_id=q.lead_id,
        order_type="OR",
        payment_terms=q.notes or "Net 30",
        shipping_address=q.shipping_address,
        contact_person=q.contact_person,
        subtotal=q.subtotal,
        tax=q.tax,
        discount=q.discount,
        total=q.total,
        status="Open",
        notes=q.notes
    )
    
    for idx, item in enumerate(q.items):
        so.items.append(CRMSalesOrderItem(
            item_number=(idx + 1) * 10,
            name=item.name,
            description=item.description,
            quantity=item.quantity,
            price=item.price,
            total=item.total,
            material_id=item.material_id,
            bom_id=item.bom_id,
            bom_type=item.bom_type,
            plant="PL01",
            shipping_point="SP01",
            characteristic_selections=item.characteristic_selections,
            matched_variant_code=item.matched_variant_code
        ))
        
    db.add(so)
    db.commit()
    db.refresh(so)
    return {
        "message": "Converted to Sales Order",
        "salesOrderNumber": so.sales_order_number,
        "salesOrderId": so.id,
        "alreadyExists": False
    }

@app.post("/api/sales-orders/{id}/convert-to-invoice")
def convert_so_to_invoice(id: int, db: Session = Depends(get_crm_db)):
    so = db.query(CRMSalesOrder).get(id)
    if not so:
        raise HTTPException(404, "Sales Order not found")
        
    existing_invoice = db.query(CRMInvoice).filter(CRMInvoice.sales_order_id == so.id).first()
    if existing_invoice:
        return {
            "message": "Invoice already exists for this Sales Order",
            "invoiceNumber": existing_invoice.invoice_number,
            "invoiceId": existing_invoice.id,
            "alreadyExists": True
        }
        
    for _ in range(3):
        inv = CRMInvoice(
            invoice_number=generate_crm_invoice_number(db),
            sales_order_id=so.id,
            quotation_id=so.quotation_id,
            total=so.total,
            status="Pending"
        )
        db.add(inv)
        try:
            db.commit()
            db.refresh(inv)
            
            # Update SO status
            so.status = "Completed"
            try:
                from app.services.inventory_service import deduct_for_sales_order
                deduct_for_sales_order(db, so.id)
            except Exception:
                pass
            db.commit()
            
            return {
                "message": "Converted to invoice",
                "invoiceNumber": inv.invoice_number,
                "invoiceId": inv.id,
                "alreadyExists": False
            }
        except IntegrityError:
            db.rollback()
            continue
            
    raise HTTPException(500, "Could not generate a unique invoice number. Please retry.")

@app.patch("/api/sales-orders/{id}/status")
def update_sales_order_status(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    so = db.query(CRMSalesOrder).get(id)
    if not so:
        raise HTTPException(404, "Sales order not found")
    if "status" in data:
        so.status = data["status"]
        db.commit()
    return {"message": "Status updated"}

@app.patch("/api/sales-orders/{id}")
def update_sales_order(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    so = db.query(CRMSalesOrder).get(id)
    if not so:
        raise HTTPException(404, "Sales order not found")
    
    if "orderType" in data:
        so.order_type = data["orderType"]
    if "requestedDeliveryDate" in data:
        so.requested_delivery_date = data["requestedDeliveryDate"]
    if "tax" in data:
        so.tax = float(data["tax"])
    if "discount" in data:
        so.discount = float(data["discount"])
    
    if "items" in data:
        for item_data in data["items"]:
            item_id = item_data.get("id")
            new_qty = item_data.get("quantity")
            if item_id is not None and new_qty is not None:
                # Find the line item
                for item in so.items:
                    if item.id == item_id:
                        item.quantity = int(new_qty)
                        item.total = item.quantity * item.price
                        break
                        
    # Recalculate totals
    subtotal = sum(item.total for item in so.items)
    so.subtotal = subtotal
    tax_amt = (subtotal * so.tax) / 100
    so.total = subtotal + tax_amt - so.discount
        
    db.commit()
    db.refresh(so)
    return {"message": "Sales order updated successfully"}

@app.delete("/api/sales-orders/{id}")
def delete_sales_order(id: int, db: Session = Depends(get_crm_db)):
    so = db.query(CRMSalesOrder).get(id)
    if not so:
        raise HTTPException(404, "Sales Order not found")
    
    linked_invoice = db.query(CRMInvoice).filter(CRMInvoice.sales_order_id == so.id).first()
    if linked_invoice:
        raise HTTPException(409, f"Delete blocked: this Sales Order is linked to invoice '{linked_invoice.invoice_number}'.")
        
    db.delete(so)
    db.commit()
    return {"message": "Sales Order deleted"}

@app.get("/api/sales-orders/{id}/pdf")
def get_sales_order_pdf(id: int, db: Session = Depends(get_crm_db)):
    so = db.query(CRMSalesOrder).get(id)
    if not so:
        raise HTTPException(404, "Sales Order not found")
    lead = db.query(CRMLead).get(so.lead_id)
    company_profile = get_global_company_profile(db)
    
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.5*inch, bottomMargin=0.5*inch, leftMargin=0.75*inch, rightMargin=0.75*inch)
    elements = []
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=22, textColor=colors.HexColor('#0f172a'), spaceAfter=20)
    header_style = ParagraphStyle('Header', parent=styles['Heading2'], fontSize=12, textColor=colors.HexColor('#334155'), spaceAfter=10)
    
    company_name = company_profile.name if company_profile else "YOUR COMPANY NAME"
    company_address = company_profile.address if company_profile and company_profile.address else "123 Business Street, City, State 12345"
    company_contact = " | ".join([v for v in [
        company_profile.phone if company_profile else None,
        company_profile.email if company_profile else None,
        company_profile.website if company_profile else None
    ] if v])

    elements.append(Paragraph("SAP STANDARD SALES ORDER", title_style))
    logo_img = build_logo_image(company_profile.logo_url if company_profile else None)
    header_text = [
        Paragraph(xml_escape(str(company_name)), styles['Heading3']),
        Paragraph(xml_escape(str(company_address)), styles['Normal']),
    ]
    if company_contact:
        header_text.append(Paragraph(xml_escape(str(company_contact)), styles['Normal']))

    if logo_img:
        header_table = Table([[header_text, logo_img]], colWidths=[(A4[0] - 1.5 * inch) - 1.2 * inch, 1.2 * inch])
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
        ]))
        elements.append(header_table)
    else:
        elements.extend(header_text)
    elements.append(Spacer(1, 0.3*inch))
    
    # Grid Table for SAP Header Fields
    col_w = (A4[0] - 1.5*inch) / 2
    header_data_left = [
        [Paragraph("<b>Sold-to Party:</b>", styles['Normal']), Paragraph(xml_escape(str(lead.name if lead else "")), styles['Normal'])],
        [Paragraph("<b>Ship-to Party:</b>", styles['Normal']), Paragraph(xml_escape(str(so.shipping_address or (lead.company_address if lead else ""))), styles['Normal'])],
        [Paragraph("<b>Sales Organization:</b>", styles['Normal']), Paragraph(so.sales_organization, styles['Normal'])],
        [Paragraph("<b>Distribution Channel:</b>", styles['Normal']), Paragraph(so.distribution_channel, styles['Normal'])],
        [Paragraph("<b>Division:</b>", styles['Normal']), Paragraph(so.division, styles['Normal'])],
    ]
    header_data_right = [
        [Paragraph("<b>Sales Order #:</b>", styles['Normal']), Paragraph(so.sales_order_number, styles['Normal'])],
        [Paragraph("<b>Document Date:</b>", styles['Normal']), Paragraph(so.created_at.strftime('%B %d, %Y'), styles['Normal'])],
        [Paragraph("<b>Order Type:</b>", styles['Normal']), Paragraph(f"{so.order_type} (Standard Order)", styles['Normal'])],
        [Paragraph("<b>PO Number / Date:</b>", styles['Normal']), Paragraph(f"{so.purchase_order_number or '-'} / {so.purchase_order_date or '-'}", styles['Normal'])],
        [Paragraph("<b>Requested Delivery Date:</b>", styles['Normal']), Paragraph(so.requested_delivery_date or "-", styles['Normal'])],
        [Paragraph("<b>Payment Terms:</b>", styles['Normal']), Paragraph(so.payment_terms or "-", styles['Normal'])],
    ]
    
    left_table = Table(header_data_left, colWidths=[1.5*inch, col_w - 1.5*inch])
    left_table.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'TOP'), ('LEFTPADDING', (0,0), (-1,-1), 0)]))
    
    right_table = Table(header_data_right, colWidths=[1.8*inch, col_w - 1.8*inch])
    right_table.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'TOP'), ('LEFTPADDING', (0,0), (-1,-1), 0)]))
    
    top_table = Table([[left_table, right_table]], colWidths=[col_w, col_w])
    top_table.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'TOP'), ('LEFTPADDING', (0,0), (-1,-1), 0), ('RIGHTPADDING', (0,0), (-1,-1), 0)]))
    elements.append(top_table)
    elements.append(Spacer(1, 0.4*inch))
    
    # Item Overview Table
    table_data = [["Item", "Description", "Order Qty", "UoM", "Net Price", "Plant", "Ship Pt", "Net Value"]]
    for item in so.items:
        desc = f"{item.name}\n{item.description or ''}".strip()
        table_data.append([
            str(item.item_number),
            Paragraph(desc, styles['Normal']),
            str(item.quantity),
            item.uom or "PC",
            f"{item.price:,.2f}",
            item.plant or "PL01",
            item.shipping_point or "SP01",
            f"{item.total:,.2f}"
        ])
        
    for _ in range(2): table_data.append(["", "", "", "", "", "", "", ""])
    table_data.append(["", "", "", "", "", "", "Subtotal:", f"{so.subtotal:,.2f}"])
    tax_amt = (so.subtotal * so.tax) / 100
    table_data.append(["", "", "", "", "", "", f"Tax ({so.tax}%):", f"{tax_amt:,.2f}"])
    table_data.append(["", "", "", "", "", "", "Net Value:", f"{so.total:,.2f}"])
    
    item_table = Table(table_data, colWidths=[0.4*inch, 2.0*inch, 0.7*inch, 0.4*inch, 0.9*inch, 0.7*inch, 0.9*inch, 1.2*inch], repeatRows=1)
    item_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#334155')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('GRID', (0, 0), (-1, -4), 0.5, colors.HexColor('#cbd5e1')),
        ('ALIGN', (2, 0), (2, -1), 'RIGHT'),
        ('ALIGN', (4, 0), (4, -1), 'RIGHT'),
        ('ALIGN', (7, 0), (7, -1), 'RIGHT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('FONTNAME', (6, -3), (-1, -1), 'Helvetica-Bold'),
    ]))
    elements.append(item_table)
    
    if so.notes:
        elements.append(Spacer(1, 0.4*inch))
        elements.append(Paragraph("TERMS & CONDITIONS / NOTES", header_style))
        elements.append(Paragraph(xml_escape(str(so.notes)), styles['Normal']))
        
    doc.build(elements)
    pdf_out = buffer.getvalue()
    buffer.close()
    return StreamingResponse(BytesIO(pdf_out), media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=SalesOrder_{so.sales_order_number}.pdf"})

# Invoices
@app.get("/api/invoices")
def get_invoices(db: Session = Depends(get_crm_db)):
    invoices = db.query(CRMInvoice).order_by(CRMInvoice.created_at.desc()).all()
    res = []
    for inv in invoices:
        q = db.query(CRMQuotation).get(inv.quotation_id)
        lead = db.query(CRMLead).get(q.lead_id) if q else None
        res.append({
            "id": inv.id, "invoiceNumber": inv.invoice_number, "quotationId": inv.quotation_id,
            "quoteNumber": q.quote_number if q else None, "leadName": lead.name if lead else None,
            "leadId": lead.id if lead else None,
            "total": inv.total, "status": inv.status, "createdAt": inv.created_at.isoformat()
        })
    return res

@app.patch("/api/invoices/{id}/status")
def update_invoice_status(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    inv = db.query(CRMInvoice).get(id)
    if not inv: raise HTTPException(404, "Invoice not found")
    if "status" in data:
        inv.status = data["status"]
        db.commit()
    return {"message": "Status updated"}

@app.delete("/api/invoices/{id}")
def delete_invoice(id: int, db: Session = Depends(get_crm_db)):
    inv = db.query(CRMInvoice).get(id)
    if not inv:
        raise HTTPException(404, "Invoice not found")
    
    # Revert sales order status if applicable
    if inv.sales_order_id:
        so = db.query(CRMSalesOrder).get(inv.sales_order_id)
        if so:
            so.status = "In Process"
            
    db.delete(inv)
    db.commit()
    return {"message": "Invoice deleted"}

@app.get("/api/invoices/{id}/pdf")
def get_invoice_pdf(id: int, db: Session = Depends(get_crm_db)):
    inv = db.query(CRMInvoice).get(id)
    if not inv: raise HTTPException(404, "Invoice not found")
    q = db.query(CRMQuotation).get(inv.quotation_id)
    if not q: raise HTTPException(404, "Source quote not found")
    lead = db.query(CRMLead).get(q.lead_id)
    company_profile = get_global_company_profile(db)
    
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.5*inch, bottomMargin=0.5*inch, leftMargin=0.75*inch, rightMargin=0.75*inch)
    elements = []
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=24, textColor=colors.HexColor('#10b981'), spaceAfter=30)
    header_style = ParagraphStyle('Header', parent=styles['Heading2'], fontSize=14, textColor=colors.HexColor('#334155'), spaceAfter=12)
    
    invoice_company_name = company_profile.name if company_profile else "YOUR COMPANY NAME"
    invoice_company_address = company_profile.address if company_profile and company_profile.address else "123 Business Street, City, State 12345"
    invoice_company_contact = " | ".join([v for v in [
        company_profile.phone if company_profile else None,
        company_profile.email if company_profile else None,
        company_profile.website if company_profile else None
    ] if v])

    elements.append(Paragraph("TAX INVOICE", title_style))
    logo_img = build_logo_image(company_profile.logo_url if company_profile else None)
    invoice_header_text = [
        Paragraph(xml_escape(str(invoice_company_name)), styles['Heading3']),
        Paragraph(xml_escape(str(invoice_company_address)), styles['Normal']),
    ]
    if invoice_company_contact:
        invoice_header_text.append(Paragraph(xml_escape(str(invoice_company_contact)), styles['Normal']))

    if logo_img:
        header_table = Table([[invoice_header_text, logo_img]], colWidths=[(A4[0] - 1.5 * inch) - 1.2 * inch, 1.2 * inch])
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
        ]))
        elements.append(header_table)
    else:
        elements.extend(invoice_header_text)
    elements.append(Spacer(1, 0.4*inch))
    
    col_width = (A4[0] - 1.5*inch) / 2
    client_paras = [Paragraph("BILL TO", header_style)]
    if lead:
        client_paras.append(Paragraph(f"<b>{lead.name}</b>", styles['Normal']))
        if lead.company: client_paras.append(Paragraph(lead.company, styles['Normal']))
        if lead.company_address: client_paras.append(Paragraph(lead.company_address, styles['Normal']))
    
    terms_paras = [Paragraph("INVOICE DETAILS", header_style)]
    terms_paras.append(Paragraph(f"<b>Invoice #:</b> {inv.invoice_number}", styles['Normal']))
    terms_paras.append(Paragraph(f"<b>Date:</b> {inv.created_at.strftime('%B %d, %Y')}", styles['Normal']))
    terms_paras.append(Paragraph(f"<b>Quote Ref:</b> {q.quote_number}", styles['Normal']))
    terms_paras.append(Paragraph(f"<b>Status:</b> {inv.status}", styles['Normal']))

    top_table = Table([[client_paras, terms_paras]], colWidths=[col_width, col_width])
    top_table.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'TOP'), ('LEFTPADDING', (0,0), (-1,-1), 0), ('RIGHTPADDING', (0,0), (-1,-1), 0)]))
    elements.append(top_table)
    elements.append(Spacer(1, 0.4*inch))

    table_data = [["Item", "Description", "Qty", "Price", "Total"]]
    for item in q.items:
        table_data.append([
            Paragraph(item.name, styles['Normal']), 
            Paragraph(item.description or "-", styles['Normal']), 
            str(item.quantity), f"INR {item.price:,.2f}", f"INR {item.total:,.2f}"
        ])
    
    for _ in range(3): table_data.append(["", "", "", "", ""])
    table_data.append(["", "", "", "Total Payable:", f"INR {inv.total:,.2f}"])
    
    item_table = Table(table_data, colWidths=[1.8*inch, 2.2*inch, 0.6*inch, 1.2*inch, 1.2*inch], repeatRows=1)
    item_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#10b981')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('GRID', (0, 0), (-1, -2), 0.5, colors.HexColor('#cbd5e1')),
        ('ALIGN', (2, 0), (-1, -1), 'RIGHT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('FONTNAME', (3, -1), (-1, -1), 'Helvetica-Bold'),
    ]))
    elements.append(item_table)
    
    elements.append(Spacer(1, 1*inch))
    elements.append(Paragraph("This is a computer generated document. No signature required.", ParagraphStyle('Note', parent=styles['Normal'], fontSize=8, textColor=colors.gray, alignment=TA_CENTER)))

    doc.build(elements)
    pdf_out = buffer.getvalue()
    buffer.close()
    return StreamingResponse(BytesIO(pdf_out), media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=Invoice_{inv.invoice_number}.pdf"})

# Stats
@app.get("/api/quotations/stats")
def get_quotation_stats(db: Session = Depends(get_crm_db)):
    quotes = db.query(CRMQuotation).all()
    total_val = sum(q.total for q in quotes)
    accepted = [q for q in quotes if q.status == "Accepted"]
    return {
        "total": {"count": len(quotes), "value": total_val},
        "accepted": {"count": len(accepted), "value": sum(q.total for q in accepted)},
        "conversionRate": (len(accepted)/len(quotes)*100) if quotes else 0
    }

# Stats
@app.get("/api/dashboard/summary")
def get_dashboard_summary(db: Session = Depends(get_crm_db)):
    from sqlalchemy import func
    
    # 1. Lead Funnel & Stats
    total_leads = db.query(func.count(CRMLead.id)).scalar() or 0
    new_leads = db.query(func.count(CRMLead.id)).filter(CRMLead.lead_status == "New").scalar() or 0
    qualified_leads = db.query(func.count(CRMLead.id)).filter(CRMLead.lead_status == "Qualified").scalar() or 0
    
    # Lead Status breakdown
    funnel_rows = db.query(CRMLead.lead_status, func.count(CRMLead.id)).group_by(CRMLead.lead_status).all()
    funnel_map = {stage: 0 for stage in ["New", "Contacted", "Qualified", "Negotiation", "Won", "Lost"]}
    for status, count in funnel_rows:
        if status in funnel_map:
            funnel_map[status] = count
            
    # Recent Leads (last 5)
    recent_leads_query = db.query(CRMLead).order_by(CRMLead.created_at.desc()).limit(5).all()
    recent_leads = [{
        "id": l.id,
        "name": l.name,
        "company": l.company,
        "leadStatus": l.lead_status,
        "createdAt": l.created_at.isoformat() if l.created_at else None
    } for l in recent_leads_query]

    # 2. Campaign Stats
    active_campaigns = db.query(func.count(CRMCampaign.id)).filter(CRMCampaign.status == "Active").scalar() or 0
    total_campaigns = db.query(func.count(CRMCampaign.id)).scalar() or 0
    
    campaign_status_rows = db.query(CRMCampaign.status, func.count(CRMCampaign.id)).group_by(CRMCampaign.status).all()
    campaign_statuses = {status: count for status, count in campaign_status_rows}
    
    campaign_budget = db.query(func.sum(CRMCampaign.budgeted_cost)).scalar() or 0
    campaign_spent = db.query(func.sum(CRMCampaign.actual_cost)).scalar() or 0
    campaign_revenue = db.query(func.sum(CRMCampaign.expected_revenue)).scalar() or 0

    # 3. Quotation Stats
    total_quotes = db.query(func.count(CRMQuotation.id)).scalar() or 0
    accepted_quotes = db.query(func.count(CRMQuotation.id)).filter(CRMQuotation.status == "Accepted").scalar() or 0
    accepted_value = db.query(func.sum(CRMQuotation.total)).filter(CRMQuotation.status == "Accepted").scalar() or 0
    pending_quotes = db.query(func.count(CRMQuotation.id)).filter(CRMQuotation.status.in_(["Draft", "Sent", "Viewed"])).scalar() or 0
    
    # 7-day Time Series Trend
    import datetime
    today = datetime.datetime.utcnow().date()
    daily_stats = []
    for i in range(6, -1, -1):
        day = today - datetime.timedelta(days=i)
        day_start = datetime.datetime.combine(day, datetime.time.min)
        day_end = datetime.datetime.combine(day, datetime.time.max)
        
        leads_count = db.query(func.count(CRMLead.id)).filter(
            CRMLead.created_at >= day_start,
            CRMLead.created_at <= day_end
        ).scalar() or 0
        
        quotes_value = db.query(func.sum(CRMQuotation.total)).filter(
            CRMQuotation.created_at >= day_start,
            CRMQuotation.created_at <= day_end
        ).scalar() or 0
        
        daily_stats.append({
            "date": day.strftime("%b %d"),
            "Leads": leads_count,
            "Revenue": float(quotes_value or 0)
        })
    
    recent_quotes_query = db.query(CRMQuotation).order_by(CRMQuotation.created_at.desc()).limit(5).all()
    recent_quotes = []
    for q in recent_quotes_query:
        lead = db.query(CRMLead).get(q.lead_id)
        recent_quotes.append({
            "id": q.id,
            "quoteNumber": q.quote_number,
            "lead": lead.name if lead else None,
            "total": q.total,
            "status": q.status,
            "createdAt": q.created_at.isoformat() if q.created_at else None
        })

    # 4. Tasks (limit to 10)
    upcoming_tasks_query = db.query(CRMLeadFollowUp).join(CRMLead).filter(
        CRMLeadFollowUp.next_follow_up_date.isnot(None),
        CRMLead.is_active == True
    ).order_by(CRMLeadFollowUp.next_follow_up_date.asc()).limit(10).all()
    
    upcoming_tasks = [{
        "id": f.id,
        "leadId": f.lead_id,
        "leadName": f.lead.name if f.lead else "Unknown",
        "leadCompany": f.lead.company if f.lead else "",
        "activityType": f.activity_type,
        "notes": f.notes,
        "nextFollowUpDate": f.next_follow_up_date.isoformat() if f.next_follow_up_date else None,
        "createdAt": f.created_at.isoformat() if f.created_at else None
    } for f in upcoming_tasks_query]

    return {
        "stats": {
            "totalLeads": total_leads,
            "newLeads": new_leads,
            "qualifiedLeads": qualified_leads,
            "activeCampaigns": active_campaigns,
            "totalCampaigns": total_campaigns,
            "pendingQuotes": pending_quotes,
            "totalQuotes": total_quotes,
            "acceptedQuotes": accepted_quotes,
            "acceptedValue": float(accepted_value),
            "conversionRate": (accepted_quotes / total_quotes * 100) if total_quotes > 0 else 0.0
        },
        "funnel": [
            {"label": stage, "count": count, "pct": int(count / total_leads * 100) if total_leads > 0 else 0}
            for stage, count in funnel_map.items()
        ],
        "campaigns": {
            "active": campaign_statuses.get("Active", 0),
            "planned": campaign_statuses.get("Planned", 0),
            "paused": campaign_statuses.get("Paused", 0),
            "completed": campaign_statuses.get("Completed", 0),
            "budget": float(campaign_budget),
            "spent": float(campaign_spent),
            "revenue": float(campaign_revenue)
        },
        "recentLeads": recent_leads,
        "recentQuotes": recent_quotes,
        "tasks": upcoming_tasks,
        "dailyStats": daily_stats
    }

# CRM Unified ERP Routes (now fetching from shared ERP database)
@app.get("/api/materials")
def get_integrated_materials(type: Optional[str] = None, db: Session = Depends(get_crm_db)):
    query = db.query(Material).filter(Material.is_active == True)
    if type: query = query.filter(Material.material_type == type)
    materials = query.all()
    
    # Check for BOMs for each material to provide rich data to CRM
    res = []
    for m in materials:
        bom = db.query(BOMHeader).filter(BOMHeader.material_id == m.id, BOMHeader.is_active == True).first()
        res.append({
            "id": m.id, 
            "code": m.code, 
            "name": m.name, 
            "materialType": m.material_type,
            "baseUom": m.base_uom, 
            "standardCost": m.standard_cost, 
            "hasBOM": bom is not None,
            "bom_id": bom.id if bom else None,
            "notes": m.notes
        })
    return res

@app.get("/api/boms/{bom_id}/class-characteristics")
def get_bom_class_characteristics(bom_id: str, db: Session = Depends(get_crm_db)):
    """
    Returns the characteristics (class) linked to the BOM's finished-good material.
    Works for both BOMHeader (hdr_), BOMSimple (smp_), and SuperBOM (sup_) BOMs.
    """
    from app.models import (
        Material, BOMHeader, BOMComponent,
        ProductCharacteristic, Characteristic, CharacteristicValue
    )
    
    # Resolve the real BOM header id
    real_id = None
    bom_type = None
    if str(bom_id).startswith("hdr_"):
        real_id = int(str(bom_id).replace("hdr_", ""))
        bom_type = "standard"
    elif str(bom_id).startswith("smp_"):
        real_id = int(str(bom_id).replace("smp_", ""))
        bom_type = "simple"
    elif str(bom_id).startswith("sup_"):
        real_id = int(str(bom_id).replace("sup_", ""))
        bom_type = "super"
    else:
        try:
            real_id = int(bom_id)
            bom_type = "standard"
        except ValueError:
            raise HTTPException(400, "Invalid BOM ID format")
    
    if bom_type == "standard":
        bom = db.query(BOMHeader).filter(
            BOMHeader.id == real_id, BOMHeader.is_active == True
        ).first()
        if not bom:
            raise HTTPException(404, "BOM not found")
        material_id = bom.material_id
        # Get BOM components
        raw_components = db.query(BOMComponent).filter(
            BOMComponent.bom_id == real_id
        ).order_by(BOMComponent.sequence).all()
        components = [
            {
                "id": c.id,
                "sequence": c.sequence,
                "component_id": c.component_id,
                "name": c.component.name if c.component else "Unknown",
                "code": c.component.code if c.component else "",
                "quantity": c.quantity,
                "uom": c.uom,
                "unit_cost": c.unit_cost or (c.component.standard_cost if c.component else 0) or 0,
                "notes": c.notes,
                "is_optional": c.is_optional,
                "variant_id": getattr(c, "variant_id", None),
            }
            for c in raw_components
        ]
    elif bom_type == "simple":
        # BOMSimple – components are stored as BOMItem records
        from app.models import BOMSimple, BOMItem
        bom = db.query(BOMSimple).filter(
            BOMSimple.id == real_id, BOMSimple.is_active == True
        ).first()
        if not bom:
            raise HTTPException(404, "BOM not found")
        material_id = bom.finished_good_id
        # Fetch all leaf items (COMPONENT type) from the hierarchical BOM
        raw_items = db.query(BOMItem).filter(
            BOMItem.bom_id == real_id,
            BOMItem.item_type == "COMPONENT",
            BOMItem.material_id != None
        ).order_by(BOMItem.sequence).all()
        components = [
            {
                "id": c.id,
                "sequence": c.sequence,
                "component_id": c.material_id,
                "name": c.material.name if c.material else "Unknown",
                "code": c.material.code if c.material else "",
                "quantity": c.quantity,
                "uom": c.uom or "PC",
                "unit_cost": c.unit_cost or (c.material.standard_cost if c.material else 0) or 0,
                "notes": c.engineering_notes,
                "is_optional": c.is_optional,
                # v2 characteristic info for filtering
                "characteristic_id": c.characteristic_id,
                "characteristic_code": c.characteristic_code if hasattr(c, 'characteristic_code') else None,
            }
            for c in raw_items
        ]
    elif bom_type == "super":
        bom = db.query(SuperBOM).filter(SuperBOM.id == real_id).first()
        if not bom: raise HTTPException(404, "Super BOM not found")
        material_id = bom.product_id
        # Components are resolved dynamically, but we can list base ones
        raw_components = db.query(SuperBOMComponent).filter(SuperBOMComponent.super_bom_id == real_id).all()
        components = [
            {
                "id": c.id, "sequence": 0, "component_id": c.material_id,
                "name": c.material.name if c.material else (c.assembly_name or "Component"),
                "code": c.material.code if c.material else "",
                "quantity": c.quantity, "uom": c.material.base_uom if c.material else (c.uom or "PC"),
                "unit_cost": c.material.standard_cost if c.material else 0,
                "is_optional": bool(getattr(c, "is_optional", False))
            } for c in raw_components
        ]
    
    # Get the material
    material = db.query(Material).filter(Material.id == material_id).first()
    if not material:
        raise HTTPException(404, "Material not found for this BOM")
    
    # ── Characteristics Resolution ────────────────────────────────────────────
    # Check which system this material uses:
    # System A (v1): is_configurable=True + ProductCharacteristic rows
    # System B (v2): characteristic_class_id on the Material
    from app.models import (
        CharacteristicClass, CharacteristicClassItem,
        GlobalCharacteristic, GlobalCharacteristicValue,
        CharacteristicDependencyRule, DependencyRule
    )
    
    characteristics = []
    dependency_rules = []
    dependency_rules_v2 = []
    is_configurable_flag = False
    
    # --- System B (v2) first: CharacteristicClass linked to Material ---
    if getattr(material, 'characteristic_class_id', None):
        cls = db.query(CharacteristicClass).filter(
            CharacteristicClass.id == material.characteristic_class_id,
            CharacteristicClass.is_active == True
        ).first()
        if cls:
            is_configurable_flag = True
            for ci in sorted(cls.class_items, key=lambda x: x.sequence):
                gc = ci.characteristic
                if not gc or not gc.is_active:
                    continue
                vals = db.query(GlobalCharacteristicValue).filter(
                    GlobalCharacteristicValue.characteristic_id == gc.id,
                    GlobalCharacteristicValue.is_active == True
                ).order_by(GlobalCharacteristicValue.sequence).all()
                characteristics.append({
                    "char_id": gc.id,
                    "char_code": gc.code,
                    "char_name": gc.name,
                    "data_type": gc.data_type,
                    "unit": gc.unit,
                    "is_mandatory": bool(ci.is_required or gc.is_required),
                    "is_required": ci.is_required,
                    "system": "v2",
                    "values": [
                        {
                            "id": v.id,
                            "value_code": v.value,
                            "value_description": v.description or v.value,
                            "numeric_value": None,
                            "is_default": False,
                        }
                        for v in vals
                    ],
                })

            rules = db.query(CharacteristicDependencyRule).filter(
                CharacteristicDependencyRule.class_id == cls.id,
                CharacteristicDependencyRule.is_active == True
            ).order_by(CharacteristicDependencyRule.sequence, CharacteristicDependencyRule.id).all()
            for rule in rules:
                dependency_rules.append({
                    "id": rule.id,
                    "name": rule.name,
                    "description": rule.description,
                    "rule_type": rule.rule_type,
                    "source_characteristic_id": rule.source_characteristic_id,
                    "source_characteristic_code": rule.source_characteristic.code if rule.source_characteristic else None,
                    "source_values": rule.source_values or [],
                    "target_characteristic_id": rule.target_characteristic_id,
                    "target_characteristic_code": rule.target_characteristic.code if rule.target_characteristic else None,
                    "allowed_values": rule.allowed_values,
                    "numeric_operator": rule.numeric_operator,
                    "numeric_value": rule.numeric_value,
                    "message": rule.message,
                    "is_active": rule.is_active,
                    "sequence": rule.sequence,
                })

            rules_v2 = db.query(DependencyRule).filter(
                DependencyRule.class_id == cls.id,
                DependencyRule.is_active == True
            ).order_by(DependencyRule.sequence, DependencyRule.id).all()
            
            from app.api.v1.endpoints.characteristics_v2 import _serialize_dependency_rule
            dependency_rules_v2 = [_serialize_dependency_rule(r) for r in rules_v2]
    
    # --- System A (v1): ProductCharacteristic linked to Material (is_configurable=True) ---
    if not is_configurable_flag and getattr(material, 'is_configurable', False):
        product_chars = db.query(ProductCharacteristic).filter(
            ProductCharacteristic.product_id == material_id
        ).order_by(ProductCharacteristic.sequence).all()
        
        if product_chars:
            is_configurable_flag = True
            for pc in product_chars:
                char = db.query(Characteristic).filter(
                    Characteristic.id == pc.char_id, Characteristic.is_active == True
                ).first()
                if not char:
                    continue
                values = db.query(CharacteristicValue).filter(
                    CharacteristicValue.char_id == pc.char_id,
                    CharacteristicValue.is_active == True
                ).order_by(CharacteristicValue.sort_order).all()
                characteristics.append({
                    "char_id": char.id,
                    "char_code": char.char_code,
                    "char_name": char.char_name,
                    "data_type": char.data_type,
                    "unit": char.unit,
                    "is_mandatory": bool(pc.is_required or char.is_mandatory),
                    "is_required": pc.is_required,
                    "system": "v1",
                    "values": [
                        {
                            "id": v.id,
                            "value_code": v.value_code,
                            "value_description": v.value_description or v.value_code,
                            "numeric_value": v.numeric_value,
                            "is_default": v.is_default,
                        }
                        for v in values
                    ],
                })
    
    return {
        "bom_id": bom_id,
        "material_id": material_id,
        "material_name": material.name,
        "material_code": material.code,
        "is_configurable": is_configurable_flag,
        "characteristics": characteristics,
        "dependency_rules": dependency_rules,
        "dependency_rules_v2": dependency_rules_v2,
        "components": components,  # All components (used for non-configurable or as base)
    }


@app.post("/api/boms/resolve-components")
def resolve_bom_components(data: dict = Body(...), db: Session = Depends(get_crm_db)):
    """
    Given a BOM ID and characteristic selections, return matching components.
    """
    from app.models import (
        BOMHeader, BOMComponent, BOMSelectionVariant,
        GlobalCharacteristic, GlobalCharacteristicValue,
        Material, MaterialCharacteristicValue,
        CharacteristicClassItem, CharacteristicDependencyRule, BOMSimple
    )
    
    bom_id = data.get("bom_id", "")
    selections_raw = data.get("selections", {}) or {} # {char_code: value_code}
    
    # Normalize selections to uppercase keys and string values
    selections = {str(k).strip().upper(): str(v).strip().upper() for k, v in selections_raw.items() if v}

    def _norm(value):
        return str(value).strip().upper() if value is not None else ""

    def _to_float(value):
        try:
            return float(str(value).strip())
        except (TypeError, ValueError):
            return None

    def _eval_numeric(operator, left_value, right_value):
        if operator == "LT":
            return left_value < right_value
        if operator == "LTE":
            return left_value <= right_value
        if operator == "GT":
            return left_value > right_value
        if operator == "GTE":
            return left_value >= right_value
        if operator == "EQ":
            return left_value == right_value
        return True

    def _selected_value_for_characteristic(char_row):
        aliases = [_norm(char_row.code), _norm(char_row.name)]
        for alias in aliases:
            if alias and alias in selections:
                return selections[alias]
        return None

    def enforce_class_dependency_rules(material_id):
        if not material_id:
            return

        material = db.query(Material).filter(Material.id == material_id).first()
        class_id = getattr(material, "characteristic_class_id", None) if material else None
        if not class_id:
            return

        class_char_ids = [
            row.characteristic_id
            for row in db.query(CharacteristicClassItem).filter(CharacteristicClassItem.class_id == class_id).all()
        ]
        if not class_char_ids:
            return

        chars = db.query(GlobalCharacteristic).filter(GlobalCharacteristic.id.in_(class_char_ids)).all()
        char_by_id = {c.id: c for c in chars}

        rules = db.query(CharacteristicDependencyRule).filter(
            CharacteristicDependencyRule.class_id == class_id,
            CharacteristicDependencyRule.is_active == True
        ).order_by(CharacteristicDependencyRule.sequence, CharacteristicDependencyRule.id).all()

        for rule in rules:
            src_char = char_by_id.get(rule.source_characteristic_id)
            tgt_char = char_by_id.get(rule.target_characteristic_id)
            if not src_char or not tgt_char:
                continue

            src_selected = _selected_value_for_characteristic(src_char)
            if src_selected is None:
                continue

            src_values = {_norm(v) for v in (rule.source_values or []) if _norm(v)}
            source_condition_met = (not src_values) or (src_selected in src_values)
            if not source_condition_met:
                continue

            target_selected = _selected_value_for_characteristic(tgt_char)

            if rule.rule_type == "VALUE_FILTER":
                if target_selected is None:
                    continue
                allowed = {_norm(v) for v in (rule.allowed_values or []) if _norm(v)}
                if allowed and target_selected not in allowed:
                    target_label = tgt_char.name or tgt_char.code or "target"
                    allowed_txt = ", ".join(sorted(allowed))
                    detail = rule.message or f"{target_label} must be one of: {allowed_txt}"
                    raise HTTPException(status_code=400, detail=detail)

            elif rule.rule_type == "NUMERIC_CONSTRAINT":
                if target_selected is None:
                    continue
                left_value = _to_float(target_selected)
                right_value = _to_float(rule.numeric_value)
                if left_value is None or right_value is None:
                    target_label = tgt_char.name or tgt_char.code or "target"
                    detail = rule.message or f"{target_label} must be a numeric value for this dependency."
                    raise HTTPException(status_code=400, detail=detail)
                operator = _norm(rule.numeric_operator)
                if not _eval_numeric(operator, left_value, right_value):
                    target_label = tgt_char.name or tgt_char.code or "target"
                    detail = rule.message or f"{target_label} violates dependency constraint ({operator} {right_value})."
                    raise HTTPException(status_code=400, detail=detail)

        # === Evaluate v2 ERP-style Dependency Rules ===
        from app.models.characteristics_v2 import DependencyRule
        rules_v2 = db.query(DependencyRule).filter(
            DependencyRule.class_id == class_id,
            DependencyRule.is_active == True
        ).order_by(DependencyRule.sequence, DependencyRule.id).all()

        for rule in rules_v2:
            all_conditions_met = True
            for cond in rule.conditions:
                src_char = char_by_id.get(cond.source_characteristic_id)
                if not src_char:
                    all_conditions_met = False
                    break
                
                src_selected = _selected_value_for_characteristic(src_char)
                if src_selected is None:
                    all_conditions_met = False
                    break
                
                cond_values = {_norm(v) for v in (cond.values or []) if _norm(v)}
                if cond.operator in ("EQUALS", "IN"):
                    if not cond_values or src_selected not in cond_values:
                        all_conditions_met = False
                        break
                elif cond.operator in ("NOT_EQUALS", "NOT_IN"):
                    if cond_values and src_selected in cond_values:
                        all_conditions_met = False
                        break

            if not all_conditions_met:
                continue

            for action in rule.actions:
                tgt_char = char_by_id.get(action.target_characteristic_id)
                if not tgt_char:
                    continue

                target_selected = _selected_value_for_characteristic(tgt_char)

                if action.action_type == "RESTRICT_VALUES":
                    if target_selected is None:
                        continue
                    allowed = {_norm(v) for v in (action.target_values or []) if _norm(v)}
                    if allowed and target_selected not in allowed:
                        target_label = tgt_char.name or tgt_char.code or "target"
                        allowed_txt = ", ".join(sorted(allowed))
                        detail = action.message or f"{target_label} must be one of: {allowed_txt}"
                        raise HTTPException(status_code=400, detail=detail)

                elif action.action_type == "MAKE_MANDATORY":
                    if target_selected is None:
                        target_label = tgt_char.name or tgt_char.code or "target"
                        detail = action.message or f"{target_label} is required based on your selections."
                        raise HTTPException(status_code=400, detail=detail)

                elif action.action_type == "HIDE":
                    if target_selected is not None:
                        target_label = tgt_char.name or tgt_char.code or "target"
                        detail = action.message or f"{target_label} should not be provided based on your selections."
                        raise HTTPException(status_code=400, detail=detail)
    
    real_id = None
    bom_type = "standard"
    if str(bom_id).startswith("hdr_"):
        real_id = int(str(bom_id).replace("hdr_", ""))
        bom_type = "standard"
    elif str(bom_id).startswith("smp_"):
        real_id = int(str(bom_id).replace("smp_", ""))
        bom_type = "simple"
    elif str(bom_id).startswith("sup_"):
        real_id = int(str(bom_id).replace("sup_", ""))
        bom_type = "super"
    else:
        try:
            real_id = int(bom_id)
        except ValueError:
            raise HTTPException(400, "Invalid BOM ID format")

    def material_matches_selections(material, selections, db, require_selected_keys_present=False):
        if not material:
            return False if selections else True
        if not selections:
            return True

        from app.models import GlobalCharacteristic, MaterialCharacteristicValue

        material_map = {}
        mcvs = db.query(MaterialCharacteristicValue).join(GlobalCharacteristic).filter(
            MaterialCharacteristicValue.material_id == material.id
        ).all()

        for mcv in mcvs:
            if not mcv.characteristic or not mcv.value:
                continue
            value_norm = str(mcv.value.value or "").strip().upper()
            if not value_norm:
                continue
            code_key = str(mcv.characteristic.code or "").strip().upper()
            name_key = str(mcv.characteristic.name or "").strip().upper()
            if code_key:
                material_map.setdefault(code_key, set()).add(value_norm)
            if name_key:
                material_map.setdefault(name_key, set()).add(value_norm)

        for selected_key, selected_value in selections.items():
            key_norm = str(selected_key).strip().upper()
            value_norm = str(selected_value).strip().upper()
            if not key_norm or not value_norm:
                continue

            material_values = material_map.get(key_norm)
            if material_values is None:
                gc = db.query(GlobalCharacteristic).filter(
                    or_(GlobalCharacteristic.code == selected_key, GlobalCharacteristic.name == selected_key)
                ).first()
                if gc:
                    code_alias = str(gc.code or "").strip().upper()
                    name_alias = str(gc.name or "").strip().upper()
                    material_values = material_map.get(code_alias) or material_map.get(name_alias)

            if material_values is None:
                if require_selected_keys_present:
                    return False
                continue

            if value_norm not in material_values:
                return False

        return True

    def _item_type_value(item):
        value = getattr(item, "item_type", None)
        if hasattr(value, "value"):
            return str(value.value or "").upper()
        return str(value or "").upper()

    def _is_component_item(item):
        item_type = _item_type_value(item)
        if item_type:
            return item_type == "COMPONENT"
        return not bool(getattr(item, "is_assembly", False))

    def _label_for_required_assembly(item):
        return (
            getattr(item, "assembly_name", None)
            or getattr(item, "name", None)
            or getattr(item, "code", None)
            or f"Assembly #{getattr(item, 'id', 'N/A')}"
        )

    def _validate_required_assemblies_have_selected_components(
        *,
        all_items,
        selected_items,
        get_id,
        get_parent_id,
        is_assembly,
        is_optional,
    ):
        required_assemblies = [item for item in all_items if is_assembly(item) and not is_optional(item)]
        if not required_assemblies:
            return

        all_items_by_id = {get_id(item): item for item in all_items}
        selected_components = [item for item in selected_items if not is_assembly(item)]

        for assembly in required_assemblies:
            assembly_id = get_id(assembly)
            has_selected_descendant = False

            for component in selected_components:
                current_parent_id = get_parent_id(component)
                while current_parent_id is not None:
                    if current_parent_id == assembly_id:
                        has_selected_descendant = True
                        break
                    parent_item = all_items_by_id.get(current_parent_id)
                    if not parent_item:
                        current_parent_id = None
                    else:
                        current_parent_id = get_parent_id(parent_item)

                if has_selected_descendant:
                    break

            if not has_selected_descendant:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Required assembly '{_label_for_required_assembly(assembly)}' must include at least one selected component."
                    ),
                )

    # ── HIERARCHICAL BOM path ────────────────────────────────────────────────
    if bom_type == "simple":
        from app.models import BOMItem
        bom_simple = db.query(BOMSimple).filter(BOMSimple.id == real_id, BOMSimple.is_active == True).first()
        if not bom_simple:
            raise HTTPException(404, "BOM not found")
        enforce_class_dependency_rules(bom_simple.finished_good_id)

        all_items = db.query(BOMItem).filter(BOMItem.bom_id == real_id).order_by(BOMItem.sequence).all()

        filtered_items = []
        for item in all_items:
            is_component = _is_component_item(item)
            if not is_component:
                filtered_items.append(item)
                continue

            # 1. Check explicit slot restriction
            if item.characteristic_id:
                gc = db.query(GlobalCharacteristic).get(item.characteristic_id)
                if gc:
                    gc_code = str(gc.code).strip().upper()
                    if gc_code in selections:
                        target_val = selections[gc_code]
                        if item.material:
                            characteristic_rule_optional = bool(getattr(item, "characteristic_is_optional", False))
                            if not material_matches_selections(
                                item.material,
                                {gc_code: target_val},
                                db,
                                require_selected_keys_present=True
                            ) and not characteristic_rule_optional:
                                continue 
            
            # 2. General compatibility
            if item.material and not material_matches_selections(item.material, selections, db):
                continue
                 
            filtered_items.append(item)

        _validate_required_assemblies_have_selected_components(
            all_items=all_items,
            selected_items=filtered_items,
            get_id=lambda item: item.id,
            get_parent_id=lambda item: item.parent_id,
            is_assembly=lambda item: _item_type_value(item) == "ASSEMBLY",
            is_optional=lambda item: bool(getattr(item, "is_optional", False)),
        )
        
        return {
            "components": [
                {
                    "id": c.id, "sequence": c.sequence, "component_id": c.material_id,
                    "parent_id": c.parent_id, "item_type": c.item_type.value if hasattr(c.item_type, "value") else c.item_type,
                    "name": c.material.name if c.material else (c.name or "Unnamed Assembly"),
                    "code": c.material.code if c.material else "",
                    "quantity": c.quantity, "uom": c.uom or "PC",
                    "unit_cost": c.unit_cost or (c.material.standard_cost if c.material else 0) or 0,
                    "notes": c.engineering_notes, "is_optional": c.is_optional,
                    "characteristic_value": c.characteristic_value,
                    "characteristic_code": c.characteristic_code,
                    "characteristic_is_optional": bool(getattr(c, "characteristic_is_optional", False))
                } for c in filtered_items
            ],
            "matched_variant": None,
            "note": f"Filtered {len(filtered_items)} items"
        }

    # ── SUPER BOM path ───────────────────────────────────────────────────────
    if bom_type == "super":
        # Import the generation logic
        from app.api.v1.endpoints.characteristics import evaluate_condition, evaluate_formula
        
        super_bom = db.query(SuperBOM).filter(SuperBOM.id == real_id).first()
        if not super_bom: raise HTTPException(404, "Super BOM not found")
        enforce_class_dependency_rules(super_bom.product_id)
        
        all_components = db.query(SuperBOMComponent).filter(SuperBOMComponent.super_bom_id == real_id).all()
        
        resolved_components = []
        selected_component_rows = []
        for comp in all_components:
            is_required_item = not bool(getattr(comp, "is_optional", False))

            # Required items must always be present irrespective of user selections.
            if not is_required_item and comp.dependency_rule:
                if not evaluate_condition(comp.dependency_rule, selections):
                    continue
            
            # 2. Evaluate Quantity Formula
            qty = 1.0
            if comp.quantity_formula:
                qty = evaluate_formula(comp.quantity_formula, selections)
            else:
                qty = comp.quantity

            selected_component_rows.append(comp)
                
            resolved_components.append({
                "id": comp.id,
                "sequence": 0,
                "component_id": comp.material_id,
                "parent_id": comp.parent_id,
                "item_type": "ASSEMBLY" if comp.is_assembly else "COMPONENT",
                "name": comp.material.name if comp.material else (comp.assembly_name or "Component"),
                "code": comp.material.code if comp.material else "",
                "quantity": qty,
                "uom": comp.material.base_uom if comp.material else comp.uom or "PC",
                "unit_cost": comp.material.standard_cost if comp.material else 0,
                "notes": f"Resolved via Super BOM rules",
                "is_optional": bool(getattr(comp, "is_optional", False))
            })

        _validate_required_assemblies_have_selected_components(
            all_items=all_components,
            selected_items=selected_component_rows,
            get_id=lambda item: item.id,
            get_parent_id=lambda item: item.parent_id,
            is_assembly=lambda item: bool(getattr(item, "is_assembly", False)),
            is_optional=lambda item: bool(getattr(item, "is_optional", False)),
        )
            
        return {
            "components": resolved_components,
            "matched_variant": None, # Super BOMs generate variants dynamically
            "note": f"Dynamically generated {len(resolved_components)} components"
        }

    # ── STANDARD BOM (hdr_) path ──────────────────────────────────────────────
    bom = db.query(BOMHeader).filter(
        BOMHeader.id == real_id, BOMHeader.is_active == True
    ).first()
    if not bom:
        raise HTTPException(404, "BOM not found")
    enforce_class_dependency_rules(bom.material_id)
    
    # Identify Matched Variant
    matched_variant = None
    match_mode = "none"
    if selections:
        all_variants = db.query(BOMSelectionVariant).filter(
            BOMSelectionVariant.bom_id == real_id,
            BOMSelectionVariant.is_active == True
        ).all()
        
        # 1) Exact match: all variant-defined selections match user selections
        best_match = None
        max_matches = -1
        for variant in all_variants:
            v_sel = {str(k).upper(): str(v).upper() for k, v in (variant.selections or {}).items()}
            # Variant matches if all its defined selections match the user's input
            if all(selections.get(k) == v for k, v in v_sel.items()):
                if len(v_sel) > max_matches:
                    max_matches = len(v_sel)
                    best_match = variant
        matched_variant = best_match
        if matched_variant:
            match_mode = "exact"

        # 2) Fallback match: closest variant by overlap (helps when optional selections differ)
        if not matched_variant and all_variants:
            hard_keys = ("PRODUCT_STYLE", "LAMINATION", "PRINTING")
            best_score = -999
            fallback_match = None

            for variant in all_variants:
                v_sel = {str(k).upper(): str(v).upper() for k, v in (variant.selections or {}).items()}

                # Hard keys, when present in both, must agree for fallback.
                hard_conflict = False
                for hk in hard_keys:
                    if hk in selections and hk in v_sel and selections[hk] != v_sel[hk]:
                        hard_conflict = True
                        break
                if hard_conflict:
                    continue

                common_keys = set(v_sel.keys()).intersection(set(selections.keys()))
                if not common_keys:
                    continue

                matches = sum(1 for k in common_keys if selections[k] == v_sel[k])
                mismatches = sum(1 for k in common_keys if selections[k] != v_sel[k])
                score = (matches * 3) - (mismatches * 4) + len(common_keys)

                if score > best_score:
                    best_score = score
                    fallback_match = variant

            if fallback_match is not None and best_score > 0:
                matched_variant = fallback_match
                match_mode = "fallback"

    # Get components
    query = db.query(BOMComponent).filter(BOMComponent.bom_id == real_id)
    
    if selections:
        if matched_variant:
            # If variant found, only include items for THIS variant OR common items (variant_id is NULL)
            query = query.filter(or_(BOMComponent.variant_id == matched_variant.id, BOMComponent.variant_id == None))
        else:
            # If selections provided but no variant found, ONLY show common items (exclude variant-specific items)
            query = query.filter(BOMComponent.variant_id == None)
    
    all_comps = query.order_by(BOMComponent.sequence).all()
    
    # Always honor user selections for components when provided, even if items are marked required.
    filtered_comps = []
    for c in all_comps:
        if c.is_assembly:
            filtered_comps.append(c)
            continue

        if selections and not material_matches_selections(c.component, selections, db):
            continue
        filtered_comps.append(c)
    res_comps = filtered_comps

    _validate_required_assemblies_have_selected_components(
        all_items=all_comps,
        selected_items=res_comps,
        get_id=lambda item: item.id,
        get_parent_id=lambda item: item.parent_component_id,
        is_assembly=lambda item: bool(item.is_assembly),
        is_optional=lambda item: bool(item.is_optional),
    )
    
    return {
        "components": [
            {
                "id": c.id, "sequence": c.sequence, "component_id": c.component_id,
                "parent_id": c.parent_component_id,
                "item_type": "ASSEMBLY" if c.is_assembly else "COMPONENT",
                "name": (c.component.name if c.component else c.assembly_name) or "Unknown",
                "code": c.component.code if c.component else "",
                "quantity": c.quantity, "uom": c.uom,
                "unit_cost": c.unit_cost or (c.component.standard_cost if c.component else 0) or 0,
                "notes": c.notes, "is_optional": c.is_optional,
            } for c in res_comps
        ],
        "matched_variant": {
            "id": matched_variant.id, "variant_code": matched_variant.variant_code,
            "variant_name": matched_variant.variant_name, "selections": matched_variant.selections,
        } if matched_variant else None,
        "note": f"Filtered {len(res_comps)} components ({match_mode} variant matching)"
    }


@app.get("/api/boms")
def get_quotation_boms(db: Session = Depends(get_crm_db)):
    # In this CRM, we only use BOMSimple for configurable BOMs
    boms_simple = db.query(BOMSimple).filter(
        BOMSimple.is_active == True,
    ).all()
    
    res = []
    
    # Process Hierarchical BOMs (Legacy Simple)
    for b in boms_simple:
        res.append({
            "id": f"smp_{b.id}",
            "original_id": b.id,
            "type": "hierarchical",
            "bom_number": f"H-{b.id}",
            "bom_name": b.bom_name or f"Hierarchical BOM {b.id}",
            "material_id": b.finished_good_id,
            "material_name": b.finished_good.name if b.finished_good else "Unknown",
            "material_code": b.finished_good.code if b.finished_good else "—",
            "standard_cost": b.standard_cost or 0
        })
        
    return res

@app.get("/api/uom-conversions")
def get_crm_uoms(db: Session = Depends(get_crm_db)):
    return [] # Legacy placeholder

@app.get("/api/scrap-config")
def get_crm_scrap(db: Session = Depends(get_crm_db)):
    return [] # Legacy placeholder

# ==============================================================================
# 6. ERP SYSTEM INTEGRATION
# ==============================================================================

# Include existing FastAPI ERP router with /api/v1 prefix
app.include_router(api_router, prefix="/api/v1")

# ==============================================================================
# 7. LIFECYCLE & STARTUP
# ==============================================================================

@app.on_event("startup")
def startup():
    print("=" * 80)
    print("[STARTUP] INTEGRATED BOPP ERP & CRM SYSTEM STARTING...")
    print("=" * 80)
    
    # 1. Prepare Linked Database
    print(f"[DB] Shared ERP & CRM Database: {settings.DATABASE_URL}")
    
    ERPBase.metadata.create_all(bind=erp_engine)
    ensure_user_security_columns()
    ensure_lead_campaign_column()
    ensure_lead_workflow_column()
    ensure_shared_activity_columns()
    ensure_bom_item_characteristic_optional_column()
    ensure_quotation_preview_meta_column()
    ensure_quotation_version_columns()
    ensure_quotation_name_column()
    ensure_invoice_sales_order_column()
    print("[SUCCESS] Integrated database tables ready!")
    
    # 2. Setup Default Users (ERP)
    from app.db.session import SessionLocal as ERPSessionLocal
    from app.models.user import User as ERPUser
    from app.core.security import get_password_hash as get_erp_hash
    
    db_erp = ERPSessionLocal()
    try:
        admin_user = db_erp.query(ERPUser).filter(ERPUser.email == "admin@test.com").first()
        if not admin_user:
            print("[AUTH] Creating default ERP admin...")
            admin = ERPUser(
                email="admin@test.com",
                hashed_password=get_erp_hash("admin123"),
                full_name="ERP Admin",
                is_active=True,
                is_superuser=True,
                force_password_change=False,
                last_password_changed_at=datetime.datetime.utcnow(),
            )
            db_erp.add(admin)
            db_erp.commit()
            db_erp.refresh(admin)
            admin_user = admin
        else:
            # Keep default admin usable after introducing password-change enforcement.
            admin_user.force_password_change = False
            if not admin_user.last_password_changed_at:
                admin_user.last_password_changed_at = datetime.datetime.utcnow()
            db_erp.commit()

        seed_rbac_defaults(db_erp, admin_user=admin_user)
    finally: db_erp.close()
    
    # 3. Setup Default Users (CRM)
    db_crm = ERPSessionLocal()
    try:
        ensure_default_company_profile(db_crm)
        if not db_crm.query(CRMUser).filter(CRMUser.email == "admin@test.com").first():
            print("[AUTH] Creating default CRM admin...")
            user = CRMUser(email="admin@test.com", password=generate_password_hash("admin123"))
            db_crm.add(user)
            db_crm.commit()
        seed_existing_quotations_versions(db_crm)
    finally:
        db_crm.close()

    print("=" * 80)
    print("SYSTEM READY")
    print(f"ERP API: http://localhost:8000/api/v1")
    print(f"CRM API: http://localhost:8000/api")
    print(f"DOCS:    http://localhost:8000/docs")
    print("=" * 80)

@app.get("/")
def root():
    return {
        "status": "online",
        "system": "BOPP Integrated ERP & CRM",
        "version": "3.0.0",
        "endpoints": {
            "crm": "/api",
            "erp": "/api/v1",
            "docs": "/docs"
        }
    }


@app.get("/health/live", tags=["health"])
def health_live():
    return {"status": "ok"}


@app.get("/health/ready", tags=["health"])
def health_ready():
    from sqlalchemy import text

    try:
        with erp_engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(status_code=503, content={"status": "unavailable", "database": "unavailable"})
    return {"status": "ok", "database": "ok"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=os.getenv("UVICORN_RELOAD") == "1",
    )
