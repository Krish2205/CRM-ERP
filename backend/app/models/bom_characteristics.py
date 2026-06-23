"""
BOM Characteristics Models
Defines characteristics for BOMs and their values, with versioning and revision history
"""

from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base


class BOMCharacteristic(Base):
    """Characteristics applicable to a BOM (e.g., Color, Size, Material Type)"""
    __tablename__ = "bom_characteristics"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id", ondelete="CASCADE"), nullable=False)
    characteristic_name = Column(String(100), nullable=False)  # e.g., "COLOR", "SIZE"
    characteristic_code = Column(String(50), nullable=False, unique=True)
    data_type = Column(String(20), nullable=False, default="STRING")  # STRING, NUMBER, DATE, BOOLEAN
    unit = Column(String(50), nullable=True)  # e.g., "MM", "KG", "INCH"
    is_required = Column(Boolean, default=True, nullable=False)
    description = Column(Text, nullable=True)
    sequence = Column(Integer, default=0, nullable=False)
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)

    # Relationships
    bom_header = relationship("BOMHeader", backref="characteristics")
    values = relationship("BOMCharacteristicValue", back_populates="characteristic", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<BOMCharacteristic(code='{self.characteristic_code}', name='{self.characteristic_name}')>"


class BOMCharacteristicValue(Base):
    """Possible values for each characteristic (e.g., RED, BLUE, GREEN for COLOR)"""
    __tablename__ = "bom_characteristic_values"

    id = Column(Integer, primary_key=True, index=True)
    characteristic_id = Column(Integer, ForeignKey("bom_characteristics.id", ondelete="CASCADE"), nullable=False)
    value_code = Column(String(100), nullable=False)  # e.g., "RED", "BLUE", "SMALL"
    value_description = Column(String(200), nullable=True)  # e.g., "Crimson Red Color"
    sequence = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)

    # Relationships
    characteristic = relationship("BOMCharacteristic", back_populates="values")

    def __repr__(self):
        return f"<BOMCharacteristicValue(code='{self.value_code}')>"


class BOMVersion(Base):
    """Versioned BOMs with characteristic selections captured"""
    __tablename__ = "bom_versions"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id", ondelete="CASCADE"), nullable=False)
    version_number = Column(Integer, nullable=False)  # 1, 2, 3, etc.
    version_name = Column(String(200), nullable=True)  # e.g., "Red Premium Variant"
    
    # Characteristic selections for this version (JSON: {"COLOR": "RED", "SIZE": "LARGE"})
    characteristic_selections = Column(JSON, nullable=True)
    
    # Version metadata
    status = Column(String(20), default="DRAFT", nullable=False)  # DRAFT, ACTIVE, LOCKED, SUPERSEDED
    description = Column(Text, nullable=True)
    
    # Effectivity
    effective_from = Column(DateTime, nullable=True)
    effective_to = Column(DateTime, nullable=True)
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)
    approved_by = Column(Integer, nullable=True)
    approved_at = Column(DateTime, nullable=True)

    # Relationships
    bom_header = relationship("BOMHeader", backref="versions")
    revisions = relationship("BOMVersionRevision", back_populates="bom_version", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<BOMVersion(bom_id={self.bom_id}, version={self.version_number}, status='{self.status}')>"


class BOMVersionRevision(Base):
    """Revision history for BOM versions (tracks all modifications)"""
    __tablename__ = "bom_version_revisions"

    id = Column(Integer, primary_key=True, index=True)
    bom_version_id = Column(Integer, ForeignKey("bom_versions.id", ondelete="CASCADE"), nullable=False)
    revision_number = Column(Integer, nullable=False)  # A, B, C → 1, 2, 3
    revision_letter = Column(String(1), nullable=False)  # A, B, C for display
    
    # Change tracking
    change_description = Column(Text, nullable=False)
    change_type = Column(String(50), nullable=False)  # CREATED, MODIFIED, CHARACTERISTIC_UPDATED, COMPONENT_ADDED, COMPONENT_REMOVED
    changed_fields = Column(JSON, nullable=True)  # {old_value, new_value} for each field
    
    # Previous selections for comparison
    previous_selections = Column(JSON, nullable=True)
    current_selections = Column(JSON, nullable=True)
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    created_by = Column(Integer, nullable=True)
    review_comments = Column(Text, nullable=True)

    # Relationships
    bom_version = relationship("BOMVersion", back_populates="revisions")

    def __repr__(self):
        return f"<BOMVersionRevision(bom_version_id={self.bom_version_id}, revision='{self.revision_letter}')>"


class BOMVersionComponent(Base):
    """Components linked to a specific BOM version with characteristic-based conditions"""
    __tablename__ = "bom_version_components"

    id = Column(Integer, primary_key=True, index=True)
    bom_version_id = Column(Integer, ForeignKey("bom_versions.id", ondelete="CASCADE"), nullable=False)
    component_id = Column(Integer, ForeignKey("materials.id", ondelete="CASCADE"), nullable=False)
    
    # Component details
    sequence = Column(Integer, nullable=False)
    quantity = Column(Float, nullable=False)
    uom = Column(String(20), nullable=False)
    scrap_percent = Column(Float, default=0, nullable=False)
    
    # Characteristic-based conditions (JSON: "COLOR='RED' AND SIZE='LARGE'")
    condition_rule = Column(Text, nullable=True)
    
    # Quantity formula based on characteristics (JSON: "COMPARTMENTS * 2 + 1")
    quantity_formula = Column(Text, nullable=True)
    
    is_optional = Column(Boolean, default=False, nullable=False)
    notes = Column(Text, nullable=True)
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)

    def __repr__(self):
        return f"<BOMVersionComponent(bom_version_id={self.bom_version_id}, component_id={self.component_id})>"


class BOMSelectionVariant(Base):
    """
    Explicitly stores characteristic selections for each BOM variant.
    Links a BOM Header to its characteristic selections and the Material (finished product).
    This allows multiple BOMs of the same finished product with different characteristics.
    
    Example: Canvas Bag with characteristics Color=Red, Size=Large
    """
    __tablename__ = "bom_selection_variants"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id", ondelete="CASCADE"), nullable=False, index=True)
    material_id = Column(Integer, ForeignKey("materials.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Variant Identification
    variant_code = Column(String(100), nullable=False)  # e.g., "CANVAS-BAG-RED-LARGE"
    variant_name = Column(String(200), nullable=True)  # Display name
    
    # Characteristic Selections JSON: { "COLOR": "Red", "SIZE": "Large" }
    selections = Column(JSON, nullable=False)
    
    # Metadata
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    sequence = Column(Integer, default=0, nullable=False)  # Display order
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)

    # Relationships
    bom_header = relationship("BOMHeader", foreign_keys=[bom_id], backref="selection_variants")
    material = relationship("Material", foreign_keys=[material_id], backref="bom_selection_variants")

    def __repr__(self):
        return f"<BOMSelectionVariant(variant='{self.variant_code}', material_id={self.material_id})>"
