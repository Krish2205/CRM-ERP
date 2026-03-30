from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
import jwt, datetime
from werkzeug.security import generate_password_hash, check_password_hash

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER
from io import BytesIO
import os


app = Flask(__name__)

# Allow all localhost origins (5173, 5174, 3000, etc.) for both /api/* and /login
CORS(app, resources={
    r"/api/*": {
        "origins": ["http://localhost:5173", "http://localhost:5174", "http://localhost:3000", "http://127.0.0.1:5173", "http://127.0.0.1:5174"],
        "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    },
    r"/login": {
        "origins": ["http://localhost:5173", "http://localhost:5174", "http://localhost:3000", "http://127.0.0.1:5173", "http://127.0.0.1:5174"],
        "methods": ["POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

app.config["SECRET_KEY"] = "super_secret_key"
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///crm.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

db = SQLAlchemy(app)

# =====================
# CRM DATABASE MODELS
# =====================

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(100), unique=True, nullable=False)
    password = db.Column(db.String(200), nullable=False)

class Campaign(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    start_date = db.Column(db.String(20), nullable=False)
    end_date = db.Column(db.String(20), nullable=False)
    description = db.Column(db.Text)
    campaign_owner = db.Column(db.String(100))
    type = db.Column(db.String(50))
    status = db.Column(db.String(50))
    budgeted_cost = db.Column(db.Float)
    actual_cost = db.Column(db.Float)
    expected_revenue = db.Column(db.Float)

class Lead(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    job_title = db.Column(db.String(100))
    company = db.Column(db.String(150))
    email = db.Column(db.String(100))
    phone = db.Column(db.String(20))
    lead_status = db.Column(db.String(50))
    lead_source = db.Column(db.String(50))
    type = db.Column(db.String(50))
    assigned_to = db.Column(db.String(100))
    description = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class Quotation(db.Model):
    __tablename__ = "quotation"
    id = db.Column(db.Integer, primary_key=True)
    quote_number = db.Column(db.String(50), unique=True)
    lead_id = db.Column(db.Integer, db.ForeignKey("lead.id"), nullable=False)
    campaign_id = db.Column(db.Integer, db.ForeignKey("campaign.id"), nullable=True)
    status = db.Column(db.String(50), default="Draft")
    subtotal = db.Column(db.Float, default=0)
    tax = db.Column(db.Float, default=0)
    discount = db.Column(db.Float, default=0)
    total = db.Column(db.Float, default=0)
    valid_until = db.Column(db.String(20))
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
    items = db.relationship("QuotationItem", backref="quotation", cascade="all, delete-orphan", lazy=True)

class QuotationItem(db.Model):
    __tablename__ = "quotation_item"
    id = db.Column(db.Integer, primary_key=True)
    quotation_id = db.Column(db.Integer, db.ForeignKey("quotation.id"))
    name = db.Column(db.String(150))
    description = db.Column(db.Text)
    quantity = db.Column(db.Integer)
    price = db.Column(db.Float)
    total = db.Column(db.Float)

class Invoice(db.Model):
    __tablename__ = "invoice"
    id = db.Column(db.Integer, primary_key=True)
    invoice_number = db.Column(db.String(50), unique=True)
    quotation_id = db.Column(db.Integer, db.ForeignKey("quotation.id"))
    total = db.Column(db.Float)
    status = db.Column(db.String(50), default="Pending")
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)

# =====================
# ERP/MRP MODELS - BOM & MATERIALS
# =====================

class Material(db.Model):
    """Master data for all materials - Raw Material, Semi-Finished, Finished Goods"""
    __tablename__ = "material"
    
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(200), nullable=False)
    material_type = db.Column(db.String(50), nullable=False)  # RM, SF, FG
    category = db.Column(db.String(100))
    base_uom = db.Column(db.String(20), nullable=False)
    standard_cost = db.Column(db.Float, default=0)
    scrap_percent = db.Column(db.Float, default=0)
    lead_time_days = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    image_url = db.Column(db.String(500))
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
    
    # Relationships
    bom_header = db.relationship("BOMHeader", backref="product", uselist=False, cascade="all, delete-orphan")
    

class BOMHeader(db.Model):
    """BOM Header - one per finished/semi-finished product"""
    __tablename__ = "bom_header"
    
    id = db.Column(db.Integer, primary_key=True)
    material_id = db.Column(db.Integer, db.ForeignKey("material.id"), nullable=False, unique=True)
    bom_number = db.Column(db.String(50), unique=True)
    version = db.Column(db.String(20), default="1.0")
    output_qty = db.Column(db.Float, default=1.0)
    output_uom = db.Column(db.String(20))
    process_scrap_notes = db.Column(db.Text)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
    
    # Relationships
    items = db.relationship("BOMItem", backref="bom", cascade="all, delete-orphan", lazy=True)


class BOMItem(db.Model):
    """BOM Line Items - components required"""
    __tablename__ = "bom_item"
    
    id = db.Column(db.Integer, primary_key=True)
    bom_id = db.Column(db.Integer, db.ForeignKey("bom_header.id"), nullable=False)
    component_id = db.Column(db.Integer, db.ForeignKey("material.id"), nullable=False)
    quantity = db.Column(db.Float, nullable=False)
    uom = db.Column(db.String(20), nullable=False)
    scrap_percent = db.Column(db.Float, default=0)
    sequence = db.Column(db.Integer, default=0)
    notes = db.Column(db.Text)
    is_optional = db.Column(db.Boolean, default=False)
    
    # Relationship to get component details
    component = db.relationship("Material", foreign_keys=[component_id])


class UOMConversion(db.Model):
    """Unit of Measure conversion rules"""
    __tablename__ = "uom_conversion"
    
    id = db.Column(db.Integer, primary_key=True)
    from_uom = db.Column(db.String(20), nullable=False)
    to_uom = db.Column(db.String(20), nullable=False)
    conversion_factor = db.Column(db.Float, nullable=False)
    formula = db.Column(db.String(200))
    notes = db.Column(db.Text)
    
    __table_args__ = (
        db.UniqueConstraint('from_uom', 'to_uom', name='_uom_pair_uc'),
    )


class ScrapConfig(db.Model):
    """Scrap type configuration"""
    __tablename__ = "scrap_config"
    
    id = db.Column(db.Integer, primary_key=True)
    scrap_type = db.Column(db.String(100), nullable=False, unique=True)
    source_process = db.Column(db.String(100))
    erp_treatment = db.Column(db.String(100))
    is_recoverable = db.Column(db.Boolean, default=False)
    is_saleable = db.Column(db.Boolean, default=False)
    recovery_rate = db.Column(db.Float, default=0)
    notes = db.Column(db.Text)


# =====================
# HELPER FUNCTIONS
# =====================

def generate_quote_number():
    year = datetime.datetime.utcnow().year
    count = Quotation.query.count() + 1
    return f"QT-{year}-{str(count).zfill(4)}"

def generate_invoice_number():
    year = datetime.datetime.utcnow().year
    count = Invoice.query.count() + 1
    return f"INV-{year}-{str(count).zfill(4)}"

def generate_bom_number():
    year = datetime.datetime.utcnow().year
    count = BOMHeader.query.count() + 1
    return f"BOM-{year}-{str(count).zfill(4)}"


# =====================
# INIT DB + DEFAULT USER
# =====================

with app.app_context():
    db.create_all()
    if not User.query.filter_by(email="admin@test.com").first():
        user = User(
            email="admin@test.com",
            password=generate_password_hash("admin123")
        )
        db.session.add(user)
        db.session.commit()

# =====================
# AUTH ROUTE
# =====================

@app.route("/login", methods=["POST"])
def login():
    data = request.json
    user = User.query.filter_by(email=data["email"]).first()
    if user and check_password_hash(user.password, data["password"]):
        token = jwt.encode(
            {
                "user_id": user.id,
                "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=1)
            },
            app.config["SECRET_KEY"],
            algorithm="HS256"
        )
        return jsonify({"token": token})
    return jsonify({"message": "Invalid credentials"}), 401

# =====================
# CAMPAIGN ROUTES
# =====================

@app.route("/api/campaigns", methods=["GET"])
def get_campaigns():
    campaigns = Campaign.query.all()
    return jsonify([
        {
            "id": c.id,
            "name": c.name,
            "startDate": c.start_date,
            "endDate": c.end_date,
            "description": c.description,
            "campaignOwner": c.campaign_owner,
            "type": c.type,
            "status": c.status,
            "budgetedCost": c.budgeted_cost,
            "actualCost": c.actual_cost,
            "expectedRevenue": c.expected_revenue
        } for c in campaigns
    ])

@app.route("/api/campaigns", methods=["POST"])
def add_campaign():
    data = request.json
    campaign = Campaign(
        name=data.get("name"),
        start_date=data.get("startDate"),
        end_date=data.get("endDate"),
        description=data.get("description"),
        campaign_owner=data.get("campaignOwner"),
        type=data.get("type"),
        status=data.get("status"),
        budgeted_cost=data.get("budgetedCost", 0),
        actual_cost=data.get("actualCost", 0),
        expected_revenue=data.get("expectedRevenue", 0)
    )
    db.session.add(campaign)
    db.session.commit()
    return jsonify({"message": "Campaign added", "id": campaign.id})

@app.route("/api/campaigns/<int:id>", methods=["PUT"])
def update_campaign(id):
    data = request.json
    campaign = Campaign.query.get_or_404(id)

    campaign.name = data.get("name", campaign.name)
    campaign.start_date = data.get("startDate", campaign.start_date)
    campaign.end_date = data.get("endDate", campaign.end_date)
    campaign.description = data.get("description", campaign.description)
    campaign.campaign_owner = data.get("campaignOwner", campaign.campaign_owner)
    campaign.type = data.get("type", campaign.type)
    campaign.status = data.get("status", campaign.status)
    campaign.budgeted_cost = data.get("budgetedCost", campaign.budgeted_cost)
    campaign.actual_cost = data.get("actualCost", campaign.actual_cost)
    campaign.expected_revenue = data.get("expectedRevenue", campaign.expected_revenue)

    db.session.commit()
    return jsonify({"message": "Campaign updated"})

@app.route("/api/campaigns/<int:id>", methods=["DELETE"])
def delete_campaign(id):
    campaign = Campaign.query.get_or_404(id)
    db.session.delete(campaign)
    db.session.commit()
    return jsonify({"message": "Campaign deleted"})

# =====================
# LEAD ROUTES
# =====================

@app.route("/api/leads", methods=["GET"])
def get_leads():
    leads = Lead.query.order_by(Lead.created_at.desc()).all()

    return jsonify([
        {
            "id": l.id,
            "name": l.name,
            "jobTitle": l.job_title,
            "company": l.company,
            "email": l.email,
            "phone": l.phone,
            "leadStatus": l.lead_status,
            "leadSource": l.lead_source,
            "type": l.type,
            "assignedTo": l.assigned_to,
            "description": l.description,
            "createdAt": l.created_at.isoformat() if l.created_at else None,
            "updatedAt": l.updated_at.isoformat() if l.updated_at else None
        }
        for l in leads
    ])


@app.route("/api/leads", methods=["POST"])
def add_lead():
    data = request.json

    lead = Lead(
        name=data.get("name"),
        job_title=data.get("jobTitle"),
        company=data.get("company"),
        email=data.get("email"),
        phone=data.get("phone"),
        lead_status=data.get("leadStatus", "New"),
        lead_source=data.get("leadSource"),
        type=data.get("type"),
        assigned_to=data.get("assignedTo"),
        description=data.get("description")
    )

    db.session.add(lead)
    db.session.commit()

    return jsonify({
        "message": "Lead added",
        "id": lead.id,
        "createdAt": lead.created_at.isoformat() if lead.created_at else None
    })


@app.route("/api/leads/<int:id>", methods=["PUT"])
def update_lead(id):
    data = request.json
    lead = Lead.query.get_or_404(id)

    lead.name = data.get("name", lead.name)
    lead.job_title = data.get("jobTitle", lead.job_title)
    lead.company = data.get("company", lead.company)
    lead.email = data.get("email", lead.email)
    lead.phone = data.get("phone", lead.phone)
    lead.lead_status = data.get("leadStatus", lead.lead_status)
    lead.lead_source = data.get("leadSource", lead.lead_source)
    lead.type = data.get("type", lead.type)
    lead.assigned_to = data.get("assignedTo", lead.assigned_to)
    lead.description = data.get("description", lead.description)

    db.session.commit()

    return jsonify({"message": "Lead updated"})


@app.route("/api/leads/<int:id>", methods=["DELETE"])
def delete_lead(id):
    lead = Lead.query.get_or_404(id)
    db.session.delete(lead)
    db.session.commit()
    return jsonify({"message": "Lead deleted"})


# =====================
# QUOTATION ROUTES
# =====================

@app.route("/api/quotations", methods=["GET"])
def get_quotations():
    quotes = Quotation.query.order_by(Quotation.created_at.desc()).all()

    result = []

    for q in quotes:
        lead_name = None
        campaign_name = None

        if q.lead_id:
            lead = Lead.query.get(q.lead_id)
            if lead:
                lead_name = lead.name

        if q.campaign_id:
            campaign = Campaign.query.get(q.campaign_id)
            if campaign:
                campaign_name = campaign.name

        result.append({
            "id": q.id,
            "quoteNumber": q.quote_number,
            "lead": lead_name,
            "campaign": campaign_name,
            "status": q.status,
            "total": q.total,
            "createdAt": q.created_at.isoformat()
        })

    return jsonify(result)


@app.route("/api/quotations/<int:id>", methods=["GET"])
def get_single_quote(id):
    q = Quotation.query.get_or_404(id)

    lead = Lead.query.get(q.lead_id) if q.lead_id else None
    campaign = Campaign.query.get(q.campaign_id) if q.campaign_id else None

    return jsonify({
        "id": q.id,
        "quoteNumber": q.quote_number,
        "leadId": q.lead_id,
        "leadName": lead.name if lead else None,
        "campaignId": q.campaign_id,
        "campaignName": campaign.name if campaign else None,
        "status": q.status,
        "subtotal": q.subtotal,
        "tax": q.tax,
        "discount": q.discount,
        "total": q.total,
        "validUntil": q.valid_until,
        "notes": q.notes,
        "items": [
            {
                "id": i.id,
                "name": i.name,
                "description": i.description,
                "quantity": i.quantity,
                "price": i.price,
                "total": i.total
            } for i in q.items
        ],
        "createdAt": q.created_at.isoformat()
    })


@app.route("/api/quotations", methods=["POST"])
def create_quote():
    data = request.json

    # Validation
    if not data.get("leadId"):
        return jsonify({"error": "Lead is required"}), 400
    
    if not data.get("items") or len(data["items"]) == 0:
        return jsonify({"error": "At least one item is required"}), 400

    quote = Quotation(
        quote_number=generate_quote_number(),
        lead_id=data["leadId"],
        campaign_id=data.get("campaignId") if data.get("campaignId") else None,
        status="Draft",
        valid_until=data.get("validUntil"),
        notes=data.get("notes")
    )

    subtotal = 0

    for item in data["items"]:
        if not item.get("name") or item.get("quantity", 0) <= 0 or item.get("price", 0) < 0:
            return jsonify({"error": "Invalid item data"}), 400
            
        line_total = item["quantity"] * item["price"]
        subtotal += line_total

        quote.items.append(QuotationItem(
            name=item["name"],
            description=item.get("description", ""),
            quantity=item["quantity"],
            price=item["price"],
            total=line_total
        ))

    # Calculate tax as percentage
    tax_percentage = float(data.get("tax", 0))
    tax_amount = (subtotal * tax_percentage) / 100
    
    discount = float(data.get("discount", 0))
    total = subtotal + tax_amount - discount

    quote.subtotal = subtotal
    quote.tax = tax_percentage  # Store as percentage
    quote.discount = discount
    quote.total = total

    db.session.add(quote)
    db.session.commit()

    return jsonify({
        "message": "Quotation created successfully",
        "id": quote.id,
        "quoteNumber": quote.quote_number
    })


@app.route("/api/quotations/<int:id>/status", methods=["PATCH"])
def update_quote_status(id):
    q = Quotation.query.get_or_404(id)
    data = request.json

    allowed_status = [
        "Draft",
        "Sent",
        "Viewed",
        "Accepted",
        "Rejected",
        "Expired"
    ]

    if data.get("status") not in allowed_status:
        return jsonify({"error": "Invalid status"}), 400

    q.status = data["status"]
    db.session.commit()

    return jsonify({"message": "Status updated"})


@app.route("/api/quotations/<int:id>", methods=["PUT"])
def update_quote(id):
    q = Quotation.query.get_or_404(id)
    data = request.json

    q.lead_id = data.get("leadId", q.lead_id)
    q.campaign_id = data.get("campaignId") if data.get("campaignId") else None
    q.status = data.get("status", q.status)
    q.valid_until = data.get("validUntil")
    q.notes = data.get("notes")

    subtotal = 0

    # Clear old items
    q.items.clear()

    for item in data.get("items", []):
        line_total = item["quantity"] * item["price"]
        subtotal += line_total

        q.items.append(QuotationItem(
            name=item["name"],
            description=item.get("description", ""),
            quantity=item["quantity"],
            price=item["price"],
            total=line_total
        ))

    # Calculate tax as percentage
    tax_percentage = float(data.get("tax", 0))
    tax_amount = (subtotal * tax_percentage) / 100
    
    discount = float(data.get("discount", 0))
    total = subtotal + tax_amount - discount

    q.subtotal = subtotal
    q.tax = tax_percentage
    q.discount = discount
    q.total = total

    db.session.commit()

    return jsonify({"message": "Quotation updated successfully"})


@app.route("/api/quotations/<int:id>", methods=["DELETE"])
def delete_quote(id):
    q = Quotation.query.get_or_404(id)
    db.session.delete(q)
    db.session.commit()

    return jsonify({"message": "Quotation deleted"})


# =====================
# INVOICE GENERATION
# =====================

@app.route("/api/quotations/<int:id>/convert", methods=["POST"])
def convert_to_invoice(id):
    q = Quotation.query.get_or_404(id)

    if q.status != "Accepted":
        return jsonify({"error": "Only Accepted quotes can be converted"}), 400

    # Check if already converted
    existing = Invoice.query.filter_by(quotation_id=q.id).first()
    if existing:
        return jsonify({"error": "This quote has already been converted to an invoice"}), 400

    invoice = Invoice(
        invoice_number=generate_invoice_number(),
        quotation_id=q.id,
        total=q.total,
        status="Pending"
    )

    db.session.add(invoice)
    db.session.commit()

    return jsonify({
        "message": "Converted to invoice",
        "invoiceNumber": invoice.invoice_number,
        "invoiceId": invoice.id
    })


# =====================
# PDF GENERATION
# =====================

@app.route("/api/quotations/<int:id>/pdf", methods=["GET"])
def download_quote_pdf(id):
    q = Quotation.query.get_or_404(id)
    lead = Lead.query.get(q.lead_id) if q.lead_id else None
    
    # Create PDF in memory
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, 
                           topMargin=0.5*inch, 
                           bottomMargin=0.5*inch,
                           leftMargin=0.75*inch, 
                           rightMargin=0.75*inch)
    
    elements = []
    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.HexColor('#1e40af'),
        spaceAfter=30,
    )
    
    header_style = ParagraphStyle(
        'CustomHeader',
        parent=styles['Heading2'],
        fontSize=14,
        textColor=colors.HexColor('#334155'),
        spaceAfter=12,
    )
    
    normal_right = ParagraphStyle(
        'NormalRight',
        parent=styles['Normal'],
        alignment=TA_RIGHT,
    )
    
    # Company Header
    elements.append(Paragraph("YOUR COMPANY NAME", title_style))
    elements.append(Paragraph("123 Business Street, City, State 12345", styles['Normal']))
    elements.append(Paragraph("Email: contact@yourcompany.com | Phone: (123) 456-7890", styles['Normal']))
    elements.append(Spacer(1, 0.3*inch))
    
    # Quotation Title
    elements.append(Paragraph(f"QUOTATION", header_style))
    elements.append(Paragraph(f"Quote #: {q.quote_number}", styles['Normal']))
    elements.append(Paragraph(f"Date: {q.created_at.strftime('%B %d, %Y')}", styles['Normal']))
    
    if q.valid_until:
        elements.append(Paragraph(f"Valid Until: {q.valid_until}", styles['Normal']))
    
    elements.append(Spacer(1, 0.3*inch))
    
    # Client Information
    if lead:
        elements.append(Paragraph("BILL TO:", header_style))
        elements.append(Paragraph(f"<b>{lead.name}</b>", styles['Normal']))
        if lead.company:
            elements.append(Paragraph(lead.company, styles['Normal']))
        if lead.email:
            elements.append(Paragraph(f"Email: {lead.email}", styles['Normal']))
        if lead.phone:
            elements.append(Paragraph(f"Phone: {lead.phone}", styles['Normal']))
        
        elements.append(Spacer(1, 0.3*inch))
    
    # Items Table
    table_data = [["Item", "Description", "Qty", "Price", "Total"]]
    
    for item in q.items:
        table_data.append([
            Paragraph(item.name, styles['Normal']),
            Paragraph(item.description or "-", styles['Normal']),
            str(item.quantity),
            f"₹{item.price:,.2f}",
            f"₹{item.total:,.2f}"
        ])
    
    # Summary rows
    table_data.append(["", "", "", "Subtotal:", f"₹{q.subtotal:,.2f}"])
    
    tax_amount = (q.subtotal * q.tax) / 100
    table_data.append(["", "", "", f"Tax ({q.tax}%):", f"₹{tax_amount:,.2f}"])
    
    if q.discount > 0:
        table_data.append(["", "", "", "Discount:", f"-₹{q.discount:,.2f}"])
    
    table_data.append(["", "", "", "TOTAL:", f"₹{q.total:,.2f}"])
    
    table = Table(table_data, colWidths=[2*inch, 2.5*inch, 0.75*inch, 1*inch, 1*inch])
    table.setStyle(TableStyle([
        # Header row
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 10),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        
        # Data rows
        ('FONTNAME', (0, 1), (-1, -5), 'Helvetica'),
        ('FONTSIZE', (0, 1), (-1, -5), 9),
        ('ALIGN', (2, 1), (2, -5), 'CENTER'),
        ('ALIGN', (3, 1), (-1, -5), 'RIGHT'),
        ('VALIGN', (0, 1), (-1, -1), 'TOP'),
        ('GRID', (0, 0), (-1, -5), 1, colors.HexColor('#e2e8f0')),
        
        # Summary rows
        ('FONTNAME', (3, -4), (-1, -2), 'Helvetica'),
        ('ALIGN', (3, -4), (-1, -1), 'RIGHT'),
        ('LINEABOVE', (3, -4), (-1, -4), 1, colors.HexColor('#cbd5e1')),
        
        # Total row
        ('FONTNAME', (3, -1), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (3, -1), (-1, -1), 12),
        ('BACKGROUND', (3, -1), (-1, -1), colors.HexColor('#f1f5f9')),
        ('LINEABOVE', (3, -1), (-1, -1), 2, colors.HexColor('#1e40af')),
        ('TOPPADDING', (3, -1), (-1, -1), 12),
        ('BOTTOMPADDING', (3, -1), (-1, -1), 12),
    ]))
    
    elements.append(table)
    elements.append(Spacer(1, 0.4*inch))
    
    # Notes
    if q.notes:
        elements.append(Paragraph("Notes:", header_style))
        elements.append(Paragraph(q.notes, styles['Normal']))
        elements.append(Spacer(1, 0.2*inch))
    
    # Terms
    elements.append(Paragraph("Terms & Conditions:", header_style))
    elements.append(Paragraph("1. Payment is due within 30 days of the quote date.", styles['Normal']))
    elements.append(Paragraph("2. This quote is valid for 30 days from the date of issue.", styles['Normal']))
    elements.append(Paragraph("3. Prices are subject to change without notice.", styles['Normal']))
    
    elements.append(Spacer(1, 0.4*inch))
    elements.append(Paragraph("Thank you for your business!", styles['Normal']))
    
    # Build PDF
    doc.build(elements)
    
    # Move buffer position to beginning
    buffer.seek(0)
    
    return send_file(
        buffer,
        mimetype='application/pdf',
        as_attachment=True,
        download_name=f'Quote_{q.quote_number}.pdf'
    )


# =====================
# INVOICE ROUTES
# =====================

@app.route("/api/invoices", methods=["GET"])
def get_invoices():
    invoices = Invoice.query.order_by(Invoice.created_at.desc()).all()
    result = []
    for i in invoices:
        quote = Quotation.query.get(i.quotation_id) if i.quotation_id else None
        lead  = Lead.query.get(quote.lead_id) if quote and quote.lead_id else None
        result.append({
            "id":            i.id,
            "invoiceNumber": i.invoice_number,
            "quotationId":   i.quotation_id,
            "quoteNumber":   quote.quote_number if quote else None,
            "leadId":        lead.id   if lead else None,
            "leadName":      lead.name if lead else None,
            "total":         i.total,
            "status":        i.status,
            "createdAt":     i.created_at.isoformat() if i.created_at else None,
        })
    return jsonify(result)


@app.route("/api/invoices/<int:id>", methods=["GET"])
def get_single_invoice(id):
    i     = Invoice.query.get_or_404(id)
    quote = Quotation.query.get(i.quotation_id) if i.quotation_id else None
    lead  = Lead.query.get(quote.lead_id) if quote and quote.lead_id else None
    return jsonify({
        "id":            i.id,
        "invoiceNumber": i.invoice_number,
        "quotationId":   i.quotation_id,
        "quoteNumber":   quote.quote_number if quote else None,
        "leadId":        lead.id      if lead else None,
        "leadName":      lead.name    if lead else None,
        "leadEmail":     lead.email   if lead else None,
        "leadPhone":     lead.phone   if lead else None,
        "leadCompany":   lead.company if lead else None,
        "total":         i.total,
        "status":        i.status,
        "createdAt":     i.created_at.isoformat() if i.created_at else None,
    })


@app.route("/api/invoices/<int:id>/status", methods=["PATCH"])
def update_invoice_status(id):
    i = Invoice.query.get_or_404(id)
    data = request.json
    allowed = ["Pending", "Paid", "Overdue"]
    new_status = data.get("status")
    if new_status not in allowed:
        return jsonify({"error": f"Status must be one of {allowed}"}), 400
    i.status = new_status
    db.session.commit()
    return jsonify({"message": "Status updated", "status": i.status})


@app.route("/api/invoices/<int:id>/pdf", methods=["GET"])
def download_invoice_pdf(id):
    i     = Invoice.query.get_or_404(id)
    quote = Quotation.query.get(i.quotation_id) if i.quotation_id else None
    lead  = Lead.query.get(quote.lead_id) if quote and quote.lead_id else None

    buffer = BytesIO()
    doc    = SimpleDocTemplate(buffer, pagesize=A4,
                                topMargin=0.5*inch, bottomMargin=0.5*inch,
                                leftMargin=0.75*inch, rightMargin=0.75*inch)
    elements = []
    styles   = getSampleStyleSheet()

    title_style = ParagraphStyle("InvTitle", parent=styles["Heading1"],
                                  fontSize=24, textColor=colors.HexColor("#1e40af"), spaceAfter=6)
    header_style = ParagraphStyle("InvHeader", parent=styles["Heading2"],
                                   fontSize=13, textColor=colors.HexColor("#334155"), spaceAfter=8)

    elements.append(Paragraph("YOUR COMPANY NAME", title_style))
    elements.append(Paragraph("123 Business Street, City, State 12345", styles["Normal"]))
    elements.append(Paragraph("Email: contact@yourcompany.com | Phone: (123) 456-7890", styles["Normal"]))
    elements.append(Spacer(1, 0.3*inch))

    elements.append(Paragraph("INVOICE", header_style))
    elements.append(Paragraph(f"Invoice #: {i.invoice_number}", styles["Normal"]))
    elements.append(Paragraph(f"Date: {i.created_at.strftime('%B %d, %Y')}", styles["Normal"]))
    if quote:
        elements.append(Paragraph(f"Quote Ref: {quote.quote_number}", styles["Normal"]))
    elements.append(Spacer(1, 0.3*inch))

    if lead:
        elements.append(Paragraph("BILL TO:", header_style))
        elements.append(Paragraph(f"<b>{lead.name}</b>", styles["Normal"]))
        if lead.company: elements.append(Paragraph(lead.company, styles["Normal"]))
        if lead.email:   elements.append(Paragraph(f"Email: {lead.email}", styles["Normal"]))
        if lead.phone:   elements.append(Paragraph(f"Phone: {lead.phone}", styles["Normal"]))
        elements.append(Spacer(1, 0.3*inch))

    if quote and quote.items:
        table_data = [["Item", "Description", "Qty", "Unit Price", "Total"]]
        for item in quote.items:
            table_data.append([
                Paragraph(item.name or "", styles["Normal"]),
                Paragraph(item.description or "-", styles["Normal"]),
                str(item.quantity),
                f"₹{item.price:,.2f}",
                f"₹{item.total:,.2f}",
            ])
        table_data.append(["", "", "", "Subtotal:", f"₹{quote.subtotal:,.2f}"])
        tax_amt = (quote.subtotal * quote.tax) / 100
        table_data.append(["", "", "", f"Tax ({quote.tax}%):", f"₹{tax_amt:,.2f}"])
        if quote.discount:
            table_data.append(["", "", "", "Discount:", f"-₹{quote.discount:,.2f}"])
        table_data.append(["", "", "", "TOTAL DUE:", f"₹{i.total:,.2f}"])

        tbl = Table(table_data, colWidths=[1.8*inch, 2.5*inch, 0.7*inch, 1.1*inch, 1.1*inch])
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0,0), (-1,0), colors.HexColor("#1e40af")),
            ("TEXTCOLOR",  (0,0), (-1,0), colors.whitesmoke),
            ("FONTNAME",   (0,0), (-1,0), "Helvetica-Bold"),
            ("FONTSIZE",   (0,0), (-1,0), 10),
            ("BOTTOMPADDING", (0,0), (-1,0), 10),
            ("GRID",  (0,0), (-1,-5), 1, colors.HexColor("#e2e8f0")),
            ("ALIGN", (2,1), (2,-5), "CENTER"),
            ("ALIGN", (3,1), (-1,-1), "RIGHT"),
            ("FONTNAME", (3,-1), (-1,-1), "Helvetica-Bold"),
            ("FONTSIZE", (3,-1), (-1,-1), 12),
            ("BACKGROUND", (3,-1), (-1,-1), colors.HexColor("#f1f5f9")),
            ("LINEABOVE", (3,-1), (-1,-1), 2, colors.HexColor("#1e40af")),
        ]))
        elements.append(tbl)
    else:
        elements.append(Paragraph(f"Amount Due: ₹{i.total:,.2f}", styles["Normal"]))

    elements.append(Spacer(1, 0.4*inch))
    elements.append(Paragraph("Payment Terms: Due within 30 days of invoice date.", styles["Normal"]))
    elements.append(Spacer(1, 0.2*inch))
    elements.append(Paragraph("Thank you for your business!", styles["Normal"]))

    doc.build(elements)
    buffer.seek(0)
    return send_file(buffer, mimetype="application/pdf", as_attachment=True,
                     download_name=f"Invoice_{i.invoice_number}.pdf")


