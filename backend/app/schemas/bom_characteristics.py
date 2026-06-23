"""
Pydantic schemas for BOM Characteristics, Versions, and Revisions
"""

from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime


# ============ Characteristic Schemas ============

class BOMCharacteristicValueBase(BaseModel):
    value_code: str
    value_description: Optional[str] = None
    sequence: int = 0
    is_active: bool = True


class BOMCharacteristicValueCreate(BOMCharacteristicValueBase):
    pass


class BOMCharacteristicValueUpdate(BaseModel):
    value_description: Optional[str] = None
    is_active: Optional[bool] = None


class BOMCharacteristicValueResponse(BOMCharacteristicValueBase):
    id: int
    characteristic_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class BOMCharacteristicBase(BaseModel):
    characteristic_name: str
    characteristic_code: str
    data_type: str = "STRING"
    unit: Optional[str] = None
    is_required: bool = True
    description: Optional[str] = None
    sequence: int = 0


class BOMCharacteristicCreate(BOMCharacteristicBase):
    bom_id: int
    values: Optional[List[BOMCharacteristicValueCreate]] = []


class BOMCharacteristicUpdate(BaseModel):
    characteristic_name: Optional[str] = None
    description: Optional[str] = None
    is_required: Optional[bool] = None
    sequence: Optional[int] = None


class BOMCharacteristicResponse(BOMCharacteristicBase):
    id: int
    bom_id: int
    values: List[BOMCharacteristicValueResponse] = []
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ============ BOM Version Schemas ============

class BOMVersionComponentBase(BaseModel):
    component_id: int
    sequence: int
    quantity: float
    uom: str
    scrap_percent: float = 0
    condition_rule: Optional[str] = None  # "COLOR='RED' AND SIZE='LARGE'"
    quantity_formula: Optional[str] = None  # "COMPARTMENTS * 2 + 1"
    is_optional: bool = False
    notes: Optional[str] = None


class BOMVersionComponentCreate(BOMVersionComponentBase):
    pass


class BOMVersionComponentUpdate(BaseModel):
    quantity: Optional[float] = None
    scrap_percent: Optional[float] = None
    condition_rule: Optional[str] = None
    quantity_formula: Optional[str] = None
    is_optional: Optional[bool] = None
    notes: Optional[str] = None


class BOMVersionComponentResponse(BOMVersionComponentBase):
    id: int
    bom_version_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class BOMVersionRevisionBase(BaseModel):
    change_description: str
    change_type: str
    review_comments: Optional[str] = None


class BOMVersionRevisionCreate(BOMVersionRevisionBase):
    pass


class BOMVersionRevisionResponse(BOMVersionRevisionBase):
    id: int
    bom_version_id: int
    revision_number: int
    revision_letter: str
    changed_fields: Optional[Dict[str, Any]] = None
    previous_selections: Optional[Dict[str, str]] = None
    current_selections: Optional[Dict[str, str]] = None
    created_at: datetime
    created_by: Optional[int] = None

    class Config:
        from_attributes = True


class BOMVersionBase(BaseModel):
    version_number: int
    version_name: Optional[str] = None
    characteristic_selections: Optional[Dict[str, str]] = Field(default_factory=dict)
    status: str = "DRAFT"
    description: Optional[str] = None
    effective_from: Optional[datetime] = None
    effective_to: Optional[datetime] = None


class BOMVersionCreate(BOMVersionBase):
    bom_id: int


class BOMVersionUpdate(BaseModel):
    version_name: Optional[str] = None
    characteristic_selections: Optional[Dict[str, str]] = None
    description: Optional[str] = None
    effective_from: Optional[datetime] = None
    effective_to: Optional[datetime] = None


class BOMVersionDetailResponse(BOMVersionBase):
    id: int
    bom_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    created_by: Optional[int] = None
    approved_by: Optional[int] = None
    approved_at: Optional[datetime] = None
    revisions: List[BOMVersionRevisionResponse] = []
    components: List[BOMVersionComponentResponse] = []

    class Config:
        from_attributes = True


class BOMVersionResponse(BOMVersionBase):
    id: int
    bom_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ============ BOM with Characteristics Response ============

class BOMWithCharacteristicsResponse(BaseModel):
    """Complete BOM response including characteristics and versions"""
    id: int
    bom_number: str
    material_name: str
    characteristics: List[BOMCharacteristicResponse] = []
    versions: List[BOMVersionResponse] = []
    active_version: Optional[BOMVersionResponse] = None

    class Config:
        from_attributes = True
