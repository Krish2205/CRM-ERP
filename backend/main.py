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
from app.db.session import engine as erp_engine, SessionLocal as ERPSessionLocal
from app.db.base import Base as ERPBase
from app.api.v1.endpoints.api import api_router
from app.models import (
    Material, BOMHeader, User as ERPUser, BOMSimple,
    CRMUser, CRMCampaign, CRMLead, CRMQuotation, CRMQuotationItem, CRMInvoice
)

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
    count = db.query(CRMInvoice).count() + 1
    return f"INV-{year}-{str(count).zfill(4)}"

def generate_crm_bom_number(db: Session):
    year = datetime.datetime.utcnow().year
    count = db.query(BOMHeader).count() + 1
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
        "actualCost": c.actual_cost, "expectedRevenue": c.expected_revenue,
        "is_active": c.is_active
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
    if permanent:
        db.delete(c)
    else:
        c.is_active = False
    db.commit()
    return {"message": "Campaign " + ("deleted permanently" if permanent else "soft deleted")}

# Leads
@app.get("/api/leads")
def get_leads(db: Session = Depends(get_crm_db)):
    leads = db.query(CRMLead).order_by(CRMLead.created_at.desc()).all()
    return [{
        "id": l.id, "name": l.name, "jobTitle": l.job_title, "company": l.company,
        "companyAddress": l.company_address, "pincode": l.pincode,
        "email": l.email, "phone": l.phone, "leadStatus": l.lead_status,
        "leadSource": l.lead_source, "type": l.type, "assignedTo": l.assigned_to,
        "description": l.description, "createdAt": l.created_at.isoformat(),
        "updatedAt": l.updated_at.isoformat(), "is_active": l.is_active
    } for l in leads]

@app.post("/api/leads")
def add_lead(data: dict = Body(...), db: Session = Depends(get_crm_db)):
    l = CRMLead(
        name=data["name"], job_title=data.get("jobTitle"), company=data.get("company"),
        company_address=data.get("companyAddress"), pincode=data.get("pincode"),
        email=data.get("email"), phone=data.get("phone"), lead_status=data.get("leadStatus", "New"),
        lead_source=data.get("leadSource"), type=data.get("type"), assigned_to=data.get("assignedTo"),
        description=data.get("description")
    )
    db.add(l)
    db.commit()
    return {"message": "Lead added", "id": l.id}

