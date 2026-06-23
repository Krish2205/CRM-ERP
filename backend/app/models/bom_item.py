from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, Enum as SQLEnum, Date
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base
import enum


class ItemType(str, enum.Enum):
    """Enum for BOM item types"""
    ASSEMBLY = "ASSEMBLY"
    COMPONENT = "COMPONENT"


class ChangeStatus(str, enum.Enum):
    """Change order status"""
    DRAFT = "DRAFT"
    PENDING_APPROVAL = "PENDING_APPROVAL"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    IMPLEMENTED = "IMPLEMENTED"


class BOMSimple(Base):
    """Industry-Grade BOM Header - supports multiple BOMs per Finished Good with revision control"""
    __tablename__ = "bom_simple"

    id = Column(Integer, primary_key=True, index=True)
    
    # Reference to Finished Good
    finished_good_id = Column(Integer, ForeignKey("materials.id"), nullable=False, index=True)
    
    # BOM Identification
    bom_name = Column(String(200), nullable=True)
    description = Column(Text, nullable=True)
    version = Column(String(50), default="1.0")
    revision = Column(String(10), default="A")  # A, B, C... for releases
    
    # Status & Effectivity
    status = Column(String(50), default="Draft")  # Draft, Active, Discontinued, On-Hold
    effective_from = Column(Date, nullable=True)
    effective_to = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True, index=True)
    
    # Manufacturing Configuration
    output_qty = Column(Float, default=1.0)  # Quantity produced per BOM
    output_uom = Column(String(20), default="PC")
    process_scrap_percent = Column(Float, default=0)  # Overall process scrap
    yield_percent = Column(Float, default=100)  # Overall yield percentage
    
    # Costing
    standard_cost = Column(Float, nullable=True)  # Rolled-up cost
    setup_time_hours = Column(Float, nullable=True)
    cycle_time_hours = Column(Float, nullable=True)
    
    # Documentation
    drawing_number = Column(String(100), nullable=True)
    drawing_revision = Column(String(20), nullable=True)
    specification = Column(String(500), nullable=True)
    notes = Column(Text, nullable=True)
    process_notes = Column(Text, nullable=True)
    
    # Change Management
    change_order_id = Column(Integer, nullable=True)
    superseded_by_id = Column(Integer, nullable=True)
    supersedes_id = Column(Integer, nullable=True)
    last_changed_by = Column(Integer, nullable=True)
    last_changed_at = Column(DateTime, nullable=True)
    
    # Flags
    is_primary = Column(Boolean, default=True)  # Primary BOM for this FG
    is_phantom = Column(Boolean, default=False)  # Doesn't physically exist
    requires_approval = Column(Boolean, default=False)
    is_locked = Column(Boolean, default=False)  # Prevent edits
    
    # Audit Trail
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)
    approved_by = Column(Integer, nullable=True)
    approved_at = Column(DateTime, nullable=True)
    
    @property
    def finished_good_code(self):
        return self.finished_good.code if self.finished_good else None
        
    @property
    def finished_good_name(self):
        return self.finished_good.name if self.finished_good else None
        
    @property
    def finished_good_characteristic_class_code(self):
        return self.finished_good.characteristic_class.code if self.finished_good and self.finished_good.characteristic_class else None

    # Relationships
    finished_good = relationship("Material", foreign_keys=[finished_good_id])
    items = relationship(
        "BOMItem",
        foreign_keys="BOMItem.bom_id",
        cascade="all, delete-orphan",
        backref="bom"
    )
    alternates = relationship(
        "BOMAlternateItem",
        foreign_keys="BOMAlternateItem.bom_id",
        cascade="all, delete-orphan"
    )
    changes = relationship(
        "BOMChange",
        foreign_keys="BOMChange.bom_id",
        cascade="all, delete-orphan"
    )
    revisions = relationship(
        "BOMRevision",
        foreign_keys="BOMRevision.bom_id",
        cascade="all, delete-orphan"
    )

    def __repr__(self):
        return f"<BOMSimple(id={self.id}, fg={self.finished_good_id}, rev={self.revision})>"


