import os
import jwt
import datetime
from typing import List, Optional
from io import BytesIO

from fastapi import FastAPI, Request, Depends, HTTPException, status, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, StreamingResponse
from sqlalchemy import create_engine, Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, event, func
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session, relationship
from werkzeug.security import generate_password_hash, check_password_hash

# ReportLab for PDF generation
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER

# Existing ERP Imports
from app.core.config import settings
from app.db.session import engine as erp_engine
from app.db.base import Base as ERPBase
from app.api.v1.endpoints.api import api_router

# ==============================================================================
# 1. INITIALIZATION & CONFIGURATION
# ==============================================================================

app = FastAPI(
    title="BOPP Integrated ERP & CRM System",
    description="Unified Backend for Manufacturing ERP and CRM",
    version="3.0.0"
)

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

# ==============================================================================
# 2. CRM DATABASE CONFIGURATION
# ==============================================================================

# New CRM Database location as requested: next to bopp_erp.db
CRM_DATABASE_URL = "sqlite:///./bopp_crm.db"

crm_engine = create_engine(
    CRM_DATABASE_URL,
    connect_args={"check_same_thread": False},
    echo=False
)

# Enable foreign keys for CRM SQLite
@event.listens_for(crm_engine, "connect")
def set_sqlite_pragma(dbapi_conn, connection_record):
    cursor = dbapi_conn.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()

CRMSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=crm_engine)
CRMBase = declarative_base()

def get_crm_db():
    db = CRMSessionLocal()
    try:
        yield db
    finally:
        db.close()

# ==============================================================================
# 3. CRM MODELS (Migrated from appp.py)
# ==============================================================================

class CRMUser(CRMBase):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String(100), unique=True, nullable=False)
    password = Column(String(200), nullable=False)

class CRMCampaign(CRMBase):
    __tablename__ = "campaigns"
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False)
    start_date = Column(String(20), nullable=False)
    end_date = Column(String(20), nullable=False)
    description = Column(Text)
    campaign_owner = Column(String(100))
    type = Column(String(50))
    status = Column(String(50))
    budgeted_cost = Column(Float, default=0)
    actual_cost = Column(Float, default=0)
    expected_revenue = Column(Float, default=0)

class CRMLead(CRMBase):
    __tablename__ = "leads"
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False)
    job_title = Column(String(100))
    company = Column(String(150))
    email = Column(String(100))
    phone = Column(String(20))
    lead_status = Column(String(50))
    lead_source = Column(String(50))
    type = Column(String(50))
    assigned_to = Column(String(100))
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class CRMQuotation(CRMBase):
    __tablename__ = "quotations"
    id = Column(Integer, primary_key=True)
    quote_number = Column(String(50), unique=True)
    lead_id = Column(Integer, ForeignKey("leads.id"), nullable=False)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=True)
    status = Column(String(50), default="Draft")
    subtotal = Column(Float, default=0)
    tax = Column(Float, default=0)
    discount = Column(Float, default=0)
    total = Column(Float, default=0)
    valid_until = Column(String(20))
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
    
    items = relationship("CRMQuotationItem", back_populates="quotation", cascade="all, delete-orphan")

class CRMQuotationItem(CRMBase):
    __tablename__ = "quotation_items"
    id = Column(Integer, primary_key=True)
    quotation_id = Column(Integer, ForeignKey("quotations.id"))
    name = Column(String(150))
    description = Column(Text)
    quantity = Column(Integer)
    price = Column(Float)
    total = Column(Float)

    quotation = relationship("CRMQuotation", back_populates="items")

class CRMInvoice(CRMBase):
    __tablename__ = "invoices"
    id = Column(Integer, primary_key=True)
    invoice_number = Column(String(50), unique=True)
    quotation_id = Column(Integer, ForeignKey("quotations.id"))
    total = Column(Float)
    status = Column(String(50), default="Pending")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

