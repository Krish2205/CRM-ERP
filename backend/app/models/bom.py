from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, Date
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base

class BOMHeader(Base):
    """Enhanced BOM Header with Revision Control"""
    __tablename__ = "bom_headers"

    id = Column(Integer, primary_key=True, index=True)
    
    # Basic Info
    bom_number = Column(String(50), nullable=False, index=True)
    revision = Column(String(20), nullable=False, default="A")
    bom_name = Column(String(200), nullable=True)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    # BOM Classification
    bom_type = Column(String(50), default="Manufacturing", nullable=False)
    status = Column(String(50), default="Draft", nullable=False)
    
    # Output Specifications
    output_qty = Column(Float, nullable=False, default=1.0)
    output_uom = Column(String(20), nullable=True)
    batch_size = Column(Float, nullable=True)
    
    # Effectivity Control
    effectivity_type = Column(String(50), default="Immediate")
    effective_from = Column(Date, nullable=True)
    effective_to = Column(Date, nullable=True)
    serial_from = Column(String(50), nullable=True)
    serial_to = Column(String(50), nullable=True)
    
    # Costing & Planning
    standard_cost = Column(Float, nullable=True)
    process_scrap_percent = Column(Float, default=0)
    setup_time_hours = Column(Float, nullable=True)
    cycle_time_hours = Column(Float, nullable=True)
    
    # Documentation
    drawing_number = Column(String(100), nullable=True)
    drawing_revision = Column(String(20), nullable=True)
    specification = Column(String(200), nullable=True)
    notes = Column(Text, nullable=True)
    process_notes = Column(Text, nullable=True)
    
    # Change Management
    change_order_id = Column(Integer, nullable=True)
    superseded_by_id = Column(Integer, nullable=True)
    supersedes_id = Column(Integer, nullable=True)
    
    # Flags
    is_primary = Column(Boolean, default=True)
    is_configurable = Column(Boolean, default=False)
    is_phantom = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    # Audit Trail
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)
    approved_by = Column(Integer, nullable=True)
    approved_at = Column(DateTime, nullable=True)

    # Relationships with overlaps parameter to silence warnings
    material = relationship("Material", foreign_keys=[material_id])
    components = relationship(
        "BOMComponent", 
        foreign_keys="BOMComponent.bom_id", 
        cascade="all, delete-orphan",
        overlaps="bom_header"
    )
    approval_log = relationship(
        "ApprovalLog",
        foreign_keys="ApprovalLog.bom_id",
        back_populates="bom",
        cascade="all, delete-orphan"
    )
    # routing_steps relationship will be added after RoutingStep is imported
    # This avoids circular import issues

    def __repr__(self):
        return f"<BOMHeader(number='{self.bom_number}', rev='{self.revision}')>"


class BOMComponent(Base):
    """Enhanced BOM Component Line with Assembly Support"""
    __tablename__ = "bom_components"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False, index=True)
    
    # Variant Support - Optional FK to BOM variant for variant-specific components
    variant_id = Column(Integer, nullable=True)  # FK to BOMSelectionVariant.id
    
    # Assembly Support - Hierarchical Structure
    parent_component_id = Column(Integer, ForeignKey("bom_components.id"), nullable=True)
    is_assembly = Column(Boolean, default=False, nullable=False)
    assembly_name = Column(String(200), nullable=True)  # Name of assembly if is_assembly=True
    assembly_description = Column(Text, nullable=True)  # Description of assembly
    
    # Component Info
    component_id = Column(Integer, ForeignKey("materials.id"), nullable=True)  # Nullable when is_assembly=True
    sequence = Column(Integer, nullable=False)
    find_number = Column(String(50), nullable=True)
    reference_designator = Column(String(200), nullable=True)
    
    # Quantity & UOM
    quantity = Column(Float, nullable=False)
    uom = Column(String(20), nullable=False)
    quantity_per_assembly = Column(Float, nullable=True)
    
    # Loss & Yield
    scrap_percent = Column(Float, default=0)
    yield_percent = Column(Float, default=100)
    
    # Component Properties
    is_critical = Column(Boolean, default=False)
    is_optional = Column(Boolean, default=False)
    is_phantom = Column(Boolean, default=False)
    component_type = Column(String(50), nullable=True)
    
    # Cost
    unit_cost = Column(Float, nullable=True)
    extended_cost = Column(Float, nullable=True)
    
    # Effectivity
    effective_from = Column(Date, nullable=True)
    effective_to = Column(Date, nullable=True)
    
    # Engineering Info
    notes = Column(Text, nullable=True)
    specification_notes = Column(Text, nullable=True)
    
    # Change tracking
    change_order_id = Column(Integer, nullable=True)
    change_type = Column(String(50), nullable=True)

    # Relationships with overlaps parameter
    bom_header = relationship("BOMHeader", foreign_keys=[bom_id], overlaps="components")
    component = relationship("Material", foreign_keys=[component_id])
    parent_component = relationship(
        "BOMComponent",
        remote_side=[id],
        foreign_keys=[parent_component_id],
        backref="sub_components"
    )
    alternates = relationship(
        "BOMAlternate", 
        foreign_keys="BOMAlternate.component_line_id", 
        cascade="all, delete-orphan",
        overlaps="component_line"
    )
    substitutes = relationship(
        "BOMSubstitute", 
        foreign_keys="BOMSubstitute.component_line_id", 
        cascade="all, delete-orphan",
        overlaps="component_line"
    )

    def __repr__(self):
        if self.is_assembly:
            return f"<BOMComponent(assembly='{self.assembly_name}', qty={self.quantity})>"
        return f"<BOMComponent(seq={self.sequence}, qty={self.quantity})>"