# =====================
# STATISTICS ENDPOINT
# =====================

@app.route("/api/quotations/stats", methods=["GET"])
def get_quotation_stats():
    """Get quotation statistics"""
    quotes = Quotation.query.all()
    
    total_count = len(quotes)
    total_value = sum(q.total for q in quotes)
    
    accepted = [q for q in quotes if q.status == "Accepted"]
    accepted_count = len(accepted)
    accepted_value = sum(q.total for q in accepted)
    
    pending = [q for q in quotes if q.status in ["Draft", "Sent", "Viewed"]]
    pending_count = len(pending)
    
    rejected = [q for q in quotes if q.status == "Rejected"]
    rejected_count = len(rejected)
    
    conversion_rate = (accepted_count / total_count * 100) if total_count > 0 else 0
    avg_value = (total_value / total_count) if total_count > 0 else 0
    
    return jsonify({
        "total": {
            "count": total_count,
            "value": total_value
        },
        "accepted": {
            "count": accepted_count,
            "value": accepted_value
        },
        "pending": {
            "count": pending_count
        },
        "rejected": {
            "count": rejected_count
        },
        "conversionRate": conversion_rate,
        "averageValue": avg_value
    })


# =====================
# ERP/MRP - MATERIALS ROUTES
# =====================

@app.route("/api/materials", methods=["GET"])
def get_materials():
    """Get all materials with optional type filter"""
    mat_type = request.args.get('type')  # RM, SF, FG
    
    if mat_type:
        materials = Material.query.filter_by(material_type=mat_type, is_active=True).all()
    else:
        materials = Material.query.filter_by(is_active=True).all()
    
    return jsonify([{
        "id": m.id,
        "code": m.code,
        "name": m.name,
        "materialType": m.material_type,
        "category": m.category,
        "baseUOM": m.base_uom,
        "standardCost": m.standard_cost,
        "scrapPercent": m.scrap_percent,
        "leadTimeDays": m.lead_time_days,
        "imageUrl": m.image_url,
        "notes": m.notes,
        "hasBOM": m.bom_header is not None,
    } for m in materials])


