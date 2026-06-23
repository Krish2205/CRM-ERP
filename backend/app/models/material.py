import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, event
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base

class Material(Base):
    __tablename__ = "materials"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=True)
    material_type = Column(String(10), nullable=False, index=True)
    category = Column(String(100), nullable=True)
    base_uom = Column(String(20), nullable=False)
    standard_cost = Column(Float, nullable=False, default=0)
    scrap_percent = Column(Float, nullable=True, default=0)
    lead_time_days = Column(Integer, nullable=True, default=0)
    image_url = Column(String(500), nullable=True)
    notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    is_configurable = Column(Boolean, default=False, nullable=False)  # Can this product be configured?
    characteristic_class_id = Column(Integer, ForeignKey("characteristic_classes.id", ondelete="SET NULL"), nullable=True)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)

    # Relationships
    characteristic_class = relationship(
        "CharacteristicClass", 
        back_populates="finished_goods", 
        foreign_keys="Material.characteristic_class_id",
        lazy="select"
    )
    
    characteristic_values = relationship(
        "MaterialCharacteristicValue",
        back_populates="material",
        cascade="all, delete-orphan",
        lazy="select"
    )

    def __repr__(self):
        return f"<Material(code='{self.code}', name='{self.name}', type='{self.material_type}')>"


class MaterialCharacteristicValue(Base):
    """Links specific characteristic values to a material"""
    __tablename__ = "material_characteristic_values"

    id = Column(Integer, primary_key=True, index=True)
    material_id = Column(Integer, ForeignKey("materials.id", ondelete="CASCADE"), nullable=False)
    characteristic_id = Column(Integer, ForeignKey("global_characteristics.id", ondelete="CASCADE"), nullable=False)
    value_id = Column(Integer, ForeignKey("global_characteristic_values.id", ondelete="CASCADE"), nullable=False)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)

    # Relationships
    material = relationship("Material", back_populates="characteristic_values", foreign_keys=[material_id])
    characteristic = relationship(
        "GlobalCharacteristic",
        foreign_keys=[characteristic_id],
        lazy="select"
    )
    value = relationship(
        "GlobalCharacteristicValue",
        foreign_keys=[value_id],
        lazy="select"
    )

    def __repr__(self):
        return f"<MaterialCharacteristicValue(material_id={self.material_id}, characteristic_id={self.characteristic_id}, value_id={self.value_id})>"


# Event listeners to enforce business logic: standard_cost is only for FG materials
@event.listens_for(Material, 'before_insert')
@event.listens_for(Material, 'before_update')
def enforce_fg_cost_only(mapper, connection, target):
    if target.material_type != 'FG':
        target.standard_cost = 0.0