class BOMRevisionHistory(Base):
    """Track BOM Revision History"""
    __tablename__ = "bom_revision_history"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    
    revision_number = Column(String(20), nullable=False)
    revision_date = Column(DateTime, server_default=func.now())
    
    change_description = Column(Text, nullable=False)
    reason_for_change = Column(Text, nullable=True)
    
    changed_by = Column(Integer, nullable=True)
    approved_by = Column(Integer, nullable=True)
    
    changes_summary = Column(Text, nullable=True)
    
    # Relationship
    bom_header = relationship("BOMHeader", foreign_keys=[bom_id])


class BOMChangeOrder(Base):
    """Engineering Change Order (ECO/ECN)"""
    __tablename__ = "bom_change_orders"

    id = Column(Integer, primary_key=True, index=True)
    
    eco_number = Column(String(50), unique=True, nullable=False, index=True)
    eco_type = Column(String(50), default="ECO")
    
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    reason = Column(Text, nullable=True)
    
    status = Column(String(50), default="Proposed")
    priority = Column(String(20), default="Medium")
    
    affected_bom_count = Column(Integer, default=0)
    
    proposed_date = Column(Date, nullable=True)
    target_implementation_date = Column(Date, nullable=True)
    actual_implementation_date = Column(Date, nullable=True)
    
    initiated_by = Column(Integer, nullable=True)
    assigned_to = Column(Integer, nullable=True)
    approved_by = Column(Integer, nullable=True)
    
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, onupdate=func.now())


class BOMAlternate(Base):
    """Alternate Components"""
    __tablename__ = "bom_alternates"

    id = Column(Integer, primary_key=True, index=True)
    component_line_id = Column(Integer, ForeignKey("bom_components.id"), nullable=False)
    alternate_material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    priority = Column(Integer, default=1)
    notes = Column(Text, nullable=True)
    
    # Relationships with overlaps
    component_line = relationship("BOMComponent", foreign_keys=[component_line_id], overlaps="alternates")
    alternate_material = relationship("Material", foreign_keys=[alternate_material_id])


class BOMSubstitute(Base):
    """Substitute Components"""
    __tablename__ = "bom_substitutes"

    id = Column(Integer, primary_key=True, index=True)
    component_line_id = Column(Integer, ForeignKey("bom_components.id"), nullable=False)
    substitute_material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    
    conversion_factor = Column(Float, default=1.0)
    notes = Column(Text, nullable=True)
    
    effective_from = Column(Date, nullable=True)
    effective_to = Column(Date, nullable=True)
    
    # Relationships with overlaps
    component_line = relationship("BOMComponent", foreign_keys=[component_line_id], overlaps="substitutes")
    substitute_material = relationship("Material", foreign_keys=[substitute_material_id])


class BOMWhereUsed(Base):
    """Where-Used Cache"""
    __tablename__ = "bom_where_used"

    id = Column(Integer, primary_key=True, index=True)
    component_id = Column(Integer, ForeignKey("materials.id"), nullable=False, index=True)
    parent_bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False, index=True)
    
    level = Column(Integer, default=1)
    quantity_required = Column(Float, nullable=True)
    
    last_updated = Column(DateTime, server_default=func.now())
