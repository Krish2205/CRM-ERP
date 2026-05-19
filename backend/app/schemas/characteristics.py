"""
Pydantic schemas for Characteristics and Configuration models
"""

from pydantic import BaseModel, Field
from typing import List, Optional, Any, Dict
from datetime import datetime


# ============ CHARACTERISTIC VALUE SCHEMAS ============

class CharacteristicValueBase(BaseModel):
    value_code: str
    value_description: Optional[str] = None
    numeric_value: Optional[float] = None
    sort_order: int = 0
    is_default: bool = False
    is_active: bool = True


class CharacteristicValueCreate(CharacteristicValueBase):
    pass


class CharacteristicValueUpdate(BaseModel):
    value_description: Optional[str] = None
    value_code: Optional[str] = None
    numeric_value: Optional[float] = None
    sort_order: Optional[int] = None
    is_default: Optional[bool] = None
    is_active: Optional[bool] = None


class CharacteristicValueResponse(CharacteristicValueBase):
    id: int
    char_id: int

    class Config:
        from_attributes = True


# ============ CHARACTERISTIC SCHEMAS ============

class CharacteristicBase(BaseModel):
    char_code: str
    char_name: str
    data_type: str = "String"  # String, Number, Boolean, Date
    unit: Optional[str] = None
    description: Optional[str] = None
    is_mandatory: bool = False
    is_active: bool = True


class CharacteristicCreate(CharacteristicBase):
    pass


class CharacteristicUpdate(BaseModel):
    char_name: Optional[str] = None
    data_type: Optional[str] = None
    unit: Optional[str] = None
    description: Optional[str] = None
    is_mandatory: Optional[bool] = None
    is_active: Optional[bool] = None


class CharacteristicResponse(CharacteristicBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime]
    values: List[CharacteristicValueResponse] = []

    class Config:
        from_attributes = True


# ============ PRODUCT CHARACTERISTIC SCHEMAS ============

class ProductCharacteristicBase(BaseModel):
    product_id: int
    char_id: int
    is_required: bool = True
    default_value_id: Optional[int] = None
    allow_multiple_values: bool = False
    sequence: int = 0


class ProductCharacteristicCreate(ProductCharacteristicBase):
    pass


class ProductCharacteristicUpdate(BaseModel):
    is_required: Optional[bool] = None
    default_value_id: Optional[int] = None
    allow_multiple_values: Optional[bool] = None
    sequence: Optional[int] = None


class ProductCharacteristicResponse(ProductCharacteristicBase):
    id: int
    characteristic: Optional[CharacteristicResponse] = None

    class Config:
        from_attributes = True


# ============ SUPER BOM SCHEMAS ============

class SuperBOMComponentBase(BaseModel):
    material_id: Optional[int] = None
    parent_id: Optional[int] = None
    is_assembly: bool = False
    assembly_name: Optional[str] = None
    sequence: int
    quantity: float = 1.0
    quantity_formula: Optional[str] = None  # e.g., "SIZE_QTY * 2"
    uom: str = "PC"
    dependency_rule: Optional[str] = None  # e.g., "COLOR='Red' AND SIZE='Large'"
    is_critical: bool = False
    is_optional: bool = False
    scrap_percent: float = 0
    notes: Optional[str] = None


class SuperBOMComponentCreate(SuperBOMComponentBase):
    pass


class SuperBOMComponentUpdate(BaseModel):
    sequence: Optional[int] = None
    quantity: Optional[float] = None
    quantity_formula: Optional[str] = None
    uom: Optional[str] = None
    dependency_rule: Optional[str] = None
    is_critical: Optional[bool] = None
    is_optional: Optional[bool] = None
    scrap_percent: Optional[float] = None
    notes: Optional[str] = None


class SuperBOMComponentResponse(SuperBOMComponentBase):
    id: int
    super_bom_id: int
    material_id: int

    class Config:
        from_attributes = True


class SuperBOMBase(BaseModel):
    product_id: int
    super_bom_number: str
    version: str = "1.0"
    description: Optional[str] = None
    status: str = "Draft"
    notes: Optional[str] = None


class SuperBOMCreate(SuperBOMBase):
    components: List[SuperBOMComponentCreate] = []


class SuperBOMUpdate(BaseModel):
    version: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class SuperBOMResponse(SuperBOMBase):
    id: int
    effective_from: Optional[datetime]
    effective_to: Optional[datetime]
    created_at: datetime
    updated_at: Optional[datetime]
    components: List[SuperBOMComponentResponse] = []

    class Config:
        from_attributes = True


# ============ CONFIGURATION SCHEMAS ============

class BOMConfigurationBase(BaseModel):
    product_id: int
    configuration_code: str
    configuration_name: Optional[str] = None
    description: Optional[str] = None
    configuration_data: Dict[str, Any]  # { "COLOR": "Red", "SIZE": "Large", ... }
    is_active: bool = True


class BOMConfigurationCreate(BOMConfigurationBase):
    pass


class BOMConfigurationUpdate(BaseModel):
    configuration_name: Optional[str] = None
    description: Optional[str] = None
    configuration_data: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None