class BOMItem(Base):
    """Industry-Grade Hierarchical BOM Item with manufacturing fields"""
    __tablename__ = "bom_items"

    id = Column(Integer, primary_key=True, index=True)
    
    # BOM Reference
    bom_id = Column(Integer, ForeignKey("bom_simple.id"), nullable=False, index=True)
    
    # Hierarchy
    parent_id = Column(Integer, ForeignKey("bom_items.id"), nullable=True, index=True)
    
    # Item Type
    item_type = Column(SQLEnum(ItemType), nullable=False)
    
    # Assembly Fields
    name = Column(String(200), nullable=True)
    description = Column(Text, nullable=True)
    
    # Component Fields
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=True)
    
    # Quantity & UOM
    quantity = Column(Float, nullable=False, default=1.0)
    uom = Column(String(20), nullable=True)
    
    # Manufacturing Parameters
    scrap_percent = Column(Float, default=0)  # Component scrap
    yield_percent = Column(Float, default=100)
    lead_time_days = Column(Integer, nullable=True)
    characteristic_id = Column(Integer, ForeignKey("global_characteristics.id"), nullable=True)
    characteristic_is_optional = Column(Boolean, default=False, nullable=False)
    
    # Sequencing
    sequence = Column(Integer, default=0)
    find_number = Column(String(50), nullable=True)  # For identification in assembly
    reference_designator = Column(String(200), nullable=True)  # ECN, location ref
    
    # Properties
    is_critical = Column(Boolean, default=False)  # Critical for production
    is_optional = Column(Boolean, default=False)
    is_phantom = Column(Boolean, default=False)  # Doesn't show in manufactured item
    component_type = Column(String(50), nullable=True)  # Purchased, Make, Configure
    
    # Cost
    unit_cost = Column(Float, nullable=True)
    extended_cost = Column(Float, nullable=True)  # quantity * unit_cost
    
    # Effectivity Control
    effective_from = Column(Date, nullable=True)
    effective_to = Column(Date, nullable=True)
    serial_from = Column(String(50), nullable=True)
    serial_to = Column(String(50), nullable=True)
    
    # Engineering
    engineering_notes = Column(Text, nullable=True)
    specification_notes = Column(Text, nullable=True)
    drawing_number = Column(String(100), nullable=True)
    
    # Change Tracking
    change_order_id = Column(Integer, nullable=True)
    is_changed = Column(Boolean, default=False)
    change_type = Column(String(50), nullable=True)  # Added, Modified, Removed
    
    # Audit
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)
    
    @property
    def material_code(self):
        return self.material.code if self.material else None
        
    @property
    def material_name(self):
        return self.material.name if self.material else None
        
    @property
    def characteristic(self):
        if not self.material or not self.material.characteristic_values:
            return None
        return ", ".join([cv.characteristic.name for cv in self.material.characteristic_values if cv.characteristic])
        
    @property
    def characteristic_value(self):
        if not self.material or not self.material.characteristic_values:
            return None
        return ", ".join([cv.value.value for cv in self.material.characteristic_values if cv.value])

    # Relationships
    parent = relationship(
        "BOMItem",
        remote_side=[id],
        foreign_keys=[parent_id],
        backref="children"
    )
    material = relationship("Material", foreign_keys=[material_id])
    characteristic_model = relationship("GlobalCharacteristic", foreign_keys=[characteristic_id])

    @property
    def characteristic_code(self):
        return self.characteristic_model.code if self.characteristic_model else None
    alternates = relationship(
        "BOMItemAlternate",
        foreign_keys="BOMItemAlternate.item_id",
        cascade="all, delete-orphan"
    )
    substitutes = relationship(
        "BOMItemSubstitute",
        foreign_keys="BOMItemSubstitute.item_id",
        cascade="all, delete-orphan"
    )

    def __repr__(self):
        return f"<BOMItem(id={self.id}, type={self.item_type})>"


class BOMItemAlternate(Base):
    """Alternate components for BOM items"""
    __tablename__ = "bom_item_alternates"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("bom_items.id"), nullable=False, index=True)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    priority = Column(Integer, default=1)  # 1=first choice, 2=second, etc
    notes = Column(Text, nullable=True)
    is_approved = Column(Boolean, default=False)
    approved_by = Column(Integer, nullable=True)
    approved_at = Column(DateTime, nullable=True)
    
    created_at = Column(DateTime, server_default=func.now())

    material = relationship("Material", foreign_keys=[material_id])

    def __repr__(self):
        return f"<BOMItemAlternate(item={self.item_id}, alt={self.material_id})>"


class BOMItemSubstitute(Base):
    """Substitute components (different UOM conversions)"""
    __tablename__ = "bom_item_substitutes"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("bom_items.id"), nullable=False, index=True)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    conversion_factor = Column(Float, default=1.0)
    is_approved = Column(Boolean, default=False)
    notes = Column(Text, nullable=True)
    effective_from = Column(Date, nullable=True)
    effective_to = Column(Date, nullable=True)
    
    created_at = Column(DateTime, server_default=func.now())

    material = relationship("Material", foreign_keys=[material_id])

    def __repr__(self):
        return f"<BOMItemSubstitute(item={self.item_id}, sub={self.material_id})>"


class BOMChange(Base):
    """Change order tracking for BOM modifications"""
    __tablename__ = "bom_changes"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_simple.id"), nullable=False, index=True)
    
    change_number = Column(String(50), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    reason = Column(String(500), nullable=True)
    status = Column(SQLEnum(ChangeStatus), default=ChangeStatus.DRAFT)
    
    requested_by = Column(Integer, nullable=True)
    approved_by = Column(Integer, nullable=True)
    approved_at = Column(DateTime, nullable=True)
    implemented_by = Column(Integer, nullable=True)
    implemented_at = Column(DateTime, nullable=True)
    
    effective_date = Column(Date, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    
    def __repr__(self):
        return f"<BOMChange(id={self.id}, change={self.change_number})>"


class BOMRevision(Base):
    """BOM revision history"""
    __tablename__ = "bom_revisions"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_simple.id"), nullable=False, index=True)
    
    revision = Column(String(10), nullable=False)  # A, B, C...
    change_description = Column(Text, nullable=True)
    item_changes = Column(Integer, default=0)  # Count of items changed
    
    created_by = Column(Integer, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    released_by = Column(Integer, nullable=True)
    released_at = Column(DateTime, nullable=True)
    
    def __repr__(self):
        return f"<BOMRevision(bom={self.bom_id}, rev={self.revision})>"


class BOMAlternateItem(Base):
    """Alternate BOMs for same finished good"""
    __tablename__ = "bom_alternate_boms"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_simple.id"), nullable=False, index=True)
    alternate_bom_id = Column(Integer, ForeignKey("bom_simple.id"), nullable=False)
    
    priority = Column(Integer, default=1)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    alternate_bom = relationship("BOMSimple", foreign_keys=[alternate_bom_id])

    def __repr__(self):
        return f"<BOMAlternateItem(bom={self.bom_id}, alt={self.alternate_bom_id})>"

