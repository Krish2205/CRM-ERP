"""
Product Configuration & Characteristics Models for Configurable Manufacturing
This module implements SAP/Dynamics 365-inspired architecture for variant management
"""

from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base


class Characteristic(Base):
    """
    Defines configuration attributes/parameters used to configure products.
    Examples: Color, Size, Material Type, Strap Type, Lining, Zipper Type, etc.
    """
    __tablename__ = "characteristics"

    id = Column(Integer, primary_key=True, index=True)
    char_code = Column(String(50), unique=True, nullable=False, index=True)
    char_name = Column(String(100), nullable=False)
    data_type = Column(String(50), default="String", nullable=False)  # String, Number, Boolean, Date
    unit = Column(String(20), nullable=True)  # e.g., cm, kg, etc.
    description = Column(Text, nullable=True)
    
    # Categorization
    is_mandatory = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    # Audit
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    
    # Relationships
    values = relationship(
        "CharacteristicValue",
        foreign_keys="CharacteristicValue.char_id",
        cascade="all, delete-orphan",
        overlaps="characteristic"
    )
    product_characteristics = relationship(
        "ProductCharacteristic",
        foreign_keys="ProductCharacteristic.char_id",
        cascade="all, delete-orphan",
        overlaps="characteristic"
    )
    
    def __repr__(self):
        return f"<Characteristic(code='{self.char_code}', name='{self.char_name}')>"


class CharacteristicValue(Base):
    """
    Possible values for each characteristic.
    Examples: For COLOR: Red, Blue, Black; For SIZE: Small, Medium, Large
    """
    __tablename__ = "characteristic_values"

    id = Column(Integer, primary_key=True, index=True)
    char_id = Column(Integer, ForeignKey("characteristics.id"), nullable=False, index=True)
    
    value_code = Column(String(100), nullable=False)
    value_description = Column(String(200), nullable=True)
    sort_order = Column(Integer, default=0)
    
    # For numerical values
    numeric_value = Column(Float, nullable=True)
    
    # Additional metadata
    is_default = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    # Relationships
    characteristic = relationship("Characteristic", foreign_keys=[char_id], overlaps="values")
    
    class Config:
        unique_together = [["char_id", "value_code"]]
    
    def __repr__(self):
        return f"<CharacteristicValue(char_id={self.char_id}, code='{self.value_code}')>"


class ProductCharacteristic(Base):
    """
    Defines which characteristics apply to each configurable product (material).
    Links Product -> Characteristic with configuration rules.
    """
    __tablename__ = "product_characteristics"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("materials.id"), nullable=False, index=True)
    char_id = Column(Integer, ForeignKey("characteristics.id"), nullable=False, index=True)
    
    # Configuration Rules
    is_required = Column(Boolean, default=True)
    default_value_id = Column(Integer, ForeignKey("characteristic_values.id"), nullable=True)
    allow_multiple_values = Column(Boolean, default=False)  # For characteristics with multiple selections
    
    sequence = Column(Integer, default=0)  # Display order
    
    # Relationships
    product = relationship("Material", foreign_keys=[product_id])
    characteristic = relationship("Characteristic", foreign_keys=[char_id], overlaps="product_characteristics")
    default_value = relationship("CharacteristicValue", foreign_keys=[default_value_id])
    
    def __repr__(self):
        return f"<ProductCharacteristic(product_id={self.product_id}, char_id={self.char_id})>"


class SuperBOM(Base):
    """
    Super BOM (Variant BOM) contains ALL possible components for a configurable product.
    It's the master template from which order-specific BOMs are derived.
    """
    __tablename__ = "super_boms"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("materials.id"), nullable=False, index=True)
    
    # Metadata
    super_bom_number = Column(String(100), unique=True, nullable=False, index=True)
    version = Column(String(20), default="1.0", nullable=False)
    description = Column(Text, nullable=True)
    
    # Effectivity
    effective_from = Column(DateTime, nullable=True, server_default=func.now())
    effective_to = Column(DateTime, nullable=True)
    
    # Status
    status = Column(String(50), default="Draft", nullable=False)  # Draft, Active, Superseded
    
    # Documentation
    notes = Column(Text, nullable=True)
    
    # Audit
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)
    approved_by = Column(Integer, nullable=True)
    approved_at = Column(DateTime, nullable=True)
    
    # Relationships
    product = relationship("Material", foreign_keys=[product_id])
    components = relationship(
        "SuperBOMComponent",
        foreign_keys="SuperBOMComponent.super_bom_id",
        cascade="all, delete-orphan",
        overlaps="super_bom"
    )
    
    def __repr__(self):
        return f"<SuperBOM(number='{self.super_bom_number}', product_id={self.product_id})>"


