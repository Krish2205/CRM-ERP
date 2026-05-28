"""
Pydantic schemas for Global Characteristics and Characteristic Classes (v2)
"""

from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime


# ============ CHARACTERISTIC VALUE SCHEMAS ============

class CharacteristicValueCreate(BaseModel):
    value: str
    description: Optional[str] = None
    sequence: int = 0
    is_active: bool = True


class CharacteristicValueUpdate(BaseModel):
    value: Optional[str] = None
    description: Optional[str] = None
    sequence: Optional[int] = None
    is_active: Optional[bool] = None


class CharacteristicValueResponse(BaseModel):
    id: int
    characteristic_id: int
    value: str
    description: Optional[str]
    sequence: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ============ CHARACTERISTIC SCHEMAS ============

class CharacteristicCreate(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    data_type: str = "STRING"  # STRING, NUMBER, DATE, BOOLEAN
    unit: Optional[str] = None
    is_required: bool = False
    is_active: bool = True
    sequence: int = 0


class CharacteristicUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    data_type: Optional[str] = None
    unit: Optional[str] = None
    is_required: Optional[bool] = None
    is_active: Optional[bool] = None
    sequence: Optional[int] = None


class CharacteristicResponse(BaseModel):
    id: int
    name: str
    code: str
    description: Optional[str]
    data_type: str
    unit: Optional[str]
    is_required: bool
    is_active: bool
    sequence: int
    created_at: datetime
    updated_at: Optional[datetime]
    created_by: Optional[int]
    values: List[CharacteristicValueResponse] = []

    class Config:
        from_attributes = True


# ============ CHARACTERISTIC CLASS SCHEMAS ============

class CharacteristicClassItemBase(BaseModel):
    characteristic_id: int
    sequence: int = 0
    is_required: bool = False


class CharacteristicClassItemUpdate(BaseModel):
    sequence: Optional[int] = None
    is_required: Optional[bool] = None


class CharacteristicClassItemResponse(BaseModel):
    id: int
    class_id: int
    characteristic_id: int
    sequence: int
    is_required: bool
    created_at: datetime

    class Config:
        from_attributes = True


class CharacteristicDependencyRuleBase(BaseModel):
    name: str
    description: Optional[str] = None
    rule_type: str  # VALUE_FILTER | NUMERIC_CONSTRAINT
    source_characteristic_id: int
    source_values: List[str] = []
    target_characteristic_id: int
    allowed_values: Optional[List[str]] = None
    numeric_operator: Optional[str] = None  # LT | LTE | GT | GTE | EQ
    numeric_value: Optional[str] = None
    message: Optional[str] = None
    is_active: bool = True
    sequence: int = 0


class CharacteristicDependencyRuleCreate(CharacteristicDependencyRuleBase):
    pass


class CharacteristicDependencyRuleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    rule_type: Optional[str] = None
    source_characteristic_id: Optional[int] = None
    source_values: Optional[List[str]] = None
    target_characteristic_id: Optional[int] = None
    allowed_values: Optional[List[str]] = None
    numeric_operator: Optional[str] = None
    numeric_value: Optional[str] = None
    message: Optional[str] = None
    is_active: Optional[bool] = None
    sequence: Optional[int] = None


class CharacteristicDependencyRuleResponse(CharacteristicDependencyRuleBase):
    id: int
    class_id: int
    created_at: datetime
    updated_at: Optional[datetime]
    created_by: Optional[int]

    class Config:
        from_attributes = True


class CharacteristicClassCreate(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    is_active: bool = True
    sequence: int = 0
    characteristics: Optional[List[CharacteristicClassItemBase]] = []


class CharacteristicClassUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None
    sequence: Optional[int] = None


class CharacteristicClassResponse(BaseModel):
    """Response for a characteristic class with its characteristics"""
    id: int
    name: str
    code: str
    description: Optional[str]
    is_active: bool
    sequence: int
    created_at: datetime
    updated_at: Optional[datetime]
    created_by: Optional[int]
    class_items: List[CharacteristicClassItemResponse] = []
    dependency_rules: List[CharacteristicDependencyRuleResponse] = []
    
    class Config:
        from_attributes = True


class CharacteristicClassDetailResponse(BaseModel):
    """Detail response - same as Response (for consistency)"""
    id: int
    name: str
    code: str
    description: Optional[str]
    is_active: bool
    sequence: int
    created_at: datetime
    updated_at: Optional[datetime]
    created_by: Optional[int]
    class_items: List[CharacteristicClassItemResponse] = []
    dependency_rules: List[CharacteristicDependencyRuleResponse] = []
    
    class Config:
        from_attributes = True