@app.put("/api/leads/{id}")
def update_lead(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    l = db.query(CRMLead).get(id)
    if not l: raise HTTPException(404, "Lead not found")
    for k, v in data.items():
        key = k
        if k == "jobTitle": key = "job_title"
        elif k == "leadStatus": key = "lead_status"
        elif k == "leadSource": key = "lead_source"
        elif k == "assignedTo": key = "assigned_to"
        elif k == "companyAddress": key = "company_address"
        if hasattr(l, key): setattr(l, key, v)
    db.commit()
    return {"message": "Lead updated"}

@app.delete("/api/leads/{id}")
def delete_lead(id: int, permanent: bool = False, db: Session = Depends(get_crm_db)):
    l = db.query(CRMLead).get(id)
    if not l: raise HTTPException(404, "Lead not found")
    if permanent:
        db.delete(l)
    else:
        l.is_active = False
    db.commit()
    return {"message": "Lead " + ("deleted permanently" if permanent else "soft deleted")}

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
            "total": q.total, "createdAt": q.created_at.isoformat(), "is_active": q.is_active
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
            "quantity": i.quantity, "price": i.price, "total": i.total,
            "material_id": i.material_id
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
        
        # Extract BOM ID and Material ID, handling potential prefixes from frontend
        raw_bom_id = item.get("bom_id")
        clean_bom_id = None
        if isinstance(raw_bom_id, str):
            if raw_bom_id.startswith("hdr_"): clean_bom_id = int(raw_bom_id.replace("hdr_", ""))
            elif raw_bom_id.startswith("smp_"): clean_bom_id = int(raw_bom_id.replace("smp_", ""))
        elif isinstance(raw_bom_id, int):
            clean_bom_id = raw_bom_id

        q.items.append(CRMQuotationItem(
            name=item["name"], 
            description=item.get("description", ""),
            quantity=item["quantity"], 
            price=item["price"], 
            total=lt,
            material_id=item.get("material_id"),
            bom_id=clean_bom_id
        ))
    tax_p = float(data.get("tax", 0))
    tax_a = (subtotal * tax_p) / 100
    disc = float(data.get("discount", 0))
    q.subtotal, q.tax, q.discount, q.total = subtotal, tax_p, disc, (subtotal + tax_a - disc)
    db.add(q)
    db.commit()
    return {"message": "Quotation created", "id": q.id, "quoteNumber": q.quote_number}

@app.put("/api/quotations/{id}")
def update_quote(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quote not found")
    
    if "status" in data: q.status = data["status"]
    if "notes" in data: q.notes = data["notes"]
    if "validUntil" in data: q.valid_until = data["validUntil"]
    if "tax" in data: q.tax = float(data["tax"])
    if "discount" in data: q.discount = float(data["discount"])
    
    if "items" in data:
        # Clear existing items and re-add
        for item in q.items: db.delete(item)
        q.items = []
        subtotal = 0
        for item in data["items"]:
            lt = item["quantity"] * item["price"]
            subtotal += lt
            
            # Handle BOM ID extraction
            raw_bom_id = item.get("bom_id")
            clean_bom_id = None
            if isinstance(raw_bom_id, str):
                if raw_bom_id.startswith("hdr_"): clean_bom_id = int(raw_bom_id.replace("hdr_", ""))
                elif raw_bom_id.startswith("smp_"): clean_bom_id = int(raw_bom_id.replace("smp_", ""))
            elif isinstance(raw_bom_id, int):
                clean_bom_id = raw_bom_id

            q.items.append(CRMQuotationItem(
                name=item["name"], 
                description=item.get("description", ""),
                quantity=item["quantity"], 
                price=item["price"], 
                total=lt,
                material_id=item.get("material_id"),
                bom_id=clean_bom_id
            ))
        q.subtotal = subtotal
        tax_a = (subtotal * q.tax) / 100
        q.total = subtotal + tax_a - q.discount
        
    db.commit()
    return {"message": "Quotation updated"}

@app.delete("/api/quotations/{id}")
def delete_quotation(id: int, permanent: bool = False, db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quotation not found")
    if permanent:
        db.delete(q)
    else:
        q.is_active = False
    db.commit()
    return {"message": "Quotation " + ("deleted permanently" if permanent else "soft deleted")}

@app.patch("/api/quotations/{id}/status")
def update_quotation_status(id: int, data: dict = Body(...), db: Session = Depends(get_crm_db)):
    q = db.query(CRMQuotation).get(id)
    if not q: raise HTTPException(404, "Quotation not found")
    if "status" in data:
        q.status = data["status"]
        db.commit()
    return {"message": "Status updated"}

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

@app.get("/api/boms")
def get_quotation_boms(db: Session = Depends(get_crm_db)):
    # 1. Fetch from BOMHeader (Standard ERP)
    boms_header = db.query(BOMHeader).filter(BOMHeader.is_active == True).all()
    
    # 2. Fetch from BOMSimple (Hierarchical BOMs)
    boms_simple = db.query(BOMSimple).filter(BOMSimple.is_active == True).all()
    
    res = []
    
    # Process Standard BOMs
    for b in boms_header:
        res.append({
            "id": f"hdr_{b.id}",
            "original_id": b.id,
            "type": "standard",
            "bom_number": b.bom_number,
            "bom_name": b.bom_name or f"BOM {b.bom_number}",
            "material_id": b.material_id,
            "material_name": b.material.name if b.material else "Unknown",
            "material_code": b.material.code if b.material else "—",
            "standard_cost": b.standard_cost or 0
        })
        
    # Process Hierarchical BOMs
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
    print("[SUCCESS] Integrated database tables ready!")
    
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
    db_crm = ERPSessionLocal()
    try:
        if not db_crm.query(CRMUser).filter(CRMUser.email == "admin@test.com").first():
            print("[AUTH] Creating default CRM admin...")
            user = CRMUser(email="admin@test.com", password=generate_password_hash("admin123"))
            db_crm.add(user)
            db_crm.commit()
    finally: db_crm.close()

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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)