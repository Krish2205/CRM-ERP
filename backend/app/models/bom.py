from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.base import Base

class BOMHeader(Base):
    __tablename__ = "bom_headers"

    id = Column(Integer, primary_key=True, index=True)
    bom_number = Column(String(50), unique=True, nullable=False, index=True)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False, unique=True)
    version = Column(String(20), default="1.0")
    output_qty = Column(Float, default=1.0)
    output_uom = Column(String(20))
    process_scrap_notes = Column(Text)
    status = Column(String(20), default="Draft")
    effective_date = Column(DateTime)
    is_active = Column(Boolean, default=True)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    product = relationship("Material", back_populates="bom_header")
    components = relationship("BOMComponent", back_populates="bom", cascade="all, delete-orphan")
    layer_composition = relationship("LayerComposition", back_populates="bom", cascade="all, delete-orphan")
    routing_steps = relationship("RoutingStep", back_populates="bom", cascade="all, delete-orphan")
    scrap_config = relationship("ScrapConfiguration", back_populates="bom", cascade="all, delete-orphan")
    versions = relationship("BOMVersion", back_populates="bom", cascade="all, delete-orphan")
    approval_log = relationship("ApprovalLog", back_populates="bom", cascade="all, delete-orphan")


class BOMComponent(Base):
    __tablename__ = "bom_components"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    component_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    sequence = Column(Integer, default=0)
    quantity = Column(Float, nullable=False)
    uom = Column(String(20), nullable=False)
    scrap_percent = Column(Float, default=0.0)
    is_optional = Column(Boolean, default=False)
    notes = Column(Text)

    # Relationships
    bom = relationship("BOMHeader", back_populates="components")
    component = relationship("Material", foreign_keys=[component_id])


class LayerComposition(Base):
    __tablename__ = "layer_compositions"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    layer_name = Column(String(10), nullable=False)
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=False)
    percentage = Column(Float, nullable=False)
    calculated_weight = Column(Float)
    sequence = Column(Integer, default=0)

    # Relationships
    bom = relationship("BOMHeader", back_populates="layer_composition")
    material = relationship("Material")

    __table_args__ = (
        UniqueConstraint('bom_id', 'layer_name', name='_bom_layer_uc'),
    )


class BOMVersion(Base):
    __tablename__ = "bom_versions"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    version = Column(String(20), nullable=False)
    changes_summary = Column(Text)
    effective_date = Column(DateTime)
    is_active = Column(Boolean, default=False)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    bom = relationship("BOMHeader", back_populates="versions")

    __table_args__ = (
        UniqueConstraint('bom_id', 'version', name='_bom_version_uc'),
    )