@app.route("/api/materials", methods=["POST"])
def create_material():
    """Create new material"""
    data = request.json
    
    # Check duplicate code
    if Material.query.filter_by(code=data["code"]).first():
        return jsonify({"error": "Material code already exists"}), 400
    
    material = Material(
        code=data["code"],
        name=data["name"],
        material_type=data["materialType"],
        category=data.get("category"),
        base_uom=data["baseUOM"],
        standard_cost=data.get("standardCost", 0),
        scrap_percent=data.get("scrapPercent", 0),
        lead_time_days=data.get("leadTimeDays", 0),
        image_url=data.get("imageUrl"),
        notes=data.get("notes"),
    )
    
    db.session.add(material)
    db.session.commit()
    
    return jsonify({
        "message": "Material created",
        "id": material.id,
        "code": material.code
    })


@app.route("/api/materials/<int:id>", methods=["PUT"])
def update_material(id):
    """Update material"""
    material = Material.query.get_or_404(id)
    data = request.json
    
    material.name = data.get("name", material.name)
    material.category = data.get("category", material.category)
    material.base_uom = data.get("baseUOM", material.base_uom)
    material.standard_cost = data.get("standardCost", material.standard_cost)
    material.scrap_percent = data.get("scrapPercent", material.scrap_percent)
    material.lead_time_days = data.get("leadTimeDays", material.lead_time_days)
    material.image_url = data.get("imageUrl", material.image_url)
    material.notes = data.get("notes", material.notes)
    
    db.session.commit()
    return jsonify({"message": "Material updated"})


