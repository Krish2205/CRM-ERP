from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, event
from sqlalchemy.orm import relationship
import datetime
from app.db.base import Base

class CRMUser(Base):
    __tablename__ = "crm_users"
    id = Column(Integer, primary_key=True)
    email = Column(String(100), unique=True, nullable=False)
    password = Column(String(200), nullable=False)

class CRMCampaign(Base):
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
    is_active = Column(Boolean, default=True)

class CRMLead(Base):
    __tablename__ = "leads"
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False)
    job_title = Column(String(100))
    company = Column(String(150))
    company_address = Column(Text)
    pincode = Column(String(20))
    email = Column(String(100))
    phone = Column(String(20))
    lead_status = Column(String(50))
    lead_source = Column(String(50))
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=True)
    workflow_pipeline_id = Column(Integer, ForeignKey("crm_workflow_pipelines.id", ondelete="SET NULL"), nullable=True, index=True)
    type = Column(String(50))
    assigned_to = Column(String(100))
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
    is_active = Column(Boolean, default=True)

    follow_ups = relationship("CRMLeadFollowUp", back_populates="lead", cascade="all, delete-orphan")

class CRMCompanyProfile(Base):
    __tablename__ = "company_profiles"
    id = Column(Integer, primary_key=True)
    name = Column(String(150), nullable=False)
    address = Column(Text, nullable=True)
    phone = Column(String(50), nullable=True)
    email = Column(String(150), nullable=True)
    website = Column(String(200), nullable=True)
    logo_url = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class CRMQuotationItem(Base):
    __tablename__ = "quotation_items"
    id = Column(Integer, primary_key=True)
    quotation_id = Column(Integer, ForeignKey("quotations.id"))
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=True) # Linked to ERP materials
    bom_id = Column(Integer, nullable=True) # Specific BOM selected (can be Standard or Hierarchical)
    bom_type = Column(String(20), nullable=True) # 'standard' or 'hierarchical'
    name = Column(String(150))
    description = Column(Text)
    quantity = Column(Integer)
    price = Column(Float)
    total = Column(Float)
    characteristic_selections = Column(Text, nullable=True) # JSON string of selections
    matched_variant_code = Column(String(100), nullable=True)

    quotation = relationship("CRMQuotation", back_populates="items")
    material = relationship("Material", foreign_keys=[material_id])

