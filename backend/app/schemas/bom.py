from pydantic import BaseModel, Field, validator
from typing import List, Optional
from datetime import date, datetime

# ==================== ASSEMBLY SCHEMAS ====================

class BOMAssemblyCreate(BaseModel):
    """Create a new assembly in BOM"""
    assembly_name: str = Field(min_length=1, max_length=200)
    assembly_description: Optional[str] = None
    quantity: float = Field(gt=0)
    uom: str
    is_optional: bool = False
    parent_component_id: Optional[int] = None  # Parent assembly if nested

class BOMAssemblyUpdate(BaseModel):
    """Update an assembly"""
    assembly_name: Optional[str] = None
    assembly_description: Optional[str] = None
    quantity: Optional[float] = None
    uom: Optional[str] = None
    is_optional: Optional[bool] = None

class BOMAssemblyResponse(BaseModel):
    """Response for assembly"""
    id: int
    bom_id: int
    assembly_name: str
    assembly_description: Optional[str] = None
    quantity: float
    uom: str
    is_optional: bool = False
    parent_component_id: Optional[int] = None
    is_assembly: bool = True
    sequence: int
    created_at: datetime
    sub_components: List['BOMComponentResponse'] = []
    
    class Config:
        from_attributes = True


# ==================== COMPONENT SCHEMAS ====================

class BOMAlternateBase(BaseModel):
    alternate_material_id: int
    priority: int = 1
    notes: Optional[str] = None

class BOMAlternateResponse(BOMAlternateBase):
    id: int
    alternate_material_code: Optional[str] = None
    alternate_material_name: Optional[str] = None
    
    class Config:
        from_attributes = True


class BOMSubstituteBase(BaseModel):
    substitute_material_id: int
    conversion_factor: float = 1.0
    notes: Optional[str] = None
    effective_from: Optional[date] = None
    effective_to: Optional[date] = None

class BOMSubstituteResponse(BOMSubstituteBase):
    id: int
    substitute_material_code: Optional[str] = None
    substitute_material_name: Optional[str] = None
    
    class Config:
        from_attributes = True


class BOMComponentBase(BaseModel):
    component_id: int
    sequence: int = Field(ge=1)
    find_number: Optional[str] = None
    reference_designator: Optional[str] = None
    quantity: float = Field(gt=0)
    uom: str
    scrap_percent: float = Field(default=0, ge=0, le=100)
    yield_percent: float = Field(default=100, ge=0, le=100)
    is_critical: bool = False
    is_optional: bool = False
    is_phantom: bool = False
    component_type: Optional[str] = None
    notes: Optional[str] = None
    specification_notes: Optional[str] = None
    effective_from: Optional[date] = None
    effective_to: Optional[date] = None

class BOMComponentCreate(BOMComponentBase):
    alternates: List[BOMAlternateBase] = []
    substitutes: List[BOMSubstituteBase] = []

class BOMComponentResponse(BOMComponentBase):
    id: int
    bom_id: int
    variant_id: Optional[int] = None  # ← NEW: Include variant_id for variant isolation
    component_code: Optional[str] = None
    component_name: Optional[str] = None
    component_material_type: Optional[str] = None
    unit_cost: Optional[float] = None
    extended_cost: Optional[float] = None
    alternates: List[BOMAlternateResponse] = []
    substitutes: List[BOMSubstituteResponse] = []
    # Assembly fields
    is_assembly: bool = False
    assembly_name: Optional[str] = None
    assembly_description: Optional[str] = None
    parent_component_id: Optional[int] = None
    sub_components: List['BOMComponentResponse'] = []
    
    class Config:
        from_attributes = True


# ==================== BOM HEADER SCHEMAS ====================

class BOMHeaderBase(BaseModel):
    bom_number: str = Field(min_length=1, max_length=50)
    revision: str = Field(default="A", max_length=20)
    bom_name: Optional[str] = None
    material_id: int
    bom_type: str = Field(default="Manufacturing")
    status: str = Field(default="Draft")
    output_qty: float = Field(default=1.0, gt=0)
    output_uom: Optional[str] = None
    batch_size: Optional[float] = None
    effectivity_type: str = Field(default="Immediate")
    effective_from: Optional[date] = None
    effective_to: Optional[date] = None
    serial_from: Optional[str] = None
    serial_to: Optional[str] = None
    process_scrap_percent: float = Field(default=0, ge=0)
    setup_time_hours: Optional[float] = None
    cycle_time_hours: Optional[float] = None
    drawing_number: Optional[str] = None
    drawing_revision: Optional[str] = None
    specification: Optional[str] = None
    notes: Optional[str] = None
    process_notes: Optional[str] = None
    is_primary: bool = True
    is_configurable: bool = False
    is_phantom: bool = False

    @validator('bom_number')
    def validate_bom_number(cls, v):
        if not v or not v.strip():
            raise ValueError('BOM number cannot be empty')
        return v.strip().upper()

class BOMHeaderCreate(BOMHeaderBase):
    components: List[BOMComponentCreate] = []

class BOMHeaderUpdate(BaseModel):
    bom_name: Optional[str] = None
    status: Optional[str] = None
    output_qty: Optional[float] = None
    batch_size: Optional[float] = None
    effective_from: Optional[date] = None
    effective_to: Optional[date] = None
    process_scrap_percent: Optional[float] = None
    drawing_number: Optional[str] = None
    drawing_revision: Optional[str] = None
    notes: Optional[str] = None
    process_notes: Optional[str] = None
    is_primary: Optional[bool] = None
    is_active: Optional[bool] = None