@app.route("/api/materials/<int:id>", methods=["DELETE"])
def delete_material(id):
    """Soft delete material"""
    material = Material.query.get_or_404(id)
    material.is_active = False
    db.session.commit()
    return jsonify({"message": "Material deleted"})


# =====================
# ERP/MRP - BOM ROUTES
# =====================

@app.route("/api/bom", methods=["POST"])
def create_bom():
    """Create BOM header and items"""
    data = request.json
    
    # Check if BOM already exists for this material
    existing = BOMHeader.query.filter_by(material_id=data["materialId"]).first()
    if existing:
        return jsonify({"error": "BOM already exists for this material"}), 400
    
    bom = BOMHeader(
        material_id=data["materialId"],
        bom_number=generate_bom_number(),
        version=data.get("version", "1.0"),
        output_qty=data.get("outputQty", 1.0),
        output_uom=data.get("outputUOM"),
        process_scrap_notes=data.get("processScrapNotes"),
    )
    
    # Add BOM items
    for idx, item_data in enumerate(data.get("items", [])):
        bom.items.append(BOMItem(
            component_id=item_data["componentId"],
            quantity=item_data["quantity"],
            uom=item_data["uom"],
            scrap_percent=item_data.get("scrapPercent", 0),
            sequence=idx + 1,
            notes=item_data.get("notes"),
            is_optional=item_data.get("isOptional", False),
        ))
    
    db.session.add(bom)
    db.session.commit()
    
    return jsonify({
        "message": "BOM created",
        "id": bom.id,
        "bomNumber": bom.bom_number
    })