class CRMQuotation(Base):
    __tablename__ = "quotations"
    id = Column(Integer, primary_key=True)
    quote_number = Column(String(50), unique=True)
    lead_id = Column(Integer, ForeignKey("leads.id"), nullable=False)
    campaign_id = Column(Integer, ForeignKey("campaigns.id"), nullable=True)
    status = Column(String(50), default="Draft")
    # Industrial Fields
    reference_number = Column(String(100), nullable=True) # Customer's inquiry/ref
    shipping_address = Column(Text, nullable=True)
    contact_person = Column(String(150), nullable=True)
    
    # Financials
    subtotal = Column(Float, default=0)
    tax = Column(Float, default=0)
    discount = Column(Float, default=0)
    total = Column(Float, default=0)
    valid_from = Column(String(20), nullable=True)
    valid_to = Column(String(20), nullable=True)
    notes = Column(Text)
    # Stores quotation preview customization fields as JSON text.
    preview_meta = Column(Text, nullable=True)
    version_number = Column(Integer, default=1)
    name = Column(String(150), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
    is_active = Column(Boolean, default=True)
    
    items = relationship("CRMQuotationItem", back_populates="quotation", cascade="all, delete-orphan")
    versions = relationship("CRMQuotationVersion", back_populates="quotation", cascade="all, delete-orphan")

class CRMQuotationVersion(Base):
    __tablename__ = "quotation_versions"
    id = Column(Integer, primary_key=True)
    quotation_id = Column(Integer, ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False)
    version_number = Column(Integer, nullable=False)
    version_label = Column(String(20), nullable=False)
    status = Column(String(50), nullable=False)
    
    reference_number = Column(String(100), nullable=True)
    shipping_address = Column(Text, nullable=True)
    contact_person = Column(String(150), nullable=True)
    
    subtotal = Column(Float, default=0)
    tax = Column(Float, default=0)
    discount = Column(Float, default=0)
    total = Column(Float, default=0)
    valid_from = Column(String(20), nullable=True)
    valid_to = Column(String(20), nullable=True)
    notes = Column(Text, nullable=True)
    preview_meta = Column(Text, nullable=True)
    name = Column(String(150), nullable=True)
    
    items_data = Column(Text, nullable=False)  # Snapshot of items JSON
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    changes_summary = Column(Text, nullable=True)

    quotation = relationship("CRMQuotation", back_populates="versions")
    creator = relationship("User", foreign_keys=[created_by])

class CRMInvoice(Base):
    __tablename__ = "invoices"
    id = Column(Integer, primary_key=True)
    invoice_number = Column(String(50), unique=True)
    quotation_id = Column(Integer, ForeignKey("quotations.id"), nullable=True)
    sales_order_id = Column(Integer, ForeignKey("sales_orders.id"), nullable=True)
    total = Column(Float)
    status = Column(String(50), default="Pending")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    sales_order = relationship("CRMSalesOrder", foreign_keys=[sales_order_id])

class CRMSalesOrder(Base):
    __tablename__ = "sales_orders"
    id = Column(Integer, primary_key=True)
    sales_order_number = Column(String(50), unique=True)
    quotation_id = Column(Integer, ForeignKey("quotations.id"), nullable=True)
    lead_id = Column(Integer, ForeignKey("leads.id"), nullable=False)
    order_type = Column(String(50), default="OR") # OR - Standard Order
    purchase_order_number = Column(String(100), nullable=True)
    purchase_order_date = Column(String(20), nullable=True)
    requested_delivery_date = Column(String(20), nullable=True)
    payment_terms = Column(String(100), nullable=True)
    incoterms = Column(String(100), nullable=True)
    sales_organization = Column(String(50), default="SO01")
    distribution_channel = Column(String(50), default="WH")
    division = Column(String(50), default="01")
    status = Column(String(50), default="Open") # Open, In Process, Completed, Rejected
    
    # Address and Contact
    shipping_address = Column(Text, nullable=True)
    contact_person = Column(String(150), nullable=True)
    
    # Financials
    subtotal = Column(Float, default=0)
    tax = Column(Float, default=0)
    discount = Column(Float, default=0)
    total = Column(Float, default=0)
    
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
    is_active = Column(Boolean, default=True)
    
    items = relationship("CRMSalesOrderItem", back_populates="sales_order", cascade="all, delete-orphan")
    quotation = relationship("CRMQuotation", foreign_keys=[quotation_id])
    lead = relationship("CRMLead", foreign_keys=[lead_id])

class CRMSalesOrderItem(Base):
    __tablename__ = "sales_order_items"
    id = Column(Integer, primary_key=True)
    sales_order_id = Column(Integer, ForeignKey("sales_orders.id"))
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=True)
    bom_id = Column(Integer, nullable=True)
    bom_type = Column(String(20), nullable=True)
    item_number = Column(Integer, default=10) # 10, 20, 30...
    name = Column(String(150))
    description = Column(Text, nullable=True)
    quantity = Column(Integer)
    uom = Column(String(10), default="PC")
    price = Column(Float)
    total = Column(Float)
    plant = Column(String(50), default="PL01")
    shipping_point = Column(String(50), default="SP01")
    characteristic_selections = Column(Text, nullable=True)
    matched_variant_code = Column(String(100), nullable=True)
    
    sales_order = relationship("CRMSalesOrder", back_populates="items")
    material = relationship("Material", foreign_keys=[material_id])

class CRMLeadFollowUp(Base):
    __tablename__ = "lead_follow_ups"
    id = Column(Integer, primary_key=True)
    lead_id = Column(Integer, ForeignKey("leads.id", ondelete="CASCADE"), nullable=True)
    activity_type = Column(String(50), nullable=False)
    follow_up_date = Column(DateTime, default=datetime.datetime.utcnow)
    notes = Column(Text)
    next_follow_up_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    entity_type = Column(String(50), nullable=False, default="lead", index=True)
    record_id = Column(String(100), nullable=True, index=True)
    assigned_to = Column(String(100), nullable=True)
    is_completed = Column(Boolean, nullable=False, default=False)

    lead = relationship("CRMLead", back_populates="follow_ups")


class CRMWorkflowPipeline(Base):
    __tablename__ = "crm_workflow_pipelines"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)
    entity_type = Column(String(50), nullable=False, default="lead", index=True)
    stages = Column(Text, nullable=False, default="[]")
    is_default = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)


class CRMWorkflowRule(Base):
    __tablename__ = "crm_workflow_rules"
    id = Column(Integer, primary_key=True)
    pipeline_id = Column(Integer, ForeignKey("crm_workflow_pipelines.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    from_stage = Column(String(120), nullable=True)
    to_stage = Column(String(120), nullable=False)
    action_type = Column(String(40), nullable=False, default="create_activity")
    action_config = Column(Text, nullable=False, default="{}")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