# Legacy ERP models in CRM DB (to maintain appp.py compatibility)
class CRMMaterial(CRMBase):
    __tablename__ = "material"
    id = Column(Integer, primary_key=True)
    code = Column(String(50), unique=True, nullable=False)
    name = Column(String(200), nullable=False)
    material_type = Column(String(50), nullable=False)
    category = Column(String(100))
    base_uom = Column(String(20), nullable=False)
    standard_cost = Column(Float, default=0)
    scrap_percent = Column(Float, default=0)
    lead_time_days = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    image_url = Column(String(500))
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
class CRMBOMHeader(CRMBase):
    __tablename__ = "bom_header"
    id = Column(Integer, primary_key=True)
    material_id = Column(Integer, ForeignKey("material.id"), unique=True)
    bom_number = Column(String(50), unique=True)
    version = Column(String(20), default="1.0")
    output_qty = Column(Float, default=1.0)
    output_uom = Column(String(20))
    process_scrap_notes = Column(Text)

class CRMBOMItem(CRMBase):
    __tablename__ = "bom_item"
    id = Column(Integer, primary_key=True)
    bom_id = Column(Integer, ForeignKey("bom_header.id"))
    component_id = Column(Integer, ForeignKey("material.id"))
    quantity = Column(Float)
    uom = Column(String(20))
    scrap_percent = Column(Float, default=0)
    sequence = Column(Integer, default=0)
    notes = Column(Text)
    is_optional = Column(Boolean, default=False)

class CRMUOMConversion(CRMBase):
    __tablename__ = "uom_conversion"
    id = Column(Integer, primary_key=True)
    from_uom = Column(String(20), nullable=False)
    to_uom = Column(String(20), nullable=False)
    conversion_factor = Column(Float, nullable=False)
    formula = Column(String(200))
    notes = Column(Text)

class CRMScrapConfig(CRMBase):
    __tablename__ = "scrap_config"
    id = Column(Integer, primary_key=True)
    scrap_type = Column(String(100), unique=True)
    source_process = Column(String(100))
    erp_treatment = Column(String(100))
    is_recoverable = Column(Boolean, default=False)
    is_saleable = Column(Boolean, default=False)
    recovery_rate = Column(Float, default=0)
    notes = Column(Text)

# ==============================================================================
# 4. HELPER FUNCTIONS
# ==============================================================================

def generate_crm_quote_number(db: Session):
    year = datetime.datetime.utcnow().year
    count = db.query(CRMQuotation).count() + 1
    return f"QT-{year}-{str(count).zfill(4)}"

def generate_crm_invoice_number(db: Session):
    year = datetime.datetime.utcnow().year
    count = db.query(CRMInvoice).count() + 1
    return f"INV-{year}-{str(count).zfill(4)}"

def generate_crm_bom_number(db: Session):
    year = datetime.datetime.utcnow().year
    count = db.query(CRMBOMHeader).count() + 1
    return f"BOM-{year}-{str(count).zfill(4)}"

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
                "user_id": user.id,
                "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=1)
            },
            settings.SECRET_KEY, # Use common secret
            algorithm="HS256"
        )
        return {"token": token}
    return JSONResponse({"message": "Invalid credentials"}, status_code=401)

# Campaigns
@app.get("/api/campaigns")
def get_campaigns(db: Session = Depends(get_crm_db)):
    campaigns = db.query(CRMCampaign).all()
    return [{
        "id": c.id, "name": c.name, "startDate": c.start_date, "endDate": c.end_date,
        "description": c.description, "campaignOwner": c.campaign_owner,
        "type": c.type, "status": c.status, "budgetedCost": c.budgeted_cost,
        "actualCost": c.actual_cost, "expectedRevenue": c.expected_revenue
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
def delete_campaign(id: int, db: Session = Depends(get_crm_db)):
    c = db.query(CRMCampaign).get(id)
    if not c: raise HTTPException(404, "Campaign not found")
    db.delete(c)
    db.commit()
    return {"message": "Campaign deleted"}

# Leads
@app.get("/api/leads")
def get_leads(db: Session = Depends(get_crm_db)):
    leads = db.query(CRMLead).order_by(CRMLead.created_at.desc()).all()
    return [{
        "id": l.id, "name": l.name, "jobTitle": l.job_title, "company": l.company,
        "email": l.email, "phone": l.phone, "leadStatus": l.lead_status,
        "leadSource": l.lead_source, "type": l.type, "assignedTo": l.assigned_to,
        "description": l.description, "createdAt": l.created_at.isoformat(),
        "updatedAt": l.updated_at.isoformat()
    } for l in leads]

@app.post("/api/leads")
def add_lead(data: dict = Body(...), db: Session = Depends(get_crm_db)):
    l = CRMLead(
        name=data["name"], job_title=data.get("jobTitle"), company=data.get("company"),
        email=data.get("email"), phone=data.get("phone"), lead_status=data.get("leadStatus", "New"),
        lead_source=data.get("leadSource"), type=data.get("type"), assigned_to=data.get("assignedTo"),
        description=data.get("description")
    )
    db.add(l)
    db.commit()
    return {"message": "Lead added", "id": l.id}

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
            "total": q.total, "createdAt": q.created_at.isoformat()
        })
    return res