@app.route("/api/bom/<int:material_id>", methods=["GET"])
def get_bom_tree(material_id):
    """Get complete BOM tree with cost rollup"""
    material = Material.query.get_or_404(material_id)
    
    def build_bom_tree(mat, depth=0):
        """Recursive function to build BOM tree"""
        node = {
            "id": mat.id,
            "code": mat.code,
            "name": mat.name,
            "materialType": mat.material_type,
            "baseUOM": mat.base_uom,
            "standardCost": mat.standard_cost,
            "imageUrl": mat.image_url,
            "level": depth,
            "components": []
        }
        
        # If this material has a BOM, get its components
        if mat.bom_header:
            bom = mat.bom_header
            node["bomId"] = bom.id
            node["bomNumber"] = bom.bom_number
            node["outputQty"] = bom.output_qty
            node["outputUOM"] = bom.output_uom
            node["processScrapNotes"] = bom.process_scrap_notes
            
            for item in bom.items:
                comp = item.component
                comp_node = build_bom_tree(comp, depth + 1)
                comp_node["quantity"] = item.quantity
                comp_node["uom"] = item.uom
                comp_node["scrapPercent"] = item.scrap_percent
                comp_node["notes"] = item.engineering_notes
                comp_node["isOptional"] = item.is_optional
                node["components"].append(comp_node)
        
        return node
    
    tree = build_bom_tree(material)
    
    # Calculate total cost rollup
    def calculate_cost(node):
        if not node.get("components"):
            return node.get("standardCost", 0)
        
        total = 0
        for comp in node["components"]:
            comp_cost = calculate_cost(comp)
            total += comp_cost * comp["quantity"]
        
        return total
    
    tree["totalCost"] = calculate_cost(tree)
    
    return jsonify(tree)