class SuperBOMComponent(Base):
    """
    Components within a Super BOM with dependency rules.
    Each component may be included based on configuration rules.
    
    Examples:
    - ENGINE_PETROL: include if ENGINE_TYPE='PETROL'
    - ENGINE_DIESEL: include if ENGINE_TYPE='DIESEL'
    - LEATHER_LINING: include if LINING='Leather'
    - WATERPROOF_BACKING: include if WATERPROOF='Yes'
    """
    __tablename__ = "super_bom_components"

    id = Column(Integer, primary_key=True, index=True)
    super_bom_id = Column(Integer, ForeignKey("super_boms.id"), nullable=False, index=True)
    
    # Hierarchy support
    parent_id = Column(Integer, ForeignKey("super_bom_components.id"), nullable=True)
    is_assembly = Column(Boolean, default=False, nullable=False)
    assembly_name = Column(String(200), nullable=True)
    
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=True) # Optional for assemblies
    
    # Sequencing
    sequence = Column(Integer, nullable=False)
    operation_seq = Column(Integer, nullable=True)
    
    # Quantity & UOM (can be formula-based, e.g., "SIZE_QTY * 2")
    quantity = Column(Float, nullable=False, default=1.0)
    quantity_formula = Column(String(200), nullable=True)  # e.g., "COMPARTMENTS * 2 + 1"
    uom = Column(String(20), nullable=False, default="PC")
    
    # Dependency Rule (determines when to include this component)
    dependency_rule = Column(Text, nullable=True)
    # Examples:
    # ENGINE_TYPE='PETROL'
    # COLOR='Red' OR COLOR='Blue'
    # SIZE='Large' AND WATERPROOF='Yes'
    # COMPARTMENTS >= 3
    
    # Component Properties
    is_critical = Column(Boolean, default=False)
    is_optional = Column(Boolean, default=False)
    scrap_percent = Column(Float, default=0)
    
    notes = Column(Text, nullable=True)
    
    # Relationships
    super_bom = relationship("SuperBOM", foreign_keys=[super_bom_id], overlaps="components")
    material = relationship("Material", foreign_keys=[material_id])
    
    def __repr__(self):
        return f"<SuperBOMComponent(super_bom_id={self.super_bom_id}, material_id={self.material_id})>"


class BOMConfiguration(Base):
    """
    Captures the specific configuration choices for an order/variant.
    Example: CAR_MODEL_X configured as: ENGINE_TYPE='DIESEL', TRANSMISSION='Manual', COLOR='Red'
    """
    __tablename__ = "bom_configurations"

    id = Column(Integer, primary_key=True, index=True)
    configuration_code = Column(String(100), unique=True, nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("materials.id"), nullable=False, index=True)
    
    # Configuration Name/Description
    configuration_name = Column(String(200), nullable=True)
    description = Column(Text, nullable=True)
    
    # Configuration JSON: { char_code: value_code, ... }
    # Example: { "COLOR": "Red", "SIZE": "Large", "LINING": "Leather", "STRAP_TYPE": "Double Strap" }
    configuration_data = Column(JSON, nullable=False)
    
    # Status
    is_active = Column(Boolean, default=True)
    
    # Audit
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now(), nullable=True)
    created_by = Column(Integer, nullable=True)
    
    # Relationships
    product = relationship("Material", foreign_keys=[product_id])
    
    def __repr__(self):
        return f"<BOMConfiguration(code='{self.configuration_code}', product_id={self.product_id})>"


class ConfigurationBOM(Base):
    """
    Order-specific BOM generated from a Super BOM + specific configuration.
    This is the actual BOM that will be used for manufacturing an order.
    Links back to the Super BOM and the configuration that created it.
    """
    __tablename__ = "configuration_boms"

    id = Column(Integer, primary_key=True, index=True)
    configuration_id = Column(Integer, ForeignKey("bom_configurations.id"), nullable=False, index=True)
    super_bom_id = Column(Integer, ForeignKey("super_boms.id"), nullable=False, index=True)
    bom_header_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=True)  # Link to actual BOM
    
    # Generated BOM Info
    generated_bom_number = Column(String(100), unique=True, nullable=False, index=True)
    generation_date = Column(DateTime, server_default=func.now(), nullable=False)
    
    # Status
    status = Column(String(50), default="Generated", nullable=False)  # Generated, Used, Archived
    
    # Tracking
    order_id = Column(Integer, nullable=True)  # Reference to Sales Order
    
    # Audit
    generated_by = Column(Integer, nullable=True)
    
    # Relationships
    configuration = relationship("BOMConfiguration", foreign_keys=[configuration_id])
    super_bom = relationship("SuperBOM", foreign_keys=[super_bom_id])
    bom_header = relationship("BOMHeader", foreign_keys=[bom_header_id])
    
    def __repr__(self):
        return f"<ConfigurationBOM(generated_bom={self.generated_bom_number})>"


class ConfigurationBOMComponent(Base):
    """
    Component line for a configuration-specific BOM.
    Stores the evaluated components based on the configuration and rules.
    """
    __tablename__ = "configuration_bom_components"

    id = Column(Integer, primary_key=True, index=True)
    configuration_bom_id = Column(Integer, ForeignKey("configuration_boms.id"), nullable=False, index=True)
    super_bom_component_id = Column(Integer, ForeignKey("super_bom_components.id"), nullable=False)
    
    # Hierarchy support
    parent_id = Column(Integer, ForeignKey("configuration_bom_components.id"), nullable=True)
    is_assembly = Column(Boolean, default=False, nullable=False)
    
    material_id = Column(Integer, ForeignKey("materials.id"), nullable=True)
    
    # Evaluated Quantity (after applying formula if any)
    sequence = Column(Integer, nullable=False)
    quantity = Column(Float, nullable=False)
    uom = Column(String(20), nullable=False)
    
    # Cost
    unit_cost = Column(Float, nullable=True)
    extended_cost = Column(Float, nullable=True)
    
    # Notes
    notes = Column(Text, nullable=True)
    
    # Relationships
    configuration_bom = relationship("ConfigurationBOM", foreign_keys=[configuration_bom_id], backref="components")
    super_bom_component = relationship("SuperBOMComponent", foreign_keys=[super_bom_component_id])
    material = relationship("Material", foreign_keys=[material_id])
    parent = relationship(
        "ConfigurationBOMComponent",
        remote_side=[id],
        foreign_keys=[parent_id],
        backref="children"
    )
    
    def __repr__(self):
        return f"<ConfigurationBOMComponent(config_bom_id={self.configuration_bom_id}, material_id={self.material_id})>"