class BOMConfigurationResponse(BOMConfigurationBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True


# ============ CONFIGURATION BOM SCHEMAS ============

class ConfigurationBOMComponentResponse(BaseModel):
    id: int
    material_id: Optional[int] = None
    parent_id: Optional[int] = None
    is_assembly: bool = False
    sequence: int
    quantity: float
    uom: str
    unit_cost: Optional[float] = None
    extended_cost: Optional[float] = None
    notes: Optional[str] = None
    children: List['ConfigurationBOMComponentResponse'] = []

    class Config:
        from_attributes = True


class ConfigurationBOMResponse(BaseModel):
    id: int
    configuration_id: int
    super_bom_id: int
    generated_bom_number: str
    status: str = "Generated"
    generation_date: datetime
    order_id: Optional[int] = None
    components: List[ConfigurationBOMComponentResponse] = []

    class Config:
        from_attributes = True


class ConfigurationBOMGenerate(BaseModel):
    """Request to generate a Configuration BOM from Super BOM + Configuration"""
    product_id: int
    super_bom_id: int
    configuration_id: int
    order_id: Optional[int] = None


# ============ CONVENIENCE SCHEMAS FOR LIST/SUMMARY ============

class CharacteristicSummary(BaseModel):
    id: int
    char_code: str
    char_name: str
    data_type: str
    is_mandatory: bool
    is_active: bool


class ProductCharacteristicSummary(BaseModel):
    id: int
    char_id: int
    characteristic: CharacteristicSummary
    is_required: bool
    default_value_id: Optional[int] = None
    sequence: int


class SuperBOMSummary(BaseModel):
    id: int
    super_bom_number: str
    product_id: int
    version: str
    status: str
    component_count: int = 0


class BOMConfigurationSummary(BaseModel):
    id: int
    configuration_code: str
    product_id: int
    configuration_name: Optional[str]
    is_active: bool


# ============ BAG MANUFACTURING PREDEFINED CHARACTERISTICS ============

class PredefinedCharacteristicsForBagManufacturing(BaseModel):
    """Predefined characteristics for bag manufacturing"""
    
    characteristics: List[Dict[str, Any]] = [
        {
            "char_code": "COLOR",
            "char_name": "Color",
            "data_type": "String",
            "unit": None,
            "description": "Bag color",
            "is_mandatory": True,
            "values": ["Red", "Blue", "Black", "Beige", "White", "Green", "Brown", "Gray"]
        },
        {
            "char_code": "SIZE",
            "char_name": "Size",
            "data_type": "String",
            "unit": None,
            "description": "Bag size",
            "is_mandatory": True,
            "values": ["Small (S)", "Medium (M)", "Large (L)", "Extra Large (XL)"]
        },
        {
            "char_code": "MATERIAL_TYPE",
            "char_name": "Material Type",
            "data_type": "String",
            "unit": None,
            "description": "Outer material of the bag",
            "is_mandatory": True,
            "values": ["Nylon", "Canvas", "Polyester", "Leather", "Suede"]
        },
        {
            "char_code": "STRAP_TYPE",
            "char_name": "Strap Type",
            "data_type": "String",
            "unit": None,
            "description": "Handle/Strap configuration",
            "is_mandatory": True,
            "values": ["Single Strap", "Double Strap", "Adjustable Strap", "Crossbody Strap"]
        },
        {
            "char_code": "LINING",
            "char_name": "Lining Material",
            "data_type": "String",
            "unit": None,
            "description": "Inner lining material",
            "is_mandatory": False,
            "values": ["Cotton", "Polyester", "Nylon", "Satin"]
        },
        {
            "char_code": "ZIPPER_TYPE",
            "char_name": "Zipper Type",
            "data_type": "String",
            "unit": None,
            "description": "Type of zipper/closure",
            "is_mandatory": False,
            "values": ["Standard", "Heavy-Duty", "YKK", "Waterproof", "Invisible"]
        },
        {
            "char_code": "HANDLE_TYPE",
            "char_name": "Handle Type",
            "data_type": "String",
            "unit": None,
            "description": "Handle material and style",
            "is_mandatory": False,
            "values": ["Padded", "Regular", "Webbed", "Leather", "Rope"]
        },
        {
            "char_code": "COMPARTMENTS",
            "char_name": "Number of Compartments",
            "data_type": "Number",
            "unit": "ea",
            "description": "Number of internal compartments",
            "is_mandatory": False,
            "values": ["1", "2", "3", "4", "5"]
        },
        {
            "char_code": "WATERPROOF",
            "char_name": "Waterproof Feature",
            "data_type": "String",
            "unit": None,
            "description": "Is the bag waterproof?",
            "is_mandatory": False,
            "values": ["Yes", "No"]
        },
        {
            "char_code": "POCKET_COUNT",
            "char_name": "External Pocket Count",
            "data_type": "Number",
            "unit": "ea",
            "description": "Number of external pockets",
            "is_mandatory": False,
            "values": ["0", "1", "2", "3", "4", "5"]
        }
    ]