class BOMHeaderResponse(BOMHeaderBase):
    id: int
    material_code: Optional[str] = None
    material_name: Optional[str] = None
    standard_cost: Optional[float] = None
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None
    approved_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True

class BOMHeaderDetailResponse(BOMHeaderResponse):
    components: List[BOMComponentResponse] = []
    component_count: int = 0
    total_cost: Optional[float] = None


# ==================== BOM TREE SCHEMAS ====================

class BOMComponentTreeNode(BaseModel):
    """Component in the BOM tree structure"""
    id: int
    component_id: int
    sequence: int
    quantity: float
    uom: str
    variant_id: Optional[int] = None
    component_name: Optional[str] = None
    component_code: Optional[str] = None
    
    class Config:
        from_attributes = True

class BOMTreeNode(BaseModel):
    id: int
    material_id: int
    material_code: str
    material_name: str
    material_type: str
    quantity: float
    uom: str
    level: int
    sequence: Optional[int] = None
    find_number: Optional[str] = None
    reference_designator: Optional[str] = None
    unit_cost: Optional[float] = None
    extended_cost: Optional[float] = None
    scrap_percent: float = 0
    yield_percent: float = 100
    is_critical: bool = False
    is_optional: bool = False
    is_phantom: bool = False
    notes: Optional[str] = None
    components: List[BOMComponentTreeNode] = []  # ← NEW: Include components with variant_id
    children: List['BOMTreeNode'] = []
    
    class Config:
        from_attributes = True

# Enable forward references
BOMTreeNode.model_rebuild()


# ==================== REVISION SCHEMAS ====================

class BOMRevisionCreate(BaseModel):
    change_description: str
    reason_for_change: Optional[str] = None

class BOMRevisionResponse(BaseModel):
    id: int
    bom_id: int
    revision_number: str
    revision_date: datetime
    change_description: str
    reason_for_change: Optional[str] = None
    changed_by: Optional[int] = None
    
    class Config:
        from_attributes = True


# ==================== CHANGE ORDER SCHEMAS ====================

class BOMChangeOrderCreate(BaseModel):
    eco_number: str
    eco_type: str = "ECO"
    title: str
    description: Optional[str] = None
    reason: Optional[str] = None
    priority: str = "Medium"
    target_implementation_date: Optional[date] = None

class BOMChangeOrderResponse(BOMChangeOrderCreate):
    id: int
    status: str
    proposed_date: Optional[date] = None
    actual_implementation_date: Optional[date] = None
    affected_bom_count: int = 0
    created_at: datetime
    
    class Config:
        from_attributes = True


# ==================== COMPARISON & ANALYSIS ====================

class BOMComparisonResult(BaseModel):
    """Compare two BOM revisions"""
    bom1_number: str
    bom1_revision: str
    bom2_number: str
    bom2_revision: str
    added_components: List[dict] = []
    removed_components: List[dict] = []
    modified_components: List[dict] = []
    unchanged_count: int = 0

class BOMWhereUsedResponse(BaseModel):
    component_code: str
    component_name: str
    used_in_boms: List[dict] = []
    total_usage_count: int = 0


# ==================== BOM SELECTION VARIANTS (Multi-Characteristic BOMs) ====================

class CharacteristicValueResponse(BaseModel):
    """Response for a characteristic value"""
    id: int
    value_code: str
    value_description: Optional[str] = None
    numeric_value: Optional[float] = None
    is_default: bool = False
    is_active: bool = True
    
    class Config:
        from_attributes = True


class MaterialCharacteristicResponse(BaseModel):
    """Response for a material's characteristic with available values"""
    id: int
    product_id: int
    char_id: int
    char_code: str
    char_name: str
    data_type: str
    unit: Optional[str] = None
    is_required: bool = True
    is_mandatory: bool = False
    allow_multiple_values: bool = False
    sequence: int = 0
    values: List[CharacteristicValueResponse] = []
    
    class Config:
        from_attributes = True


class BOMSelectionVariantCreate(BaseModel):
    """Create a BOM variant with characteristic selections"""
    material_id: int
    variant_name: Optional[str] = None
    variant_code: Optional[str] = None  # Auto-generated if not provided
    selections: dict  # e.g., {"COLOR": "Red", "SIZE": "Large"}
    bom_components: List[BOMComponentCreate] = []
    description: Optional[str] = None
    notes: Optional[str] = None
    bom_name: Optional[str] = None


class BOMSelectionVariantUpdate(BaseModel):
    """Update a BOM variant"""
    variant_name: Optional[str] = None
    selections: Optional[dict] = None  # Can update characteristic selections
    description: Optional[str] = None
    is_active: Optional[bool] = None


class BOMSelectionVariantResponse(BaseModel):
    """Response for a BOM selection variant"""
    id: int
    bom_id: int
    material_id: int
    variant_code: str
    variant_name: Optional[str] = None
    selections: dict
    description: Optional[str] = None
    is_active: bool = True
    sequence: int = 0
    material_code: Optional[str] = None
    material_name: Optional[str] = None
    bom_number: Optional[str] = None
    bom_revision: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    created_by: Optional[int] = None
    
    class Config:
        from_attributes = True


class BOMVariantSummary(BaseModel):
    """Summary of all variants for a finished product"""
    material_id: int
    material_code: str
    material_name: str
    is_configurable: bool
    characteristics: List[MaterialCharacteristicResponse]
    variants: List[BOMSelectionVariantResponse]
    total_variants: int
    
    class Config:
        from_attributes = True