@app.route("/api/bom/<int:bom_id>", methods=["PUT"])
def update_bom(bom_id):
    """Update BOM header and items"""
    bom = BOMHeader.query.get_or_404(bom_id)
    data = request.json
    
    bom.version = data.get("version", bom.version)
    bom.output_qty = data.get("outputQty", bom.output_qty)
    bom.output_uom = data.get("outputUOM", bom.output_uom)
    bom.process_scrap_notes = data.get("processScrapNotes", bom.process_scrap_notes)
    
    # Clear old items and add new ones
    BOMItem.query.filter_by(bom_id=bom.id).delete()
    
    for idx, item_data in enumerate(data.get("items", [])):
        bom.items.append(BOMItem(
            component_id=item_data["componentId"],
            quantity=item_data["quantity"],
            uom=item_data["uom"],
            scrap_percent=item_data.get("scrapPercent", 0),
            sequence=idx + 1,
            notes=item_data.get("notes"),
            is_optional=item_data.get("isOptional", False),
        ))
    
    db.session.commit()
    return jsonify({"message": "BOM updated"})


@app.route("/api/bom/<int:bom_id>", methods=["DELETE"])
def delete_bom(bom_id):
    """Delete BOM (cascade deletes items)"""
    bom = BOMHeader.query.get_or_404(bom_id)
    db.session.delete(bom)
    db.session.commit()
    return jsonify({"message": "BOM deleted"})


