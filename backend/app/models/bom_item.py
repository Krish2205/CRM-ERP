from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base
import enum


class ItemType(str, enum.Enum):
    """Enum for BOM item types"""
    ASSEMBLY = "ASSEMBLY"
    COMPONENT = "COMPONENT"


class BOMSimple(Base):
    """Simplified BOM Header - allows multiple BOMs per Finished Good"""
    __tablename__ = "bom_simple"

    id = Column(Integer, primary_key=True, index=True)
    
    # Reference to Finished Good
    finished_good_id = Column(Integer, ForeignKey("materials.id"), nullable=False, index=True)
    
    # BOM Info
    bom_name = Column(String(200), nullable=True)
    description = Column(Text, nullable=True)
    version = Column(String(50), default="1.0")
    status = Column(String(50), default="Draft")
    
    # Flags
    is_active = Column(Boolean, default=True)
    
    # Audit Trail
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)

    # Relationships
    finished_good = relationship("Material", foreign_keys=[finished_good_id])
    items = relationship(
        "BOMItem",
        foreign_keys="BOMItem.bom_id",
        cascade="all, delete-orphan",
        backref="bom"
    )

    def __repr__(self):
        return f"<BOMSimple(id={self.id}, fg_id={self.finished_good_id})>"


class BOMItem(Base):
    """Hierarchical BOM Item - supports assemblies and components"""
    __tablename__ = "bom_items"

    id = Column(Integer, primary_key=True, index=True)
    
    # BOM Reference
    bom_id = Column(Integer, ForeignKey("bom_simple.id"), nullable=False, index=True)
    
    # Hierarchy - Self-referencing for parent
    parent_id = Column(Integer, ForeignKey("bom_items.id"), nullable=True, index=True)
    
    # Item Type (ASSEMBLY or COMPONENT)
    item_type = Column(SQLEnum(ItemType), nullable=False)
    
    # For ASSEMBLY items
    name = Column(String(200), nullable=True)  # Assembly name
    description = Column(Text, nullable=True)  # Assembly description
    
    # For COMPONENT items (required for components)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=True)
    
    # Quantity at this level
    quantity = Column(Float, nullable=False, default=1.0)
    
    # Sequence/Order in parent
    sequence = Column(Integer, nullable=False, default=0)
    
    # Optional metadata
    notes = Column(Text, nullable=True)
    
    # Audit Trail
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)

    # Relationships
    parent = relationship(
        "BOMItem",
        remote_side=[id],
        foreign_keys=[parent_id],
        backref="children"
    )
    material = relationship("Material", foreign_keys=[material_id])

    def __repr__(self):
        return f"<BOMItem(id={self.id}, type={self.item_type}, bom_id={self.bom_id})>"