@app.get("/api/quotations/{id}")
def get_single_quote(id: int, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quote not found")
    lead = db.query(CRMLead).get(q.lead_id)
    camp = db.query(CRMCampaign).get(q.campaign_id) if q.campaign_id else None
    return {
        "id": q.id, "quoteNumber": q.quote_number, "leadId": q.lead_id,
        "leadName": lead.name if lead else None, "campaignId": q.campaign_id,
        "campaignName": camp.name if camp else None, "status": q.status,
        "subtotal": q.subtotal, "tax": q.tax, "discount": q.discount, "total": q.total,
        "validUntil": q.valid_until, "notes": q.notes, "createdAt": q.created_at.isoformat(),
        "items": [{
            "id": i.id, "name": i.name, "description": i.description,
            "quantity": i.quantity, "price": i.price, "total": i.total
        } for i in q.items]
    }

@app.post("/api/quotations")
def create_quote(data: dict = Body(...), db: Session = Depends(get_crm_db)):
    if not data.get("leadId"): raise HTTPException(400, "Lead is required")
    q = CRMQuotation(
        quote_number=generate_crm_quote_number(db),
        lead_id=data["leadId"],
        campaign_id=data.get("campaignId"),
        status="Draft", valid_until=data.get("validUntil"), notes=data.get("notes")
    )
    subtotal = 0
    for item in data.get("items", []):
        lt = item["quantity"] * item["price"]
        subtotal += lt
        q.items.append(CRMQuotationItem(
            name=item["name"], description=item.get("description", ""),
            quantity=item["quantity"], price=item["price"], total=lt
        ))
    tax_p = float(data.get("tax", 0))
    tax_a = (subtotal * tax_p) / 100
    disc = float(data.get("discount", 0))
    q.subtotal, q.tax, q.discount, q.total = subtotal, tax_p, disc, (subtotal + tax_a - disc)
    db.add(q)
    db.commit()
    return {"message": "Quotation created", "id": q.id, "quoteNumber": q.quote_number}

# PDF Generator (converted from Flask send_file)
@app.get("/api/quotations/{id}/pdf")
def get_quote_pdf(id: int, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quote not found")
    lead = db.query(CRMLead).get(q.lead_id)
    
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.5*inch, bottomMargin=0.5*inch, leftMargin=0.75*inch, rightMargin=0.75*inch)
    elements = []
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=24, textColor=colors.HexColor('#1e40af'), spaceAfter=30)
    header_style = ParagraphStyle('Header', parent=styles['Heading2'], fontSize=14, textColor=colors.HexColor('#334155'), spaceAfter=12)
    
    elements.append(Paragraph("YOUR COMPANY NAME", title_style))
    elements.append(Paragraph("123 Business Street, City, State 12345", styles['Normal']))
    elements.append(Spacer(1, 0.3*inch))
    elements.append(Paragraph(f"QUOTATION", header_style))
    elements.append(Paragraph(f"Quote #: {q.quote_number}", styles['Normal']))
    elements.append(Paragraph(f"Date: {q.created_at.strftime('%B %d, %Y')}", styles['Normal']))
    elements.append(Spacer(1, 0.3*inch))
    
    if lead:
        elements.append(Paragraph("BILL TO:", header_style))
        elements.append(Paragraph(f"<b>{lead.name}</b>", styles['Normal']))
        if lead.company: elements.append(Paragraph(lead.company, styles['Normal']))
        elements.append(Spacer(1, 0.3*inch))

    table_data = [["Item", "Description", "Qty", "Price", "Total"]]
    for item in q.items:
        table_data.append([item.name, item.description or "-", str(item.quantity), f"₹{item.price:,.2f}", f"₹{item.total:,.2f}"])
    table_data.append(["", "", "", "Subtotal:", f"₹{q.subtotal:,.2f}"])
    tax_amt = (q.subtotal * q.tax) / 100
    table_data.append(["", "", "", f"Tax ({q.tax}%):", f"₹{tax_amt:,.2f}"])
    table_data.append(["", "", "", "TOTAL:", f"₹{q.total:,.2f}"])
    
    table = Table(table_data, colWidths=[2*inch, 2.5*inch, 0.75*inch, 1*inch, 1*inch])
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('GRID', (0, 0), (-1, -4), 1, colors.HexColor('#e2e8f0')),
        ('ALIGN', (3, 1), (-1, -1), 'RIGHT'),
    ]))
    elements.append(table)
    doc.build(elements)
    buffer.seek(0)
    return StreamingResponse(buffer, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=Quote_{q.quote_number}.pdf"})

# Invoices
@app.post("/api/quotations/{id}/convert")
def convert_to_invoice(id: int, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q or q.status != "Accepted": raise HTTPException(400, "Only accepted quotes can be converted")
    inv = CRMInvoice(invoice_number=generate_crm_invoice_number(db), quotation_id=q.id, total=q.total)
    db.add(inv)
    db.commit()
    return {"message": "Converted to invoice", "invoiceNumber": inv.invoice_number}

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

# CRM Legacy ERP Routes (for Materials/BOM in CRM database)
@app.get("/api/materials")
def get_crm_materials(type: Optional[str] = None, db: Session = Depends(get_crm_db)):
    query = db.query(CRMMaterial).filter(CRMMaterial.is_active == True)
    if type: query = query.filter(CRMMaterial.material_type == type)
    materials = query.all()
    return [{
        "id": m.id, "code": m.code, "name": m.name, "materialType": m.material_type,
        "baseUom": m.base_uom, "standardCost": m.standard_cost, "hasBOM": False # Simplified for CRM
    } for m in materials]

@app.get("/api/uom-conversions")
def get_crm_uoms(db: Session = Depends(get_crm_db)):
    uoms = db.query(CRMUOMConversion).all()
    return [{"id": c.id, "fromUOM": c.from_uom, "toUOM": c.to_uom, "conversionFactor": c.conversion_factor} for c in uoms]

@app.get("/api/scrap-config")
def get_crm_scrap(db: Session = Depends(get_crm_db)):
    configs = db.query(CRMScrapConfig).all()
    return [{"id": c.id, "scrapType": c.scrap_type} for c in configs]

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
    print("🚀 INTEGRATED BOPP ERP & CRM SYSTEM STARTING...")
    print("=" * 80)
    
    # 1. Prepare Databases
    print(f"[DB] ERP Database: {settings.DATABASE_URL}")
    print(f"[DB] CRM Database: {CRM_DATABASE_URL} (Renamed from crm.db)")
    
    ERPBase.metadata.create_all(bind=erp_engine)
    CRMBase.metadata.create_all(bind=crm_engine)
    print("[SUCCESS] All database tables ready!")
    
    # 2. Setup Default Users (ERP)
    from app.db.session import SessionLocal as ERPSessionLocal
    from app.models.user import User as ERPUser
    from app.core.security import get_password_hash as get_erp_hash
    
    db_erp = ERPSessionLocal()
    try:
        if not db_erp.query(ERPUser).filter(ERPUser.email == "admin@test.com").first():
            print("[AUTH] Creating default ERP admin...")
            admin = ERPUser(email="admin@test.com", hashed_password=get_erp_hash("admin123"), full_name="ERP Admin", is_active=True, is_superuser=True)
            db_erp.add(admin)
            db_erp.commit()
    finally: db_erp.close()
    
    # 3. Setup Default Users (CRM)
    db_crm = CRMSessionLocal()
    try:
        if not db_crm.query(CRMUser).filter(CRMUser.email == "admin@test.com").first():
            print("[AUTH] Creating default CRM admin...")
            user = CRMUser(email="admin@test.com", password=generate_password_hash("admin123"))
            db_crm.add(user)
            db_crm.commit()
    finally: db_crm.close()

    print("=" * 80)
    print("✅ SYSTEM READY")
    print(f"👉 ERP API: http://localhost:8000/api/v1")
    print(f"👉 CRM API: http://localhost:8000/api")
    print(f"👉 DOCS:    http://localhost:8000/docs")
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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)