# =====================
# ERP/MRP - UOM & SCRAP CONFIG
# =====================

@app.route("/api/uom-conversions", methods=["GET"])
def get_uom_conversions():
    """Get all UOM conversion rules"""
    conversions = UOMConversion.query.all()
    return jsonify([{
        "id": c.id,
        "fromUOM": c.from_uom,
        "toUOM": c.to_uom,
        "conversionFactor": c.conversion_factor,
        "formula": c.formula,
        "notes": c.notes
    } for c in conversions])


@app.route("/api/uom-conversions", methods=["POST"])
def create_uom_conversion():
    """Create UOM conversion rule"""
    data = request.json
    
    conversion = UOMConversion(
        from_uom=data["fromUOM"],
        to_uom=data["toUOM"],
        conversion_factor=data["conversionFactor"],
        formula=data.get("formula"),
        notes=data.get("notes")
    )
    
    db.session.add(conversion)
    db.session.commit()
    return jsonify({"message": "Conversion rule created", "id": conversion.id})


@app.route("/api/scrap-config", methods=["GET"])
def get_scrap_config():
    """Get all scrap configurations"""
    configs = ScrapConfig.query.all()
    return jsonify([{
        "id": c.id,
        "scrapType": c.scrap_type,
        "sourceProcess": c.source_process,
        "erpTreatment": c.erp_treatment,
        "isRecoverable": c.is_recoverable,
        "isSaleable": c.is_saleable,
        "recoveryRate": c.recovery_rate,
        "notes": c.notes
    } for c in configs])


@app.route("/api/scrap-config", methods=["POST"])
def create_scrap_config():
    """Create scrap configuration"""
    data = request.json
    
    config = ScrapConfig(
        scrap_type=data["scrapType"],
        source_process=data.get("sourceProcess"),
        erp_treatment=data.get("erpTreatment"),
        is_recoverable=data.get("isRecoverable", False),
        is_saleable=data.get("isSaleable", False),
        recovery_rate=data.get("recoveryRate", 0),
        notes=data.get("notes")
    )
    
    db.session.add(config)
    db.session.commit()
    return jsonify({"message": "Scrap config created", "id": config.id})


# =====================
# RUN APP
# =====================

if __name__ == "__main__":
    app.run(debug=True)