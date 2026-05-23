"""
Global Characteristics and Class Management Models
For managing characteristics and grouping them into classes that can be assigned to finished goods
"""

from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base


class GlobalCharacteristic(Base):
    """Global Characteristic Master (e.g., Color, Size, Material)"""
    __tablename__ = "global_characteristics"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True, index=True)  # Color, Size, Weight, etc.
    code = Column(String(50), nullable=False, unique=True, index=True)  # COLOR, SIZE, WEIGHT
    description = Column(Text, nullable=True)
    data_type = Column(String(20), default="STRING", nullable=False)  # STRING, NUMBER, DATE, BOOLEAN
    unit = Column(String(50), nullable=True)  # For numeric types (mm, kg, inches, etc.)
    is_required = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    sequence = Column(Integer, default=0, nullable=False)
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)

    # Relationships
    values = relationship(
        "GlobalCharacteristicValue",
        back_populates="characteristic",
        cascade="all, delete-orphan",
        foreign_keys="GlobalCharacteristicValue.characteristic_id"
    )
    class_items = relationship(
        "CharacteristicClassItem",
        back_populates="characteristic",
        cascade="all, delete-orphan",
        foreign_keys="CharacteristicClassItem.characteristic_id"
    )

    def __repr__(self):
        return f"<GlobalCharacteristic(code='{self.code}', name='{self.name}')>"


class GlobalCharacteristicValue(Base):
    """Possible values for a Characteristic (e.g., RED, BLUE, GREEN for Color)"""
    __tablename__ = "global_characteristic_values"

    id = Column(Integer, primary_key=True, index=True)
    characteristic_id = Column(Integer, ForeignKey("global_characteristics.id", ondelete="CASCADE"), nullable=False)
    value = Column(String(200), nullable=False)  # e.g., "RED", "SMALL", "500gm"
    description = Column(Text, nullable=True)  # e.g., "Crimson Red", "Small Size"
    sequence = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)

    # Relationships
    characteristic = relationship("GlobalCharacteristic", back_populates="values", foreign_keys=[characteristic_id])

    def __repr__(self):
        return f"<GlobalCharacteristicValue(value='{self.value}')>"


class CharacteristicClass(Base):
    """Class that groups related Characteristics (e.g., AppearanceClass, SizeClass)"""
    __tablename__ = "characteristic_classes"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, unique=True, index=True)  # e.g., "Appearance Class", "Size Class"
    code = Column(String(50), nullable=False, unique=True, index=True)  # APPEARANCE, SIZE, etc.
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    sequence = Column(Integer, default=0, nullable=False)
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)

    # Relationships
    class_items = relationship(
        "CharacteristicClassItem",
        back_populates="characteristic_class",
        cascade="all, delete-orphan",
        foreign_keys="CharacteristicClassItem.class_id"
    )
    dependency_rules = relationship(
        "CharacteristicDependencyRule",
        back_populates="characteristic_class",
        cascade="all, delete-orphan",
        foreign_keys="CharacteristicDependencyRule.class_id"
    )
    finished_goods = relationship(
        "Material",
        back_populates="characteristic_class",
        foreign_keys="Material.characteristic_class_id",
        lazy="select"
    )

    def __repr__(self):
        return f"<CharacteristicClass(code='{self.code}', name='{self.name}')>"


class CharacteristicClassItem(Base):
    """Links Characteristics to Classes (many-to-many relationship)"""
    __tablename__ = "characteristic_class_items"

    id = Column(Integer, primary_key=True, index=True)
    class_id = Column(Integer, ForeignKey("characteristic_classes.id", ondelete="CASCADE"), nullable=False)
    characteristic_id = Column(Integer, ForeignKey("global_characteristics.id", ondelete="CASCADE"), nullable=False)
    sequence = Column(Integer, default=0, nullable=False)
    is_required = Column(Boolean, default=False, nullable=False)  # Is this characteristic required for this class?
    
    # Audit fields
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationships
    characteristic_class = relationship("CharacteristicClass", back_populates="class_items", foreign_keys=[class_id])
    characteristic = relationship("GlobalCharacteristic", back_populates="class_items", foreign_keys=[characteristic_id])

    def __repr__(self):
        return f"<CharacteristicClassItem(class_id={self.class_id}, characteristic_id={self.characteristic_id})>"


class CharacteristicDependencyRule(Base):
    """Class-level dependency rules for dynamic configurator behavior and validation."""
    __tablename__ = "characteristic_dependency_rules"

    id = Column(Integer, primary_key=True, index=True)
    class_id = Column(Integer, ForeignKey("characteristic_classes.id", ondelete="CASCADE"), nullable=False, index=True)

    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    rule_type = Column(String(50), nullable=False)  # VALUE_FILTER | NUMERIC_CONSTRAINT

    source_characteristic_id = Column(Integer, ForeignKey("global_characteristics.id", ondelete="CASCADE"), nullable=False)
    source_values = Column(JSON, nullable=False, default=list)  # e.g. ["NON_PRINTED"]

    target_characteristic_id = Column(Integer, ForeignKey("global_characteristics.id", ondelete="CASCADE"), nullable=False)

    # VALUE_FILTER fields
    allowed_values = Column(JSON, nullable=True)  # e.g. ["NONE"]

    # NUMERIC_CONSTRAINT fields
    numeric_operator = Column(String(10), nullable=True)  # LT, LTE, GT, GTE, EQ
    numeric_value = Column(String(100), nullable=True)

    message = Column(String(500), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    sequence = Column(Integer, default=0, nullable=False)

    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)

    characteristic_class = relationship("CharacteristicClass", back_populates="dependency_rules", foreign_keys=[class_id])
    source_characteristic = relationship("GlobalCharacteristic", foreign_keys=[source_characteristic_id])
    target_characteristic = relationship("GlobalCharacteristic", foreign_keys=[target_characteristic_id])

    def __repr__(self):
        return f"<CharacteristicDependencyRule(class_id={self.class_id}, rule_type='{self.rule_type}', name='{self.name}')>"
